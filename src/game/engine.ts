import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import {
  FUEL_STATIONS,
  GAME_MODES,
  getLocalAreaBumpY,
  getNearestDistrict,
  isPointInLocalSandArea,
  KANO_ROUTES,
  KANO_SHOPS_AND_PLAZAS,
  KAROTA_TRAFFIC_POSTS,
  LOCAL_AREA_BOUNDS,
  MARKET_CHECKPOINTS,
  MUHIYI_PATROL_ROUTES,
  NAIJA_CHALLENGES,
  NO_PARKING_ZONES,
  PAINT_FINISHES,
  PASSENGER_NAMES,
  POWERTRAINS,
  REPAIR_GARAGES,
  ROAD_CENTERS,
  VEHICLES,
  WORLD_HALF_SIZE,
  xpRequiredForLevel,
} from './data';
import { trackEvent } from './analytics';
import {
  applyEnforcementCharge,
  applyScenarioOutcome,
  applyTripCompletion,
  ARREST_PENALTY_FINE,
  evaluateKarotaTicket,
  getChallengeMetricValue,
  KAROTA_TICKET_LIMIT,
  refuelVehicle,
  repairVehicle,
  settleKarotaArrest,
  towAndRecoverVehicle,
} from './economy';
import { formatPaxHoller, getTranslations } from './i18n';
import { resolveEffectiveGraphicsPreset } from './storage';
import {
  ArrestState,
  CameraMode,
  CareerSave,
  EnforcementTicket,
  EngineDiagnosticsSnapshot,
  GameEngineHandle,
  GameModeId,
  GameOverSummary,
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
  KANO_LIFE_SCENARIOS,
  KANO_RADIO_STATIONS,
  PASSENGER_GIST_LINES,
} from './lifeData';
import { applyKekePaintToGlb, KanoAssetLibrary } from './assets';
import { KanoAudioEngine } from './audio';
import { AtmosphericSky, createAtmosphericSky } from './sky';
import { createProceduralTextures, ProceduralTexturePack } from './textures';
import {
  buildBicycleWithRider,
  buildKanoCharacter,
  buildKanoShopComplex,
  buildKarotaOfficer,
  buildMarketCheckpointProp,
  buildMuhiyiPatrolVehicle,
  buildNoParkingSign,
  buildOkadaRider,
  buildPlayerKeke,
  buildRoadsideTable,
  buildTrafficVehicle,
  buildWheelbarrowPusher,
  KanoAnimalKind,
  KanoAnimalRig,
  KanoCharacterRole,
  KarotaOfficerRig,
  MuhiyiPatrolRig,
} from './models';
import {
  buildKanoWorld,
  FLYOVER_BOULEVARD_Z_MAX,
  FLYOVER_BOULEVARD_Z_MIN,
  FLYOVER_DECK_HALF_W,
  FLYOVER_LANE_CLAMP_X,
  FLYOVER_WALL_OUTER_X,
  FLYOVER_Z_END,
  FLYOVER_Z_RAMP_NORTH_START,
  FLYOVER_Z_RAMP_SOUTH_END,
  FLYOVER_Z_START,
  getFlyoverDeckY,
  getFlyoverSlopeRad,
  isFlyoverRampEntrance,
  isPointOnRoad,
  KanoWorld,
  resolveCircleColliderPush,
} from './world';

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
  passengerSlots?: THREE.Group[];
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
  halfWidth: number;
  desiredKey?: string;
  currentKey?: string;
  hasRider?: boolean;
  shirtHex?: number;
  pantsHex?: number;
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
  role?: KanoCharacterRole;
  isPusher?: boolean;
  leftLeg?: THREE.Mesh;
  rightLeg?: THREE.Mesh;
  leftArm?: THREE.Mesh;
  rightArm?: THREE.Mesh;
}

interface YanDabaSpot {
  x: number;
  z: number;
  group: THREE.Group;
  arm: THREE.Mesh;
  phase: number;
  warned: boolean;
}

interface KarotaPostAgent {
  x: number;
  z: number;
  axis: 'ns' | 'ew';
  group: THREE.Group;
  rig?: KarotaOfficerRig;
  isGlb?: boolean;
  mixer?: THREE.AnimationMixer;
  paddleMat?: THREE.MeshBasicMaterial;
  phase: number;
  isMarketOfficer: boolean;
}

interface MuhiyiPatrolUnit {
  id: string;
  label: string;
  axis: 'x' | 'z';
  laneCoord: number;
  dir: 1 | -1;
  pos: number;
  minPos: number;
  maxPos: number;
  rig: MuhiyiPatrolRig;
  suspect: ReturnType<typeof buildKanoCharacter>;
  suspectPos: number;
  suspectSideOffset: number;
  chasing: boolean;
  arrestTimer: number;
  alertCooldown: number;
}

interface AnimalAgent {
  group: THREE.Group;
  kind: KanoAnimalKind;
  rig?: KanoAnimalRig;
  isGlb?: boolean;
  mixer?: THREE.AnimationMixer;
  x: number;
  z: number;
  homeX: number;
  homeZ: number;
  heading: number;
  speed: number;
  phase: number;
  turnTimer: number;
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
const _colA = new THREE.Color();
const _colB = new THREE.Color();

export interface EngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onSaveMutate: (mutator: (prev: CareerSave) => CareerSave) => void;
  onLoadProgress?: (pct: number, ready: boolean) => void;
}

export class KanoRunEngine implements GameEngineHandle {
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
  private onboardJobs: PassengerJob[] = [];
  private dropoffBeacons = new Map<number, THREE.Group>();
  private readonly maxPassengerCapacity = 8; // 5 standard (2 front, 3 back) + 3 lapping overload
  private dropoffBeacon: THREE.Group;
  private dustPool: DustParticle[] = [];

  // Input state
  private keys = new Set<string>();
  private touchInput = { throttle: 0, steer: 0, brake: 0, drift: false };

  // Simulation state
  private assetsReady = false;
  private playerKekeIsGlb = false;
  private playerKekeHasDriver = false;
  private screen: GameScreen = 'TITLE';
  private save: CareerSave;
  private px = 0;
  private py = 0.02;
  private pz = 12;
  private onFlyover = false;
  private slopePitch = 0;
  private heading = 0;
  private speed = 0;
  private steerAngle = 0;
  private lateralVel = 0;
  private suspPitch = 0;
  private suspRoll = 0;
  private suspBumpY = 0;
  private wheelSpin = 0;
  private shakeTime = 0;
  private shakeMag = 0;
  private camLookTarget = new THREE.Vector3(0, 1.35, 18);
  private camLookInitialized = false;
  private isMobileDevice = false;
  private isSmallMobile = false;
  private animals: AnimalAgent[] = [];
  private turnSignal: HudSnapshot['turnSignal'] = null;
  private hiddenPaused = false;
  private driverMatCache = new Map<string, THREE.MeshStandardMaterial>();
  private yanDabaSpots: YanDabaSpot[] = [];
  private yanDabaWarnCooldown = 0;
  private karotaPosts: KarotaPostAgent[] = [];
  private muhiyiPatrols: MuhiyiPatrolUnit[] = [];
  private marketTicketExpiry = new Map<string, number>();
  private marketOverloadCooldown = new Map<string, number>();
  private noParkingZoneId: string | null = null;
  private noParkingTimer = 0;
  private noParkingCooldown = 0;
  private noParkingAlert: HudSnapshot['noParkingAlert'] = null;
  private activeMarketTicketHud: HudSnapshot['activeMarketTicket'] = null;
  private activeTickets: EnforcementTicket[] = [];
  private arrestState: ArrestState | null = null;
  private nextTicketSeq = 1;
  private dropoffSign: THREE.Sprite | null = null;
  private cullTrafficDist = 230;
  private cullPedDist = 155;
  private animPedDist = 85;
  private timeOfDay = 0.44; // bright sunlit Kano day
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
  private activeModeId: GameModeId = 'CAREER';
  private routeFareMultiplier = 1.0;
  private routeLabel = 'Free Drive Kano';
  private modeTimeRemaining: number | null = null;
  private runScorePoints = 0;
  private runEarnings = 0;
  private runTrips = 0;
  private runDistanceKm = 0;
  private runCombo = 0;
  private potholesHit = 0;
  private gameOver: GameOverSummary | null = null;
  private fuelLocal = 100;
  private healthLocal = 100;
  private energyLocal = 92;
  private lastError: string | null = null;
  private potholeGroup = new THREE.Group();
  private potholes: Array<{ x: number; z: number; r: number }> = [];
  private streetChatter: HudSnapshot['streetChatter'] = null;
  private chatterTimer = 0;
  private nextChatterId = 1;
  private hollerCooldown = 4.5;
  private lastHollerPickupId = -1;
  private gistTimer = 7.5;
  private gistIndex = 0;
  private inMarketNoise = false;
  private signalClock = 0;
  private redLightCooldown = 0;
  private navChevrons: THREE.Mesh[] = [];
  private navChevronMat: THREE.MeshBasicMaterial;
  private navChevronGeo: THREE.BufferGeometry;
  private trafficSignalHud: HudSnapshot['trafficSignal'] = null;
  private navHint = '';
  private sharedShadowGeo = new THREE.PlaneGeometry(1, 1);
  private sharedShadowMat: THREE.MeshBasicMaterial | null = null;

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

    const effectivePreset = resolveEffectiveGraphicsPreset(initialSave.settings.graphics);
    const isLowPreset = effectivePreset === 'LOW';
    this.isMobileDevice =
      typeof navigator !== 'undefined' &&
      (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
        window.innerWidth <= 820 ||
        navigator.maxTouchPoints > 1);
    this.isSmallMobile =
      this.isMobileDevice &&
      (window.innerWidth <= 540 ||
        (typeof navigator !== 'undefined' && (navigator.hardwareConcurrency || 4) <= 4));
    const isHighDesktop =
      !this.isSoftwareGl &&
      !this.isMobileDevice &&
      (effectivePreset === 'HIGH' || effectivePreset === 'ULTRA');

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && !this.isMobileDevice && !isLowPreset,
      stencil: false,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && !isLowPreset && !this.isSmallMobile;
    this.renderer.shadowMap.type = this.isMobileDevice ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;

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
    this.fog = new THREE.FogExp2(0xe9d8bc, this.isMobileDevice ? 0.0034 : 0.0026);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color(0xe9d8bc);

    this.fuelLocal = initialSave.fuel;
    this.healthLocal = initialSave.health;
    this.energyLocal = initialSave.energy;

    // Universal procedural RoomEnvironment IBL so PBR vehicles, buildings & asphalt never look dark/muddy on any device
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      this.scene.environmentIntensity = 0.82;
      pmrem.dispose();
    } catch {
      // Gracefully skip if device fails PMREM creation
    }

    this.camera = new THREE.PerspectiveCamera(58, w / h, 0.25, 420);
    this.camera.position.set(10, 5.2, 24);

    // Custom GLSL Atmospheric Sky Dome
    this.sky = createAtmosphericSky();
    this.scene.add(this.sky.mesh);

    // Crisp sunlit Sahel rig with richer daylight contrast
    this.hemiLight = new THREE.HemisphereLight(0xcde6ff, 0xa67449, 0.92);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff2d6, 2.45);
    this.sunLight.position.set(60, 92, 48);
    this.sunLight.castShadow = !this.isSoftwareGl && !isLowPreset && !this.isSmallMobile;
    const initShadowRes = this.isMobileDevice ? 512 : 1536;
    this.sunLight.shadow.mapSize.set(initShadowRes, initShadowRes);
    const d = 56;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 5;
    this.sunLight.shadow.camera.far = 220;
    this.sunLight.shadow.bias = -0.0006;
    this.sunLight.shadow.normalBias = 0.03;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0xffe9c7, 0.65);
    this.rimLight.position.set(-40, 32, -55);
    this.scene.add(this.rimLight);

    // Post-processing bloom only on high-end desktop GPUs
    if (isHighDesktop) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(new THREE.Vector2(w, h), 0.22, 0.45, 0.92);
      this.composer.addPass(this.bloomPass);
    }

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);

    // Dropoff golden-emerald beacon & visible pothole hazard layer
    this.dropoffBeacon = this.createBeacon(0x10b981, 4.2, 18);
    this.dropoffBeacon.visible = false;
    this.scene.add(this.dropoffBeacon);
    this.scene.add(this.potholeGroup);

    // 3D ground navigation chevron trail guiding player to nearest pickup or drop-off
    const chevShape = new THREE.Shape();
    chevShape.moveTo(0, 0.95);
    chevShape.lineTo(-0.78, -0.35);
    chevShape.lineTo(-0.42, -0.58);
    chevShape.lineTo(0, 0.14);
    chevShape.lineTo(0.42, -0.58);
    chevShape.lineTo(0.78, -0.35);
    chevShape.closePath();
    this.navChevronGeo = new THREE.ShapeGeometry(chevShape);
    this.navChevronGeo.rotateX(Math.PI / 2); // Lie flat on XZ road plane pointing along +Z
    this.navChevronMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.78,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    for (let i = 0; i < 12; i++) {
      const m = new THREE.Mesh(this.navChevronGeo, this.navChevronMat);
      m.visible = false;
      m.renderOrder = 2;
      this.scene.add(m);
      this.navChevrons.push(m);
    }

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
    window.addEventListener('blur', this.handleBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);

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
    try {
      this.callbacks.onLoadProgress?.(8, false);
      // Stage 1: Fast parallel boot of only core hero/vehicle/character GLBs
      await this.assets.preloadCore((pct) => {
        if (!this.disposed) this.callbacks.onLoadProgress?.(Math.min(92, 8 + Math.round(pct * 0.84)), false);
      });
      if (this.disposed) return;

      this.world = buildKanoWorld(this.textures, this.assets, maxAniso);
      this.scene.add(this.world.group);

      this.mountPlayerVehicle();
      this.applyGraphicsPreset(this.save.settings.graphics);
      const isLow = resolveEffectiveGraphicsPreset(this.save.settings.graphics) === 'LOW';
      const lightDevice = isLow || this.isSmallMobile;
      this.spawnTraffic(lightDevice ? 28 : this.isMobileDevice ? 38 : 52);
      this.spawnPedestrians(lightDevice ? 22 : this.isMobileDevice ? 30 : 42);
      this.spawnYanDabaCorners();
      this.spawnEnforcementUnits();
      this.spawnShopsAndLocalArea();
      this.spawnAnimals(lightDevice ? 14 : 24);
      this.spawnPotholeHazards(20);
      this.ensurePickups(28);

      if (!this.isSoftwareGl && !this.isMobileDevice) {
        this.renderer.compile(this.scene, this.camera);
      }

      this.assetsReady = true;
      this.updateDayNight(0, 0);
      this.callbacks.onLoadProgress?.(100, true);
      this.emitHud();

      // Stage 2: Stream remaining GLBs and hydrate deferred buildings/landmarks/trees batch-by-batch!
      void this.assets
        .preloadRemaining(undefined, () => {
          if (!this.disposed && this.world) {
            this.world.hydrateDeferredAssets(this.assets);
            const activeKey = this.getKekeGlbKey(this.save.activeVehicleId);
            if (
              (!this.playerKekeIsGlb && this.assets.has(activeKey)) ||
              (!this.playerKekeHasDriver && this.assets.has('man-suit'))
            ) {
              this.mountPlayerVehicle();
            }
          }
        })
        .then(() => {
          if (!this.disposed) {
            this.world?.hydrateDeferredAssets(this.assets);
            const activeKey = this.getKekeGlbKey(this.save.activeVehicleId);
            if (
              (!this.playerKekeIsGlb && this.assets.has(activeKey)) ||
              (!this.playerKekeHasDriver && this.assets.has('man-suit'))
            ) {
              this.mountPlayerVehicle();
            }
            this.mountSecondaryGlbShowcase();
          }
        });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      this.lastError = msg;
      console.error('[KanoRunEngine] initWorldWithAssets failed:', err);
      this.callbacks.onLoadProgress?.(100, true);
      this.pushNotification('3D Scene Load Warning', msg, 'warning');
      this.emitHud();
    }
  }

  /**
   * Computes exact elevation at (x, z) using the single-source-of-truth 200m flyover curve
   * and natural sand bumps inside the Local Sand & Bumps Area.
   * NEVER lifts cross-road or service-road vehicles unless `allowFlyover` is explicitly true.
   */
  private getSurfaceElevation(x: number, z: number, _currentY: number, allowFlyover: boolean): number {
    const baseRoad = 0.02 + getLocalAreaBumpY(x, z);
    if (!allowFlyover) return baseRoad;
    if (Math.abs(x) > FLYOVER_DECK_HALF_W || z < FLYOVER_Z_START || z > FLYOVER_Z_END) return baseRoad;
    return getFlyoverDeckY(z);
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
    canvas.width = 840;
    canvas.height = 280;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.roundRect(12, 12, 816, 256, 30);
      ctx.fill();
      ctx.lineWidth = 12;
      ctx.strokeStyle = accentHex;
      ctx.stroke();

      ctx.fillStyle = accentHex;
      ctx.beginPath();
      ctx.roundRect(38, 30, 410, 56, 14);
      ctx.fill();
      ctx.fillStyle = '#090d16';
      ctx.font = '900 34px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(badge.slice(0, 24), 243, 59);

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 58px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(title.slice(0, 22), 40, 140);

      ctx.fillStyle = '#fde047';
      ctx.font = '800 42px system-ui, -apple-system, sans-serif';
      ctx.fillText(sub.slice(0, 32), 40, 214);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy?.() || 4);
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true });
    const sprite = new THREE.Sprite(mat);
    // Compact crisp sidewalk nameplate — legible without blocking the road sightline
    sprite.scale.set(3.4, 1.13, 1);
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
      this.playerKekeIsGlb = true;
      this.playerKekeHasDriver = Boolean(playerDriver);
      if (playerDriver) {
        playerDriver.position.set(0, 0.24, 0.32);
        bodyGroup.add(playerDriver);
      }

      // Up to 8 visible passenger seats inside the Keke:
      // 0-2: Back bench (3 passengers), 3-4: Front beside driver (2 passengers),
      // 5-7: Overloaded lap riders (3 more lapping others to save fare!)
      const seatSpecs: Array<{ pos: [number, number, number]; scale: number; shirt: number; pants: number }> = [
        { pos: [-0.34, 0.25, -0.58], scale: 0.78, shirt: 0xe11d48, pants: 0x334155 }, // 0: Back Left
        { pos: [0.34, 0.25, -0.58], scale: 0.78, shirt: 0x059669, pants: 0x1e293b },  // 1: Back Right
        { pos: [0.0, 0.25, -0.58], scale: 0.76, shirt: 0xf59e0b, pants: 0x1f2937 },   // 2: Back Center
        { pos: [-0.38, 0.23, 0.26], scale: 0.74, shirt: 0x7c3aed, pants: 0x0f172a },  // 3: Front Left
        { pos: [0.38, 0.23, 0.26], scale: 0.74, shirt: 0x0284c7, pants: 0x334155 },   // 4: Front Right
        { pos: [-0.30, 0.42, -0.38], scale: 0.68, shirt: 0xf97316, pants: 0x1e293b }, // 5: Back Left Lap
        { pos: [0.30, 0.42, -0.38], scale: 0.68, shirt: 0x14b8a6, pants: 0x334155 },  // 6: Back Right Lap
        { pos: [0.32, 0.40, 0.42], scale: 0.66, shirt: 0xec4899, pants: 0x1f2937 },   // 7: Front Lap
      ];
      const passengerSlots: THREE.Group[] = seatSpecs.map((s) => {
        const mesh = this.createRealSeatedDriver(s.scale, s.shirt, s.pants) || new THREE.Group();
        mesh.position.set(s.pos[0], s.pos[1], s.pos[2]);
        mesh.visible = false;
        bodyGroup.add(mesh);
        return mesh;
      });
      this.onboardJobs.forEach((j, idx) => {
        const slot = passengerSlots[j.seatIndex ?? idx];
        if (slot) slot.visible = true;
      });
      const paxMesh = passengerSlots[0];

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
        passengerSlots,
        dispose: () => {
          shadowPlane.geometry.dispose();
          (shadowPlane.material as THREE.Material).dispose();
          cloned.group.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              const m = obj as THREE.Mesh;
              if (Array.isArray(m.material)) {
                m.material.forEach((mat) => mat.dispose());
              } else {
                m.material.dispose();
              }
            }
          });
        },
      };
      return;
    }

    // Fallback to sculpted procedural Keke only if GLB hasn't loaded yet
    this.playerKekeIsGlb = false;
    this.playerKekeHasDriver = false;
    const proc = buildPlayerKeke(spec, paint, this.textures, !this.isSoftwareGl);
    proc.root.position.copy(prevPos);
    proc.root.rotation.y = prevRot;
    proc.passengerMesh.visible = hadPax;
    this.scene.add(proc.root);
    this.keke = proc;
  }

  private getSeatAssignment(slotIndex: number): {
    seatType: 'FRONT' | 'BACK' | 'FRONT_LAP' | 'BACK_LAP';
    seatLabel: string;
    isLapping: boolean;
  } {
    if (slotIndex <= 2) return { seatType: 'BACK', seatLabel: `Back ${slotIndex + 1}`, isLapping: false };
    if (slotIndex <= 4) return { seatType: 'FRONT', seatLabel: slotIndex === 3 ? 'Front L' : 'Front R', isLapping: false };
    if (slotIndex <= 6) return { seatType: 'BACK_LAP', seatLabel: 'Back (Lap)', isLapping: true };
    return { seatType: 'FRONT_LAP', seatLabel: 'Front (Lap)', isLapping: true };
  }

  private syncOnboardVisuals(): void {
    // Pick nearest onboard drop-off as primary activeJob for compass/arrow compatibility
    if (this.onboardJobs.length === 0) {
      this.activeJob = null;
    } else {
      let best = this.onboardJobs[0];
      let bestD = Infinity;
      for (const j of this.onboardJobs) {
        const d = Math.hypot(j.destX - this.px, j.destZ - this.pz);
        if (d < bestD) {
          bestD = d;
          best = j;
        }
      }
      this.activeJob = best;
    }

    if (this.keke?.passengerSlots) {
      this.keke.passengerSlots.forEach((slot) => (slot.visible = false));
      for (const j of this.onboardJobs) {
        if (j.seatIndex !== undefined && this.keke.passengerSlots[j.seatIndex]) {
          this.keke.passengerSlots[j.seatIndex].visible = true;
        }
      }
    } else if (this.keke?.passengerMesh) {
      this.keke.passengerMesh.visible = this.onboardJobs.length > 0;
    }
  }

  private clearAllDropoffBeacons(): void {
    this.dropoffBeacons.forEach((b) => {
      this.scene.remove(b);
      b.traverse((obj) => {
        if ((obj as THREE.Sprite).isSprite) {
          const sp = obj as THREE.Sprite;
          sp.material.map?.dispose();
          sp.material.dispose();
        } else if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
          else m.material.dispose();
        }
      });
    });
    this.dropoffBeacons.clear();
    this.dropoffBeacon.visible = false;
  }

  private addDropoffBeaconForJob(job: PassengerJob): void {
    const b = this.createBeacon(job.isLapping ? 0x38bdf8 : 0x10b981, 3.6, 15);
    const sign = this.createRoadSignSprite(
      `DROP-OFF · ${job.seatLabel || 'PAX'}`,
      job.destinationName,
      `${job.passengerName} · ₦${job.baseFare}`,
      job.isLapping ? '#38bdf8' : '#10b981',
      '#052e16',
    );
    sign.position.set(0, 5.2, 0);
    b.add(sign);
    b.position.set(job.destX, 0, job.destZ);
    this.scene.add(b);
    this.dropoffBeacons.set(job.id, b);
  }

  private removeDropoffBeaconForJob(jobId: number): void {
    const b = this.dropoffBeacons.get(jobId);
    if (!b) return;
    this.scene.remove(b);
    b.traverse((obj) => {
      if ((obj as THREE.Sprite).isSprite) {
        const sp = obj as THREE.Sprite;
        sp.material.map?.dispose();
        sp.material.dispose();
      } else if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
        else m.material.dispose();
      }
    });
    this.dropoffBeacons.delete(jobId);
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
    // Sync external updates (e.g. Garage refuel/repair, LifePanel food, Reset)
    if (Math.abs(newSave.fuel - this.save.fuel) > 0.5) this.fuelLocal = newSave.fuel;
    if (Math.abs(newSave.health - this.save.health) > 0.5) this.healthLocal = newSave.health;
    if (Math.abs(newSave.energy - this.save.energy) > 0.5) this.energyLocal = newSave.energy;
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
    const effective = resolveEffectiveGraphicsPreset(preset);
    const rawDprCap = this.isSoftwareGl
      ? 1
      : effective === 'LOW'
        ? 1.0
        : effective === 'MEDIUM'
          ? Math.min(window.devicePixelRatio, 1.25)
          : effective === 'HIGH'
            ? Math.min(window.devicePixelRatio, 1.65)
            : Math.min(window.devicePixelRatio, 2.0);
    const dprCap = this.isMobileDevice ? Math.min(rawDprCap, 1.25) : rawDprCap;
    this.renderer.setPixelRatio(dprCap);
    this.composer?.setPixelRatio(dprCap);

    const shadowsOn = !this.isSoftwareGl && effective !== 'LOW' && !this.isSmallMobile;
    this.renderer.shadowMap.enabled = shadowsOn;
    this.sunLight.castShadow = shadowsOn;

    const shadowRes = this.isMobileDevice
      ? 512
      : effective === 'ULTRA'
        ? 2048
        : effective === 'HIGH'
          ? 1536
          : 1024;
    if (this.sunLight.shadow.mapSize.x !== shadowRes) {
      this.sunLight.shadow.mapSize.set(shadowRes, shadowRes);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    }

    if (this.bloomPass) {
      this.bloomPass.enabled = !this.isMobileDevice && (effective === 'HIGH' || effective === 'ULTRA');
      this.bloomPass.strength = effective === 'ULTRA' ? 0.28 : 0.18;
    }

    this.cullTrafficDist = effective === 'LOW' || this.isSmallMobile ? 135 : this.isMobileDevice ? 165 : effective === 'MEDIUM' ? 210 : 270;
    this.cullPedDist = effective === 'LOW' || this.isSmallMobile ? 74 : this.isMobileDevice ? 96 : effective === 'MEDIUM' ? 130 : 170;
    this.animPedDist = effective === 'LOW' || this.isSmallMobile ? 42 : this.isMobileDevice ? 54 : effective === 'MEDIUM' ? 76 : 98;

    this.fog.density = effective === 'LOW' || this.isSmallMobile ? 0.0038 : this.isMobileDevice ? 0.0032 : effective === 'MEDIUM' ? 0.0026 : 0.002;
    this.camera.far = effective === 'LOW' || this.isSmallMobile ? 260 : this.isMobileDevice ? 320 : effective === 'MEDIUM' ? 450 : 620;
    this.camera.updateProjectionMatrix();
  }

  public setScreen(screen: GameScreen): void {
    this.screen = screen;
    if (screen === 'PAUSED' || screen === 'TITLE') {
      this.keys.clear();
      this.touchInput = { throttle: 0, steer: 0, brake: 0, drift: false };
    } else if (screen === 'PLAYING') {
      this.audio.unlock();
      if (this.gameOver) {
        this.restartRun();
        return;
      }
    }
    this.emitHud();
  }

  private getModeSpec() {
    return GAME_MODES.find((m) => m.id === this.activeModeId) || GAME_MODES[0];
  }

  private clearWaitingPickups(): void {
    for (const w of this.waitingPickups) {
      this.scene.remove(w.marker);
      this.scene.remove(w.group);
      w.marker.traverse((obj) => {
        if ((obj as THREE.Sprite).isSprite) {
          const sp = obj as THREE.Sprite;
          sp.material.map?.dispose();
          sp.material.dispose();
        } else if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
          else m.material.dispose();
        }
      });
    }
    this.waitingPickups = [];
  }

  private spawnPotholeHazards(count: number): void {
    while (this.potholeGroup.children.length > 0) {
      const child = this.potholeGroup.children[0] as THREE.Mesh;
      this.potholeGroup.remove(child);
      child.geometry?.dispose();
      if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
      else child.material?.dispose();
    }
    this.potholes = [];
    const centers = [-180, -120, -60, 0, 60, 120, 180];
    const positions: Array<{ x: number; z: number }> = [];

    for (let i = 0; i < count; i++) {
      const axisZ = i % 2 === 0;
      const rc = centers[i % centers.length];
      const offset = ((i % 3) - 1) * 3.1;
      const along = ((i * 67) % 340) - 170;
      const x = axisZ ? rc + offset : along;
      const z = axisZ ? along : rc + offset;
      // Keep spawn zone, extended 200m flyover & wide flanking service roads clean
      if (Math.hypot(x, z - 12) < 20) continue;
      if (Math.abs(x) < 20.5 && z > 10 && z < 230) continue;
      if (ROAD_CENTERS.some((c) => Math.abs((axisZ ? z : x) - c) < 10)) continue;

      this.potholes.push({ x, z, r: 1.5 });
      positions.push({ x, z });
    }
    if (positions.length === 0) return;

    // 2 GPU InstancedMeshes instead of 108 individual draw calls
    const potholeGeo = new THREE.CircleGeometry(1.45, 12);
    const potholeMat = new THREE.MeshBasicMaterial({
      color: 0x161210,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    });
    const rimGeo = new THREE.RingGeometry(1.38, 1.65, 12);
    const rimMat = new THREE.MeshBasicMaterial({
      color: 0xb45309,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.72,
      polygonOffset: true,
      polygonOffsetFactor: -3,
    });

    const discInst = new THREE.InstancedMesh(potholeGeo, potholeMat, positions.length);
    const rimInst = new THREE.InstancedMesh(rimGeo, rimMat, positions.length);
    const dummy = new THREE.Object3D();
    positions.forEach((p, idx) => {
      dummy.rotation.set(-Math.PI / 2, 0, 0);
      dummy.position.set(p.x, 0.042, p.z);
      dummy.updateMatrix();
      discInst.setMatrixAt(idx, dummy.matrix);
      dummy.position.set(p.x, 0.045, p.z);
      dummy.updateMatrix();
      rimInst.setMatrixAt(idx, dummy.matrix);
    });
    discInst.instanceMatrix.needsUpdate = true;
    rimInst.instanceMatrix.needsUpdate = true;
    discInst.computeBoundingSphere();
    rimInst.computeBoundingSphere();
    this.potholeGroup.add(discInst, rimInst);
  }

  public startMode(modeId: GameModeId): void {
    const mode = GAME_MODES.find((m) => m.id === modeId) || GAME_MODES[0];
    this.activeModeId = mode.id;
    this.routeFareMultiplier = mode.fareMultiplier;
    this.routeLabel = mode.name;
    this.modeTimeRemaining = mode.timeLimitSec;
    this.runScorePoints = 0;
    this.runEarnings = 0;
    this.runTrips = 0;
    this.runDistanceKm = 0;
    this.runCombo = 0;
    this.potholesHit = 0;
    this.gameOver = null;
    this.arrestState = null;
    this.activeTickets = [];
    this.pendingScenario = null;
    this.onboardJobs = [];
    this.activeJob = null;
    this.clearAllDropoffBeacons();
    this.syncOnboardVisuals();

    const route = KANO_ROUTES.find((r) => r.id === this.activeRouteId) || KANO_ROUTES[0];
    this.px = route.spawnX;
    this.pz = route.spawnZ;
    this.onFlyover = false;
    this.slopePitch = 0;
    this.py = this.getSurfaceElevation(this.px, this.pz, 0.02, false);
    this.heading = route.spawnHeading;
    this.speed = 0;
    this.lateralVel = 0;
    this.steerAngle = 0;
    this.keys.clear();
    this.touchInput = { throttle: 0, steer: 0, brake: 0, drift: false };

    if (mode.startFuel !== null) {
      this.fuelLocal = mode.startFuel;
      this.callbacks.onSaveMutate((prev) => ({ ...prev, fuel: mode.startFuel! }));
    } else {
      this.fuelLocal = Math.max(this.save.fuel, 15);
    }
    if (mode.startHealth !== null) {
      this.healthLocal = mode.startHealth;
      this.callbacks.onSaveMutate((prev) => ({ ...prev, health: mode.startHealth! }));
    } else {
      this.healthLocal = Math.max(this.save.health, 20);
    }
    this.energyLocal = this.save.energy;

    this.spawnPotholeHazards(mode.potholeDensity === 'HIGH' ? 54 : 20);
    this.clearWaitingPickups();
    this.ensurePickups(28);
    this.audio.unlock();
    this.screen = 'PLAYING';
    trackEvent('mode_started', { modeId: mode.id });
    this.pushNotification(mode.name, mode.description, 'positive');
    this.emitHud();
  }

  public restartRun(): void {
    this.startMode(this.activeModeId);
  }

  public recoverAndResume(): void {
    const recovered = towAndRecoverVehicle({
      ...this.save,
      fuel: this.fuelLocal,
      health: this.healthLocal,
      energy: this.energyLocal,
    });
    this.fuelLocal = recovered.save.fuel;
    this.healthLocal = recovered.save.health;
    this.energyLocal = recovered.save.energy;
    this.callbacks.onSaveMutate((prev) => towAndRecoverVehicle(prev).save);
    this.gameOver = null;
    this.arrestState = null;
    this.activeTickets = [];
    this.speed = 0;
    this.px = 0;
    this.pz = 12;
    this.onFlyover = false;
    this.slopePitch = 0;
    this.py = this.getSurfaceElevation(0, 12, 0.02, false);
    this.heading = 0;
    this.lateralVel = 0;
    this.steerAngle = 0;
    this.keys.clear();
    this.touchInput = { throttle: 0, steer: 0, brake: 0, drift: false };
    this.screen = 'PLAYING';
    this.pushNotification('Towed & Refueled', `Back on the road (fee ₦${recovered.amount ?? 0}).`, 'positive');
    this.emitHud();
  }

  private triggerGameOver(reason: GameOverSummary['reason']): void {
    if (this.gameOver) return;
    const t = getTranslations(this.save.settings.language);
    const titles: Record<GameOverSummary['reason'], string> = {
      TIME_UP: t.timeUp,
      OUT_OF_FUEL: t.outOfFuel,
      WRECKED: t.wrecked,
      COMPLETED: t.runComplete,
    };
    const best = Math.max(this.save.bestRunScore, this.runScorePoints);
    this.gameOver = {
      reason,
      title: titles[reason],
      detail: `${this.runTrips} trips · ${this.runDistanceKm.toFixed(2)} km`,
      modeId: this.activeModeId,
      scorePoints: this.runScorePoints,
      runEarnings: this.runEarnings,
      tripsCompleted: this.runTrips,
      distanceKm: Number(this.runDistanceKm.toFixed(2)),
      walletAfter: this.save.cash,
      bestScore: best,
    };
    this.speed = 0;
    this.screen = 'GAME_OVER';
    this.callbacks.onSaveMutate((prev) => ({
      ...prev,
      fuel: this.fuelLocal,
      health: this.healthLocal,
      energy: this.energyLocal,
      bestRunScore: Math.max(prev.bestRunScore, this.runScorePoints),
    }));
    trackEvent('game_over', { reason, modeId: this.activeModeId, score: this.runScorePoints });
    this.emitHud();
  }

  public getDiagnosticsSnapshot(): EngineDiagnosticsSnapshot {
    const assetStats = this.assets.getStats();
    const gp = typeof navigator !== 'undefined' && navigator.getGamepads
      ? Array.from(navigator.getGamepads()).some(Boolean)
      : false;
    return {
      initialized: !this.disposed && Boolean(this.renderer),
      rendererMode: 'WEBGL',
      webglAvailable: !this.renderer.getContext().isContextLost(),
      isSoftwareGl: this.isSoftwareGl,
      assetsReady: this.assetsReady,
      assetsLoaded: assetStats.loaded,
      assetsTotal: assetStats.total,
      trafficCount: this.traffic.length,
      pedestrianCount: this.peds.length,
      pickupCount: this.waitingPickups.length,
      fps: this.fpsValue,
      audioUnlocked: this.audio.isUnlocked(),
      gamepadConnected: gp,
      lastError: this.lastError,
    };
  }

  public startRoute(routeId: string): void {
    const route = KANO_ROUTES.find((r) => r.id === routeId) || KANO_ROUTES[0];
    this.activeRouteId = route.id;
    this.routeFareMultiplier = route.fareMultiplier;
    this.routeLabel = route.name;
    this.px = route.spawnX;
    this.pz = route.spawnZ;
    this.onFlyover = false;
    this.slopePitch = 0;
    this.py = this.getSurfaceElevation(this.px, this.pz, 0.02, false);
    this.heading = route.spawnHeading;
    this.speed = 0;
    this.lateralVel = 0;
    this.steerAngle = 0;
    this.onboardJobs = [];
    this.activeJob = null;
    this.gameOver = null;
    this.clearAllDropoffBeacons();
    this.syncOnboardVisuals();

    if (route.recommendedTime !== this.save.settings.timeOfDayMode) {
      this.callbacks.onSaveMutate((prev) => ({
        ...prev,
        settings: { ...prev.settings, timeOfDayMode: route.recommendedTime },
      }));
    }

    // Tune road surface hazards cleanly per chosen world!
    if (route.id === 'city-express') {
      this.spawnPotholeHazards(0); // Smooth good city roads with zero potholes
    } else if (route.id === 'local-village') {
      this.spawnPotholeHazards(38); // Sandy bumpy local neighborhood
    } else {
      this.spawnPotholeHazards(20);
    }

    // Refresh waiting pickups near the new route hub & dispose previous sprites cleanly
    this.clearWaitingPickups();
    this.ensurePickups(28);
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
      const check = refuelVehicle({ ...this.save, fuel: this.fuelLocal });
      if (!check.ok) {
        this.pushNotification(
          check.reason === 'ALREADY_FULL' ? 'Tank Full' : 'Insufficient Cash',
          check.reason === 'ALREADY_FULL' ? 'No fuel needed right now.' : `Need cash to refuel at station.`,
          check.reason === 'ALREADY_FULL' ? 'info' : 'warning',
        );
        return;
      }
      this.fuelLocal = 100;
      this.callbacks.onSaveMutate((prev) => refuelVehicle({ ...prev, fuel: prev.fuel }).save);
      this.audio.playPickup();
      this.pushNotification('Refueled!', `Paid ₦${check.amount ?? 0} · Tank at 100%.`, 'positive');
    } else if (this.nearStation === 'REPAIR') {
      const check = repairVehicle({ ...this.save, health: this.healthLocal });
      if (!check.ok) {
        this.pushNotification(
          check.reason === 'ALREADY_FULL' ? 'Keke Solid' : 'Insufficient Cash',
          check.reason === 'ALREADY_FULL' ? 'No repairs needed right now.' : `Need cash for repairs.`,
          check.reason === 'ALREADY_FULL' ? 'info' : 'warning',
        );
        return;
      }
      this.healthLocal = 100;
      this.callbacks.onSaveMutate((prev) => repairVehicle({ ...prev, health: prev.health }).save);
      this.audio.playPickup();
      this.pushNotification('Repaired!', `Paid ₦${check.amount ?? 0} · Body restored to 100%.`, 'positive');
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
      const res = applyScenarioOutcome(
        { ...prev, fuel: this.fuelLocal, health: this.healthLocal, energy: this.energyLocal },
        choice,
      );
      this.fuelLocal = res.save.fuel;
      this.healthLocal = res.save.health;
      this.energyLocal = res.save.energy;
      return res.save;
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

  public cancelJob(jobId?: number): void {
    if (this.onboardJobs.length === 0) return;
    const targetId = jobId ?? this.activeJob?.id ?? this.onboardJobs[0].id;
    const idx = this.onboardJobs.findIndex((j) => j.id === targetId);
    if (idx < 0) return;
    const removed = this.onboardJobs[idx];
    this.onboardJobs.splice(idx, 1);
    this.removeDropoffBeaconForJob(removed.id);
    if (this.onboardJobs.length === 0 && this.streetChatter?.kind === 'GIST') this.streetChatter = null;
    this.syncOnboardVisuals();
    this.pushNotification('Fare Cancelled', `${removed.passengerName} stepped down.`, 'warning');
    this.emitHud();
  }

  private issueKarotaTicket(reason: string, fine: number, officerTitle = 'KAROTA Taskforce'): number {
    const res = applyEnforcementCharge(this.save, fine);
    if (res.charged > 0) {
      this.callbacks.onSaveMutate((prev) => applyEnforcementCharge(prev, fine).save);
    }
    const ticket: EnforcementTicket = {
      id: `TKT-${this.nextTicketSeq++}`,
      reason,
      fine,
      issuedAt: this.getSunClock().label,
    };
    const ev = evaluateKarotaTicket(this.activeTickets, ticket, KAROTA_TICKET_LIMIT, ARREST_PENALTY_FINE);
    this.activeTickets = ev.nextTickets;
    this.audio.playWhistle();
    this.audio.playCollision(0.32);

    if (ev.triggeredArrest) {
      this.speed = 0;
      this.lateralVel = 0;
      this.keys.clear();
      this.touchInput = { throttle: 0, steer: 0, brake: 0, drift: false };
      this.arrestState = {
        tickets: [...ev.nextTickets],
        penaltyFine: ev.arrestPenalty,
        totalOwed: ev.totalOwed,
        officerTitle,
      };
      this.audio.playHorn();
      this.pushNotification(
        'KAROTA CAPTURE & POLICE ARREST!',
        `Exceeded ${KAROTA_TICKET_LIMIT} tickets! Penalty fine: ₦${ev.arrestPenalty}.`,
        'warning',
      );
      this.emitHud();
    } else {
      const remain = KAROTA_TICKET_LIMIT - ev.ticketCount;
      this.pushNotification(
        `Ticket ${ev.ticketCount}/${KAROTA_TICKET_LIMIT} · -₦${res.charged}`,
        remain === 0
          ? `${reason} — WARNING: Next violation triggers arrest!`
          : `${reason} (${remain} left before arrest).`,
        'warning',
      );
    }
    return res.charged;
  }

  public settleArrest(): void {
    if (!this.arrestState) return;
    const penalty = this.arrestState.penaltyFine;
    const settled = settleKarotaArrest(this.save, penalty);
    if (settled.charged > 0) {
      this.callbacks.onSaveMutate((prev) => settleKarotaArrest(prev, penalty).save);
    }
    this.arrestState = null;
    this.activeTickets = [];
    this.redLightCooldown = 8;
    this.noParkingCooldown = 12;
    this.marketOverloadCooldown.clear();
    this.pushNotification(
      'Keke Released',
      settled.settledByService
        ? `Impound cleared (paid ₦${settled.charged} + community service). Drive safe!`
        : `Penalty paid (-₦${settled.charged}). Tickets reset to 0/${KAROTA_TICKET_LIMIT}.`,
      'positive',
    );
    this.emitHud();
  }

  public toggleRadio(): void {
    this.audio.unlock();
    this.audio.toggleRadio();
    this.emitHud();
  }

  public prevRadioStation(): void {
    this.audio.unlock();
    this.audio.prevRadioStation();
    this.emitHud();
  }

  public nextRadioStation(): void {
    this.audio.unlock();
    this.audio.nextRadioStation();
    this.emitHud();
  }

  public selectRadioStation(index: number): void {
    this.audio.unlock();
    this.audio.selectRadioStation(index);
    this.emitHud();
  }

  public toggleRadioAutoAdvance(): void {
    this.audio.unlock();
    this.audio.toggleRadioAutoAdvance();
    this.emitHud();
  }

  public loadUserAudioFiles(files: FileList | File[]): number {
    this.audio.unlock();
    const count = this.audio.loadUserAudioFiles(files);
    if (count > 0) {
      this.pushNotification('Radio Playlist Loaded', `${count} audio track${count > 1 ? 's' : ''} ready to play.`, 'positive');
    }
    this.emitHud();
    return count;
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
    // Authentic Kano street mix: 50% Keke NAPEP, 20% Motorcycle (Okada), 30% Cars/Buses/Trucks/KAROTA
    const poolKeys = [
      'keke-4', 'keke-5', 'keke-3', 'keke-4', 'keke-5',
      'keke-3', 'keke-4', 'keke-5', 'keke-3', 'keke-4',
      'okada', 'okada', 'okada', 'okada',
      'car-1190', 'suv-1402', 'bmw', 'kia', 'city_bus', 'truck-box',
    ];
    const riderShirts = [0x1d4ed8, 0x059669, 0xea580c, 0x7c3aed, 0xf8fafc, 0xca8a04];
    const maxPos = WORLD_HALF_SIZE - 30;
    const bikeFrames = [0x0f766e, 0xdc2626, 0x1d4ed8, 0xca8a04];

    for (let i = 0; i < count; i++) {
      // First 12 vehicles are explicitly seeded around the opening traffic stops & cross-streets
      // so the player immediately sees lively Kano traffic waiting at signals ahead!
      let axis: 'x' | 'z' = i % 2 === 0 ? 'z' : 'x';
      let dir: 1 | -1 = Math.random() > 0.5 ? 1 : -1;
      const roadPool = i < 28 ? [-120, -60, 0, 60, 120] : ROAD_CENTERS;
      let roadC = roadPool[i % roadPool.length];
      let laneOffset = axis === 'z' ? (dir === 1 ? -3.2 : 3.2) : (dir === 1 ? 3.2 : -3.2);
      let pos = i < 28 ? (Math.random() * 2 - 1) * 125 : (Math.random() * 2 - 1) * maxPos;

      if (i < 12) {
        const openingSlots: Array<[axis: 'x' | 'z', roadC: number, dir: 1 | -1, offset: number, pos: number]> = [
          ['z', 0, -1, 3.2, -14],
          ['z', 0, -1, 3.2, -24],
          ['z', 0, 1, -3.2, -36],
          ['z', 0, 1, -3.2, -46],
          ['x', 0, 1, 3.2, -16],
          ['x', 0, 1, 3.2, -26],
          ['x', 0, -1, -3.2, 18],
          ['x', 0, -1, -3.2, 29],
          ['x', -60, 1, 3.2, -14],
          ['x', -60, -1, -3.2, 16],
          ['z', 60, -1, 3.2, 14],
          ['z', -60, 1, -3.2, -18],
        ];
        const s = openingSlots[i];
        axis = s[0];
        roadC = s[1];
        dir = s[2];
        laneOffset = s[3];
        pos = s[4];
      } else if (axis === 'z' && roadC === 0 && i % 3 === 0) {
        // Put some Z-axis vehicles onto the wide flanking East & West service roads beside the flyover
        laneOffset = dir === 1 ? -11.5 : 11.5;
      }
      const laneCoord = roadC + laneOffset;

      // Include authentic bicycles WITH seated Hausa riders visibly along central Kano avenues
      const isBicycle = i === 2 || i === 7 || i === 12 || i === 17 || i === 24 || i === 31;
      if (isBicycle) {
        const bikeMesh = buildBicycleWithRider(
          bikeFrames[i % bikeFrames.length],
          riderShirts[i % riderShirts.length],
          riderShirts[(i + 3) % riderShirts.length],
        );
        this.scene.add(bikeMesh);
        const bikeAgent: TrafficAgent = {
          mesh: bikeMesh,
          axis,
          dir,
          laneCoord: roadC + (axis === 'z' ? (dir === 1 ? -4.8 : 4.8) : (dir === 1 ? 4.8 : -4.8)),
          pos,
          baseSpeed: 4.2 + Math.random() * 1.1,
          speed: 4.2,
          halfLen: 1.0,
          halfWidth: 0.45,
        };
        this.positionTraffic(bikeAgent);
        this.traffic.push(bikeAgent);
        continue;
      }

      const key = poolKeys[i % poolKeys.length];
      const fallbackKey = key.startsWith('keke') ? 'keke-4' : key === 'okada' ? 'okada' : 'car-1190';
      const usedKey = this.assets.has(key) ? key : this.assets.has(fallbackKey) ? fallbackKey : 'car-1190';
      const cloned = this.assets.clone(usedKey);
      let mesh: THREE.Group;
      let halfLen = 2.0;
      let halfWidth = 0.95;
      let mountedRider = false;
      const agentShirt = riderShirts[i % riderShirts.length];
      const agentPants = [0x1f2937, 0x334155, 0x3f3f46, 0x1e3a8a][i % 4];

      if (cloned) {
        mesh = cloned.group;
        const shirt = agentShirt;
        const pants = agentPants;

        // Mount seated riders on open vehicles only (okada & traffic keke driver); skip hidden rigs inside closed cars/buses/trucks for FPS!
        const paxShirt = riderShirts[(i + 2) % riderShirts.length];
        if (usedKey === 'okada') {
          const rider =
            this.createRealSeatedDriver(0.9, shirt, pants) ||
            buildOkadaRider(shirt, pants, paxShirt);
          rider.position.set(0, this.assets.has('man-suit') ? 0.28 : 0.06, -0.14);
          mesh.add(rider);
          mountedRider = true;
        } else if (usedKey.startsWith('keke')) {
          const driver = this.createRealSeatedDriver(0.84, shirt, pants);
          if (driver) {
            driver.position.set(0, 0.24, 0.32);
            mesh.add(driver);
            mountedRider = true;
          }
        }

        if (!this.sharedShadowMat) {
          this.sharedShadowMat = new THREE.MeshBasicMaterial({
            map: this.textures.contactShadow,
            transparent: true,
            depthWrite: false,
            opacity: 0.62,
          });
        }
        const sh = new THREE.Mesh(this.sharedShadowGeo, this.sharedShadowMat);
        sh.rotation.x = -Math.PI / 2;
        sh.scale.set(cloned.size.x * 1.18, cloned.size.z * 1.12, 1);
        sh.position.y = 0.03;
        mesh.add(sh);
        halfLen = Math.max(1.2, cloned.size.z * 0.45);
        halfWidth = Math.max(0.55, Math.min(1.28, cloned.size.x * 0.45));
      } else {
        mesh = buildTrafficVehicle(key === 'city_bus' ? 'bus' : key.startsWith('keke') ? 'keke' : 'sedan', 0xeab308, this.textures);
        halfWidth = key === 'city_bus' ? 1.25 : 0.95;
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
        halfWidth,
        desiredKey: key,
        currentKey: usedKey,
        hasRider: mountedRider,
        shirtHex: agentShirt,
        pantsHex: agentPants,
      };
      this.positionTraffic(agent);
      this.traffic.push(agent);
    }
  }

  private positionTraffic(t: TrafficAgent): void {
    const tx = t.axis === 'z' ? t.laneCoord : t.pos;
    const tz = t.axis === 'z' ? t.pos : t.laneCoord;
    // Cross-traffic along X & service-road traffic (|x| > 5.0) ALWAYS stay flat at ground level.
    // Only Z-axis vehicles traveling strictly inside the flyover lanes climb the 200m bridge deck!
    const onBridge =
      t.axis === 'z' &&
      Math.abs(t.laneCoord) <= FLYOVER_LANE_CLAMP_X &&
      tz >= FLYOVER_Z_START &&
      tz <= FLYOVER_Z_END;
    const ty = this.getSurfaceElevation(tx, tz, 0.02, onBridge);
    t.mesh.position.set(tx, ty, tz);
    if (t.axis === 'z') {
      t.mesh.rotation.y = t.dir === 1 ? 0 : Math.PI;
      t.mesh.rotation.x = onBridge ? -getFlyoverSlopeRad(tz) * t.dir : 0;
    } else {
      t.mesh.rotation.y = t.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
      t.mesh.rotation.x = 0;
    }
  }

  private spawnGlbPed(
    key: string,
    axis: 'x' | 'z',
    dir: 1 | -1,
    fixedCoord: number,
    pos: number,
    speed: number,
    role?: KanoCharacterRole,
  ): boolean {
    const cloned = this.assets.clone(key);
    if (!cloned) return false;
    cloned.group.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) (obj as THREE.Mesh).castShadow = false;
    });
    let mixer: THREE.AnimationMixer | undefined;
    if (cloned.animations.length > 0) {
      mixer = new THREE.AnimationMixer(cloned.group);
      const walkClip =
        cloned.animations.find((c) => /walk|run|move/i.test(c.name)) || cloned.animations[0];
      const action = mixer.clipAction(walkClip);
      action.timeScale = Math.max(0.6, speed * 0.72);
      action.play();
      // Immediately advance pose so rigged GLBs never flash in bind T-pose before first tick
      mixer.update(0.08);
    }
    this.scene.add(cloned.group);
    this.peds.push({
      group: cloned.group,
      axis,
      dir,
      fixedCoord,
      pos,
      speed,
      phase: Math.random() * Math.PI * 2,
      mixer,
      bobOffset: 0.04,
      role,
    });
    return true;
  }

  private spawnPedestrians(count: number): void {
    // Authentic Kano street crowd using real .glb models wherever available:
    // hijab-woman.glb, muslim-girl-lite.glb, hausa-man-flagging.glb, plus procedural
    // Almajiris (holding shiny kwano bowls) and Mai Amalanke wheelbarrow pushers.
    const hausaRobePairs: Array<[number, number]> = [
      [0xf5f0e6, 0x065f46],
      [0x1e3a8a, 0xd97706],
      [0x0f766e, 0xfef3c7],
      [0x7c2d12, 0xeab308],
      [0xe2e8f0, 0x1d4ed8],
    ];
    const hijabPairs: Array<[number, number]> = [
      [0x1e293b, 0xbe123c],
      [0x065f46, 0xfde68a],
      [0x4c1d95, 0xf472b6],
      [0x7c2d12, 0xfbbf24],
      [0x0f766e, 0xe2e8f0],
    ];
    const hawkerPairs: Array<[number, number]> = [
      [0xea580c, 0x065f46],
      [0xd946ef, 0xfacc15],
      [0x0284c7, 0xbe123c],
      [0x16a34a, 0xf97316],
    ];
    const almajiriPairs: Array<[number, number]> = [
      [0x64748b, 0xd4d4d8],
      [0x78716c, 0xcbd5e1],
      [0x57534e, 0xa8a29e],
    ];

    // Guaranteed natural-pose opening showcase right along Kofar Nassarawa / Zoo Road (zero T-pose!)
    const openingSpots: Array<{ role: KanoCharacterRole; x: number; z: number; dir: 1 | -1; speed: number; idx: number }> = [
      { role: 'hijab-woman', x: -7.6, z: 20, dir: 1, speed: 1.35, idx: 0 },
      { role: 'hijab-woman', x: 7.6, z: 18, dir: -1, speed: 1.4, idx: 1 },
      { role: 'hawker-female', x: 20.6, z: 26, dir: -1, speed: 1.28, idx: 2 },
      { role: 'hijab-woman', x: -20.6, z: 44, dir: 1, speed: 1.35, idx: 3 },
      { role: 'hijab-woman', x: 20.6, z: 52, dir: -1, speed: 1.42, idx: 4 },
      { role: 'hausa-man', x: 20.6, z: 22, dir: -1, speed: 1.3, idx: 0 },
    ];
    for (const s of openingSpots) {
      if (s.role === 'hijab-woman' && s.idx % 3 === 1 && this.spawnGlbPed('keke-female', 'z', s.dir, s.x, s.z, s.speed, 'hijab-woman')) {
        continue;
      }
      const pair =
        s.role === 'hausa-man'
          ? hausaRobePairs[s.idx % hausaRobePairs.length]
          : s.role === 'hawker-female'
            ? hawkerPairs[s.idx % hawkerPairs.length]
            : hijabPairs[s.idx % hijabPairs.length];
      const built = buildKanoCharacter(s.role, pair[0], pair[1]);
      this.scene.add(built.group);
      this.peds.push({
        group: built.group,
        axis: 'z',
        dir: s.dir,
        fixedCoord: s.x,
        pos: s.z,
        speed: s.speed,
        phase: s.idx * 0.85,
        bobOffset: 0.02,
        role: s.role,
        leftLeg: built.leftLeg,
        rightLeg: built.rightLeg,
        leftArm: built.leftArm,
        rightArm: built.rightArm,
      });
    }

    // Guaranteed wheelbarrow pushers (Mai Amalanke) visible immediately near spawn
    const openingPushers: Array<{ x: number; z: number; dir: 1 | -1; idx: number }> = [
      { x: -20.6, z: 28, dir: 1, idx: 0 },
      { x: 20.6, z: 36, dir: -1, idx: 1 },
      { x: -20.6, z: 56, dir: 1, idx: 2 },
    ];
    for (const op of openingPushers) {
      const pp = hausaRobePairs[op.idx % hausaRobePairs.length];
      const pusher = buildWheelbarrowPusher(pp[0], pp[1]);
      this.scene.add(pusher.group);
      this.peds.push({
        group: pusher.group,
        axis: 'z',
        dir: op.dir,
        fixedCoord: op.x,
        pos: op.z,
        speed: 1.05,
        phase: op.idx * 1.1,
        bobOffset: 0.02,
        role: 'hausa-man',
        isPusher: true,
        leftLeg: pusher.leftLeg,
        rightLeg: pusher.rightLeg,
        leftArm: pusher.leftArm,
        rightArm: pusher.rightArm,
      });
    }

    // Guaranteed Almajiri boys holding shiny kwano bowls right along opening sidewalks
    const openingAlmajiris: Array<{ x: number; z: number; dir: 1 | -1; idx: number }> = [
      { x: 7.6, z: 24, dir: -1, idx: 0 },
      { x: -7.6, z: 34, dir: 1, idx: 1 },
      { x: 20.6, z: 48, dir: -1, idx: 2 },
    ];
    for (const oa of openingAlmajiris) {
      const ap = almajiriPairs[oa.idx % almajiriPairs.length];
      const built = buildKanoCharacter('almajiri', ap[0], ap[1]);
      this.scene.add(built.group);
      this.peds.push({
        group: built.group,
        axis: 'z',
        dir: oa.dir,
        fixedCoord: oa.x,
        pos: oa.z,
        speed: 1.02,
        phase: oa.idx * 0.9,
        bobOffset: 0.02,
        role: 'almajiri',
        leftLeg: built.leftLeg,
        rightLeg: built.rightLeg,
        leftArm: built.leftArm,
        rightArm: built.rightArm,
      });
    }

    for (let i = 0; i < count; i++) {
      const axis: 'x' | 'z' = i % 2 === 0 ? 'z' : 'x';
      const dir: 1 | -1 = Math.random() > 0.5 ? 1 : -1;
      const roadPool = i < 28 ? [-120, -60, 0, 60, 120] : ROAD_CENTERS;
      const roadC = roadPool[Math.floor(Math.random() * roadPool.length)];
      const sideMag = axis === 'z' && roadC === 0 ? 20.8 : 7.8;
      const sideOffset = (Math.random() > 0.5 ? 1 : -1) * sideMag;
      const speed = 1.25 + Math.random() * 0.85;
      const pos = (Math.random() * 2 - 1) * (i < 28 ? 140 : 260);
      const roll = (i * 37) % 100;

      // Wheelbarrow pushers (Mai Amalanke) ~18% of sidewalk crowd
      if (i % 6 === 2) {
        const pusherPair = hausaRobePairs[i % hausaRobePairs.length];
        const pusher = buildWheelbarrowPusher(pusherPair[0], pusherPair[1]);
        this.scene.add(pusher.group);
        this.peds.push({
          group: pusher.group,
          axis,
          dir,
          fixedCoord: roadC + sideOffset,
          pos,
          speed: 0.95 + Math.random() * 0.35,
          phase: Math.random() * Math.PI * 2,
          bobOffset: 0.02,
          role: 'hausa-man',
          isPusher: true,
          leftLeg: pusher.leftLeg,
          rightLeg: pusher.rightLeg,
          leftArm: pusher.leftArm,
          rightArm: pusher.rightArm,
        });
        continue;
      }

      // Natural-pose GLB walkers only (keke-female & rigged man-suit); avoid static wide-arm T-pose GLBs
      if (roll < 32 && i % 4 === 0 && this.assets.has('keke-female')) {
        if (this.spawnGlbPed('keke-female', axis, dir, roadC + sideOffset, pos, speed, 'hijab-woman')) {
          continue;
        }
      }

      if (roll >= 32 && roll < 54 && i % 5 === 0 && this.assets.has('man-suit')) {
        if (this.spawnGlbPed('man-suit', axis, dir, roadC + sideOffset, pos, speed, 'hausa-man')) {
          continue;
        }
      }

      let role: KanoCharacterRole = 'hausa-man';
      let pair: [number, number] = hausaRobePairs[i % hausaRobePairs.length];
      if (roll < 32) {
        role = 'hijab-woman';
        pair = hijabPairs[i % hijabPairs.length];
      } else if (roll < 54) {
        role = 'hausa-man';
        pair = hausaRobePairs[i % hausaRobePairs.length];
      } else if (roll < 74) {
        role = 'hawker-female';
        pair = hawkerPairs[i % hawkerPairs.length];
      } else {
        role = 'almajiri';
        pair = almajiriPairs[i % almajiriPairs.length];
      }

      const built = buildKanoCharacter(role, pair[0], pair[1]);
      this.scene.add(built.group);
      this.peds.push({
        group: built.group,
        axis,
        dir,
        fixedCoord: roadC + sideOffset,
        pos,
        speed: role === 'hawker-female' ? speed * 0.85 : role === 'almajiri' ? speed * 0.78 : speed,
        phase: Math.random() * Math.PI * 2,
        bobOffset: 0.02,
        role,
        leftLeg: built.leftLeg,
        rightLeg: built.rightLeg,
        leftArm: built.leftArm,
        rightArm: built.rightArm,
      });
    }
  }

  /**
   * Non-graphic corner street-hazard touts (Yan Daba) standing near outer alley edges
   * with stick props so drivers learn to honk/keep clear at rough corners.
   */
  private spawnYanDabaCorners(): void {
    const spots: Array<[number, number]> = [
      [11, -42],
      [-11, -78],
      [71, -36],
      [-69, 44],
      [131, -84],
      [-131, -34],
      [51, 88],
      [-49, -104],
      [21.2, 148],
      [-21.2, 174],
    ];
    const palettes: Array<[number, number]> = [
      [0x18181b, 0xdc2626],
      [0x27272a, 0xea580c],
      [0x1c1917, 0xca8a04],
    ];
    spots.forEach(([x, z], idx) => {
      const [primary, accent] = palettes[idx % palettes.length];
      const ch = buildKanoCharacter('yan-daba', primary, accent);
      ch.group.position.set(x, 0.02, z);
      ch.group.rotation.y = x > 0 ? -Math.PI / 2 : Math.PI / 2;
      this.scene.add(ch.group);
      this.yanDabaSpots.push({
        x,
        z,
        group: ch.group,
        arm: ch.rightArm,
        phase: idx * 1.3,
        warned: false,
      });
    });
  }

  /**
   * Spawns real Kano enforcement & market systems:
   * - Muhiyi Magaji Rimingado Esq. Anti-Daba & Drugs patrol vehicles chasing fleeing suspects
   * - KAROTA officers (yellow shirt, black trousers) at busy roads & traffic stops
   * - Market loading ticket booths + overload check posts (> 5 passengers)
   * - Red-slashed NO PARKING signs along busy curbs
   */
  private spawnEnforcementUnits(): void {
    // 1. Articulated KAROTA Officers (yellow shirt, black trousers, animated halt/wave paddle — zero T-pose!)
    const spawnGlbKarota = (x: number, z: number, rotY: number, axis: 'ns' | 'ew', phase: number, isMarketOfficer: boolean) => {
      const rig = buildKarotaOfficer();
      rig.group.position.set(x, 0.06, z);
      rig.group.rotation.y = rotY;
      this.scene.add(rig.group);
      this.karotaPosts.push({ x, z, axis, group: rig.group, rig, paddleMat: rig.paddleMat, phase, isMarketOfficer });
    };

    KAROTA_TRAFFIC_POSTS.forEach((post, idx) => {
      spawnGlbKarota(post.x, post.z, post.rotY, post.axis, idx * 0.9, false);
    });

    // 2. Market Checkpoints (ticket booths + ticket collector + KAROTA overload officer)
    MARKET_CHECKPOINTS.forEach((mp, idx) => {
      const prop = buildMarketCheckpointProp(mp.name, mp.ticketFee, mp.overloadFine);
      prop.position.set(mp.x, 0, mp.z);
      prop.rotation.y = mp.rotY;
      this.scene.add(prop);

      // Market ticket collector standing beside booth (natural arms-down Hausa attendant — zero T-pose!)
      const collector = buildKanoCharacter('hausa-man', idx % 2 === 0 ? 0x065f46 : 0x1e3a8a, 0xfacc15);
      collector.group.position.set(mp.x + 8.6, 0.06, mp.z + 1.4);
      collector.group.rotation.y = -Math.PI / 2;
      this.scene.add(collector.group);

      // Real GLB KAROTA officer checking Keke NAPEP passenger count (> 5 overload check!)
      spawnGlbKarota(mp.x + 7.2, mp.z - 1.4, -Math.PI / 2, 'ns', idx * 1.4, true);
    });

    // 3. NO PARKING red-slashed signs along busy Kano curbs
    NO_PARKING_ZONES.forEach((np) => {
      const sign = buildNoParkingSign(np.fine);
      sign.position.set(np.signX, 0.04, np.signZ);
      sign.rotation.y = np.rotY;
      this.scene.add(sign);
    });

    // 4. Muhiyi Anti-Daba & Drugs Patrol Vehicles chasing fleeing suspects
    MUHIYI_PATROL_ROUTES.forEach((rt, idx) => {
      const rig = buildMuhiyiPatrolVehicle();
      const suspect = buildKanoCharacter('yan-daba', 0x18181b, idx % 2 === 0 ? 0xdc2626 : 0xf97316);
      this.scene.add(rig.group);
      this.scene.add(suspect.group);
      const unit: MuhiyiPatrolUnit = {
        id: rt.id,
        label: rt.label,
        axis: rt.axis,
        laneCoord: rt.laneCoord,
        dir: rt.dir,
        pos: rt.startPos,
        minPos: rt.minPos,
        maxPos: rt.maxPos,
        rig,
        suspect,
        suspectPos: rt.startPos + rt.dir * 26,
        suspectSideOffset: rt.dir === 1 ? -2.8 : 2.8,
        chasing: true,
        arrestTimer: 0,
        alertCooldown: 0,
      };
      this.positionMuhiyiUnit(unit);
      this.muhiyiPatrols.push(unit);
    });
  }

  private positionMuhiyiUnit(u: MuhiyiPatrolUnit): void {
    const px = u.axis === 'z' ? u.laneCoord : u.pos;
    const pz = u.axis === 'z' ? u.pos : u.laneCoord;
    u.rig.group.position.set(px, 0.02, pz);
    u.rig.group.rotation.y =
      u.axis === 'z' ? (u.dir === 1 ? 0 : Math.PI) : u.dir === 1 ? Math.PI / 2 : -Math.PI / 2;

    const sx = u.axis === 'z' ? u.laneCoord + u.suspectSideOffset : u.suspectPos;
    const sz = u.axis === 'z' ? u.suspectPos : u.laneCoord + u.suspectSideOffset;
    u.suspect.group.position.set(sx, 0.02, sz);
    u.suspect.group.rotation.y = u.rig.group.rotation.y;
  }

  private updateEnforcementSystems(dt: number, elapsed: number): void {
    // 1. Animate KAROTA officers (yellow shirt, black trousers) directing traffic & flagging overloads
    const isOverloaded = this.onboardJobs.length > 5;
    for (const kp of this.karotaPosts) {
      const dist = Math.hypot(kp.x - this.px, kp.z - this.pz);
      kp.group.visible = dist < this.cullPedDist + 30;
      if (!kp.group.visible) continue;

      const sig = this.getAxisSignal(kp.axis);
      const halt = sig === 'RED' || (kp.isMarketOfficer && isOverloaded && dist < 24);
      if (kp.paddleMat) kp.paddleMat.color.setHex(halt ? 0xef4444 : 0x22c55e);

      if (kp.mixer && dist < this.animPedDist) {
        kp.mixer.update(dt);
      } else if (kp.rig) {
        if (halt) {
          kp.rig.rightArm.rotation.x = -1.65 + Math.sin(elapsed * 8 + kp.phase) * 0.16;
          kp.rig.leftArm.rotation.x = Math.sin(elapsed * 2.5 + kp.phase) * 0.12;
        } else {
          kp.rig.rightArm.rotation.x = -1.05 + Math.sin(elapsed * 5.2 + kp.phase) * 0.48;
          kp.rig.leftArm.rotation.x = -0.35 + Math.sin(elapsed * 4.2 + kp.phase) * 0.25;
        }
      }
    }

    // 2. Muhiyi Anti-Daba & Drugs Patrol active chase AI
    for (const u of this.muhiyiPatrols) {
      if (u.alertCooldown > 0) u.alertCooldown = Math.max(0, u.alertCooldown - dt);

      const patrolX = u.axis === 'z' ? u.laneCoord : u.pos;
      const patrolZ = u.axis === 'z' ? u.pos : u.laneCoord;
      const nearPlayer = Math.hypot(patrolX - this.px, patrolZ - this.pz);
      u.rig.group.visible = nearPlayer < this.cullTrafficDist + 45;
      u.suspect.group.visible = nearPlayer < this.cullPedDist + 55;

      // Flash alternating red & blue roof lightbar (faster during pursuit/arrest)
      const strobeSpeed = u.chasing || u.arrestTimer > 0 ? 15 : 4.5;
      const phase = Math.floor(elapsed * strobeSpeed) % 2 === 0;
      u.rig.redLightMat.color.setHex(phase ? 0xef4444 : 0x450a0a);
      u.rig.blueLightMat.color.setHex(phase ? 0x172554 : 0x3b82f6);

      if (u.arrestTimer > 0) {
        u.arrestTimer -= dt;
        // Hold suspect steady in custody pause before next patrol pursuit
        u.suspect.leftLeg.rotation.x = 0;
        u.suspect.rightLeg.rotation.x = 0;
        u.suspect.leftArm.rotation.x = -2.2;
        u.suspect.rightArm.rotation.x = -2.2;
        if (u.arrestTimer <= 0) {
          u.suspectPos = u.pos + u.dir * 34;
          if (u.suspectPos > u.maxPos - 10 || u.suspectPos < u.minPos + 10) {
            u.dir = u.dir === 1 ? -1 : 1;
            u.suspectPos = u.pos + u.dir * 34;
          }
          u.chasing = true;
        }
        this.positionMuhiyiUnit(u);
        continue;
      }

      const gap = (u.suspectPos - u.pos) * u.dir;
      u.chasing = gap > 0 && gap < 48;
      const patrolSpeed = u.chasing ? 10.6 : 7.2;
      const suspectSpeed = u.chasing ? 7.4 : 3.2;

      u.pos += u.dir * patrolSpeed * dt;
      u.suspectPos += u.dir * suspectSpeed * dt;
      u.rig.wheels.forEach((w) => {
        w.rotation.x += patrolSpeed * dt * 2.1;
      });

      // Animate suspect sprinting away from patrol
      const runCycle = Math.sin(elapsed * (u.chasing ? 14 : 6) + (u.axis === 'z' ? 0 : 1.5));
      u.suspect.leftLeg.rotation.x = runCycle * (u.chasing ? 0.85 : 0.35);
      u.suspect.rightLeg.rotation.x = -runCycle * (u.chasing ? 0.85 : 0.35);
      u.suspect.leftArm.rotation.x = -runCycle * (u.chasing ? 0.78 : 0.3);
      u.suspect.rightArm.rotation.x = runCycle * (u.chasing ? 0.78 : 0.3);

      // Wrap patrol cleanly at corridor bounds
      if (u.pos > u.maxPos || u.pos < u.minPos) {
        u.dir = u.dir === 1 ? -1 : 1;
        u.pos = Math.max(u.minPos, Math.min(u.maxPos, u.pos));
        u.suspectPos = u.pos + u.dir * 28;
      }

      // Intercepted fleeing drug/anti-daba suspect!
      if (u.chasing && gap <= 4.8) {
        u.arrestTimer = 3.2;
        u.chasing = false;
        if (this.screen === 'PLAYING' && nearPlayer < 130 && u.alertCooldown <= 0) {
          u.alertCooldown = 20;
          this.pushNotification(
            'Muhiyi Anti-Daba Taskforce',
            `${u.label} intercepted a fleeing drug suspect!`,
            'positive',
          );
        }
      }

      this.positionMuhiyiUnit(u);
    }

    // Decrement market ticket durations & overload cooldowns
    for (const [k, t] of this.marketTicketExpiry.entries()) {
      if (t - dt <= 0) this.marketTicketExpiry.delete(k);
      else this.marketTicketExpiry.set(k, t - dt);
    }
    for (const [k, t] of this.marketOverloadCooldown.entries()) {
      if (t - dt <= 0) this.marketOverloadCooldown.delete(k);
      else this.marketOverloadCooldown.set(k, t - dt);
    }
    if (this.noParkingCooldown > 0) this.noParkingCooldown = Math.max(0, this.noParkingCooldown - dt);

    if (this.screen !== 'PLAYING' || this.py >= 1.2) {
      this.noParkingAlert = null;
      this.activeMarketTicketHud = null;
      this.noParkingTimer = 0;
      this.noParkingZoneId = null;
      return;
    }

    // 3. Market Entrance/Loading Tickets & Overload Checks (> 5 passengers)
    let currentTicket: HudSnapshot['activeMarketTicket'] = null;
    for (const mp of MARKET_CHECKPOINTS) {
      const rem = this.marketTicketExpiry.get(mp.id) || 0;
      if (rem > 0 && (!currentTicket || rem > currentTicket.secondsLeft)) {
        currentTicket = { marketName: mp.name, secondsLeft: Math.ceil(rem) };
      }

      const d = Math.hypot(this.px - mp.x, this.pz - mp.z);
      if (d > mp.radius) continue;

      // Sell entrance & loading ticket once per 3-minute window
      if (!this.marketTicketExpiry.has(mp.id)) {
        this.marketTicketExpiry.set(mp.id, mp.ticketDurationSec);
        const res = applyEnforcementCharge(this.save, mp.ticketFee);
        if (res.charged > 0) {
          this.callbacks.onSaveMutate((prev) => applyEnforcementCharge(prev, mp.ticketFee).save);
          this.pushNotification(
            `${mp.name} Ticket`,
            `Loading & entrance ticket paid (-₦${res.charged}) · Valid 3 min.`,
            'info',
          );
        } else {
          this.pushNotification(
            `${mp.name} Ticket`,
            'Low cash — market officer gave you a grace pass.',
            'info',
          );
        }
      }

      // Check Keke NAPEP for overloading above 5 passengers!
      const paxCount = this.onboardJobs.length;
      if (paxCount > mp.maxAllowedPassengers && !this.marketOverloadCooldown.has(mp.id)) {
        this.marketOverloadCooldown.set(mp.id, 30);
        this.issueKarotaTicket(
          `Overload (${paxCount}/${mp.maxAllowedPassengers} pax) at ${mp.name}`,
          mp.overloadFine,
          'KAROTA Market Patrol & Police',
        );
      }
    }
    this.activeMarketTicketHud = currentTicket;

    // 4. NO PARKING sign wrong-parking enforcement (with fair 3.5s grace window)
    let matchedZone: (typeof NO_PARKING_ZONES)[number] | null = null;
    for (const np of NO_PARKING_ZONES) {
      if (Math.hypot(this.px - np.x, this.pz - np.z) <= np.radius) {
        matchedZone = np;
        break;
      }
    }

    if (matchedZone && Math.abs(this.speed) < 0.9 && this.noParkingCooldown <= 0) {
      if (this.noParkingZoneId !== matchedZone.id) {
        this.noParkingZoneId = matchedZone.id;
        this.noParkingTimer = 0;
      }
      this.noParkingTimer += dt;
      const left = Math.max(0, matchedZone.graceSec - this.noParkingTimer);
      this.noParkingAlert = {
        label: matchedZone.label,
        secondsLeft: Math.ceil(left),
        fine: matchedZone.fine,
      };

      if (this.noParkingTimer >= matchedZone.graceSec) {
        this.noParkingTimer = 0;
        this.noParkingCooldown = 20;
        this.noParkingAlert = null;
        this.issueKarotaTicket(
          `Illegal Parking at ${matchedZone.label}`,
          matchedZone.fine,
          'KAROTA Enforcement & Police',
        );
      }
    } else {
      this.noParkingZoneId = null;
      this.noParkingTimer = 0;
      this.noParkingAlert = null;
    }
  }

  /**
   * Builds Kano shopping plazas, Rufaidah Yoghurt depots, provision stores,
   * roadside fruit/date/guava/pepper/meat tables + sellers, and the sandy Local Area road zone.
   */
  private spawnShopsAndLocalArea(): void {
    // 1. Visual red-laterite sandy overlay defining the unpaved Local Sand & Bumps Area
    const sandW = LOCAL_AREA_BOUNDS.maxX - LOCAL_AREA_BOUNDS.minX;
    const sandD = LOCAL_AREA_BOUNDS.maxZ - LOCAL_AREA_BOUNDS.minZ;
    const sandPatch = new THREE.Mesh(
      new THREE.PlaneGeometry(sandW, sandD),
      new THREE.MeshStandardMaterial({
        map: this.textures.lateriteGround,
        color: 0xd9a06c,
        roughness: 0.96,
        transparent: true,
        opacity: 0.88,
      }),
    );
    sandPatch.rotation.x = -Math.PI / 2;
    sandPatch.position.set(
      (LOCAL_AREA_BOUNDS.minX + LOCAL_AREA_BOUNDS.maxX) * 0.5,
      0.04,
      (LOCAL_AREA_BOUNDS.minZ + LOCAL_AREA_BOUNDS.maxZ) * 0.5,
    );
    sandPatch.receiveShadow = true;
    this.scene.add(sandPatch);

    // 2. Plazas, Rufaidah Yoghurt depots, provision stores, and roadside produce/meat tables
    const sellerColors = [0x15803d, 0x1d4ed8, 0xc2410c, 0xbe123c, 0x0f766e];
    KANO_SHOPS_AND_PLAZAS.forEach((spot, idx) => {
      const mesh =
        spot.kind === 'plaza' || spot.kind === 'rufaidah' || spot.kind === 'provision'
          ? buildKanoShopComplex(spot.kind, spot.title)
          : buildRoadsideTable(spot.kind);
      mesh.position.set(spot.x, 0.04, spot.z);
      mesh.rotation.y = spot.rotY;
      this.scene.add(mesh);

      // Natural-pose seller standing behind every roadside produce/meat table (zero T-pose!)
      if (spot.kind.endsWith('-table')) {
        const bx = -Math.sin(spot.rotY) * 1.1;
        const bz = -Math.cos(spot.rotY) * 1.1;
        const glbSeller = idx % 3 === 0 ? this.assets.clone('keke-female') : null;
        if (glbSeller) {
          glbSeller.group.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) (obj as THREE.Mesh).castShadow = false;
          });
          glbSeller.group.position.set(spot.x + bx, 0.04, spot.z + bz);
          glbSeller.group.rotation.y = spot.rotY;
          this.scene.add(glbSeller.group);
        } else {
          const seller = buildKanoCharacter(
            idx % 2 === 0 ? 'hijab-woman' : 'hausa-man',
            sellerColors[idx % sellerColors.length],
            0xfde047,
          );
          seller.group.position.set(spot.x + bx, 0.04, spot.z + bz);
          seller.group.rotation.y = spot.rotY;
          this.scene.add(seller.group);
        }
      }
    });
  }

  /**
   * Spawns ONLY real .glb livestock models (`goat.glb` here; `cow.glb` after Stage 2 streams).
   * Procedural / AI-generated dogs and goats have been completely removed.
   */
  private spawnAnimals(count: number): void {
    const addGlbAnimal = (key: string, x: number, z: number, speed: number): boolean => {
      const cloned = this.assets.clone(key);
      if (!cloned) return false;
      cloned.group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) (obj as THREE.Mesh).castShadow = false;
      });
      let mixer: THREE.AnimationMixer | undefined;
      if (cloned.animations.length > 0) {
        mixer = new THREE.AnimationMixer(cloned.group);
        const clip = cloned.animations.find((c) => /walk|idle|graze/i.test(c.name)) || cloned.animations[0];
        const action = mixer.clipAction(clip);
        action.timeScale = 0.85;
        action.play();
      }
      cloned.group.position.set(x, 0.04 + getLocalAreaBumpY(x, z), z);
      this.scene.add(cloned.group);
      this.animals.push({
        group: cloned.group,
        kind: 'goat',
        isGlb: true,
        mixer,
        x,
        z,
        homeX: x,
        homeZ: z,
        heading: Math.random() * Math.PI * 2,
        speed,
        phase: Math.random() * Math.PI * 2,
        turnTimer: 1.5 + Math.random() * 3.0,
      });
      return true;
    };

    // Guarantee real goat.glb models right beside the opening spawn corridor
    const openingGoats: Array<[number, number]> = [
      [-7.6, 22],
      [21.2, 34],
      [-21.2, 42],
    ];
    for (const [gx, gz] of openingGoats) {
      addGlbAnimal('goat', gx, gz, 1.05);
    }

    const anchors: Array<[number, number]> = [
      [-232, 114], [-248, 128], [-220, 138], [-264, 114], [-240, 146], [-210, 118],
      [-24.2, 54], [24.2, 84], [-24.2, 118], [24.2, 152],
      [-114, -50], [-128, -68], [114, -48], [128, -70],
      [-10, 12], [12, -16], [-52, 8], [52, -10],
    ];

    const goatCount = Math.min(count, 16);
    for (let i = 0; i < goatCount; i++) {
      const [ax, az] = anchors[i % anchors.length];
      const x = ax + (Math.random() - 0.5) * 8;
      const z = az + (Math.random() - 0.5) * 8;
      addGlbAnimal('goat', x, z, 1.05 + Math.random() * 0.25);
    }
  }

  /**
   * Called after Stage 2 background streaming completes to populate secondary real GLBs
   * (cow.glb cattle grazing along Local Village & roadside, plus hijab-woman-2 / keke-female walkers).
   */
  private mountSecondaryGlbShowcase(): void {
    const cowSpots: Array<[number, number]> = [
      [-234, 124],
      [-252, 134],
      [-21.8, 66],
      [22.4, 96],
    ];
    if (this.assets.has('cow')) {
      for (const [cx, cz] of cowSpots) {
        const cloned = this.assets.clone('cow');
        if (!cloned) continue;
        cloned.group.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) (obj as THREE.Mesh).castShadow = false;
        });
        let mixer: THREE.AnimationMixer | undefined;
        if (cloned.animations.length > 0) {
          mixer = new THREE.AnimationMixer(cloned.group);
          const action = mixer.clipAction(cloned.animations[0]);
          action.timeScale = 0.75;
          action.play();
        }
        cloned.group.position.set(cx, 0.04 + getLocalAreaBumpY(cx, cz), cz);
        this.scene.add(cloned.group);
        this.animals.push({
          group: cloned.group,
          kind: 'goat',
          isGlb: true,
          mixer,
          x: cx,
          z: cz,
          homeX: cx,
          homeZ: cz,
          heading: Math.random() * Math.PI * 2,
          speed: 0.75,
          phase: Math.random() * Math.PI * 2,
          turnTimer: 2.5 + Math.random() * 2.5,
        });
      }
    }

    if (this.assets.has('keke-female')) {
      this.spawnGlbPed('keke-female', 'z', -1, 20.6, 42, 1.36, 'hijab-woman');
    }

    // Upgrade any traffic agents spawned before Stage 2 to their exact real .glb model AND attach open-vehicle riders!
    for (const t of this.traffic) {
      if (t.desiredKey && t.currentKey !== t.desiredKey && this.assets.has(t.desiredKey)) {
        const cloned = this.assets.clone(t.desiredKey);
        if (!cloned) continue;
        const nextMesh = cloned.group;
        if (!this.sharedShadowMat) {
          this.sharedShadowMat = new THREE.MeshBasicMaterial({
            map: this.textures.contactShadow,
            transparent: true,
            depthWrite: false,
            opacity: 0.62,
          });
        }
        const sh = new THREE.Mesh(this.sharedShadowGeo, this.sharedShadowMat);
        sh.rotation.x = -Math.PI / 2;
        sh.scale.set(cloned.size.x * 1.18, cloned.size.z * 1.12, 1);
        sh.position.y = 0.03;
        nextMesh.add(sh);
        nextMesh.position.copy(t.mesh.position);
        nextMesh.rotation.copy(t.mesh.rotation);
        nextMesh.visible = t.mesh.visible;
        this.scene.remove(t.mesh);
        this.scene.add(nextMesh);
        t.mesh = nextMesh;
        t.currentKey = t.desiredKey;
        t.hasRider = false;
        t.halfLen = Math.max(1.2, cloned.size.z * 0.45);
        t.halfWidth = Math.max(0.55, Math.min(1.28, cloned.size.x * 0.45));
      }

      // Attach seated rider ONLY on open vehicles (okada & traffic keke driver) for mobile FPS!
      if (!t.hasRider && t.currentKey) {
        const shirt = t.shirtHex ?? 0x1d4ed8;
        const pants = t.pantsHex ?? 0x1f2937;
        if (t.currentKey === 'okada') {
          const rider =
            this.createRealSeatedDriver(0.9, shirt, pants) ||
            buildOkadaRider(shirt, pants, 0xf59e0b);
          rider.position.set(0, this.assets.has('man-suit') ? 0.28 : 0.06, -0.14);
          t.mesh.add(rider);
          t.hasRider = true;
        } else if (t.currentKey.startsWith('keke')) {
          const driver = this.createRealSeatedDriver(0.84, shirt, pants);
          if (driver) {
            driver.position.set(0, 0.24, 0.32);
            t.mesh.add(driver);
            t.hasRider = true;
          }
        }
      }
    }
  }

  private updateAnimals(dt: number, elapsed: number): void {
    for (const a of this.animals) {
      const dist = Math.hypot(a.x - this.px, a.z - this.pz);
      a.group.visible = dist < this.cullPedDist;
      if (!a.group.visible) continue;

      a.turnTimer -= dt;
      if (a.turnTimer <= 0) {
        a.turnTimer = 1.6 + Math.random() * 2.8;
        const distHome = Math.hypot(a.x - a.homeX, a.z - a.homeZ);
        if (distHome > 9) {
          a.heading = Math.atan2(a.homeX - a.x, a.homeZ - a.z);
        } else {
          a.heading += (Math.random() - 0.5) * 1.9;
        }
      }

      a.x += Math.sin(a.heading) * a.speed * dt;
      a.z += Math.cos(a.heading) * a.speed * dt;
      a.group.position.set(a.x, 0.04 + getLocalAreaBumpY(a.x, a.z), a.z);
      a.group.rotation.y = a.heading;

      if (dist < this.animPedDist) {
        if (a.mixer) {
          a.mixer.update(dt);
        } else if (!a.isGlb && a.rig) {
          a.phase += dt * (a.kind === 'chicken' ? 9 : 6.5);
          const swing = Math.sin(a.phase);
          if (a.kind === 'chicken') {
            a.rig.head.rotation.x = Math.max(0, swing) * 0.45;
            a.rig.legs[0].rotation.x = swing * 0.35;
            a.rig.legs[1].rotation.x = -swing * 0.35;
          } else {
            a.rig.legs.forEach((leg, li) => {
              leg.rotation.x = (li % 2 === 0 ? swing : -swing) * 0.42;
            });
            if (a.rig.tail) {
              a.rig.tail.rotation.z = Math.sin(elapsed * 8 + a.phase) * 0.3;
            }
          }
        }
      }
    }
  }

  private ensurePickups(targetCount: number): void {
    const points = this.world?.pickupPoints || [];
    if (points.length < 2) return;
    // Waiting passengers use natural-pose characters (animated man-suit, keke-female & articulated waving locals — zero T-pose!)
    const waitingRoles: KanoCharacterRole[] = ['hijab-woman', 'hausa-man', 'hawker-female', 'hijab-woman'];
    const waitingPalettes: Array<[number, number]> = [
      [0x065f46, 0xfde68a],
      [0x1e3a8a, 0xf59e0b],
      [0xbe123c, 0xfacc15],
      [0x0f766e, 0xe2e8f0],
    ];
    let guard = 0;

    // Recycle far-away waiting pickups so passengers always stay bustling around the player
    for (let i = this.waitingPickups.length - 1; i >= 0; i--) {
      const w = this.waitingPickups[i];
      if (Math.hypot(w.job.originX - this.px, w.job.originZ - this.pz) > 190) {
        this.scene.remove(w.marker);
        this.scene.remove(w.group);
        this.waitingPickups.splice(i, 1);
      }
    }

    // Guarantee waving starter passengers along the outer sidewalk curbs beside the widened service roads
    const starterOrigins =
      Math.hypot(this.px, this.pz - 12) < 40 && this.waitingPickups.length < 6
        ? [
            { x: -20.6, z: 30, label: 'Kofar Nassarawa' },
            { x: 20.6, z: 38, label: 'Zoo Road' },
            { x: -20.6, z: 50, label: 'Bata Junction' },
            { x: 20.6, z: 74, label: 'Murtala Mohammed' },
            { x: -7.4, z: 8, label: 'Emir Palace Rd' },
            { x: 7.4, z: -12, label: 'Central Mosque' },
          ]
        : [];
    let starterIdx = 0;

    const nearbySorted = [...points].sort(
      (a, b) => Math.hypot(a.x - this.px, a.z - this.pz) - Math.hypot(b.x - this.px, b.z - this.pz),
    );
    const nearPool = nearbySorted.slice(0, Math.min(36, nearbySorted.length));

    while (this.waitingPickups.length < targetCount && guard < 140) {
      guard++;
      const wantStarter = starterIdx < starterOrigins.length;
      const wantNear = this.waitingPickups.length < 10;
      const pool = wantNear ? nearPool : points;
      const origin = wantStarter
        ? starterOrigins[starterIdx++]
        : pool[Math.floor(Math.random() * pool.length)];
      if (
        !wantStarter &&
        this.waitingPickups.some((w) => Math.hypot(w.job.originX - origin.x, w.job.originZ - origin.z) < 22)
      ) {
        continue;
      }
      if (
        wantStarter &&
        this.waitingPickups.some((w) => Math.hypot(w.job.originX - origin.x, w.job.originZ - origin.z) < 8)
      ) {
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

      const paxName = PASSENGER_NAMES[Math.floor(Math.random() * PASSENGER_NAMES.length)];
      const marker = this.createBeacon(0xf59e0b, 3.0, 12);
      const sign = this.createRoadSignSprite(
        `PICKUP · ₦${baseFare}`,
        paxName,
        `To ${dest.label} (${origin.label})`,
        '#f59e0b',
      );
      sign.position.set(0, 4.95, 0);
      marker.add(sign);
      marker.position.set(origin.x, 0, origin.z);
      this.scene.add(marker);

      let pGroup: THREE.Group | null = null;
      let mixer: THREE.AnimationMixer | undefined;
      let rightArm: THREE.Mesh | undefined;

      const useGlbMan = guard % 4 === 0 && this.assets.has('man-suit');
      const useGlbFemale = guard % 4 === 1 && this.assets.has('keke-female');
      if (useGlbMan || useGlbFemale) {
        const cloned = this.assets.clone(useGlbMan ? 'man-suit' : 'keke-female');
        if (cloned) {
          pGroup = cloned.group;
          if (cloned.animations.length > 0) {
            mixer = new THREE.AnimationMixer(pGroup);
            const wave =
              cloned.animations.find((c) => /clap|wave|idle/i.test(c.name)) || cloned.animations[0];
            mixer.clipAction(wave).play();
            mixer.update(0.08);
          }
        }
      }
      if (!pGroup) {
        const role = waitingRoles[guard % waitingRoles.length];
        const pal = waitingPalettes[guard % waitingPalettes.length];
        const built = buildKanoCharacter(role, pal[0], pal[1]);
        pGroup = built.group;
        rightArm = built.rightArm;
      }

      pGroup.position.set(origin.x, 0.04, origin.z);
      this.scene.add(pGroup);

      this.waitingPickups.push({
        job: {
          id: this.nextJobId++,
          passengerName: paxName,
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
      _colA.set(0xcce2f7);
      _colB.set(0xe9d8bc).lerp(_colA, Math.min(1, (elev - 0.35) / 0.5) * 0.4);
      this.sunLight.color.set(0xfff2d6);
      this.sunLight.intensity = 2.45 + (elev - 0.35) * 0.35;
      this.hemiLight.color.set(0xcde6ff);
      this.hemiLight.groundColor.set(0xa67449);
      this.hemiLight.intensity = 0.92;
      this.rimLight.intensity = 0.65;
      this.scene.environmentIntensity = 0.82;
      this.renderer.toneMappingExposure = 1.06;
    } else if (elev > 0.0) {
      const t = elev / 0.35;
      _colB.set(0xe89b5e).lerp(new THREE.Color(0xe9d8bc), t);
      this.sunLight.color.set(0xffbf76);
      this.sunLight.intensity = 1.55 + t * 0.9;
      this.hemiLight.color.set(0xf5c49a);
      this.hemiLight.groundColor.set(0x7c4e31);
      this.hemiLight.intensity = 0.78 + t * 0.16;
      this.rimLight.intensity = 0.56;
      this.scene.environmentIntensity = 0.68 + t * 0.14;
      this.renderer.toneMappingExposure = 1.1;
    } else {
      // Rich starry Kano midnight-blue night sky (matching real Kano night flyover photos)
      _colB.set(0x0f1b32);
      this.sunLight.color.set(0xb8cff5);
      this.sunLight.intensity = 0.95;
      this.hemiLight.color.set(0x52749e);
      this.hemiLight.groundColor.set(0x3f2e1f);
      this.hemiLight.intensity = 0.86;
      this.rimLight.intensity = 0.52;
      this.scene.environmentIntensity = 0.54;
      this.renderer.toneMappingExposure = 1.32;
    }

    (this.scene.background as THREE.Color).copy(_colB);
    this.fog.color.copy(_colB);

    const isNight = elev < 0.08;
    if (this.world) {
      this.world.lampBulbMat.emissiveIntensity = isNight ? 4.2 : elev < 0.25 ? 1.2 : 0.14;
    }
    if (this.keke?.headlightMat) {
      this.keke.headlightMat.emissiveIntensity = isNight ? 3.4 : 0.55;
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
    const mode = this.getModeSpec();
    const spec = this.getActiveVehicleSpec();
    const pt = POWERTRAINS.find((p) => p.id === this.save.activePowertrain) || POWERTRAINS[0];
    const up = this.save.upgrades;
    const tiredFactor = this.energyLocal <= 10 ? 0.78 : 1.0;
    const damageFactor = this.healthLocal < 30 ? 0.8 : 1.0;
    const loadFactor = 1 - Math.min(this.onboardJobs.length, 8) * 0.024;
    const maxSpeed = spec.maxSpeed * 0.68 * pt.maxSpeedMultiplier * (1 + up.engine * 0.08) * tiredFactor * damageFactor * (0.9 + loadFactor * 0.1);
    const accelPower = spec.accel * 0.62 * pt.accelMultiplier * (1 + up.engine * 0.1) * loadFactor;
    const brakingPower = spec.braking * 1.25 * (1 + up.tires * 0.08);
    const handling = spec.handling * (1 + up.tires * 0.07) * (0.92 + loadFactor * 0.08);
    const suspStiff = 1 + up.suspension * 0.22;

    // Optional Gamepad API support
    let gpThrottle = 0;
    let gpBrake = 0;
    let gpSteer = 0;
    let gpDrift = false;
    if (typeof navigator !== 'undefined' && navigator.getGamepads) {
      const gp = Array.from(navigator.getGamepads()).find((g): g is Gamepad => Boolean(g));
      if (gp) {
        const axisX = gp.axes[0] ?? 0;
        if (Math.abs(axisX) > 0.14) gpSteer = -axisX;
        gpThrottle = Math.max(gp.buttons[7]?.value ?? 0, gp.axes[1] < -0.2 ? -gp.axes[1] : 0);
        gpBrake = Math.max(gp.buttons[6]?.value ?? 0, gp.axes[1] > 0.2 ? gp.axes[1] : 0);
        gpDrift = Boolean(gp.buttons[0]?.pressed || gp.buttons[4]?.pressed);
        if (gp.buttons[1]?.pressed) this.honk();
      }
    }

    const keyThrottle = this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0;
    const keyBrake = this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0;
    const keyLeft = this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0;
    const keyRight = this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0;
    const keyDrift = this.keys.has('Space');

    const throttle = Math.max(keyThrottle, this.touchInput.throttle, gpThrottle);
    const brake = Math.max(keyBrake, this.touchInput.brake, gpBrake);
    const steerIn = THREE.MathUtils.clamp(keyLeft - keyRight + this.touchInput.steer + gpSteer, -1, 1);
    const drift = keyDrift || this.touchInput.drift || gpDrift;

    // Mode timer countdown
    if (mode.timeLimitSec !== null && this.modeTimeRemaining !== null) {
      this.modeTimeRemaining = Math.max(0, this.modeTimeRemaining - dt);
      if (this.modeTimeRemaining <= 0) {
        this.triggerGameOver('TIME_UP');
        return;
      }
    }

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

    const targetSteer = THREE.MathUtils.clamp(steerIn, -1, 1) * 0.42;
    // Balanced steering response: crisp & agile around Kano traffic without twitching or feeling sluggish
    const steerDamp = Math.abs(targetSteer) < Math.abs(this.steerAngle) ? 8.8 : 6.8;
    this.steerAngle = THREE.MathUtils.damp(this.steerAngle, targetSteer, steerDamp, dt);

    const speedTurnFactor = THREE.MathUtils.clamp(Math.abs(this.speed) / 4.2, 0, 1);
    const highSpeedStability = 1 / (1 + Math.abs(this.speed) * 0.042);
    const reverseSign = this.speed >= -0.2 ? 1 : -1;
    const angularVel = this.steerAngle * handling * speedTurnFactor * highSpeedStability * (drift ? 1.3 : 1.0) * reverseSign * 1.02;
    this.heading += angularVel * dt;

    const targetLat = drift ? -angularVel * Math.abs(this.speed) * 0.09 : 0;
    this.lateralVel = THREE.MathUtils.damp(this.lateralVel, targetLat, onRoad ? 9.5 : 5.5, dt);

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

    // Seamless endless city wrap inside the built-up grid (±300, exact multiple of 60m block size)
    // so both sides of every road stay lined with dense Kano buildings forever!
    const wrapHalf = 300;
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
      this.camLookTarget.x += wrapDx;
      this.camLookTarget.z += wrapDz;
      this.sunLight.position.x += wrapDx;
      this.sunLight.position.z += wrapDz;
      this.sunLight.target.position.x += wrapDx;
      this.sunLight.target.position.z += wrapDz;
    }

    // Building & landmark collisions (height-aware so elevated drivers clear viaduct piers!)
    const r = 1.05;
    let collided = false;
    let impactSpeed = 0;
    for (const box of this.world.colliders) {
      const push = resolveCircleColliderPush(this.px, this.pz, this.py, r, box);
      if (push) {
        this.px = push.x;
        this.pz = push.z;
        const vn = this.speed * (fwdX * push.nx + fwdZ * push.nz);
        if (vn < 0) {
          impactSpeed = Math.max(impactSpeed, Math.abs(vn));
          // Cancel velocity along impact normal so glancing hits slide cleanly instead of wedging
          this.speed -= vn * 1.15;
          if (Math.abs(this.speed) < 0.75) this.speed = 0;
        }
        this.lateralVel *= 0.45;
        collided = true;
      }
    }

    // Traffic collisions using oriented boxes (prevents city buses from acting as giant bridge-blocking circles!)
    for (const t of this.traffic) {
      if (Math.abs(this.py - t.mesh.position.y) > 1.6) continue;
      const tx = t.axis === 'z' ? t.laneCoord : t.pos;
      const tz = t.axis === 'z' ? t.pos : t.laneCoord;
      const hx = (t.axis === 'z' ? t.halfWidth : t.halfLen) + 0.82;
      const hz = (t.axis === 'z' ? t.halfLen : t.halfWidth) + 0.82;
      const dx = this.px - tx;
      const dz = this.pz - tz;
      const ox = hx - Math.abs(dx);
      const oz = hz - Math.abs(dz);
      if (ox > 0 && oz > 0) {
        let nx = 0;
        let nz = 0;
        if (ox < oz) {
          nx = dx >= 0 ? 1 : -1;
          this.px += nx * ox;
        } else {
          nz = dz >= 0 ? 1 : -1;
          this.pz += nz * oz;
        }
        const vn = this.speed * (fwdX * nx + fwdZ * nz);
        if (vn < 0) {
          impactSpeed = Math.max(impactSpeed, Math.abs(vn) * 0.85 + 2.5);
          this.speed -= vn * 1.15;
          if (Math.abs(this.speed) < 0.75) this.speed = 0;
        }
        this.lateralVel *= 0.4;
        t.speed = Math.min(t.speed, 1.5);
        collided = true;
      }
    }

    if (this.collisionCooldown > 0) this.collisionCooldown -= dt;
    if (collided && impactSpeed > 3.2 && this.collisionCooldown <= 0) {
      this.collisionCooldown = 0.45;
      const dmg = mode.allowDamage ? Math.min(16, impactSpeed * 0.62) / (1 + up.suspension * 0.15) : 0;
      this.shakeTime = 0.25;
      this.shakeMag = Math.min(0.45, impactSpeed * 0.025);
      this.audio.playCollision(impactSpeed / 18);
      this.emitDust(this.px, 0.7, this.pz, 5);
      if (this.onboardJobs.length > 0 && mode.allowDamage) {
        this.onboardJobs.forEach((j) => {
          j.rideQuality = Math.max(25, j.rideQuality - dmg * 1.6);
        });
      }
      if (mode.allowDamage) {
        this.healthLocal = Math.max(0, this.healthLocal - dmg);
        if (this.healthLocal <= 0) {
          this.triggerGameOver('WRECKED');
          return;
        }
      }
    }

    // Visible pothole hazard checks
    if (this.collisionCooldown <= 0 && Math.abs(this.speed) > 4.5 && this.py < 0.35) {
      for (const ph of this.potholes) {
        if (Math.hypot(this.px - ph.x, this.pz - ph.z) < ph.r + 0.9) {
          this.collisionCooldown = 0.65;
          this.potholesHit += 1;
          this.shakeTime = 0.14;
          this.shakeMag = 0.14;
          // Smooth gentle vertical wheel bump instead of jerky sudden nose-dive
          this.suspBumpY = 0.09;
          this.audio.playCollision(0.42);
          if (mode.allowDamage) {
            const pDmg = (mode.potholeDensity === 'HIGH' ? 7.5 : 2.5) / (1 + up.suspension * 0.2);
            this.healthLocal = Math.max(0, this.healthLocal - pDmg);
            if (this.onboardJobs.length > 0) {
              this.onboardJobs.forEach((j) => {
                j.rideQuality = Math.max(25, j.rideQuality - pDmg * 1.3);
              });
            }
            if (this.healthLocal <= 0) {
              this.triggerGameOver('WRECKED');
              return;
            }
          }
          this.pushNotification('Pothole Hit!', 'Watch the amber road rings ahead.', 'warning');
          break;
        }
      }
    }

    // STRICT FLYOVER PHYSICS:
    //  1. Entering the flyover is ONLY allowed at the South (Z≈20 heading N) or North (Z≈220 heading S) mouths!
    //  2. Ground vehicles beside the ramp hit SOLID concrete retaining walls (X=±5.95) and bounce off cleanly.
    //  3. Bridge vehicles on top stay safely inside Jersey parapet guardrails (X=±4.45) — impossible to fall sideways!
    if (!this.onFlyover) {
      if (this.py < 0.75 && isFlyoverRampEntrance(this.px, this.pz, this.heading)) {
        this.onFlyover = true;
      } else {
        // Solid concrete retaining embankment walls along South & North ramps (block ground side-entry 100%!)
        const inSouthRampZ = this.pz >= FLYOVER_Z_START + 0.4 && this.pz <= FLYOVER_Z_RAMP_SOUTH_END + 0.8;
        const inNorthRampZ = this.pz >= FLYOVER_Z_RAMP_NORTH_START - 0.8 && this.pz <= FLYOVER_Z_END - 0.4;
        if ((inSouthRampZ || inNorthRampZ) && Math.abs(this.px) < FLYOVER_WALL_OUTER_X + 0.95) {
          const hitAbutmentEnd =
            Math.abs(this.px) <= FLYOVER_DECK_HALF_W - 0.4 &&
            ((inSouthRampZ && this.pz > FLYOVER_Z_RAMP_SOUTH_END - 2.0) ||
              (inNorthRampZ && this.pz < FLYOVER_Z_RAMP_NORTH_START + 2.0));
          if (hitAbutmentEnd) {
            // Push cleanly back out from the ramp end abutment along Z instead of sideways-teleporting!
            this.pz = inSouthRampZ ? FLYOVER_Z_RAMP_SOUTH_END + 1.0 : FLYOVER_Z_RAMP_NORTH_START - 1.0;
            this.speed *= -0.2;
          } else {
            const pushSide = this.px >= 0 ? 1 : -1;
            this.px = pushSide * (FLYOVER_WALL_OUTER_X + 0.95);
            this.lateralVel = 0;
            if (Math.abs(this.speed) > 3) {
              this.speed *= 0.86;
            }
          }
          if (Math.abs(this.speed) > 3 && this.collisionCooldown <= 0) {
            this.collisionCooldown = 0.4;
            this.audio.playCollision(0.32);
          }
        }
      }
    } else {
      // Exited cleanly past South or North ramp mouth onto flat ground asphalt
      if (this.pz < FLYOVER_Z_START - 0.5 || this.pz > FLYOVER_Z_END + 0.5) {
        this.onFlyover = false;
      } else if (Math.abs(this.px) > FLYOVER_LANE_CLAMP_X) {
        // Solid Jersey parapet guardrail keeps bridge drivers safely on the deck!
        this.px = Math.sign(this.px) * FLYOVER_LANE_CLAMP_X;
        this.lateralVel = 0;
        if (Math.abs(this.speed) > 4) {
          this.speed *= 0.88;
          if (this.collisionCooldown <= 0) {
            this.collisionCooldown = 0.38;
            this.audio.playCollision(0.28);
          }
        }
      }
    }

    const targetGroundY = this.getSurfaceElevation(this.px, this.pz, this.py, this.onFlyover);
    const climbRate = targetGroundY > this.py ? 18 : 14;
    this.py = THREE.MathUtils.damp(this.py, targetGroundY, climbRate, dt);

    const aheadY = this.getSurfaceElevation(this.px + fwdX * 1.8, this.pz + fwdZ * 1.8, this.py, this.onFlyover);
    const backY = this.getSurfaceElevation(this.px - fwdX * 1.8, this.pz - fwdZ * 1.8, this.py, this.onFlyover);
    const targetSlopePitch = Math.atan2(backY - aheadY, 3.6);
    this.slopePitch = THREE.MathUtils.damp(this.slopePitch, THREE.MathUtils.clamp(targetSlopePitch, -0.12, 0.12), 4.8, dt);

    // Responsive yet planted Keke NAPEP body lean without excessive tipping
    const targetPitch = (throttle > 0 ? -0.014 : brake > 0 && this.speed > 2 ? 0.018 : 0) / suspStiff;
    const targetRoll = THREE.MathUtils.clamp(angularVel * Math.abs(this.speed) * 0.0011, -0.042, 0.042) / suspStiff;
    this.suspPitch = THREE.MathUtils.damp(this.suspPitch, targetPitch, 6.2, dt);
    this.suspRoll = THREE.MathUtils.damp(this.suspRoll, targetRoll, 6.8, dt);
    this.suspBumpY = THREE.MathUtils.damp(this.suspBumpY, 0, 8.2, dt);

    this.wheelSpin += (this.speed / 0.29) * dt;
    this.keke.root.position.set(this.px, this.py + this.suspBumpY, this.pz);
    this.keke.root.rotation.y = this.heading;
    this.keke.bodyGroup.rotation.x = this.suspPitch + this.slopePitch;
    this.keke.bodyGroup.rotation.z = this.suspRoll;
    if (this.keke.frontFork) this.keke.frontFork.rotation.y = this.steerAngle;
    if (this.keke.wheels) this.keke.wheels.forEach((w) => (w.rotation.x = this.wheelSpin));
    if (this.keke.taillightMat) this.keke.taillightMat.emissiveIntensity = brake > 0 || drift ? 2.6 : 0.45;

    if (Math.abs(this.speed) > 0.5) {
      this.runDistanceKm += movedDist / 1000;
      if (mode.allowFuelDrain) {
        const tankBonus = 1 + up.tank * 0.2;
        const burn = ((0.065 + throttle * 0.055) * pt.fuelBurnMultiplier) / tankBonus;
        this.fuelLocal = Math.max(0, this.fuelLocal - burn * dt);
        if (this.fuelLocal <= 0) {
          this.triggerGameOver('OUT_OF_FUEL');
          return;
        }
      }
      if (mode.allowScenarios) {
        this.energyLocal = Math.max(0, this.energyLocal - 0.12 * dt);
        if (this.energyLocal < 16 && !this.lowEnergyWarned) {
          this.lowEnergyWarned = true;
          this.pushNotification('Getting Tired!', 'Open Life Mode to grab Mai Shayi tea or rest.', 'warning');
        } else if (this.energyLocal > 30) {
          this.lowEnergyWarned = false;
        }
        this.scenarioTimer -= dt;
        if (this.scenarioTimer <= 0 && !this.pendingScenario) {
          this.triggerRandomScenario();
        }
      }

      // Mild random vibration reminder on rough stretches
      this.potholeTimer -= dt;
      if (this.potholeTimer <= 0 && Math.abs(this.speed) > 10 && onRoad && this.py < 0.3) {
        this.potholeTimer = 28 + Math.random() * 20;
        this.shakeTime = 0.12;
        this.shakeMag = 0.14;
      }
    }

    if (this.distAccumMeters >= 50 || this.driftAccumMeters >= 15) {
      const dKm = this.distAccumMeters / 1000;
      const dr = this.driftAccumMeters;
      const f = this.fuelLocal;
      const en = this.energyLocal;
      const hl = this.healthLocal;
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

  private getAxisSignal(axis: 'ns' | 'ew'): 'RED' | 'AMBER' | 'GREEN' {
    const t = this.signalClock;
    if (axis === 'ns') {
      if (t < 6) return 'GREEN';
      if (t < 8) return 'AMBER';
      return 'RED';
    }
    if (t >= 9 && t < 15) return 'GREEN';
    if (t >= 15 && t < 17) return 'AMBER';
    return 'RED';
  }

  private updateTrafficSignals(dt: number): void {
    this.signalClock = (this.signalClock + dt) % 18;
    const mats = this.world?.signalMats;
    if (!mats) return;
    const ns = this.getAxisSignal('ns');
    const ew = this.getAxisSignal('ew');
    mats.nsRed.color.setHex(ns === 'RED' ? 0xef4444 : 0x3b0d0d);
    mats.nsAmber.color.setHex(ns === 'AMBER' ? 0xfacc15 : 0x3b2806);
    mats.nsGreen.color.setHex(ns === 'GREEN' ? 0x22c55e : 0x0b3b20);
    mats.ewRed.color.setHex(ew === 'RED' ? 0xef4444 : 0x3b0d0d);
    mats.ewAmber.color.setHex(ew === 'AMBER' ? 0xfacc15 : 0x3b2806);
    mats.ewGreen.color.setHex(ew === 'GREEN' ? 0x22c55e : 0x0b3b20);
  }

  private checkPlayerRedLight(dt: number): void {
    if (this.redLightCooldown > 0) this.redLightCooldown = Math.max(0, this.redLightCooldown - dt);
    const inters = this.world?.signalIntersections;
    if (!inters || inters.length === 0 || this.onFlyover) {
      this.trafficSignalHud = null;
      return;
    }

    const fwdX = Math.sin(this.heading);
    const fwdZ = Math.cos(this.heading);
    const axis: 'ns' | 'ew' = Math.abs(fwdZ) >= Math.abs(fwdX) ? 'ns' : 'ew';
    const sig = this.getAxisSignal(axis);

    let bestDist = 34;
    let found: { x: number; z: number; along: number } | null = null;
    for (const ix of inters) {
      const dx = ix.x - this.px;
      const dz = ix.z - this.pz;
      const isFlyBoulevard = ix.x === 0 && ix.z >= FLYOVER_BOULEVARD_Z_MIN && ix.z <= FLYOVER_BOULEVARD_Z_MAX;
      const lateral = axis === 'ns' ? Math.abs(dx) : Math.abs(dz);
      if (lateral > (isFlyBoulevard && axis === 'ns' ? 20.5 : 7.5)) continue;
      const along = dx * fwdX + dz * fwdZ;
      if (along >= 1.5 && along < bestDist) {
        bestDist = along;
        found = { x: ix.x, z: ix.z, along };
      }
    }

    if (!found) {
      this.trafficSignalHud = null;
      return;
    }

    this.trafficSignalHud = {
      color: sig,
      distanceM: Math.max(0, Math.round(found.along - 7)),
    };

    if (
      this.screen === 'PLAYING' &&
      this.activeModeId === 'CAREER' &&
      sig === 'RED' &&
      this.redLightCooldown <= 0 &&
      found.along >= 3.2 &&
      found.along <= 7.8 &&
      this.speed > 5.0
    ) {
      this.redLightCooldown = 12;
      this.issueKarotaTicket(
        'Red Light Violation at KAROTA Stop',
        800,
        'KAROTA Traffic & Police Patrol',
      );
    }
  }

  private updateNavChevrons(elapsed: number): void {
    let tx: number | null = null;
    let tz: number | null = null;
    let isDropoff = false;

    if (this.activeJob) {
      tx = this.activeJob.destX;
      tz = this.activeJob.destZ;
      isDropoff = true;
    } else if (this.waitingPickups.length > 0) {
      let bestD = Infinity;
      for (const w of this.waitingPickups) {
        const d = Math.hypot(w.job.originX - this.px, w.job.originZ - this.pz);
        if (d < bestD) {
          bestD = d;
          tx = w.job.originX;
          tz = w.job.originZ;
        }
      }
    }

    if (this.screen !== 'PLAYING' || tx === null || tz === null) {
      this.navChevrons.forEach((m) => (m.visible = false));
      this.navHint = '';
      return;
    }

    const totalDist = Math.hypot(tx - this.px, tz - this.pz);
    const colorblind = this.save.settings.accessibility.colorblindMode;
    this.navChevronMat.color.setHex(isDropoff ? (colorblind ? 0x38bdf8 : 0x10b981) : 0xf59e0b);

    // Smooth L-shaped road-aligned path (first leg along player's dominant road axis)
    const fwdZ = Math.abs(Math.cos(this.heading)) >= Math.abs(Math.sin(this.heading));
    const cornerX = fwdZ ? this.px : tx;
    const cornerZ = fwdZ ? tz : this.pz;
    const leg1 = Math.hypot(cornerX - this.px, cornerZ - this.pz);
    const leg2 = Math.hypot(tx - cornerX, tz - cornerZ);
    const pathLen = leg1 + leg2;

    const spacing = 6.2;
    const scroll = (elapsed * 9) % spacing;
    const pulse = 0.52 + Math.sin(elapsed * 5) * 0.22;
    this.navChevronMat.opacity = pulse;

    for (let i = 0; i < this.navChevrons.length; i++) {
      const m = this.navChevrons[i];
      const s = 4.5 + i * spacing + scroll * 0.55;
      if (s >= pathLen - 3.5 || s > 78) {
        m.visible = false;
        continue;
      }
      let cx: number;
      let cz: number;
      let dirX: number;
      let dirZ: number;
      if (s <= leg1 && leg1 > 0.5) {
        const u = s / leg1;
        cx = THREE.MathUtils.lerp(this.px, cornerX, u);
        cz = THREE.MathUtils.lerp(this.pz, cornerZ, u);
        dirX = cornerX - this.px;
        dirZ = cornerZ - this.pz;
      } else {
        const u = leg2 > 0.5 ? (s - leg1) / leg2 : 1;
        cx = THREE.MathUtils.lerp(cornerX, tx, u);
        cz = THREE.MathUtils.lerp(cornerZ, tz, u);
        dirX = tx - cornerX;
        dirZ = tz - cornerZ;
      }
      const onRamp = this.onFlyover && Math.abs(cx) <= FLYOVER_DECK_HALF_W && cz >= FLYOVER_Z_START && cz <= FLYOVER_Z_END;
      m.position.set(cx, this.getSurfaceElevation(cx, cz, this.py, onRamp) + 0.1, cz);
      m.rotation.y = Math.atan2(dirX, dirZ);
      const scale = 0.92 + Math.sin(elapsed * 6 - i * 0.65) * 0.12;
      m.scale.setScalar(scale);
      m.visible = true;
    }

    if (totalDist < 14) {
      this.navHint = isDropoff ? 'Slow down — Drop-off!' : 'Slow down — Pickup!';
      this.turnSignal = 'STRAIGHT';
    } else {
      let bearing = Math.atan2(tx - this.px, tz - this.pz) - this.heading;
      while (bearing > Math.PI) bearing -= Math.PI * 2;
      while (bearing < -Math.PI) bearing += Math.PI * 2;
      if (Math.abs(bearing) < 0.38) {
        this.navHint = `Straight ${Math.round(totalDist)}m`;
        this.turnSignal = 'STRAIGHT';
      } else if (bearing > 0) {
        this.navHint = `Turn Left · ${Math.round(totalDist)}m`;
        this.turnSignal = 'LEFT';
      } else {
        this.navHint = `Turn Right · ${Math.round(totalDist)}m`;
        this.turnSignal = 'RIGHT';
      }
    }
  }

  private updateTrafficAndPeds(dt: number, elapsed: number): void {
    this.updateTrafficSignals(dt);
    const nsSig = this.getAxisSignal('ns');
    const ewSig = this.getAxisSignal('ew');
    const inters = this.world?.signalIntersections || [];
    const wrapLimit = WORLD_HALF_SIZE - 25;
    for (let i = 0; i < this.traffic.length; i++) {
      const t = this.traffic[i];
      let targetSpeed = t.baseSpeed;

      // Stop cleanly behind white stop bar on RED / AMBER traffic signals (ground level ONLY — never on flyover deck!)
      const axisSig = t.axis === 'z' ? nsSig : ewSig;
      let stoppedAtSignal = false;
      if (axisSig !== 'GREEN' && t.mesh.position.y < 0.8) {
        for (let k = 0; k < inters.length; k++) {
          const ix = inters[k];
          const isFlyBoulevard = ix.x === 0 && ix.z >= FLYOVER_BOULEVARD_Z_MIN && ix.z <= FLYOVER_BOULEVARD_Z_MAX;
          const aligned =
            t.axis === 'z'
              ? Math.abs(ix.x - t.laneCoord) < (isFlyBoulevard ? 20 : 7)
              : Math.abs(ix.z - t.laneCoord) < 7;
          if (!aligned) continue;
          const distAlong = ((t.axis === 'z' ? ix.z : ix.x) - t.pos) * t.dir;
          if (distAlong > 7.5 && distAlong < 19.5) {
            targetSpeed = 0;
            stoppedAtSignal = true;
            break;
          }
        }
      }

      for (let j = 0; j < this.traffic.length; j++) {
        if (i === j) continue;
        const o = this.traffic[j];
        // Ignore vehicles on a different vertical deck (flyover vs cross-road underneath!)
        if (Math.abs(t.mesh.position.y - o.mesh.position.y) > 1.8) continue;
        if (o.axis === t.axis && o.dir === t.dir && Math.abs(o.laneCoord - t.laneCoord) < 2) {
          const gap = (o.pos - t.pos) * t.dir;
          if (gap > 0 && gap < 9.5) {
            targetSpeed = o.speed < 1.2 ? 0 : Math.min(targetSpeed, o.speed * 0.85);
          } else if (gap >= 9.5 && gap < 16) {
            targetSpeed = Math.min(targetSpeed, Math.max(1.2, o.speed));
          }
        } else if (o.axis !== t.axis && !stoppedAtSignal) {
          // Cross-intersection yielding so vehicles don't clip blindly through each other
          const tx0 = t.axis === 'z' ? t.laneCoord : t.pos;
          const tz0 = t.axis === 'z' ? t.pos : t.laneCoord;
          const ox0 = o.axis === 'z' ? o.laneCoord : o.pos;
          const oz0 = o.axis === 'z' ? o.pos : o.laneCoord;
          const d = Math.hypot(ox0 - tx0, oz0 - tz0);
          if (d < 8.5 && i > j) targetSpeed = Math.min(targetSpeed, 0.25);
        }
      }
      t.speed = THREE.MathUtils.damp(t.speed, targetSpeed, stoppedAtSignal || targetSpeed === 0 ? 6.2 : 4.2, dt);
      t.pos += t.speed * t.dir * dt;
      if (t.pos > wrapLimit) t.pos = -wrapLimit;
      if (t.pos < -wrapLimit) t.pos = wrapLimit;

      // GTA-style traffic streaming: recycle distant vehicles closely around the player's visible intersections
      const tx = t.axis === 'z' ? t.laneCoord : t.pos;
      const tz = t.axis === 'z' ? t.pos : t.laneCoord;
      const distToPlayer = Math.hypot(tx - this.px, tz - this.pz);
      const recycleDist = Math.max(145, this.cullTrafficDist + 15);
      if (distToPlayer > recycleDist) {
        const nearestC = ROAD_CENTERS.reduce((best, c) =>
          Math.abs(c - (t.axis === 'z' ? this.px : this.pz)) < Math.abs(best - (t.axis === 'z' ? this.px : this.pz)) ? c : best,
        );
        const laneOffset = t.axis === 'z' ? (t.dir === 1 ? -3.2 : 3.2) : (t.dir === 1 ? 3.2 : -3.2);
        const sideStep = Math.random() < 0.68 ? 0 : Math.random() > 0.5 ? 60 : -60;
        t.laneCoord = THREE.MathUtils.clamp(nearestC + sideStep, -240, 240) + laneOffset;
        const playerFwd = t.axis === 'z' ? Math.cos(this.heading) : Math.sin(this.heading);
        const aheadBias = Math.random() < 0.72 ? (playerFwd >= 0 ? 1 : -1) : Math.random() > 0.5 ? 1 : -1;
        t.pos = THREE.MathUtils.clamp(
          (t.axis === 'z' ? this.pz : this.px) + aheadBias * (48 + Math.random() * 68),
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
        const swing = Math.sin(p.phase) * 0.56;
        p.leftLeg.rotation.x = swing;
        p.rightLeg.rotation.x = -swing;
        // Keep wheelbarrow pusher's hands locked onto handles, and hawker/almajiri arms steady
        if (!p.isPusher) {
          p.leftArm.rotation.x = -swing * 0.72;
          if (p.role !== 'hawker-female' && p.role !== 'almajiri') {
            p.rightArm.rotation.x = swing * 0.72;
          }
        }
      }

      const bob = p.mixer || p.role === 'hawker-female' ? 0 : Math.abs(Math.sin(p.phase)) * 0.055;
      if (p.axis === 'z') {
        p.group.position.set(p.fixedCoord, p.bobOffset + bob, p.pos);
        p.group.rotation.y = p.dir === 1 ? 0 : Math.PI;
      } else {
        p.group.position.set(p.pos, p.bobOffset + bob, p.fixedCoord);
        p.group.rotation.y = p.dir === 1 ? Math.PI / 2 : -Math.PI / 2;
      }
    }

    // Animate corner street-hazard touts gently and warn player if driving close without honking
    if (this.yanDabaWarnCooldown > 0) this.yanDabaWarnCooldown -= dt;
    for (const yd of this.yanDabaSpots) {
      const d = Math.hypot(yd.x - this.px, yd.z - this.pz);
      yd.group.visible = d < this.cullPedDist;
      if (!yd.group.visible) continue;
      yd.phase += dt * 2.8;
      yd.arm.rotation.x = Math.sin(yd.phase) * 0.28;
      if (this.screen === 'PLAYING' && d < 8.5 && Math.abs(this.speed) > 3 && !yd.warned && this.yanDabaWarnCooldown <= 0) {
        yd.warned = true;
        this.yanDabaWarnCooldown = 14;
        this.pushNotification('Yan Daba Ahead!', 'Honk or steer clear of rough corner touts.', 'warning');
      } else if (d > 24) {
        yd.warned = false;
      }
    }

    let nearestHollerPickup: WaitingPickup | null = null;
    let nearestHollerDist = 30;
    const canBoardMore = this.onboardJobs.length < this.maxPassengerCapacity;
    for (let i = this.waitingPickups.length - 1; i >= 0; i--) {
      const w = this.waitingPickups[i];
      if (w.mixer) w.mixer.update(dt);
      if (w.rightArm) w.rightArm.rotation.x = -2.4 + Math.sin(elapsed * 7 + i) * 0.45;
      w.marker.rotation.y += dt * 1.4;
      w.marker.scale.setScalar(0.95 + Math.sin(elapsed * 3.5 + i) * 0.08);

      if (this.screen === 'PLAYING' && canBoardMore && this.py < 1.2) {
        const dist = Math.hypot(this.px - w.job.originX, this.pz - w.job.originZ);
        if (dist < nearestHollerDist && w.job.id !== this.lastHollerPickupId) {
          nearestHollerDist = dist;
          nearestHollerPickup = w;
        }
        if (dist < 6.8 && Math.abs(this.speed) < 15) {
          // Assign lowest free seat (0..2 Back, 3..4 Front beside driver, 5..7 Lap overload!)
          const used = new Set(this.onboardJobs.map((j) => j.seatIndex));
          let freeSlot = 0;
          while (used.has(freeSlot) && freeSlot < this.maxPassengerCapacity) freeSlot++;
          const seat = this.getSeatAssignment(freeSlot);
          const adjustedFare = seat.isLapping ? Math.round((w.job.baseFare * 0.75) / 50) * 50 : w.job.baseFare;
          const boarded: PassengerJob = {
            ...w.job,
            state: 'ONBOARD',
            baseFare: adjustedFare,
            seatIndex: freeSlot,
            seatType: seat.seatType,
            seatLabel: seat.seatLabel,
            isLapping: seat.isLapping,
          };
          this.onboardJobs.push(boarded);
          this.gistTimer = 4.2;
          this.scene.remove(w.marker);
          this.scene.remove(w.group);
          this.waitingPickups.splice(i, 1);

          this.addDropoffBeaconForJob(boarded);
          this.syncOnboardVisuals();
          this.audio.playPickup();
          const lapNote = seat.isLapping ? ' · Lapping (-25% fare)' : '';
          const loadLabel = this.onboardJobs.length > 5 ? `Overload ${this.onboardJobs.length}/8` : `${this.onboardJobs.length}/5 seats`;
          this.pushNotification(
            `${boarded.passengerName} boarded (${seat.seatLabel})`,
            `To ${boarded.destinationName} · ₦${boarded.baseFare}${lapNote} · ${loadLabel}`,
            seat.isLapping ? 'warning' : 'positive',
          );
          this.ensurePickups(28);
          nearestHollerPickup = null;
          break;
        }
      }
    }

    // Keep waiting passengers densely populated near the player as they drive across Kano
    if (this.screen === 'PLAYING' && this.waitingPickups.length < 22) {
      this.ensurePickups(28);
    }

    // Roadside passenger hollering destination in active language (chime only, zero AI voice)
    if (nearestHollerPickup && this.hollerCooldown <= 0 && this.onboardJobs.length < this.maxPassengerCapacity && !this.pendingScenario) {
      const line = formatPaxHoller(
        this.save.settings.language,
        nearestHollerPickup.job.destinationName,
        nearestHollerPickup.job.id,
      );
      this.lastHollerPickupId = nearestHollerPickup.job.id;
      this.hollerCooldown = 9.5;
      this.setStreetChatter('HOLLER', `${nearestHollerPickup.job.passengerName} (Roadside)`, line, 5.2);
    }

    if (this.onboardJobs.length > 0 && this.screen === 'PLAYING') {
      // Rotating Keke driver & passenger Kano gist while carrying fares
      this.gistTimer -= dt;
      if (this.gistTimer <= 0 && !this.pendingScenario) {
        const entry = PASSENGER_GIST_LINES[this.gistIndex % PASSENGER_GIST_LINES.length];
        this.gistIndex++;
        this.gistTimer = 8.5;
        this.setStreetChatter('GIST', entry.speaker, entry.line, 6.2);
      }

      for (let i = this.onboardJobs.length - 1; i >= 0; i--) {
        const job = this.onboardJobs[i];
        job.timeRemaining = Math.max(0, job.timeRemaining - dt);
        if (job.timeRemaining <= 0) {
          job.patience = Math.max(0, job.patience - dt * 10);
        }
        const b = this.dropoffBeacons.get(job.id);
        if (b) {
          b.rotation.y += dt * 1.8;
          b.scale.setScalar(0.95 + Math.sin(elapsed * 4 + i) * 0.08);
        }

        const distToDest = Math.hypot(this.px - job.destX, this.pz - job.destZ);
        if (this.py < 1.2 && distToDest < 7.8 && Math.abs(this.speed) < 16) {
          const mode = this.getModeSpec();
          this.runCombo = job.timeRemaining > 0 ? this.runCombo + 1 : 1;
          const comboMult = mode.id === 'MATCH_DROP' ? 1 + Math.min(this.runCombo, 5) * 0.2 : 1;
          const qualityRatio = job.rideQuality / 100;
          const speedBonus = job.timeRemaining > 0 ? Math.round((job.timeRemaining / job.timeLimit) * 260) : 0;
          const repMult = 0.85 + this.save.reputation * 0.08;
          const surgeMult = this.getSurgeMultiplier();
          const fare = Math.round((job.baseFare * repMult * surgeMult * this.routeFareMultiplier * comboMult) / 50) * 50;
          const smoothBonus = qualityRatio >= 0.85 ? 100 : 0;
          const respectBlessing = this.save.communityRespect >= 70 ? Math.round(job.baseFare * 0.05) : 0;
          const tip = Math.round(((speedBonus + qualityRatio * 180 + smoothBonus + respectBlessing) * comboMult) / 10) * 10;
          const rating = Number(
            THREE.MathUtils.clamp(3.2 + qualityRatio * 1.3 + (job.timeRemaining > 0 ? 0.5 : -0.4), 2.5, 5.0).toFixed(1),
          );
          const xpGain = Math.round(70 + job.distance * 0.35 + (rating >= 4.5 ? 35 : 0));
          const scoreGain = Math.round((250 + job.distance * 0.8 + tip) * comboMult);
          trackEvent('trip_completed', { routeId: this.activeRouteId, modeId: this.activeModeId, fare, tip, rating });
          const isNight = this.getSunClock().phase === 'Night';

          this.runEarnings += fare + tip;
          this.runScorePoints += scoreGain;
          this.runTrips += 1;

          this.onboardJobs.splice(i, 1);
          this.removeDropoffBeaconForJob(job.id);
          if (this.onboardJobs.length === 0 && this.streetChatter?.kind === 'GIST') this.streetChatter = null;
          this.syncOnboardVisuals();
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

          this.callbacks.onSaveMutate((prev) =>
            applyTripCompletion(
              { ...prev, fuel: this.fuelLocal, health: this.healthLocal, energy: this.energyLocal },
              {
                fare,
                tip,
                rating,
                xpGain,
                scoreGain,
                isSmooth: job.rideQuality >= 88,
                isNight,
              },
            ),
          );
        }
      }
      this.syncOnboardVisuals();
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
      // Sweeping low-angle 3D showcase orbit keeping the Keke, traffic & Kano gate framed cleanly
      this.orbitAngle += dt * 0.16;
      const dist = 9.8 + Math.sin(this.orbitAngle * 0.65) * 1.4;
      const camY = 3.25 + Math.sin(this.orbitAngle * 0.8) * 0.65;
      _v1.set(this.px + Math.sin(this.orbitAngle) * dist, camY, this.pz + Math.cos(this.orbitAngle) * dist);
      this.camera.position.lerp(_v1, reduced ? 1 : 1 - Math.exp(-3.2 * dt));
      this.camera.lookAt(this.px, 1.35, this.pz - 6);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 48, 4, dt);
      this.camera.updateProjectionMatrix();
      return;
    }

    const mode = this.save.settings.cameraMode;
    const fwdX = Math.sin(this.heading);
    const fwdZ = Math.cos(this.heading);
    const spec = this.getActiveVehicleSpec();
    const speedRatio = Math.min(1, Math.abs(this.speed) / (spec.maxSpeed * 0.68));

    const isPortrait = this.camera.aspect < 0.85;
    let camBack = isPortrait ? 7.2 : 6.4;
    let camUp = isPortrait ? 3.85 : 3.25;
    let lookAhead = isPortrait ? 2.6 : 3.4;
    let targetFov = (isPortrait ? 64 : 58) + (reduced ? 0 : speedRatio * 5);

    if (mode === 'CLOSE') {
      camBack = isPortrait ? 5.8 : 4.9;
      camUp = isPortrait ? 3.0 : 2.6;
      lookAhead = isPortrait ? 3.2 : 4.4;
    } else if (mode === 'HIGH') {
      camBack = 11.4;
      camUp = 9.4;
      lookAhead = 3.2;
      targetFov = isPortrait ? 58 : 52;
    } else if (mode === 'COCKPIT') {
      camBack = -0.25;
      camUp = 1.5;
      lookAhead = 14.0;
      targetFov = 68 + (reduced ? 0 : speedRatio * 5);
    }

    _v1.set(this.px - fwdX * camBack, this.py + camUp, this.pz - fwdZ * camBack);
    _v2.set(this.px + fwdX * lookAhead, this.py + (mode === 'COCKPIT' ? 1.3 : 1.15), this.pz + fwdZ * lookAhead);

    if (this.shakeTime > 0 && !reduced) {
      this.shakeTime -= dt;
      _v1.x += (Math.random() - 0.5) * this.shakeMag;
      _v1.y += (Math.random() - 0.5) * this.shakeMag;
    }

    const dampLambda = mode === 'COCKPIT' ? 24 : 5.6;
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _v1.x, dampLambda, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _v1.y, dampLambda, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _v1.z, dampLambda, dt);
    if (!this.camLookInitialized || reduced) {
      this.camLookTarget.copy(_v2);
      this.camLookInitialized = true;
    } else {
      const lookDamp = mode === 'COCKPIT' ? 24 : 7.5;
      this.camLookTarget.x = THREE.MathUtils.damp(this.camLookTarget.x, _v2.x, lookDamp, dt);
      this.camLookTarget.y = THREE.MathUtils.damp(this.camLookTarget.y, _v2.y, lookDamp, dt);
      this.camLookTarget.z = THREE.MathUtils.damp(this.camLookTarget.z, _v2.z, lookDamp, dt);
    }
    this.camera.lookAt(this.camLookTarget);

    const nextFov = THREE.MathUtils.damp(this.camera.fov, targetFov, 4.5, dt);
    if (Math.abs(nextFov - this.camera.fov) > 0.08) {
      this.camera.fov = nextFov;
      this.camera.updateProjectionMatrix();
    }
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
    MARKET_CHECKPOINTS.forEach((m) => minimapEntities.push({ x: m.x, z: m.z, kind: 'market' }));
    this.muhiyiPatrols.forEach((u) => {
      minimapEntities.push({
        x: u.axis === 'z' ? u.laneCoord : u.pos,
        z: u.axis === 'z' ? u.pos : u.laneCoord,
        kind: 'patrol',
      });
    });
    this.traffic.forEach((t) => {
      minimapEntities.push({
        x: t.axis === 'z' ? t.laneCoord : t.pos,
        z: t.axis === 'z' ? t.pos : t.laneCoord,
        kind: 'traffic',
      });
    });
    if (this.onboardJobs.length > 0) {
      this.onboardJobs.forEach((j) => minimapEntities.push({ x: j.destX, z: j.destZ, kind: 'dropoff' }));
    }
    if (this.onboardJobs.length < this.maxPassengerCapacity) {
      this.waitingPickups.forEach((w) => minimapEntities.push({ x: w.job.originX, z: w.job.originZ, kind: 'pickup' }));
    }

    this.callbacks.onHudUpdate({
      screen: this.screen,
      speedKmh,
      rpmRatio: ratio,
      gear,
      fuel: this.fuelLocal,
      health: this.healthLocal,
      energy: this.energyLocal,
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
      onboardJobs: this.onboardJobs.map((j) => ({ ...j })),
      passengerCapacity: 5,
      availablePickups: this.waitingPickups.length,
      distanceToTarget: distToTarget,
      targetBearingRad: targetBearing,
      navHint: this.navHint,
      trafficSignal: this.trafficSignalHud,
      nearStation: this.nearStation,
      playerX: this.px,
      playerZ: this.pz,
      playerHeading: this.heading,
      worldRadius: WORLD_HALF_SIZE,
      minimapEntities,
      noParkingAlert: this.noParkingAlert,
      activeMarketTicket: this.activeMarketTicketHud,
      ticketCount: this.activeTickets.length,
      activeTickets: this.activeTickets,
      arrestState: this.arrestState,
      turnSignal: this.screen === 'PLAYING' ? this.turnSignal : null,
      inLocalSandArea: isPointInLocalSandArea(this.px, this.pz),
      lastTripSummary: this.lastTripSummary,
      pendingScenario: this.pendingScenario,
      notification: this.notification,
      activeMission: this.getActiveMissionSnapshot(),
      radio: (() => {
        const st = this.audio.getRadioState();
        const station = st.station || KANO_RADIO_STATIONS[0];
        return {
          enabled: st.enabled,
          autoAdvance: st.autoAdvance,
          stationIndex: st.stationIndex,
          stationName: station.name,
          frequency: station.frequency,
          tagline: station.tagline,
          ticker: '',
          accentHex: station.accentHex,
          customTrackName: st.customTrackName,
          customTrackCount: st.customTrackCount,
          currentSec: st.currentSec,
          durationSec: st.durationSec,
          progress: st.progress,
        };
      })(),
      streetChatter: this.streetChatter,
      inMarketNoise: this.inMarketNoise,
      activeModeId: this.activeModeId,
      rendererMode: 'WEBGL',
      modeTimeRemaining: this.modeTimeRemaining,
      runScorePoints: this.runScorePoints,
      runEarnings: this.runEarnings,
      runTrips: this.runTrips,
      runCombo: this.runCombo,
      potholesHit: this.potholesHit,
      gameOver: this.gameOver,
    });
  }

  private getActiveMissionSnapshot(): HudSnapshot['activeMission'] {
    const culture = this.save.activeNaijaCulture || 'Hausa';
    const completed = this.save.completedNaijaChallenges || [];
    const pool = NAIJA_CHALLENGES.filter((c) => c.culture === culture);
    const chosen = pool.find((c) => !completed.includes(c.id)) || NAIJA_CHALLENGES.find((c) => !completed.includes(c.id)) || pool[0];
    if (!chosen) return null;
    const progress = getChallengeMetricValue(this.save, chosen.metric);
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
    let polls = 0;
    const poll = () => {
      if (this.disposed) return;
      polls++;
      const state = gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED && polls < 12) {
        this.rafId = window.setTimeout(poll, 5);
      } else {
        gl.deleteSync(sync);
        this.rafId = window.setTimeout(cb, 80);
      }
    };
    this.rafId = window.setTimeout(poll, 5);
  }

  private loop = (now: number): void => {
    if (this.disposed || this.hiddenPaused) return;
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

    if (this.assetsReady) {
      if (this.screen === 'PLAYING' && !this.pendingScenario && !this.arrestState) {
        this.updatePhysics(dt);
      } else {
        this.audio.update(0, 0, false, this.getSunClock().phase === 'Night', dt, this.inMarketNoise);
      }
      if (this.screen !== 'PAUSED' && !this.pendingScenario && !this.arrestState) {
        this.updateTrafficAndPeds(dt, now * 0.001);
        this.updateDayNight(dt, now * 0.001);
        this.checkPlayerRedLight(dt);
        this.updateEnforcementSystems(dt, now * 0.001);
        this.updateAnimals(dt, now * 0.001);
      }
      this.updateNavChevrons(now * 0.001);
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
    const hudInterval = this.isMobileDevice ? 0.11 : 0.085;
    if (this.hudEmitAccum >= hudInterval) {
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

  private handleBlur = (): void => {
    this.keys.clear();
    this.touchInput = { throttle: 0, steer: 0, brake: 0, drift: false };
  };

  private handleVisibilityChange = (): void => {
    if (this.disposed) return;
    if (document.hidden) {
      this.keys.clear();
      this.touchInput = { throttle: 0, steer: 0, brake: 0, drift: false };
      this.hiddenPaused = true;
      cancelAnimationFrame(this.rafId);
      window.clearTimeout(this.rafId);
    } else if (this.hiddenPaused) {
      this.hiddenPaused = false;
      this.lastTime = performance.now();
      this.loop(this.lastTime);
    }
  };

  public dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    window.clearTimeout(this.rafId);
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('blur', this.handleBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.audio.dispose();
    this.clearAllDropoffBeacons();
    this.keke?.dispose();
    this.world?.dispose();
    this.navChevronGeo.dispose();
    this.navChevronMat.dispose();
    this.sharedShadowGeo.dispose();
    this.sharedShadowMat?.dispose();
    this.sky.dispose();
    this.textures.dispose();
    this.scene.environment?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
