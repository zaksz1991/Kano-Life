import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import {
  FUEL_STATIONS,
  getNearestDistrict,
  KANO_ROUTES,
  NAIJA_CHALLENGES,
  PAINT_FINISHES,
  PASSENGER_NAMES,
  REPAIR_GARAGES,
  ROAD_CENTERS,
  VEHICLES,
  WORLD_HALF_SIZE,
  xpRequiredForLevel,
} from './data';
import { trackEvent } from './analytics';
import {
  CameraMode,
  CareerSave,
  GameScreen,
  GraphicsPreset,
  HudNotification,
  HudSnapshot,
  LifeScenario,
  MinimapEntity,
  PassengerJob,
  ScenarioChoice,
  TimeOfDayMode,
} from './types';
import {
  DAILY_OBLIGATIONS,
  KANO_LIFE_SCENARIOS,
  KANO_RADIO_STATIONS,
  PASSENGER_GIST_LINES,
  ROADSIDE_HOLLERS,
} from './lifeData';
import { applyKekePaintToGlb, KanoAssetLibrary } from './assets';
import { KanoAudioEngine } from './audio';
import { AtmosphericSky, createAtmosphericSky } from './sky';
import { createProceduralTextures, ProceduralTexturePack } from './textures';
import {
  buildPlayerKeke,
  buildTrafficVehicle,
} from './models';
import { buildKanoWorld, isPointOnRoad, KanoWorld } from './world';

interface PlayerRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  headlightSpot: THREE.SpotLight | null;
  dispose: () => void;
  // Optional procedural fallback hooks
  frontFork?: THREE.Group;
  wheels?: THREE.Mesh[];
  taillightMat?: THREE.MeshStandardMaterial;
  headlightMat?: THREE.MeshStandardMaterial;
  passengerMesh?: THREE.Group;
}

interface TrafficAgent {
  mesh: THREE.Group;
  axis: 'x' | 'z';
  dir: 1 | -1;
  laneCoord: number;
  pos: number;
  baseSpeed: number;
  speed: number;
  halfLen: number;
}

interface PedAgent {
  group: THREE.Group;
  axis: 'x' | 'z';
  dir: 1 | -1;
  fixedCoord: number;
  pos: number;
  speed: number;
  phase: number;
  mixer?: THREE.AnimationMixer;
  bobOffset: number;
  leftLeg?: THREE.Mesh;
  rightLeg?: THREE.Mesh;
  leftArm?: THREE.Mesh;
  rightArm?: THREE.Mesh;
}

interface WaitingPickup {
  job: PassengerJob;
  marker: THREE.Group;
  group: THREE.Group;
  mixer?: THREE.AnimationMixer;
  rightArm?: THREE.Mesh;
}

interface DustParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

// Reusable scratch math objects (zero GC per frame)
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _sunDir = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _rayDown = new THREE.Vector3(0, -1, 0);
const _colA = new THREE.Color();
const _colB = new THREE.Color();

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onSaveMutate: (mutator: (prev: CareerSave) => CareerSave) => void;
  onLoadProgress?: (pct: number, ready: boolean) => void;
}

export class KanoRunEngine {
  private container: HTMLElement;
  private callbacks: EngineCallbacks;
  private isSoftwareGl: boolean;
  private renderer: THREE.WebGLRenderer;
  private composer: EffectComposer | null = null;
  private bloomPass: UnrealBloomPass | null = null;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private fog: THREE.FogExp2;
  private sky: AtmosphericSky;
  private textures: ProceduralTexturePack;
  private assets = new KanoAssetLibrary();
  private world: KanoWorld | null = null;
  private keke: PlayerRig | null = null;
  private audio = new KanoAudioEngine();

  private traffic: TrafficAgent[] = [];
  private peds: PedAgent[] = [];
  private waitingPickups: WaitingPickup[] = [];
  private activeJob: PassengerJob | null = null;
  private dropoffBeacon: THREE.Group;
  private dustPool: DustParticle[] = [];

  // Input state
  private keys = new Set<string>();
  private touchInput = { throttle: 0, steer: 0, brake: 0, drift: false };

  // Simulation state
  private assetsReady = false;
  private screen: GameScreen = 'TITLE';
  private save: CareerSave;
  private px = 0;
  private py = 0.02;
  private pz = 18;
  private slopePitch = 0;
  private heading = 0;
  private speed = 0;
  private steerAngle = 0;
  private lateralVel = 0;
  private suspPitch = 0;
  private suspRoll = 0;
  private wheelSpin = 0;
  private shakeTime = 0;
  private shakeMag = 0;
  private roadRaycaster = new THREE.Raycaster();
  private driverMatCache = new Map<string, THREE.MeshStandardMaterial>();
  private dropoffSign: THREE.Sprite | null = null;
  private pedMixers: THREE.AnimationMixer[] = [];
  private cullTrafficDist = 230;
  private cullPedDist = 155;
  private animPedDist = 85;
  private timeOfDay = 0.36; // warm sunlit golden morning
  private orbitAngle = 0.45;
  private nextJobId = 1;
  private nextNotifId = 1;
  private notification: HudNotification | null = null;
  private notifTimer = 0;
  private lastTripSummary: HudSnapshot['lastTripSummary'] = null;
  private tripSummaryTimer = 0;
  private nearStation: null | 'FUEL' | 'REPAIR' = null;
  private hudEmitAccum = 0;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private fpsValue = 60;
  private rafId = 0;
  private disposed = false;
  private lastTime = 0;
  private collisionCooldown = 0;
  private distAccumMeters = 0;
  private driftAccumMeters = 0;
  private pendingScenario: LifeScenario | null = null;
  private scenarioTimer = 34;
  private lastScenarioId = '';
  private potholeTimer = 18;
  private lowEnergyWarned = false;
  private activeRouteId = 'free-drive';
  private routeFareMultiplier = 1.0;
  private routeLabel = 'Free Drive Kano';
  private streetChatter: HudSnapshot['streetChatter'] = null;
  private chatterTimer = 0;
  private nextChatterId = 1;
  private hollerCooldown = 4.5;
  private lastHollerPickupId = -1;
  private gistTimer = 7.5;
  private gistIndex = 0;
  private bulletinTimer = 0;
  private bulletinIndex = 0;
  private inMarketNoise = false;

  constructor(container: HTMLElement, initialSave: CareerSave, callbacks: EngineCallbacks) {
    this.container = container;
    this.save = initialSave;
    this.callbacks = callbacks;

    this.isSoftwareGl = (() => {
      try {
        const c = document.createElement('canvas');
        const gl = c.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('aria-label', 'Kano Run 3D city driving viewport');
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault());

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0xe9cfa4, 0.0036);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color(0xe9cfa4);

    // Real studio environment reflections for crisp metallic cars, chrome, and windshields (skip on low-end mobile)
    const isLowPreset = initialSave.settings.graphics === 'LOW';
    if (!this.isSoftwareGl && !isLowPreset) {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      pmrem.dispose();
    }

    this.camera = new THREE.PerspectiveCamera(56, w / h, 0.25, 520);
    this.camera.position.set(10, 5.2, 28);

    // Custom GLSL Atmospheric Sky Dome
    this.sky = createAtmosphericSky();
    this.scene.add(this.sky.mesh);

    // Cinematic 3-point sunlit Sahel rig
    this.hemiLight = new THREE.HemisphereLight(0xcbe5ff, 0x9c6a43, 0.92);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1d4, 2.55);
    this.sunLight.position.set(60, 82, 48);
    this.sunLight.castShadow = !this.isSoftwareGl;
    this.sunLight.shadow.mapSize.set(2048, 2048);
    const d = 64;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 230;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0xffdfb0, 0.55);
    this.rimLight.position.set(-40, 28, -55);
    this.scene.add(this.rimLight);

    // Post-processing bloom on capable GPUs
    if (!this.isSoftwareGl) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.24, 0.5, 0.92);
      this.composer.addPass(this.bloomPass);
    }

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);

    // Dropoff golden-emerald beacon
    this.dropoffBeacon = this.createBeacon(0x10b981, 4.2, 18);
    this.dropoffBeacon.visible = false;
    this.scene.add(this.dropoffBeacon);

    // Dust particle pool
    const pGeo = new THREE.BoxGeometry(0.28, 0.28, 0.28);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xd4a373, transparent: true, opacity: 0.68 });
    for (let i = 0; i < 24; i++) {
      const m = new THREE.Mesh(pGeo, pMat);
      m.visible = false;
      this.scene.add(m);
      this.dustPool.push({ mesh: m, vel: new THREE.Vector3(), life: 0, maxLife: 0.5 });
    }

    window.addEventListener('resize', this.handleResize);
    window.addEventListener('keydown', this.handleKeyDown, { passive: false });
    window.addEventListener('keyup', this.handleKeyUp);

    this.audio.setConfig(
      this.save.settings.audioEnabled,
      this.save.settings.audioVolume,
      this.save.settings.ambientVolume,
    );

    // Boot real GLB assets asynchronously while showing live atmospheric sky
    void this.initWorldWithAssets(maxAniso);

    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  private async initWorldWithAssets(maxAniso: number): Promise<void> {
    this.callbacks.onLoadProgress?.(5, false);
    await this.assets.preloadAll((pct) => {
      if (!this.disposed) this.callbacks.onLoadProgress?.(pct, false);
    });
    if (this.disposed) return;

    this.world = buildKanoWorld(this.textures, this.assets, maxAniso);
    this.scene.add(this.world.group);

    this.mountPlayerVehicle();
    this.applyGraphicsPreset(this.save.settings.graphics);
    const isLow = this.save.settings.graphics === 'LOW';
    this.spawnTraffic(isLow ? 28 : 44);
    this.spawnPedestrians(isLow ? 30 : 48);
    this.ensurePickups(14);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    this.assetsReady = true;
    this.updateDayNight(0, 0);
    this.callbacks.onLoadProgress?.(100, true);
    this.emitHud();
  }

  /**
   * Computes exact drivable elevation at (x, z) including the real 3D Zoo Road flyover ramps & deck.
   * After rotation.y = PI/2, the 92m flyover runs along Z ∈ [74..166], width X ∈ [-5.4..+5.4].
   * Uses downward raycasting onto the isolated deck mesh (`Flyover_01`) with a smooth analytical
   * fallback so the Keke climbs up AND descends smoothly with ZERO sinking, cliff, or burying!
   */
  private getSurfaceElevation(x: number, z: number, currentY: number): number {
    const baseRoad = 0.02;
    const dz = Math.abs(z - 120);
    if (Math.abs(x) > 5.8 || dz > 49) return baseRoad;

    // Smooth analytical ramp profile matching the scaled Flyover_01 deck (0.02m at ends -> 2.83m peak)
    const u = Math.max(0, Math.min(1, 1 - dz / 46));
    const smoothCurveY = baseRoad + 2.82 * (u * u * (3 - 2 * u));

    if (!this.world || this.world.flyoverObjects.length === 0) {
      return smoothCurveY;
    }

    _rayOrigin.set(x, Math.max(currentY, smoothCurveY) + 4.8, z);
    this.roadRaycaster.set(_rayOrigin, _rayDown);
    this.roadRaycaster.near = 0.1;
    this.roadRaycaster.far = 18;
    const hits = this.roadRaycaster.intersectObjects(this.world.flyoverObjects, true);
    if (hits.length > 0) {
      const hitY = hits[0].point.y;
      if (hitY >= -0.2 && hitY <= 5.5) {
        return Math.max(baseRoad, hitY + 0.06, smoothCurveY * 0.88);
      }
    }
    return smoothCurveY;
  }

  /**
   * Returns a cached shared Shirt/Pants material so 100+ drivers, passengers & walkers reuse
   * just ~10 GPU shader materials — huge FPS boost on low-end Android phones!
   */
  private getSharedAttireMaterial(base: THREE.MeshStandardMaterial, colorHex: number, key: string): THREE.MeshStandardMaterial {
    const cacheKey = `${key}_${colorHex.toString(16)}`;
    const existing = this.driverMatCache.get(cacheKey);
    if (existing) return existing;
    const cloned = base.clone();
    cloned.color.setHex(colorHex);
    cloned.roughness = Math.max(0.6, cloned.roughness);
    this.driverMatCache.set(cacheKey, cloned);
    return cloned;
  }

  /**
   * Builds a crisp camera-facing 3D roadside signboard sprite (PICKUP / DROP-OFF + location + fare).
   */
  private createRoadSignSprite(
    badge: string,
    title: string,
    sub: string,
    accentHex: string,
    bgHex = '#140e0a',
  ): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 320;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = bgHex;
      ctx.beginPath();
      ctx.roundRect(8, 8, 304, 112, 20);
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = accentHex;
      ctx.stroke();

      ctx.fillStyle = accentHex;
      ctx.beginPath();
      ctx.roundRect(22, 20, 128, 30, 8);
      ctx.fill();
      ctx.fillStyle = '#120d0a';
      ctx.font = '900 20px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badge, 86, 36);

      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 26px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(title.slice(0, 18), 22, 74);

      ctx.fillStyle = '#fde68a';
      ctx.font = '700 21px system-ui, -apple-system, sans-serif';
      ctx.fillText(sub.slice(0, 22), 22, 102);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(4.6, 1.84, 1);
    return sprite;
  }

  /**
   * Clones the user's REAL rigged GLB character (`man-in-suit.glb`) and poses it in the authentic
   * `HumanArmature|Man_Sitting` skeletal posture using cached shared Shirt/Pants materials.
   */
  private createRealSeatedDriver(
    scale: number,
    shirtHex: number,
    pantsHex: number,
  ): THREE.Group | null {
    const cloned = this.assets.clone('man-suit');
    if (!cloned) return null;

    const g = cloned.group;
    g.scale.setScalar(scale);

    g.traverse((obj) => {
      if (!(obj as THREE.Mesh).isMesh) return;
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const nextMats = mats.map((m) => {
        if (!m || !(m as THREE.MeshStandardMaterial).isMeshStandardMaterial) return m;
        const std = m as THREE.MeshStandardMaterial;
        if (/shirt/i.test(std.name)) return this.getSharedAttireMaterial(std, shirtHex, 'shirt');
        if (/pants/i.test(std.name)) return this.getSharedAttireMaterial(std, pantsHex, 'pants');
        return std;
      });
      mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0];
    });

    const sitClip =
      cloned.animations.find((c) => /sitting/i.test(c.name)) || cloned.animations[0];
    if (sitClip) {
      const mixer = new THREE.AnimationMixer(g);
      const act = mixer.clipAction(sitClip);
      act.play();
      mixer.update(0.25);
    }
    return g;
  }

  private getActiveVehicleSpec() {
    return VEHICLES.find((v) => v.id === this.save.activeVehicleId) || VEHICLES[0];
  }

  private getActivePaint() {
    return PAINT_FINISHES.find((p) => p.id === this.save.activePaintId) || PAINT_FINISHES[0];
  }

  private getKekeGlbKey(vehicleId: string): string {
    if (vehicleId === 'keke-express') return 'keke-5';
    if (vehicleId === 'keke-executive') return 'keke-3';
    return 'keke-4';
  }

  private mountPlayerVehicle(): void {
    const prevPos = this.keke ? this.keke.root.position.clone() : new THREE.Vector3(this.px, this.py, this.pz);
    const prevRot = this.keke ? this.keke.root.rotation.y : this.heading;
    const hadPax = Boolean(this.keke?.passengerMesh?.visible);

    if (this.keke) {
      this.scene.remove(this.keke.root);
      this.keke.dispose();
    }

    const spec = this.getActiveVehicleSpec();
    const paint = this.getActivePaint();
    const glbKey = this.getKekeGlbKey(spec.id);
    const cloned = this.assets.clone(glbKey);

    if (cloned) {
      const root = new THREE.Group();
      const bodyGroup = new THREE.Group();
      root.add(bodyGroup);

      // Soft contact shadow directly underneath real GLB keke
      const shadowPlane = new THREE.Mesh(
        new THREE.PlaneGeometry(2.6, 3.6),
        new THREE.MeshBasicMaterial({
          map: this.textures.contactShadow,
          transparent: true,
          depthWrite: false,
          opacity: 0.72,
        }),
      );
      shadowPlane.rotation.x = -Math.PI / 2;
      shadowPlane.position.y = 0.03;
      root.add(shadowPlane);

      applyKekePaintToGlb(cloned.group, paint.bodyHex, paint.canopyHex);
      bodyGroup.add(cloned.group);

      // REAL GLB seated driver inside the player's Keke!
      const playerDriver = this.createRealSeatedDriver(0.84, 0x1d4ed8, 0x1f2937);
      if (playerDriver) {
        playerDriver.position.set(0, 0.24, 0.32);
        bodyGroup.add(playerDriver);
      }

      // REAL GLB seated passenger in the back seat (visible whenever carrying a fare!)
      const paxMesh = this.createRealSeatedDriver(0.82, 0xe11d48, 0x334155) || new THREE.Group();
      paxMesh.position.set(0.24, 0.26, -0.58);
      paxMesh.visible = hadPax;
      bodyGroup.add(paxMesh);

      let headlightSpot: THREE.SpotLight | null = null;
      if (!this.isSoftwareGl) {
        headlightSpot = new THREE.SpotLight(0xfff1cc, 0, 28, Math.PI / 4.8, 0.45, 1.5);
        headlightSpot.position.set(0, 1.0, 1.55);
        headlightSpot.target.position.set(0, 0.1, 16);
        bodyGroup.add(headlightSpot);
        bodyGroup.add(headlightSpot.target);
      }

      root.position.copy(prevPos);
      root.rotation.y = prevRot;
      this.scene.add(root);

      this.keke = {
        root,
        bodyGroup,
        headlightSpot,
        passengerMesh: paxMesh,
        dispose: () => {
          shadowPlane.geometry.dispose();
          (shadowPlane.material as THREE.Material).dispose();
        },
      };
      return;
    }

    // Fallback to sculpted procedural Keke if GLB wasn't available
    const proc = buildPlayerKeke(spec, paint, this.textures, !this.isSoftwareGl);
    proc.root.position.copy(prevPos);
    proc.root.rotation.y = prevRot;
    proc.passengerMesh.visible = hadPax;
    this.scene.add(proc.root);
    this.keke = proc;
  }

  private createBeacon(colorHex: number, radius: number, height: number): THREE.Group {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(radius - 0.55, radius, 28),
      new THREE.MeshBasicMaterial({ color: colorHex, side: THREE.DoubleSide, transparent: true, opacity: 0.92 }),
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.09;
    g.add(ring);

    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.25, radius * 0.4, height, 14, 1, true),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      }),
    );
    beam.position.y = height * 0.5;
    g.add(beam);
    return g;
  }

  public syncSave(newSave: CareerSave): void {
    const prevVeh = this.save.activeVehicleId;
    const prevPaint = this.save.activePaintId;
    const prevGfx = this.save.settings.graphics;
    this.save = newSave;

    this.audio.setConfig(
      newSave.settings.audioEnabled,
      newSave.settings.audioVolume,
      newSave.settings.ambientVolume,
    );

    if (prevGfx !== newSave.settings.graphics) {
      this.applyGraphicsPreset(newSave.settings.graphics);
    }

    if (this.assetsReady && (prevVeh !== newSave.activeVehicleId || prevPaint !== newSave.activePaintId)) {
      this.mountPlayerVehicle();
    }
  }

  public applyGraphicsPreset(preset: GraphicsPreset): void {
    const dprCap = this.isSoftwareGl
      ? 1
      : preset === 'LOW'
        ? 1.0
        : preset === 'MEDIUM'
          ? Math.min(window.devicePixelRatio, 1.25)
          : preset === 'HIGH'
            ? Math.min(window.devicePixelRatio, 1.65)
            : Math.min(window.devicePixelRatio, 2.0);
    this.renderer.setPixelRatio(dprCap);
    this.composer?.setPixelRatio(dprCap);

    const shadowsOn = !this.isSoftwareGl && preset !== 'LOW';
    this.renderer.shadowMap.enabled = shadowsOn;
    this.sunLight.castShadow = shadowsOn;

    const shadowRes = preset === 'ULTRA' ? 2048 : preset === 'HIGH' ? 1536 : 1024;
    if (this.sunLight.shadow.mapSize.x !== shadowRes) {
      this.sunLight.shadow.mapSize.set(shadowRes, shadowRes);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    }

    if (this.bloomPass) {
      this.bloomPass.enabled = preset === 'HIGH' || preset === 'ULTRA';
      this.bloomPass.strength = preset === 'ULTRA' ? 0.3 : 0.2;
    }

    this.cullTrafficDist = preset === 'LOW' ? 165 : preset === 'MEDIUM' ? 210 : 265;
    this.cullPedDist = preset === 'LOW' ? 105 : preset === 'MEDIUM' ? 135 : 175;
    this.animPedDist = preset === 'LOW' ? 58 : preset === 'MEDIUM' ? 78 : 105;

    this.fog.density = preset === 'LOW' ? 0.0068 : preset === 'MEDIUM' ? 0.0052 : 0.0038;
    this.camera.far = preset === 'LOW' ? 290 : preset === 'MEDIUM' ? 420 : 620;
    this.camera.updateProjectionMatrix();
  }

  public setScreen(screen: GameScreen): void {
    this.screen = screen;
    if (screen === 'PLAYING') {
      this.audio.unlock();
    }
    this.emitHud();
  }

  public startRoute(routeId: string): void {
    const route = KANO_ROUTES.find((r) => r.id === routeId) || KANO_ROUTES[0];
    this.activeRouteId = route.id;
    this.routeFareMultiplier = route.fareMultiplier;
    this.routeLabel = route.name;
    this.px = route.spawnX;
    this.pz = route.spawnZ;
    this.py = this.getSurfaceElevation(this.px, this.pz, 0.02);
    this.slopePitch = 0;
    this.heading = route.spawnHeading;
    this.speed = 0;
    this.lateralVel = 0;
    this.steerAngle = 0;
    this.activeJob = null;
    this.dropoffBeacon.visible = false;
    if (this.keke?.passengerMesh) this.keke.passengerMesh.visible = false;

    if (route.recommendedTime !== this.save.settings.timeOfDayMode) {
      this.callbacks.onSaveMutate((prev) => ({
        ...prev,
        settings: { ...prev.settings, timeOfDayMode: route.recommendedTime },
      }));
    }

    // Refresh waiting pickups near the new route hub
    for (const w of this.waitingPickups) {
      this.scene.remove(w.marker);
      this.scene.remove(w.group);
    }
    this.waitingPickups = [];
    this.ensurePickups(14);
    this.audio.unlock();
    this.screen = 'PLAYING';
    trackEvent('route_started', { routeId: route.id, multiplier: route.fareMultiplier });
    this.pushNotification(
      route.name,
      `${route.fareMultiplier.toFixed(2)}x fares · ${route.hausaSubtitle}`,
      'positive',
    );
    this.emitHud();
  }

  public setTouchInput(partial: Partial<typeof this.touchInput>): void {
    this.touchInput = { ...this.touchInput, ...partial };
  }

  public honk(): void {
    this.audio.unlock();
    this.audio.playHorn();
    this.pushNotification('Beep Beep!', 'Alerting nearby traffic & pedestrians.', 'info');
  }

  public interactStation(): void {
    if (!this.nearStation) return;
    if (this.nearStation === 'FUEL') {
      const missing = Math.max(0, 100 - this.save.fuel);
      if (missing < 2) {
        this.pushNotification('Tank Full', 'No fuel needed right now.', 'info');
        return;
      }
      const rate = this.save.fuelPricePerPct || 6;
      const cost = Math.max(50, Math.round(missing * rate));
      if (this.save.cash < cost) {
        this.pushNotification('Insufficient Cash', `Need ₦${cost} to refuel (₦${rate}/%).`, 'warning');
        return;
      }
      this.callbacks.onSaveMutate((prev) => ({
        ...prev,
        cash: prev.cash - cost,
        fuel: 100,
        todayExpenses: { ...prev.todayExpenses, fuel: prev.todayExpenses.fuel + cost },
      }));
      this.audio.playPickup();
      this.pushNotification('Refueled!', `Paid ₦${cost} · Tank at 100%.`, 'positive');
    } else if (this.nearStation === 'REPAIR') {
      const missing = Math.max(0, 100 - this.save.health);
      if (missing < 2) {
        this.pushNotification('Keke Solid', 'No repairs needed right now.', 'info');
        return;
      }
      const cost = Math.max(80, Math.round(missing * 9));
      if (this.save.cash < cost) {
        this.pushNotification('Insufficient Cash', `Need ₦${cost} for repairs.`, 'warning');
        return;
      }
      this.callbacks.onSaveMutate((prev) => ({
        ...prev,
        cash: prev.cash - cost,
        health: 100,
        todayExpenses: { ...prev.todayExpenses, repairs: prev.todayExpenses.repairs + cost },
      }));
      this.audio.playPickup();
      this.pushNotification('Repaired!', `Paid ₦${cost} · Body restored to 100%.`, 'positive');
    }
  }

  public triggerRandomScenario(): void {
    if (this.pendingScenario) return;
    const pool = KANO_LIFE_SCENARIOS.filter((s) => s.id !== this.lastScenarioId);
    const chosen = pool[Math.floor(Math.random() * pool.length)] || KANO_LIFE_SCENARIOS[0];
    this.lastScenarioId = chosen.id;
    this.pendingScenario = chosen;
    this.speed *= 0.2;
    this.audio.playPickup();
    this.emitHud();
  }

  public resolveScenarioChoice(choice: ScenarioChoice): void {
    if (!this.pendingScenario) return;
    const ef = choice.effect;
    this.pendingScenario = null;
    this.scenarioTimer = 42 + Math.random() * 18;

    this.callbacks.onSaveMutate((prev) => {
      let cash = prev.cash + (ef.cash ?? 0);
      let newXp = prev.xp + (ef.xp ?? 0);
      let newLevel = prev.level;
      while (newXp >= xpRequiredForLevel(newLevel)) {
        newXp -= xpRequiredForLevel(newLevel);
        newLevel++;
      }

      const nextExpenses = { ...prev.todayExpenses };
      if (ef.expenseKey && ef.cash && ef.cash < 0) {
        nextExpenses[ef.expenseKey] += Math.abs(ef.cash);
      }

      let adashiBalance = prev.adashiBalance;
      let adashiDaysPaid = prev.adashiDaysPaid;
      if (ef.payAdashi) {
        adashiBalance += DAILY_OBLIGATIONS.adashiContribution;
        adashiDaysPaid += 1;
        if (adashiDaysPaid >= DAILY_OBLIGATIONS.adashiTargetDays) {
          cash += adashiBalance + DAILY_OBLIGATIONS.adashiBonus;
          adashiBalance = 0;
          adashiDaysPaid = 0;
        }
      }

      return {
        ...prev,
        cash: Math.max(0, cash),
        totalEarnings: (ef.cash ?? 0) > 0 ? prev.totalEarnings + (ef.cash ?? 0) : prev.totalEarnings,
        dailyEarnings: (ef.cash ?? 0) > 0 ? prev.dailyEarnings + (ef.cash ?? 0) : prev.dailyEarnings,
        energy: THREE.MathUtils.clamp(prev.energy + (ef.energy ?? 0), 0, 100),
        mood: THREE.MathUtils.clamp(prev.mood + (ef.mood ?? 0), 0, 100),
        communityRespect: THREE.MathUtils.clamp(prev.communityRespect + (ef.respect ?? 0), 0, 100),
        fuel: THREE.MathUtils.clamp(prev.fuel + (ef.fuel ?? 0), 0, 100),
        health: THREE.MathUtils.clamp(prev.health + (ef.health ?? 0), 15, 100),
        xp: newXp,
        level: newLevel,
        hasPermit: ef.grantPermit ? true : prev.hasPermit,
        adashiBalance,
        adashiDaysPaid,
        todayExpenses: nextExpenses,
      };
    });

    this.pushNotification('Outcome', choice.outcomeText, (ef.cash ?? 0) < 0 && !ef.payAdashi ? 'warning' : 'positive');
    this.emitHud();
  }

  public startNewMorning(): void {
    this.timeOfDay = 0.28; // crisp 06:45 Kano morning
    this.scenarioTimer = 32;
    this.lowEnergyWarned = false;
    this.updateDayNight(0, performance.now() * 0.001);
    this.emitHud();
  }

  public cancelJob(): void {
    if (!this.activeJob) return;
    this.activeJob = null;
    if (this.streetChatter?.kind === 'GIST') this.streetChatter = null;
    this.dropoffBeacon.visible = false;
    if (this.keke?.passengerMesh) this.keke.passengerMesh.visible = false;
    this.pushNotification('Fare Cancelled', 'Find another passenger waving on the sidewalk.', 'warning');
    this.emitHud();
  }

  public toggleRadio(): void {
    this.audio.unlock();
    this.audio.toggleRadio();
    const st = this.audio.getRadioState();
    this.setStreetChatter(
      'NEWS',
      `${st.station.name} ${st.station.frequency}`,
      st.enabled ? st.station.bulletins[this.bulletinIndex % st.station.bulletins.length] : 'Radio muted — tap to tune back in.',
      3.4,
    );
    this.emitHud();
  }

  public nextRadioStation(): void {
    this.audio.unlock();
    this.audio.nextRadioStation();
    this.bulletinIndex = 0;
    this.bulletinTimer = 0;
    const st = this.audio.getRadioState();
    this.setStreetChatter(
      'NEWS',
      `${st.station.name} ${st.station.frequency}`,
      st.station.bulletins[0],
      4.8,
    );
    this.emitHud();
  }

  private setStreetChatter(
    kind: 'HOLLER' | 'GIST' | 'NEWS',
    speaker: string,
    line: string,
    duration = 5.4,
  ): void {
    this.streetChatter = {
      id: this.nextChatterId++,
      kind,
      speaker,
      line,
    };
    this.chatterTimer = duration;
  }

  public cycleCamera(): CameraMode {
    const order: CameraMode[] = ['CHASE', 'CLOSE', 'HIGH', 'COCKPIT'];
    const idx = order.indexOf(this.save.settings.cameraMode);
    const next = order[(idx + 1) % order.length];
    this.callbacks.onSaveMutate((prev) => ({
      ...prev,
      settings: { ...prev.settings, cameraMode: next },
    }));
    return next;
  }

  private pushNotification(title: string, detail: string, tone: HudNotification['tone']): void {
    this.notification = { id: this.nextNotifId++, title, detail, tone };
    this.notifTimer = 3.2;
  }

  private spawnTraffic(count: number): void {
    const poolKeys = [
      'keke-4', 'keke-5', 'keke-3', 'keke-4',
      'okada', 'okada',
      'car-1190', 'suv-1402', 'bmw', 'kia', 'karota',
      'city_bus', 'truck-box', 'ambulance',
    ];
    const riderShirts = [0x1d4ed8, 0x059669, 0xea580c, 0x7c3aed, 0xf8fafc, 0xca8a04];
    const riderHelmets = [0xf59e0b, 0x111827, 0xdc2626, 0x0ea5e9];
    const maxPos = WORLD_HALF_SIZE - 30;

    for (let i = 0; i < count; i++) {
      const axis: 'x' | 'z' = i % 2 === 0 ? 'z' : 'x';
      const dir: 1 | -1 = Math.random() > 0.5 ? 1 : -1;
      // Keep the first 22 vehicles concentrated on central avenues right around player start!
      const roadPool = i < 22 ? [-120, -60, 0, 60, 120] : ROAD_CENTERS;
      const roadC = roadPool[i % roadPool.length];
      const laneOffset = axis === 'z' ? (dir === 1 ? -3.2 : 3.2) : (dir === 1 ? 3.2 : -3.2);
      const laneCoord = roadC + laneOffset;
      const pos = i < 22 ? (Math.random() * 2 - 1) * 145 : (Math.random() * 2 - 1) * maxPos;
      const key = poolKeys[i % poolKeys.length];

      const cloned = this.assets.clone(key);
      let mesh: THREE.Group;
      let halfLen = 2.0;

      if (cloned) {
        mesh = cloned.group;
        const shirt = riderShirts[i % riderShirts.length];
        const pants = [0x1f2937, 0x334155, 0x3f3f46, 0x1e3a8a][i % 4];

        // Mount REAL GLB seated driver AND PASSENGERS on EVERY traffic vehicle!
        const paxShirt = riderShirts[(i + 2) % riderShirts.length];
        const paxShirt2 = riderShirts[(i + 4) % riderShirts.length];
        if (key === 'okada') {
          const rider = this.createRealSeatedDriver(0.9, shirt, pants);
          if (rider) {
            rider.position.set(0, 0.28, -0.14);
            mesh.add(rider);
          }
        } else if (key.startsWith('keke')) {
          const driver = this.createRealSeatedDriver(0.84, shirt, pants);
          if (driver) {
            driver.position.set(0, 0.24, 0.32);
            mesh.add(driver);
          }
          // Back-seat passengers inside traffic Kekes!
          const pax1 = this.createRealSeatedDriver(0.8, paxShirt, 0x334155);
          if (pax1) {
            pax1.position.set(0.24, 0.25, -0.58);
            mesh.add(pax1);
          }
          if (i % 2 === 0) {
            const pax2 = this.createRealSeatedDriver(0.78, paxShirt2, 0x1e3a8a);
            if (pax2) {
              pax2.position.set(-0.24, 0.25, -0.58);
              mesh.add(pax2);
            }
          }
        } else if (key === 'city_bus') {
          const driver = this.createRealSeatedDriver(0.88, 0x1e3a8a, 0x111827);
          if (driver) {
            driver.position.set(0.45, 0.55, cloned.size.z * 0.36);
            mesh.add(driver);
          }
          // Window-seat passengers inside Kano city bus!
          [
            [0.65, 0.58, 1.4, paxShirt],
            [-0.65, 0.58, 0.6, paxShirt2],
            [0.65, 0.58, -1.0, shirt],
            [-0.65, 0.58, -2.1, paxShirt],
          ].forEach(([px, py, pz, col]) => {
            const p = this.createRealSeatedDriver(0.82, col, 0x1f2937);
            if (p) {
              p.position.set(px, py, pz);
              mesh.add(p);
            }
          });
        } else if (key === 'truck-box') {
          const driver = this.createRealSeatedDriver(0.86, 0x0f766e, 0x1f2937);
          if (driver) {
            driver.position.set(0.38, 0.58, cloned.size.z * 0.3);
            mesh.add(driver);
          }
        } else {
          // Cars, SUVs, KAROTA patrol, Ambulance — visible driver + front passenger inside cabin
          const driver = this.createRealSeatedDriver(0.76, shirt, pants);
          if (driver) {
            driver.position.set(0.34, 0.16, 0.18);
            mesh.add(driver);
          }
          if (i % 3 !== 0) {
            const pax = this.createRealSeatedDriver(0.75, paxShirt, 0x1f2937);
            if (pax) {
              pax.position.set(-0.34, 0.16, 0.18);
              mesh.add(pax);
            }
          }
        }

        // Subtle contact shadow underneath real vehicles
        const sh = new THREE.Mesh(
          new THREE.PlaneGeometry(cloned.size.x * 1.18, cloned.size.z * 1.12),
          new THREE.MeshBasicMaterial({
            map: this.textures.contactShadow,
            transparent: true,
            depthWrite: false,
            opacity: 0.65,
          }),
        );
        sh.rotation.x = -Math.PI / 2;
        sh.position.y = 0.03;
        mesh.add(sh);
        halfLen = Math.max(1.2, cloned.size.z * 0.45);
      } else {
        mesh = buildTrafficVehicle(key === 'city_bus' ? 'bus' : key.startsWith('keke') ? 'keke' : 'sedan', 0xeab308, this.textures);
      }

      this.scene.add(mesh);

      const agent: TrafficAgent = {
        mesh,
        axis,
        dir,
        laneCoord,
        pos,
        baseSpeed: key === 'city_bus' || key === 'truck-box' ? 6.2 + Math.random() * 2.2 : key === 'okada' ? 9.5 + Math.random() * 3.0 : 7.8 + Math.random() * 3.4,
        speed: 8,
        halfLen,
      };
      this.positionTraffic(agent);
      this.traffic.push(agent);
    }
  }

  private positionTraffic(t: TrafficAgent): void {
    const tx = t.axis === 'z' ? t.laneCoord : t.pos;
    const tz = t.axis === 'z' ? t.pos : t.laneCoord;
    const ty = this.getSurfaceElevation(tx, tz, t.mesh.position.y);
    t.mesh.position.set(tx, ty, tz);
    if (t.axis === 'z') {
      t.mesh.rotation.y = t.dir === 1 ? 0 : Math.PI;
    } else {
      t.mesh.rotation.y = t.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
    }
  }

  private spawnPedestrians(count: number): void {
    // 100% USER'S REAL GLB ASSET (`man-in-suit.glb` with authentic `HumanArmature|Man_Walk`
    // and `HumanArmature|Man_Run` skeletal animations) — varied Shirt & Pants colors for a
    // lively authentic Kano crowd! Zero primitive box people!
    const attireColors = [
      { shirt: 0x1d4ed8, pants: 0x1f2937 },
      { shirt: 0x0f766e, pants: 0x334155 },
      { shirt: 0x9a3412, pants: 0x1c1917 },
      { shirt: 0x6d28d9, pants: 0x1e293b },
      { shirt: 0xeab308, pants: 0x1f2937 },
      { shirt: 0xbe123c, pants: 0x1e293b },
      { shirt: 0xf5f0e6, pants: 0x065f46 },
    ];
    for (let i = 0; i < count; i++) {
      const cloned = this.assets.clone('man-suit');
      if (!cloned) continue;

      const palette = attireColors[i % attireColors.length];
      cloned.group.traverse((obj) => {
        if (!(obj as THREE.Mesh).isMesh) return;
        const mesh = obj as THREE.Mesh;
        mesh.castShadow = false;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        const nextMats = mats.map((m) => {
          if (!m || !(m as THREE.MeshStandardMaterial).isMeshStandardMaterial) return m;
          const std = m as THREE.MeshStandardMaterial;
          if (/shirt/i.test(std.name)) return this.getSharedAttireMaterial(std, palette.shirt, 'shirt');
          if (/pants/i.test(std.name)) return this.getSharedAttireMaterial(std, palette.pants, 'pants');
          return std;
        });
        mesh.material = Array.isArray(mesh.material) ? nextMats : nextMats[0];
      });

      const axis: 'x' | 'z' = i % 2 === 0 ? 'z' : 'x';
      const dir: 1 | -1 = Math.random() > 0.5 ? 1 : -1;
      const roadPool = i < 28 ? [-120, -60, 0, 60, 120] : ROAD_CENTERS;
      const roadC = roadPool[Math.floor(Math.random() * roadPool.length)];
      const sideOffset = (Math.random() > 0.5 ? 1 : -1) * 7.8;
      const speed = 1.4 + Math.random() * 0.9;

      let mixer: THREE.AnimationMixer | undefined;
      if (cloned.animations.length > 0) {
        mixer = new THREE.AnimationMixer(cloned.group);
        const isJogger = i % 7 === 0;
        const walkClip =
          (isJogger
            ? cloned.animations.find((c) => /man_run|run/i.test(c.name))
            : cloned.animations.find((c) => /man_walk|walk/i.test(c.name))) ||
          cloned.animations[0];
        const action = mixer.clipAction(walkClip);
        action.timeScale = speed * 0.72;
        action.play();
      }

      this.scene.add(cloned.group);
      this.peds.push({
        group: cloned.group,
        axis,
        dir,
        fixedCoord: roadC + sideOffset,
        pos: (Math.random() * 2 - 1) * (i < 28 ? 140 : 280),
        speed,
        phase: Math.random() * Math.PI * 2,
        mixer,
        bobOffset: 0.17,
      });
    }
  }

  private ensurePickups(targetCount: number): void {
    const points = this.world?.pickupPoints || [];
    if (points.length < 2) return;
    // 100% REAL GLB passenger models from user assets!
    const standingRealGlbs = ['man-suit', 'hausa-flagging', 'hijab-woman', 'hijab-woman-2', 'keke-female', 'muslim-girl'];
    let guard = 0;

    // Sort candidate points biased near the player so streets around the player always have active fares
    const nearbySorted = [...points].sort(
      (a, b) => Math.hypot(a.x - this.px, a.z - this.pz) - Math.hypot(b.x - this.px, b.z - this.pz),
    );
    const nearPool = nearbySorted.slice(0, Math.min(28, nearbySorted.length));

    while (this.waitingPickups.length < targetCount && guard < 80) {
      guard++;
      const wantNear = this.waitingPickups.length < 6;
      const pool = wantNear ? nearPool : points;
      const origin = pool[Math.floor(Math.random() * pool.length)];
      if (this.waitingPickups.some((w) => Math.hypot(w.job.originX - origin.x, w.job.originZ - origin.z) < 26)) {
        continue;
      }

      let dest = points[Math.floor(Math.random() * points.length)];
      let dist = Math.hypot(dest.x - origin.x, dest.z - origin.z);
      let tries = 0;
      while ((dist < 70 || dist > 290) && tries < 24) {
        dest = points[Math.floor(Math.random() * points.length)];
        dist = Math.hypot(dest.x - origin.x, dest.z - origin.z);
        tries++;
      }

      const baseFare = Math.round((350 + dist * 4.5) / 50) * 50;
      const timeLimit = Math.round(30 + dist * 0.34);

      const marker = this.createBeacon(0xf59e0b, 3.0, 12);
      const sign = this.createRoadSignSprite('PICKUP', origin.label, `To ${dest.label} · ₦${baseFare}`, '#f59e0b');
      sign.position.set(0, 4.3, 0);
      marker.add(sign);
      marker.position.set(origin.x, 0, origin.z);
      this.scene.add(marker);

      const pickKey = standingRealGlbs[guard % standingRealGlbs.length];
      const cloned = this.assets.clone(pickKey) || this.assets.clone('man-suit');
      if (!cloned) {
        this.scene.remove(marker);
        continue;
      }

      const pGroup = cloned.group;
      let mixer: THREE.AnimationMixer | undefined;
      if (cloned.animations.length > 0) {
        mixer = new THREE.AnimationMixer(pGroup);
        const wave =
          cloned.animations.find((c) => /clap|wave|idle/i.test(c.name)) || cloned.animations[0];
        mixer.clipAction(wave).play();
      }
      const rightArm: THREE.Mesh | undefined = undefined;

      pGroup.position.set(origin.x, 0.14, origin.z);
      this.scene.add(pGroup);

      this.waitingPickups.push({
        job: {
          id: this.nextJobId++,
          passengerName: PASSENGER_NAMES[Math.floor(Math.random() * PASSENGER_NAMES.length)],
          originName: origin.label,
          destinationName: dest.label,
          originX: origin.x,
          originZ: origin.z,
          destX: dest.x,
          destZ: dest.z,
          distance: Math.round(dist),
          baseFare,
          timeLimit,
          timeRemaining: timeLimit,
          patience: 100,
          rideQuality: 100,
          state: 'WAITING',
          shirtColor: 0xe11d48,
        },
        marker,
        group: pGroup,
        mixer,
        rightArm,
      });
    }
  }

  private emitDust(x: number, y: number, z: number, count = 2): void {
    let spawned = 0;
    for (const p of this.dustPool) {
      if (p.life <= 0) {
        p.mesh.position.set(x + (Math.random() - 0.5) * 0.4, y, z + (Math.random() - 0.5) * 0.4);
        p.vel.set((Math.random() - 0.5) * 2.8, 1.2 + Math.random() * 1.6, (Math.random() - 0.5) * 2.8);
        p.life = 0.45 + Math.random() * 0.2;
        p.maxLife = p.life;
        p.mesh.scale.setScalar(0.6 + Math.random() * 0.6);
        p.mesh.visible = true;
        spawned++;
        if (spawned >= count) break;
      }
    }
  }

  private updateDayNight(dt: number, elapsed: number): void {
    const mode: TimeOfDayMode = this.save.settings.timeOfDayMode;
    if (mode === 'CYCLE') {
      if (this.screen === 'PLAYING') {
        this.timeOfDay = (this.timeOfDay + dt * 0.004) % 1;
      }
    } else if (mode === 'DAWN') {
      this.timeOfDay = 0.22;
    } else if (mode === 'DAY') {
      this.timeOfDay = 0.42;
    } else if (mode === 'SUNSET') {
      this.timeOfDay = 0.72;
    } else {
      this.timeOfDay = 0.94;
    }

    const angle = this.timeOfDay * Math.PI * 2 - Math.PI / 2;
    const elev = Math.sin(angle);
    const cosA = Math.cos(angle);

    _sunDir.set(cosA * 0.85, Math.max(-0.2, elev), 0.42).normalize();
    this.sky.mesh.position.set(this.px, 0, this.pz);
    this.sky.update(_sunDir, elev, elapsed);

    this.sunLight.position.set(this.px + cosA * 85, Math.max(14, elev * 95), this.pz + 46);
    this.sunLight.target.position.set(this.px, 0, this.pz);

    if (elev > 0.35) {
      _colA.set(0xd9e8f4);
      _colB.set(0xe9cfa4).lerp(_colA, Math.min(1, (elev - 0.35) / 0.5) * 0.35);
      this.sunLight.color.set(0xfff1d4);
      this.sunLight.intensity = 2.35 + (elev - 0.35) * 0.45;
      this.hemiLight.color.set(0xcbe5ff);
      this.hemiLight.groundColor.set(0xa47148);
      this.hemiLight.intensity = 0.92;
      this.scene.environmentIntensity = 0.85;
      this.renderer.toneMappingExposure = 1.08;
    } else if (elev > 0.0) {
      const t = elev / 0.35;
      _colB.set(0xe9945a).lerp(new THREE.Color(0xe9cfa4), t);
      this.sunLight.color.set(0xffb46e);
      this.sunLight.intensity = 1.0 + t * 1.3;
      this.hemiLight.color.set(0xf5b989);
      this.hemiLight.groundColor.set(0x6b3e26);
      this.hemiLight.intensity = 0.65;
      this.scene.environmentIntensity = 0.55 + t * 0.3;
      this.renderer.toneMappingExposure = 1.12;
    } else {
      _colB.set(0x101829);
      this.sunLight.color.set(0x8faadc);
      this.sunLight.intensity = 0.58;
      this.hemiLight.color.set(0x3b4d70);
      this.hemiLight.groundColor.set(0x1c1714);
      this.hemiLight.intensity = 0.52;
      this.scene.environmentIntensity = 0.25;
      this.renderer.toneMappingExposure = 1.22;
    }

    (this.scene.background as THREE.Color).copy(_colB);
    this.fog.color.copy(_colB);

    const isNight = elev < 0.08;
    if (this.world) {
      this.world.lampBulbMat.emissiveIntensity = isNight ? 2.8 : elev < 0.25 ? 1.0 : 0.12;
    }
    if (this.keke?.headlightMat) {
      this.keke.headlightMat.emissiveIntensity = isNight ? 3.2 : 0.55;
    }
    if (this.keke?.headlightSpot) {
      this.keke.headlightSpot.intensity = isNight ? 55 : 0;
    }
  }

  private getSunClock(): { label: string; phase: HudSnapshot['sunPhase'] } {
    const hoursFloat = (this.timeOfDay * 24) % 24;
    const h = Math.floor(hoursFloat);
    const m = Math.floor((hoursFloat - h) * 60);
    const label = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    const phase: HudSnapshot['sunPhase'] =
      hoursFloat >= 5 && hoursFloat < 8
        ? 'Dawn'
        : hoursFloat >= 8 && hoursFloat < 17
          ? 'Day'
          : hoursFloat >= 17 && hoursFloat < 19.5
            ? 'Sunset'
            : 'Night';
    return { label, phase };
  }

  private getSurgeMultiplier(): number {
    const hoursFloat = (this.timeOfDay * 24) % 24;
    if ((hoursFloat >= 7 && hoursFloat <= 9.5) || (hoursFloat >= 17 && hoursFloat <= 19.5)) {
      return 1.4;
    }
    return 1.0;
  }

  private updatePhysics(dt: number): void {
    if (!this.keke || !this.world || this.pendingScenario) return;
    const spec = this.getActiveVehicleSpec();
    const up = this.save.upgrades;
    const tiredFactor = this.save.energy <= 10 ? 0.72 : 1.0;
    const maxSpeed = spec.maxSpeed * (1 + up.engine * 0.09) * (this.save.fuel <= 0.1 ? 0.42 : 1) * tiredFactor;
    const accelPower = spec.accel * (1 + up.engine * 0.12);
    const brakingPower = spec.braking * (1 + up.tires * 0.08);
    const handling = spec.handling * (1 + up.tires * 0.08);
    const suspStiff = 1 + up.suspension * 0.22;

    const keyThrottle = this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0;
    const keyBrake = this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0;
    const keyLeft = this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0;
    const keyRight = this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0;
    const keyDrift = this.keys.has('Space');

    const throttle = Math.max(keyThrottle, this.touchInput.throttle);
    const brake = Math.max(keyBrake, this.touchInput.brake);
    const steerIn = keyLeft - keyRight + this.touchInput.steer;
    const drift = keyDrift || this.touchInput.drift;

    const onRoad = isPointOnRoad(this.px, this.pz);
    const drag = onRoad ? 1.05 : 2.15;

    if (throttle > 0) {
      const curveFactor = Math.max(0.28, 1 - (Math.abs(this.speed) / maxSpeed) * 0.72);
      this.speed += accelPower * throttle * curveFactor * dt;
    }
    if (brake > 0) {
      if (this.speed > 1.2) {
        this.speed -= brakingPower * brake * dt;
      } else {
        this.speed -= accelPower * 0.55 * brake * dt;
      }
    }
    if (drift && Math.abs(this.speed) > 4) {
      this.speed *= Math.max(0, 1 - 0.9 * dt);
    }
    if (throttle === 0 && brake === 0) {
      const sign = Math.sign(this.speed);
      this.speed = sign * Math.max(0, Math.abs(this.speed) - (drag + 2.8) * dt);
    } else if (!onRoad && Math.abs(this.speed) > maxSpeed * 0.76) {
      this.speed *= Math.max(0, 1 - 2.0 * dt);
    }
    this.speed = THREE.MathUtils.clamp(this.speed, -maxSpeed * 0.42, maxSpeed);

    const targetSteer = THREE.MathUtils.clamp(steerIn, -1, 1) * 0.58;
    this.steerAngle = THREE.MathUtils.damp(this.steerAngle, targetSteer, 11, dt);

    const speedTurnFactor = THREE.MathUtils.clamp(Math.abs(this.speed) / 5.5, 0, 1);
    const highSpeedStability = 1 - THREE.MathUtils.clamp((Math.abs(this.speed) - 10) / 38, 0, 0.35);
    const reverseSign = this.speed >= -0.2 ? 1 : -1;
    const angularVel = this.steerAngle * handling * speedTurnFactor * highSpeedStability * (drift ? 1.48 : 1.0) * reverseSign * 1.45;
    this.heading += angularVel * dt;

    const targetLat = drift ? -angularVel * Math.abs(this.speed) * 0.14 : 0;
    this.lateralVel = THREE.MathUtils.damp(this.lateralVel, targetLat, onRoad ? 6.5 : 3.5, dt);

    const fwdX = Math.sin(this.heading);
    const fwdZ = Math.cos(this.heading);
    const rightX = Math.cos(this.heading);
    const rightZ = -Math.sin(this.heading);

    const nextX = this.px + (fwdX * this.speed + rightX * this.lateralVel) * dt;
    const nextZ = this.pz + (fwdZ * this.speed + rightZ * this.lateralVel) * dt;

    const movedDist = Math.hypot(nextX - this.px, nextZ - this.pz);
    this.distAccumMeters += movedDist;
    if (drift && Math.abs(this.speed) > 6 && Math.abs(steerIn) > 0.1) {
      this.driftAccumMeters += movedDist;
      this.emitDust(this.px - fwdX * 1.0, 0.2, this.pz - fwdZ * 1.0, 1);
    } else if (!onRoad && Math.abs(this.speed) > 5 && Math.random() < 0.25) {
      this.emitDust(this.px - fwdX * 1.0, 0.2, this.pz - fwdZ * 1.0, 1);
    }

    // Seamless endless city wrap: no hard walls, no dead ends! Shift camera & sun by exact same delta.
    const wrapHalf = 360;
    const wrapSpan = wrapHalf * 2;
    let wrapDx = 0;
    let wrapDz = 0;
    let wx = nextX;
    let wz = nextZ;
    if (wx > wrapHalf) { wx -= wrapSpan; wrapDx = -wrapSpan; }
    else if (wx < -wrapHalf) { wx += wrapSpan; wrapDx = wrapSpan; }
    if (wz > wrapHalf) { wz -= wrapSpan; wrapDz = -wrapSpan; }
    else if (wz < -wrapHalf) { wz += wrapSpan; wrapDz = wrapSpan; }

    this.px = wx;
    this.pz = wz;
    if (wrapDx !== 0 || wrapDz !== 0) {
      this.camera.position.x += wrapDx;
      this.camera.position.z += wrapDz;
      this.sunLight.position.x += wrapDx;
      this.sunLight.position.z += wrapDz;
      this.sunLight.target.position.x += wrapDx;
      this.sunLight.target.position.z += wrapDz;
    }

    // Building & landmark collisions
    const r = 1.1;
    let collided = false;
    let impactSpeed = 0;
    for (const box of this.world.colliders) {
      const closestX = Math.max(box.minX, Math.min(this.px, box.maxX));
      const closestZ = Math.max(box.minZ, Math.min(this.pz, box.maxZ));
      const dx = this.px - closestX;
      const dz = this.pz - closestZ;
      const distSq = dx * dx + dz * dz;
      if (distSq < r * r) {
        const dist = Math.sqrt(distSq) || 0.001;
        this.px += (dx / dist) * (r - dist);
        this.pz += (dz / dist) * (r - dist);
        impactSpeed = Math.max(impactSpeed, Math.abs(this.speed));
        this.speed *= -0.32;
        collided = true;
      }
    }

    // Traffic collisions
    for (const t of this.traffic) {
      const tx = t.axis === 'z' ? t.laneCoord : t.pos;
      const tz = t.axis === 'z' ? t.pos : t.laneCoord;
      const dx = this.px - tx;
      const dz = this.pz - tz;
      const hitR = t.halfLen + 0.5;
      if (dx * dx + dz * dz < hitR * hitR) {
        const dist = Math.hypot(dx, dz) || 0.001;
        this.px += (dx / dist) * (hitR - dist) * 0.8;
        this.pz += (dz / dist) * (hitR - dist) * 0.8;
        impactSpeed = Math.max(impactSpeed, Math.abs(this.speed) * 0.85 + 3);
        this.speed *= -0.25;
        t.speed = Math.min(t.speed, 1.5);
        collided = true;
      }
    }

    if (this.collisionCooldown > 0) this.collisionCooldown -= dt;
    if (collided && impactSpeed > 3.2 && this.collisionCooldown <= 0) {
      this.collisionCooldown = 0.45;
      const dmg = Math.min(14, impactSpeed * 0.55) / (1 + up.suspension * 0.15);
      this.shakeTime = 0.25;
      this.shakeMag = Math.min(0.45, impactSpeed * 0.025);
      this.audio.playCollision(impactSpeed / 18);
      this.emitDust(this.px, 0.7, this.pz, 5);
      if (this.activeJob) {
        this.activeJob.rideQuality = Math.max(30, this.activeJob.rideQuality - dmg * 1.8);
      }
      this.callbacks.onSaveMutate((prev) => ({
        ...prev,
        health: Math.max(15, prev.health - dmg),
      }));
    }

    // Suspension pitch, slope climb pitch & roll + REAL FLYOVER SURFACE ELEVATION
    const targetGroundY = this.getSurfaceElevation(this.px, this.pz, this.py);
    const climbRate = targetGroundY > this.py ? 26 : 18;
    this.py = THREE.MathUtils.damp(this.py, targetGroundY, climbRate, dt);

    const aheadY = this.getSurfaceElevation(this.px + fwdX * 1.5, this.pz + fwdZ * 1.5, this.py);
    const backY = this.getSurfaceElevation(this.px - fwdX * 1.5, this.pz - fwdZ * 1.5, this.py);
    const targetSlopePitch = Math.atan2(backY - aheadY, 3.0);
    this.slopePitch = THREE.MathUtils.damp(this.slopePitch, THREE.MathUtils.clamp(targetSlopePitch, -0.35, 0.35), 12, dt);

    const targetPitch = (throttle > 0 ? -0.042 : brake > 0 && this.speed > 2 ? 0.062 : 0) / suspStiff;
    const targetRoll = THREE.MathUtils.clamp(angularVel * Math.abs(this.speed) * 0.004, -0.13, 0.13) / suspStiff;
    this.suspPitch = THREE.MathUtils.damp(this.suspPitch, targetPitch, 8, dt);
    this.suspRoll = THREE.MathUtils.damp(this.suspRoll, targetRoll, 9, dt);

    this.wheelSpin += (this.speed / 0.29) * dt;
    this.keke.root.position.set(this.px, this.py, this.pz);
    this.keke.root.rotation.y = this.heading;
    this.keke.bodyGroup.rotation.x = this.suspPitch + this.slopePitch;
    this.keke.bodyGroup.rotation.z = this.suspRoll;
    if (this.keke.frontFork) this.keke.frontFork.rotation.y = this.steerAngle;
    if (this.keke.wheels) this.keke.wheels.forEach((w) => (w.rotation.x = this.wheelSpin));
    if (this.keke.taillightMat) this.keke.taillightMat.emissiveIntensity = brake > 0 || drift ? 2.6 : 0.45;

    if (Math.abs(this.speed) > 0.5) {
      const tankBonus = 1 + up.tank * 0.2;
      this.save.fuel = Math.max(0, this.save.fuel - ((0.09 + throttle * 0.085) / tankBonus) * dt);
      this.save.energy = Math.max(0, this.save.energy - 0.16 * dt);
      if (this.save.energy < 16 && !this.lowEnergyWarned) {
        this.lowEnergyWarned = true;
        this.pushNotification('Getting Tired!', 'Open Life & Hustle to grab Mai Shayi tea or rest.', 'warning');
      } else if (this.save.energy > 30) {
        this.lowEnergyWarned = false;
      }

      // Natural Kano street scenario timer
      this.scenarioTimer -= dt;
      if (this.scenarioTimer <= 0 && !this.pendingScenario) {
        this.triggerRandomScenario();
      }

      // Occasional pothole bump on roads
      this.potholeTimer -= dt;
      if (this.potholeTimer <= 0 && Math.abs(this.speed) > 9 && onRoad) {
        this.potholeTimer = 22 + Math.random() * 20;
        this.shakeTime = 0.16;
        this.shakeMag = 0.22;
        this.suspPitch = 0.08;
        this.save.health = Math.max(15, this.save.health - 1.5);
        this.pushNotification('Pothole Bump!', 'Hold steady—suspension took a small jolt.', 'info');
      }
    }

    if (this.distAccumMeters >= 50 || this.driftAccumMeters >= 15) {
      const dKm = this.distAccumMeters / 1000;
      const dr = this.driftAccumMeters;
      const f = this.save.fuel;
      const en = this.save.energy;
      const hl = this.save.health;
      this.distAccumMeters = 0;
      this.driftAccumMeters = 0;
      this.callbacks.onSaveMutate((prev) => ({
        ...prev,
        fuel: f,
        energy: en,
        health: hl,
        distanceKm: prev.distanceKm + dKm,
        driftMeters: prev.driftMeters + dr,
      }));
    }

    this.nearStation = null;
    for (const fs of FUEL_STATIONS) {
      if (Math.hypot(this.px - fs.x, this.pz - fs.z) < 7.2) {
        this.nearStation = 'FUEL';
        break;
      }
    }
    if (!this.nearStation) {
      for (const rg of REPAIR_GARAGES) {
        if (Math.hypot(this.px - rg.x, this.pz - rg.z) < 7.2) {
          this.nearStation = 'REPAIR';
          break;
        }
      }
    }

    // Proximity-reactive Hausa market chatter near Kurmi Market, Sabon Gari, and Kofar Nassarawa
    this.inMarketNoise =
      Math.hypot(this.px + 120, this.pz + 60) < 78 ||
      Math.hypot(this.px - 120, this.pz + 60) < 78 ||
      Math.hypot(this.px, this.pz) < 62;

    this.audio.update(
      Math.abs(this.speed) / maxSpeed,
      throttle,
      this.screen === 'PLAYING',
      this.getSunClock().phase === 'Night',
      dt,
      this.inMarketNoise,
    );
  }

  private updateTrafficAndPeds(dt: number, elapsed: number): void {
    const wrapLimit = WORLD_HALF_SIZE - 25;
    for (let i = 0; i < this.traffic.length; i++) {
      const t = this.traffic[i];
      let targetSpeed = t.baseSpeed;
      for (let j = 0; j < this.traffic.length; j++) {
        if (i === j) continue;
        const o = this.traffic[j];
        if (o.axis === t.axis && o.dir === t.dir && Math.abs(o.laneCoord - t.laneCoord) < 2) {
          const gap = (o.pos - t.pos) * t.dir;
          if (gap > 0 && gap < 12) targetSpeed = Math.min(targetSpeed, 1.5);
        }
      }
      t.speed = THREE.MathUtils.damp(t.speed, targetSpeed, 4, dt);
      t.pos += t.speed * t.dir * dt;
      if (t.pos > wrapLimit) t.pos = -wrapLimit;
      if (t.pos < -wrapLimit) t.pos = wrapLimit;

      // GTA-style traffic streaming: recycle distant vehicles onto roads near the player
      const tx = t.axis === 'z' ? t.laneCoord : t.pos;
      const tz = t.axis === 'z' ? t.pos : t.laneCoord;
      const distToPlayer = Math.hypot(tx - this.px, tz - this.pz);
      if (distToPlayer > 220) {
        const nearestC = ROAD_CENTERS.reduce((best, c) =>
          Math.abs(c - (t.axis === 'z' ? this.px : this.pz)) < Math.abs(best - (t.axis === 'z' ? this.px : this.pz)) ? c : best,
        );
        const laneOffset = t.axis === 'z' ? (t.dir === 1 ? -3.2 : 3.2) : (t.dir === 1 ? 3.2 : -3.2);
        t.laneCoord = nearestC + laneOffset + (Math.random() > 0.5 ? 60 : -60) * (Math.random() > 0.5 ? 1 : 0);
        t.pos = THREE.MathUtils.clamp(
          (t.axis === 'z' ? this.pz : this.px) + (Math.random() > 0.5 ? 1 : -1) * (85 + Math.random() * 80),
          -wrapLimit,
          wrapLimit,
        );
      }

      // Distance culling for smooth low-end Android rendering
      t.mesh.visible = distToPlayer < this.cullTrafficDist;
      if (t.mesh.visible) {
        this.positionTraffic(t);
      }
    }

    for (const p of this.peds) {
      p.pos += p.speed * p.dir * dt;
      if (p.pos > wrapLimit - 10) p.pos = -(wrapLimit - 10);
      if (p.pos < -(wrapLimit - 10)) p.pos = wrapLimit - 10;
      p.phase += dt * p.speed * 4.8;

      const pedX = p.axis === 'z' ? p.fixedCoord : p.pos;
      const pedZ = p.axis === 'z' ? p.pos : p.fixedCoord;
      const pedDist = Math.hypot(pedX - this.px, pedZ - this.pz);
      const isVisible = pedDist < this.cullPedDist;
      p.group.visible = isVisible;
      if (!isVisible) continue;

      if (p.mixer && pedDist < this.animPedDist) {
        p.mixer.update(dt);
      } else if (!p.mixer && p.leftLeg && p.rightLeg && p.leftArm && p.rightArm) {
        const swing = Math.sin(p.phase) * 0.58;
        p.leftLeg.rotation.x = swing;
        p.rightLeg.rotation.x = -swing;
        p.leftArm.rotation.x = -swing * 0.78;
        p.rightArm.rotation.x = swing * 0.78;
      }

      const bob = p.mixer ? 0 : Math.abs(Math.sin(p.phase)) * 0.065;
      if (p.axis === 'z') {
        p.group.position.set(p.fixedCoord, p.bobOffset + bob, p.pos);
        p.group.rotation.y = p.dir === 1 ? 0 : Math.PI;
      } else {
        p.group.position.set(p.pos, p.bobOffset + bob, p.fixedCoord);
        p.group.rotation.y = p.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
      }
    }

    let nearestHollerPickup: WaitingPickup | null = null;
    let nearestHollerDist = 30;
    for (let i = this.waitingPickups.length - 1; i >= 0; i--) {
      const w = this.waitingPickups[i];
      if (w.mixer) w.mixer.update(dt);
      if (w.rightArm) w.rightArm.rotation.x = -2.4 + Math.sin(elapsed * 7 + i) * 0.45;
      w.marker.rotation.y += dt * 1.4;
      w.marker.scale.setScalar(0.95 + Math.sin(elapsed * 3.5 + i) * 0.08);

      if (this.screen === 'PLAYING' && !this.activeJob) {
        const dist = Math.hypot(this.px - w.job.originX, this.pz - w.job.originZ);
        if (dist < nearestHollerDist && w.job.id !== this.lastHollerPickupId) {
          nearestHollerDist = dist;
          nearestHollerPickup = w;
        }
        if (dist < 6.8 && Math.abs(this.speed) < 15) {
          this.activeJob = { ...w.job, state: 'ONBOARD' };
          this.gistTimer = 4.2;
          this.scene.remove(w.marker);
          this.scene.remove(w.group);
          this.waitingPickups.splice(i, 1);

          this.dropoffBeacon.position.set(this.activeJob.destX, 0, this.activeJob.destZ);
          if (this.dropoffSign) {
            this.dropoffBeacon.remove(this.dropoffSign);
            this.dropoffSign.material.map?.dispose();
            this.dropoffSign.material.dispose();
          }
          this.dropoffSign = this.createRoadSignSprite(
            'DROP-OFF',
            this.activeJob.destinationName,
            `${this.activeJob.passengerName} · ₦${this.activeJob.baseFare}`,
            '#10b981',
            '#052e16',
          );
          this.dropoffSign.position.set(0, 5.2, 0);
          this.dropoffBeacon.add(this.dropoffSign);
          this.dropoffBeacon.visible = true;
          if (this.keke?.passengerMesh) this.keke.passengerMesh.visible = true;
          this.audio.playPickup();
          this.pushNotification(
            `Picked up ${this.activeJob.passengerName}`,
            `Head to ${this.activeJob.destinationName} · ₦${this.activeJob.baseFare}`,
            'positive',
          );
          this.ensurePickups(14);
          nearestHollerPickup = null;
          break;
        }
      }
    }

    // Roadside passenger hollering destination to Keke driver
    if (nearestHollerPickup && this.hollerCooldown <= 0 && !this.activeJob && !this.pendingScenario) {
      const tpl = ROADSIDE_HOLLERS[Math.floor(Math.random() * ROADSIDE_HOLLERS.length)];
      const line = tpl(nearestHollerPickup.job.destinationName);
      this.lastHollerPickupId = nearestHollerPickup.job.id;
      this.hollerCooldown = 9.5;
      this.setStreetChatter('HOLLER', `${nearestHollerPickup.job.passengerName} (Roadside)`, line, 5.2);
      this.audio.speakCallout(line);
    }

    if (this.activeJob && this.screen === 'PLAYING') {
      this.activeJob.timeRemaining = Math.max(0, this.activeJob.timeRemaining - dt);
      if (this.activeJob.timeRemaining <= 0) {
        this.activeJob.patience = Math.max(0, this.activeJob.patience - dt * 10);
      }
      // Rotating Keke driver & passenger Kano gist while on trip
      this.gistTimer -= dt;
      if (this.gistTimer <= 0 && !this.pendingScenario) {
        const entry = PASSENGER_GIST_LINES[this.gistIndex % PASSENGER_GIST_LINES.length];
        this.gistIndex++;
        this.gistTimer = 8.5;
        this.setStreetChatter('GIST', entry.speaker, entry.line, 6.2);
      }
      this.dropoffBeacon.rotation.y += dt * 1.8;
      this.dropoffBeacon.scale.setScalar(0.95 + Math.sin(elapsed * 4) * 0.08);

      const distToDest = Math.hypot(this.px - this.activeJob.destX, this.pz - this.activeJob.destZ);
      if (distToDest < 7.6 && Math.abs(this.speed) < 16) {
        const job = this.activeJob;
        const qualityRatio = job.rideQuality / 100;
        const speedBonus = job.timeRemaining > 0 ? Math.round((job.timeRemaining / job.timeLimit) * 260) : 0;
        const repMult = 0.85 + this.save.reputation * 0.08;
        const surgeMult = this.getSurgeMultiplier();
        const fare = Math.round((job.baseFare * repMult * surgeMult * this.routeFareMultiplier) / 50) * 50;
        const tip = Math.round((speedBonus + qualityRatio * 180) / 10) * 10;
        const rating = Number(
          THREE.MathUtils.clamp(3.2 + qualityRatio * 1.3 + (job.timeRemaining > 0 ? 0.5 : -0.4), 2.5, 5.0).toFixed(1),
        );
        const xpGain = Math.round(70 + job.distance * 0.35 + (rating >= 4.5 ? 35 : 0));
        trackEvent('trip_completed', { routeId: this.activeRouteId, fare, tip, rating });
        const isNight = this.getSunClock().phase === 'Night';

        this.activeJob = null;
        if (this.streetChatter?.kind === 'GIST') this.streetChatter = null;
        this.dropoffBeacon.visible = false;
        if (this.keke?.passengerMesh) this.keke.passengerMesh.visible = false;
        this.audio.playCash();
        this.lastTripSummary = {
          fare,
          tip,
          rating,
          xpGain,
          passengerName: job.passengerName,
          destinationName: job.destinationName,
        };
        this.tripSummaryTimer = 4.2;

        this.callbacks.onSaveMutate((prev) => {
          let newXp = prev.xp + xpGain;
          let newLevel = prev.level;
          while (newXp >= xpRequiredForLevel(newLevel)) {
            newXp -= xpRequiredForLevel(newLevel);
            newLevel++;
          }
          const newTotalRatings = prev.totalRatings + 1;
          const newRatingSum = prev.ratingSum + rating;
          return {
            ...prev,
            cash: prev.cash + fare + tip,
            totalEarnings: prev.totalEarnings + fare + tip,
            dailyEarnings: prev.dailyEarnings + fare + tip,
            xp: newXp,
            level: newLevel,
            totalRatings: newTotalRatings,
            ratingSum: newRatingSum,
            reputation: Number((newRatingSum / newTotalRatings).toFixed(2)),
            tripsCompleted: prev.tripsCompleted + 1,
            smoothTrips: prev.smoothTrips + (job.rideQuality >= 88 ? 1 : 0),
            nightTrips: prev.nightTrips + (isNight ? 1 : 0),
          };
        });
      }
    }

    for (const p of this.dustPool) {
      if (p.life > 0) {
        p.life -= dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        p.vel.y -= 2.2 * dt;
        p.mesh.scale.setScalar(Math.max(0.01, p.life / p.maxLife));
        if (p.life <= 0) p.mesh.visible = false;
      }
    }
  }

  private updateCamera(dt: number): void {
    const reduced = this.save.settings.accessibility.reducedMotion;
    if (this.screen === 'TITLE') {
      this.orbitAngle += dt * 0.14;
      const dist = 11.5;
      _v1.set(this.px + Math.sin(this.orbitAngle) * dist, 4.1, this.pz + Math.cos(this.orbitAngle) * dist);
      this.camera.position.lerp(_v1, reduced ? 1 : 1 - Math.exp(-3 * dt));
      this.camera.lookAt(this.px, 1.35, this.pz - 5);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 50, 4, dt);
      this.camera.updateProjectionMatrix();
      return;
    }

    const mode = this.save.settings.cameraMode;
    const fwdX = Math.sin(this.heading);
    const fwdZ = Math.cos(this.heading);
    const spec = this.getActiveVehicleSpec();
    const speedRatio = Math.min(1, Math.abs(this.speed) / spec.maxSpeed);

    let camBack = 7.4;
    let camUp = 3.6;
    let lookAhead = 6.2;
    let targetFov = 56 + (reduced ? 0 : speedRatio * 12);

    if (mode === 'CLOSE') {
      camBack = 5.2;
      camUp = 2.75;
      lookAhead = 7.2;
    } else if (mode === 'HIGH') {
      camBack = 12.2;
      camUp = 10.2;
      lookAhead = 4.5;
      targetFov = 52;
    } else if (mode === 'COCKPIT') {
      camBack = -0.25;
      camUp = 1.5;
      lookAhead = 14.0;
      targetFov = 68 + (reduced ? 0 : speedRatio * 6);
    }

    _v1.set(this.px - fwdX * camBack, this.py + camUp, this.pz - fwdZ * camBack);
    _v2.set(this.px + fwdX * lookAhead, this.py + (mode === 'COCKPIT' ? 1.3 : 1.35), this.pz + fwdZ * lookAhead);

    if (this.shakeTime > 0 && !reduced) {
      this.shakeTime -= dt;
      _v1.x += (Math.random() - 0.5) * this.shakeMag;
      _v1.y += (Math.random() - 0.5) * this.shakeMag;
    }

    const dampLambda = mode === 'COCKPIT' ? 28 : 8.5;
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _v1.x, dampLambda, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _v1.y, dampLambda, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _v1.z, dampLambda, dt);
    this.camera.lookAt(_v2);

    this.camera.fov = THREE.MathUtils.damp(this.camera.fov, targetFov, 6, dt);
    this.camera.updateProjectionMatrix();
  }

  private emitHud(): void {
    const spec = this.getActiveVehicleSpec();
    const speedKmh = Math.round(Math.abs(this.speed) * 2.65);
    const ratio = Math.min(1, Math.abs(this.speed) / spec.maxSpeed);
    const gear = speedKmh < 2 ? 1 : Math.min(4, Math.floor(speedKmh / 18) + 1);
    const clock = this.getSunClock();
    const district = getNearestDistrict(this.px, this.pz);

    let distToTarget = 0;
    let targetBearing = 0;
    if (this.activeJob) {
      const dx = this.activeJob.destX - this.px;
      const dz = this.activeJob.destZ - this.pz;
      distToTarget = Math.round(Math.hypot(dx, dz));
      targetBearing = Math.atan2(dx, dz) - this.heading;
    } else if (this.waitingPickups.length > 0) {
      let best = this.waitingPickups[0];
      let bestD = Infinity;
      for (const w of this.waitingPickups) {
        const d = Math.hypot(w.job.originX - this.px, w.job.originZ - this.pz);
        if (d < bestD) {
          bestD = d;
          best = w;
        }
      }
      distToTarget = Math.round(bestD);
      targetBearing = Math.atan2(best.job.originX - this.px, best.job.originZ - this.pz) - this.heading;
    }

    const minimapEntities: MinimapEntity[] = [{ x: this.px, z: this.pz, kind: 'player', heading: this.heading }];
    FUEL_STATIONS.forEach((f) => minimapEntities.push({ x: f.x, z: f.z, kind: 'fuel' }));
    REPAIR_GARAGES.forEach((r) => minimapEntities.push({ x: r.x, z: r.z, kind: 'repair' }));
    this.traffic.forEach((t) => {
      minimapEntities.push({
        x: t.axis === 'z' ? t.laneCoord : t.pos,
        z: t.axis === 'z' ? t.pos : t.laneCoord,
        kind: 'traffic',
      });
    });
    if (this.activeJob) {
      minimapEntities.push({ x: this.activeJob.destX, z: this.activeJob.destZ, kind: 'dropoff' });
    } else {
      this.waitingPickups.forEach((w) => minimapEntities.push({ x: w.job.originX, z: w.job.originZ, kind: 'pickup' }));
    }

    this.callbacks.onHudUpdate({
      screen: this.screen,
      speedKmh,
      rpmRatio: ratio,
      gear,
      fuel: this.save.fuel,
      health: this.save.health,
      energy: this.save.energy,
      mood: this.save.mood,
      dayNumber: this.save.dayNumber,
      surgeMultiplier: this.getSurgeMultiplier(),
      fuelPricePerPct: this.save.fuelPricePerPct,
      cash: this.save.cash,
      dailyEarnings: this.save.dailyEarnings,
      xp: this.save.xp,
      xpToNext: xpRequiredForLevel(this.save.level),
      level: this.save.level,
      reputation: this.save.reputation,
      tripsCompleted: this.save.tripsCompleted,
      districtName: district.name,
      activeRouteId: this.activeRouteId,
      routeLabel: this.routeLabel,
      clockLabel: clock.label,
      sunPhase: clock.phase,
      isDrifting: (this.keys.has('Space') || this.touchInput.drift) && Math.abs(this.speed) > 6,
      onDirt: !isPointOnRoad(this.px, this.pz),
      fps: this.fpsValue,
      activeJob: this.activeJob ? { ...this.activeJob } : null,
      availablePickups: this.waitingPickups.length,
      distanceToTarget: distToTarget,
      targetBearingRad: targetBearing,
      nearStation: this.nearStation,
      playerX: this.px,
      playerZ: this.pz,
      playerHeading: this.heading,
      worldRadius: WORLD_HALF_SIZE,
      minimapEntities,
      lastTripSummary: this.lastTripSummary,
      pendingScenario: this.pendingScenario,
      notification: this.notification,
      activeMission: this.getActiveMissionSnapshot(),
      radio: (() => {
        const st = this.audio.getRadioState();
        const station = st.station || KANO_RADIO_STATIONS[0];
        return {
          enabled: st.enabled,
          stationIndex: st.stationIndex,
          stationName: station.name,
          frequency: station.frequency,
          tagline: station.tagline,
          ticker: station.bulletins[this.bulletinIndex % station.bulletins.length],
          accentHex: station.accentHex,
        };
      })(),
      streetChatter: this.streetChatter,
      inMarketNoise: this.inMarketNoise,
    });
  }

  private getActiveMissionSnapshot(): HudSnapshot['activeMission'] {
    const culture = this.save.activeNaijaCulture || 'Hausa';
    const completed = this.save.completedNaijaChallenges || [];
    const pool = NAIJA_CHALLENGES.filter((c) => c.culture === culture);
    const chosen = pool.find((c) => !completed.includes(c.id)) || NAIJA_CHALLENGES.find((c) => !completed.includes(c.id)) || pool[0];
    if (!chosen) return null;
    const progress =
      chosen.metric === 'trips'
        ? this.save.tripsCompleted
        : chosen.metric === 'earnings'
          ? this.save.totalEarnings
          : chosen.metric === 'smoothTrips'
            ? this.save.smoothTrips
            : chosen.metric === 'nightTrips'
              ? this.save.nightTrips
              : chosen.metric === 'distanceKm'
                ? Number(this.save.distanceKm.toFixed(1))
                : Math.round(this.save.driftMeters);
    return {
      id: chosen.id,
      culture: chosen.culture,
      greeting: chosen.greeting,
      title: chosen.title,
      accentHex: chosen.accentHex,
      progress: Math.min(progress, chosen.target),
      target: chosen.target,
      rewardCash: chosen.rewardCash,
      done: progress >= chosen.target,
    };
  }

  private afterDraw(cb: () => void): void {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    const sync = gl.fenceSync?.(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    if (!sync) {
      this.rafId = window.setTimeout(cb, 80);
      return;
    }
    gl.flush();
    const poll = () => {
      if (this.disposed) return;
      const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        this.rafId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.rafId = window.setTimeout(cb, 80);
      }
    };
    this.rafId = window.setTimeout(poll, 5);
  }

  private loop = (now: number): void => {
    if (this.disposed) return;
    const rawDt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    this.fpsAccum += rawDt;
    this.fpsFrames++;
    if (this.fpsAccum >= 0.5) {
      this.fpsValue = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsAccum = 0;
      this.fpsFrames = 0;
    }

    if (this.notifTimer > 0) {
      this.notifTimer -= dt;
      if (this.notifTimer <= 0) this.notification = null;
    }
    if (this.tripSummaryTimer > 0) {
      this.tripSummaryTimer -= dt;
      if (this.tripSummaryTimer <= 0) this.lastTripSummary = null;
    }

    if (this.chatterTimer > 0) {
      this.chatterTimer -= dt;
      if (this.chatterTimer <= 0) this.streetChatter = null;
    }
    if (this.hollerCooldown > 0) {
      this.hollerCooldown = Math.max(0, this.hollerCooldown - dt);
    }
    this.bulletinTimer += dt;
    if (this.bulletinTimer >= 10) {
      this.bulletinTimer = 0;
      this.bulletinIndex++;
    }

    if (this.assetsReady) {
      if (this.screen === 'PLAYING' && !this.pendingScenario) {
        this.updatePhysics(dt);
      } else {
        this.audio.update(0, 0, false, this.getSunClock().phase === 'Night', dt, this.inMarketNoise);
      }
      if (this.screen !== 'PAUSED' && !this.pendingScenario) {
        this.updateTrafficAndPeds(dt, now * 0.001);
        this.updateDayNight(dt, now * 0.001);
      }
      this.updateCamera(dt);
    } else {
      this.updateDayNight(0, now * 0.001);
    }

    if (this.composer && !this.isSoftwareGl && this.bloomPass?.enabled) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.085) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }

    if (this.isSoftwareGl) {
      this.afterDraw(() => this.loop(performance.now()));
    } else {
      this.rafId = requestAnimationFrame(this.loop);
    }
  };

  private handleResize = (): void => {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer?.setSize(w, h);
    this.bloomPass?.resolution.set(w, h);
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    this.keys.add(e.code);
    if (e.code === 'KeyH' && this.screen === 'PLAYING') this.honk();
    else if (e.code === 'KeyC' && this.screen === 'PLAYING') this.cycleCamera();
    else if (e.code === 'KeyE' && this.screen === 'PLAYING') this.interactStation();
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.clearTimeout(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    this.audio.dispose();
    this.keke?.dispose();
    this.world?.dispose();
    this.sky.dispose();
    this.textures.dispose();
    this.scene.environment?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
