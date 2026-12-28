import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import {
  DRIVER_AVATARS,
  FUEL_STATIONS,
  GAME_MODES,
  getLocalAreaBumpY,
  getNearestDistrict,
  isPointInLocalSandArea,
  KANO_ROUTES,
  KANO_SHOPS_AND_PLAZAS,
  KAROTA_TRAFFIC_POSTS,
  KEKE_QUEUE_STOPS,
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
import { trackAdClick, trackAdImpression, trackEvent } from './analytics';
import { RUFFNECK_BILLBOARD_PLACEMENTS } from './ruffneckAds';
import { resolveActiveCampaign } from './ruffneckCatalog';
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
  RoadTrafficMode,
  ScenarioChoice,
  TimeOfDayMode,
} from './types';
import {
  DRIVE_SNACKS,
  KANO_LIFE_SCENARIOS,
  KANO_RADIO_STATIONS,
} from './lifeData';
import { applyKekePaintToGlb, KanoAssetLibrary } from './assets';
import { KanoAudioEngine } from './audio';
import { AtmosphericSky, createAtmosphericSky } from './sky';
import { createProceduralTextures, ProceduralTexturePack } from './textures';
import {
  buildBicycleWithRider,
  buildFuelTanker,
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
  KANO_ROUNDABOUTS,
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
  isGlb?: boolean;
  glbKey?: string;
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
  glbKey?: string;
}

interface DustParticle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
}

interface BoardingAnim {
  group: THREE.Group;
  kind: 'ENTERING' | 'DROPPING';
  startX: number;
  startZ: number;
  endX: number;
  endZ: number;
  t: number;
  duration: number;
  mixer?: THREE.AnimationMixer;
}

interface QueueStopState {
  id: string;
  name: string;
  x: number;
  z: number;
  destinationName: string;
  destX: number;
  destZ: number;
  farePerPax: number;
  queueBonus: number;
  maxWaiting: number;
  waitingMeshes: THREE.Group[];
  waitingMixers: THREE.AnimationMixer[];
  refillTimer: number;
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
  onAdTap?: (adId: string) => void;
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
  private boardingEvent: HudSnapshot['boardingEvent'] = null;
  private boardingEventTimer = 0;
  private nextBoardingEventId = 1;
  private boardingAnims: BoardingAnim[] = [];
  private engineTemp = 28; // 0..100 C-scaled gauge
  private engineOverheated = false;
  private isResting = false;
  private roadParkedTimer = 0;
  private roadParkedCooldown = 0;
  private roadParkedAlert: HudSnapshot['roadParkedAlert'] = null;
  private queueStops: QueueStopState[] = [];
  private activeQueueStop: HudSnapshot['activeQueueStop'] = null;
  private envDustPoints: THREE.Points | null = null;
  private envDustPositions: Float32Array | null = null;
  private envDustVel: Float32Array | null = null;
  private nearStation: null | 'FUEL' | 'REPAIR' = null;
  private hudEmitAccum = 0;
  private fpsAccum = 0;
  private fpsFrames = 0;
  private fpsValue = 60;
  private shadowLastX = Number.POSITIVE_INFINITY;
  private shadowLastZ = Number.POSITIVE_INFINITY;
  private shadowLastAngle = Number.POSITIVE_INFINITY;
  private shadowTick = 0;
  private envDustAccumDt = 0;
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
  private hollerCooldown = 1.2;
  private lastHollerPickupId = -1;
  private dropoffAlertedJobIds = new Set<number>();
  private loadingGround: THREE.Mesh | null = null;
  private cowsSpawned = false;
  private extraKekeFemaleSpawned = false;
  private crowdUpgradeSig = '';
  private lastPaxGlbKey = '';
  private ruffneckAdHitMeshes: THREE.Object3D[] = [];
  private adRaycaster = new THREE.Raycaster();
  private adPointerNdc = new THREE.Vector2();
  private adTapStart = { x: 0, y: 0 };
  private nearbyAdId: string | null = null;
  private nearbyAdLabel: string | null = null;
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
  private raceGateGroup = new THREE.Group();
  private marketChallengeGroup = new THREE.Group();
  private adaptiveDpr = 1;
  private maxPresetDpr = 1.25;
  private lowFpsAccum = 0;
  private highFpsAccum = 0;
  private raceCheckpoints: Array<{ x: number; z: number; rotY: number }> = [
    { x: 0, z: 60, rotY: 0 },
    { x: 0, z: 180, rotY: 0 },
    { x: 30, z: 240, rotY: Math.PI / 2 },
    { x: 120, z: 210, rotY: 0 },
    { x: 120, z: 90, rotY: 0 },
    { x: 120, z: -30, rotY: 0 },
    { x: 60, z: -120, rotY: Math.PI / 2 },
    { x: -60, z: -120, rotY: Math.PI / 2 },
    { x: -60, z: -20, rotY: 0 },
    { x: 0, z: 0, rotY: Math.PI / 2 },
  ];
  private raceCheckpointIndex = 0;
  private raceCheckpointsHit = 0;
  private racePosition = 3;
  private nextRaceGateDist = 0;
  private resumeAutosaveTimer = 15;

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
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && !isLowPreset && !this.isSmallMobile;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.shadowMap.type = this.isMobileDevice ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;

    const initRawDpr = this.isSoftwareGl
      ? 1
      : isLowPreset
        ? 1.0
        : effectivePreset === 'MEDIUM'
          ? Math.min(window.devicePixelRatio, 1.25)
          : effectivePreset === 'HIGH'
            ? Math.min(window.devicePixelRatio, 1.65)
            : Math.min(window.devicePixelRatio, 2.0);
    const clampedInitDpr = this.isMobileDevice ? Math.min(initRawDpr, 1.25) : initRawDpr;
    this.maxPresetDpr = clampedInitDpr;
    this.adaptiveDpr = clampedInitDpr;
    this.renderer.setPixelRatio(clampedInitDpr);

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.renderer.setSize(w, h);
    container.appendChild(this.renderer.domElement);
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.setAttribute('aria-label', 'Kano Run 3D city driving viewport');
    this.renderer.domElement.addEventListener('webglcontextlost', (e) => e.preventDefault());
    this.renderer.domElement.addEventListener('pointerdown', this.handleAdPointerDown);
    this.renderer.domElement.addEventListener('pointerup', this.handleAdPointerUp);

    this.scene = new THREE.Scene();
    this.fog = new THREE.FogExp2(0xeedcbd, this.isSmallMobile ? 0.0019 : this.isMobileDevice ? 0.0014 : 0.001);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color(0xeedcbd);

    this.fuelLocal = initialSave.fuel;
    this.healthLocal = initialSave.health;
    this.energyLocal = initialSave.energy;

    // Universal procedural RoomEnvironment IBL so PBR vehicles, buildings & asphalt never look dark/muddy on any device
    try {
      const pmrem = new THREE.PMREMGenerator(this.renderer);
      this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      this.scene.environmentIntensity = 0.88;
      pmrem.dispose();
    } catch {
      // Gracefully skip if device fails PMREM creation
    }

    this.camera = new THREE.PerspectiveCamera(58, w / h, 0.25, 1200);
    this.camera.position.set(10, 5.2, 24);

    // Custom GLSL Atmospheric Sky Dome
    this.sky = createAtmosphericSky();
    this.scene.add(this.sky.mesh);

    // Warm sunlit Sahel ground disc visible only during initial asset streaming so loading never floats in empty sky
    this.loadingGround = new THREE.Mesh(
      new THREE.CircleGeometry(380, 48),
      new THREE.MeshBasicMaterial({ color: 0xc29563 }),
    );
    this.loadingGround.rotation.x = -Math.PI / 2;
    this.loadingGround.position.y = -0.08;
    this.scene.add(this.loadingGround);

    // Crisp sunlit Sahel rig with richer warm-sky / laterite-bounce daylight contrast
    this.hemiLight = new THREE.HemisphereLight(0xdbeafe, 0xb07d4f, 0.96);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff4d9, 2.55);
    this.sunLight.position.set(60, 92, 48);
    this.sunLight.castShadow = !this.isSoftwareGl && !isLowPreset && !this.isSmallMobile;
    const initShadowRes = this.isMobileDevice ? 512 : 1536;
    this.sunLight.shadow.mapSize.set(initShadowRes, initShadowRes);
    const d = 46;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.camera.near = 6;
    this.sunLight.shadow.camera.far = 200;
    this.sunLight.shadow.bias = -0.00055;
    this.sunLight.shadow.normalBias = 0.028;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0xffe9c7, 0.65);
    this.rimLight.position.set(-40, 32, -55);
    this.scene.add(this.rimLight);

    // Post-processing bloom only on high-end desktop GPUs (half-res buffer: visually identical, 75% cheaper)
    if (isHighDesktop) {
      this.composer = new EffectComposer(this.renderer);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.bloomPass = new UnrealBloomPass(
        new THREE.Vector2(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2))),
        0.22,
        0.45,
        0.92,
      );
      this.composer.addPass(this.bloomPass);
    }

    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();
    this.textures = createProceduralTextures(maxAniso);

    // Dropoff golden-emerald beacon & visible pothole hazard layer
    this.dropoffBeacon = this.createBeacon(0x10b981, 4.2, 18);
    this.dropoffBeacon.visible = false;
    this.scene.add(this.dropoffBeacon);
    this.scene.add(this.potholeGroup);
    this.scene.add(this.raceGateGroup);
    this.scene.add(this.marketChallengeGroup);
    this.buildRaceGateMesh();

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

      if (this.loadingGround) {
        this.scene.remove(this.loadingGround);
        this.loadingGround.geometry.dispose();
        (this.loadingGround.material as THREE.Material).dispose();
        this.loadingGround = null;
      }
      this.world = buildKanoWorld(this.textures, this.assets, maxAniso);
      this.ruffneckAdHitMeshes = [];
      this.world.group.traverse((obj) => {
        if (obj.userData?.ruffneckAdId) this.ruffneckAdHitMeshes.push(obj);
      });
      this.freezeStaticWorld(this.world.group);
      this.scene.add(this.world.group);

      this.mountPlayerVehicle();
      this.applyGraphicsPreset(this.save.settings.graphics);
      const isLow = resolveEffectiveGraphicsPreset(this.save.settings.graphics) === 'LOW';
      const lightDevice = isLow || this.isSmallMobile;
      this.spawnTraffic(lightDevice ? 44 : this.isMobileDevice ? 52 : 66);
      this.spawnPedestrians(lightDevice ? 26 : this.isMobileDevice ? 34 : 44);
      this.spawnSchoolStudentsAndWorkers();
      this.spawnYanDabaCorners();
      this.spawnEnforcementUnits();
      this.spawnKekeQueueStops();
      this.spawnShopsAndLocalArea();
      this.spawnAnimals(lightDevice ? 14 : 24);
      this.spawnPotholeHazards(20);
      this.spawnEnvironmentDust(lightDevice ? 160 : 280);
      this.ensurePickups(42);

      if (!this.isSoftwareGl && !this.isMobileDevice) {
        this.renderer.compile(this.scene, this.camera);
      }

      this.assetsReady = true;
      this.renderer.shadowMap.needsUpdate = true;
      this.updateDayNight(0, 0);
      this.callbacks.onLoadProgress?.(100, true);
      this.emitHud();

      // Stage 2: Stream remaining GLBs and hydrate deferred buildings/landmarks/trees batch-by-batch!
      void this.assets
        .preloadRemaining(undefined, () => {
          if (!this.disposed && this.world) {
            this.world.hydrateDeferredAssets(this.assets);
            this.freezeStaticWorld(this.world.group);
            this.renderer.shadowMap.needsUpdate = true;
            const activeKey = this.getKekeGlbKey(this.save.activeVehicleId);
            if (
              (!this.playerKekeIsGlb && this.assets.has(activeKey)) ||
              (!this.playerKekeHasDriver && this.assets.has('man-suit'))
            ) {
              this.mountPlayerVehicle();
            }
            this.mountSecondaryGlbShowcase();
          }
        })
        .then(() => {
          if (!this.disposed) {
            if (this.world) {
              this.world.hydrateDeferredAssets(this.assets);
              this.freezeStaticWorld(this.world.group);
              this.renderer.shadowMap.needsUpdate = true;
            }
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
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true, toneMapped: false });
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

      // REAL GLB seated driver matching the player's chosen Male/Female Avatar!
      const avatarSpec =
        DRIVER_AVATARS.find((a) => a.id === (this.save.playerAvatar || 'hausa-man')) || DRIVER_AVATARS[0];
      const playerDriver =
        this.createRealAvatarDriver(
          avatarSpec.glbKey,
          avatarSpec.id === 'executive' ? 0.84 : 0.92,
          0x1d4ed8,
          0x1f2937,
          avatarSpec.tintHex,
        ) || this.createRealSeatedDriver(0.84, 0x1d4ed8, 0x1f2937);
      this.playerKekeIsGlb = true;
      this.playerKekeHasDriver = Boolean(playerDriver);
      if (playerDriver) {
        playerDriver.position.set(0, avatarSpec.glbKey === 'man-suit' ? 0.24 : 0.14, 0.32);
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
    this.dropoffAlertedJobIds.clear();
    this.dropoffBeacon.visible = false;
  }

  private addDropoffBeaconForJob(job: PassengerJob): void {
    const b = this.createBeacon(job.isLapping ? 0x38bdf8 : 0x10b981, 4.6, 38);
    const sign = this.createRoadSignSprite(
      `DROP-OFF · ${job.seatLabel || 'PAX'}`,
      job.destinationName,
      `${job.passengerName} · ₦${job.baseFare}`,
      job.isLapping ? '#38bdf8' : '#10b981',
      '#052e16',
    );
    const sm = sign.material as THREE.SpriteMaterial;
    sm.depthTest = false;
    sm.toneMapped = false;
    sign.renderOrder = 6;
    sign.scale.set(5.6, 1.86, 1);
    sign.position.set(0, 8.2, 0);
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
    this.dropoffAlertedJobIds.delete(jobId);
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
    const prevAvatar = this.save.playerAvatar;
    const prevRoadMode = this.save.settings.roadTrafficMode;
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

    if (
      this.assetsReady &&
      (prevVeh !== newSave.activeVehicleId ||
        prevPaint !== newSave.activePaintId ||
        prevAvatar !== newSave.playerAvatar)
    ) {
      this.mountPlayerVehicle();
    }
    if (this.assetsReady && prevRoadMode !== newSave.settings.roadTrafficMode) {
      this.applyRoadTrafficMode();
    }
  }

  public setRoadTrafficMode(mode: RoadTrafficMode): void {
    this.callbacks.onSaveMutate((prev) => ({
      ...prev,
      settings: { ...prev.settings, roadTrafficMode: mode },
    }));
    this.applyRoadTrafficMode();
    this.pushNotification(
      mode === 'ONE_WAY' ? 'One-Way Traffic Enabled' : 'Two-Way Traffic Enabled',
      mode === 'ONE_WAY' ? 'All lanes on each avenue flow together.' : 'Traffic flows in both directions.',
      'info',
    );
  }

  private applyRoadTrafficMode(): void {
    const oneWay = this.save.settings.roadTrafficMode === 'ONE_WAY';
    for (let i = 0; i < this.traffic.length; i++) {
      const t = this.traffic[i];
      if (oneWay) {
        t.dir = 1;
        const base = Math.round(t.laneCoord / 60) * 60;
        const side = i % 2 === 0 ? -3.0 : 3.0;
        t.laneCoord = Math.abs(base) <= 240 ? base + side : t.laneCoord;
      } else {
        t.dir = i % 2 === 0 ? 1 : -1;
        const base = Math.round(t.laneCoord / 60) * 60;
        const off = t.axis === 'z' ? (t.dir === 1 ? -3.2 : 3.2) : t.dir === 1 ? 3.2 : -3.2;
        if (Math.abs(base) <= 240) t.laneCoord = base + off;
      }
      this.positionTraffic(t);
    }
  }

  public toggleRestAndCool(): void {
    if (Math.abs(this.speed) > 1.8) {
      this.pushNotification('Pull Over First!', 'Stop at the kerb before resting or cooling the engine.', 'warning');
      return;
    }
    this.isResting = !this.isResting;
    if (this.isResting) {
      this.speed = 0;
      this.pushNotification('Resting & Cooling Engine', 'Engine temperature dropping and stamina recovering...', 'positive');
    } else {
      this.pushNotification('Back on the Road', `Engine at ${Math.round(this.engineTemp)}° · Ready to drive!`, 'info');
    }
    this.emitHud();
  }

  public consumeSnack(snackId: string): boolean {
    const snack = DRIVE_SNACKS.find((s) => s.id === snackId);
    if (!snack) return false;
    if (this.save.cash < snack.cost) {
      this.pushNotification('Not Enough Cash', `Need ₦${snack.cost} for ${snack.name}.`, 'warning');
      return false;
    }
    this.energyLocal = Math.min(100, this.energyLocal + snack.energyGain);
    this.engineTemp = Math.max(25, this.engineTemp - snack.coolBonus);
    this.callbacks.onSaveMutate((prev) => ({
      ...prev,
      cash: Math.max(0, prev.cash - snack.cost),
      energy: Math.min(100, prev.energy + snack.energyGain),
      mood: Math.min(100, prev.mood + snack.moodGain),
      todayExpenses: { ...prev.todayExpenses, food: prev.todayExpenses.food + snack.cost },
    }));
    this.audio.playPickup();
    this.pushNotification(
      `${snack.name} (${snack.hausa})`,
      `−₦${snack.cost} · +${snack.energyGain}% Energy · +${snack.moodGain} Mood`,
      'positive',
    );
    this.emitHud();
    return true;
  }

  private createRealAvatarDriver(
    glbKey: string,
    scale: number,
    shirtHex: number,
    pantsHex: number,
    tintHex?: number,
  ): THREE.Group | null {
    if (glbKey === 'man-suit' && tintHex === undefined) return this.createRealSeatedDriver(scale, shirtHex, pantsHex);
    const cloned = this.assets.clone(glbKey);
    if (!cloned) return null;
    const g = cloned.group;
    g.scale.setScalar(scale * 0.78);
    const tint = tintHex !== undefined ? new THREE.Color(tintHex) : null;
    g.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        mesh.castShadow = false;
        mesh.receiveShadow = false;
        if (tint && mesh.material) {
          const applyTint = (m: THREE.Material) => {
            const c = m.clone() as THREE.MeshStandardMaterial;
            if (c.color) c.color.lerp(tint, 0.38);
            return c;
          };
          mesh.material = Array.isArray(mesh.material) ? mesh.material.map(applyTint) : applyTint(mesh.material);
        }
      }
    });
    return g;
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
    this.maxPresetDpr = dprCap;
    this.adaptiveDpr = dprCap;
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
    this.renderer.shadowMap.needsUpdate = shadowsOn;

    if (this.bloomPass) {
      this.bloomPass.enabled = !this.isMobileDevice && (effective === 'HIGH' || effective === 'ULTRA');
      this.bloomPass.strength = effective === 'ULTRA' ? 0.28 : 0.18;
    }

    this.cullTrafficDist = effective === 'LOW' || this.isSmallMobile ? 128 : this.isMobileDevice ? 158 : effective === 'MEDIUM' ? 205 : 265;
    this.cullPedDist = effective === 'LOW' || this.isSmallMobile ? 76 : this.isMobileDevice ? 102 : effective === 'MEDIUM' ? 135 : 175;
    this.animPedDist = effective === 'LOW' || this.isSmallMobile ? 62 : this.isMobileDevice ? 82 : effective === 'MEDIUM' ? 108 : 130;

    this.fog.density = effective === 'LOW' || this.isSmallMobile ? 0.004 : this.isMobileDevice ? 0.0033 : effective === 'MEDIUM' ? 0.0025 : 0.0019;
    this.camera.far = effective === 'LOW' || this.isSmallMobile ? 250 : this.isMobileDevice ? 310 : effective === 'MEDIUM' ? 440 : 600;
    this.camera.updateProjectionMatrix();
  }

  public setScreen(screen: GameScreen): void {
    this.screen = screen;
    if (screen === 'PAUSED' || screen === 'TITLE') {
      this.keys.clear();
      this.touchInput = { throttle: 0, steer: 0, brake: 0, drift: false };
      this.saveResumeSnapshot();
    } else if (screen === 'PLAYING') {
      this.audio.unlock();
      if (this.gameOver) {
        this.restartRun();
        return;
      }
    }
    this.emitHud();
  }

  public saveResumeSnapshot(): void {
    if (this.disposed) return;
    const snap = {
      routeId: this.activeRouteId,
      modeId: this.activeModeId,
      px: Number(this.px.toFixed(1)),
      pz: Number(this.pz.toFixed(1)),
      heading: Number(this.heading.toFixed(3)),
      fuel: Math.max(0, Math.min(100, this.fuelLocal)),
      health: Math.max(0, Math.min(100, this.healthLocal)),
      energy: Math.max(0, Math.min(100, this.energyLocal)),
      savedAt: new Date().toISOString(),
    };
    this.callbacks.onSaveMutate((prev) => ({
      ...prev,
      fuel: snap.fuel,
      health: snap.health,
      energy: snap.energy,
      resumeSnapshot: snap,
    }));
  }

  public resumeSavedGame(): boolean {
    const snap = this.save.resumeSnapshot;
    if (!snap) {
      this.setScreen('PLAYING');
      return false;
    }
    const mode = GAME_MODES.find((m) => m.id === snap.modeId) || GAME_MODES[0];
    const route = KANO_ROUTES.find((r) => r.id === snap.routeId) || KANO_ROUTES[0];
    this.activeModeId = mode.id;
    this.activeRouteId = route.id;
    this.routeFareMultiplier = Math.max(mode.fareMultiplier, route.fareMultiplier);
    this.routeLabel = route.name;
    this.modeTimeRemaining = mode.timeLimitSec;
    this.gameOver = null;
    this.arrestState = null;
    this.activeTickets = [];
    this.pendingScenario = null;
    this.px = snap.px;
    this.pz = snap.pz;
    this.heading = snap.heading;
    this.onFlyover = false;
    this.slopePitch = 0;
    this.py = this.getSurfaceElevation(this.px, this.pz, 0.02, false);
    this.speed = 0;
    this.lateralVel = 0;
    this.steerAngle = 0;
    this.fuelLocal = Math.max(15, snap.fuel);
    this.healthLocal = Math.max(20, snap.health);
    this.energyLocal = Math.max(20, snap.energy);
    this.raceGateGroup.visible = mode.id === 'KEKE_RACE';
    if (mode.id === 'KEKE_RACE') this.positionRaceGate();
    this.spawnPotholeHazards(mode.potholeDensity === 'HIGH' ? 54 : 20);
    this.clearWaitingPickups();
    this.ensurePickups(42);
    this.audio.unlock();
    this.screen = 'PLAYING';
    this.pushNotification('Game Resumed!', `${route.name} · ${mode.name}`, 'positive');
    this.emitHud();
    return true;
  }

  private buildRaceGateMesh(): void {
    while (this.raceGateGroup.children.length > 0) {
      this.raceGateGroup.remove(this.raceGateGroup.children[0]);
    }
    const archGeo = new THREE.TorusGeometry(6.2, 0.34, 8, 28, Math.PI);
    const archMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const arch = new THREE.Mesh(archGeo, archMat);
    arch.position.y = 0.25;
    this.raceGateGroup.add(arch);

    const innerGeo = new THREE.TorusGeometry(5.6, 0.16, 6, 24, Math.PI);
    const innerMat = new THREE.MeshBasicMaterial({ color: 0xa855f7 });
    const inner = new THREE.Mesh(innerGeo, innerMat);
    inner.position.y = 0.25;
    this.raceGateGroup.add(inner);

    const padGeo = new THREE.RingGeometry(4.2, 6.2, 24);
    const padMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.45,
      polygonOffset: true,
      polygonOffsetFactor: -4,
    });
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.y = 0.08;
    this.raceGateGroup.add(pad);
    this.raceGateGroup.visible = false;
  }

  private positionRaceGate(): void {
    const cp = this.raceCheckpoints[this.raceCheckpointIndex % this.raceCheckpoints.length];
    if (!cp) return;
    this.raceGateGroup.position.set(cp.x, 0, cp.z);
    this.raceGateGroup.rotation.y = cp.rotY;
    this.raceGateGroup.visible = this.activeModeId === 'KEKE_RACE';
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

    // 3D Physical Pothole Craters + Raised Yellow/Black Speed Bumps (`dan tsalle`)!
    const bumpMatY = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.72 });
    const bumpMatB = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
    const potholeMat = new THREE.MeshStandardMaterial({ color: 0x120e0b, roughness: 0.96 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.92 });
    const craterGeo = new THREE.CylinderGeometry(1.42, 1.05, 0.08, 12);
    const rimGeo = new THREE.TorusGeometry(1.42, 0.16, 6, 12);

    positions.forEach((p, idx) => {
      if (idx % 3 === 0) {
        // Raised physical speed bump across lane
        const axisZ = idx % 2 === 0;
        const bump = new THREE.Mesh(
          new THREE.BoxGeometry(axisZ ? 5.6 : 0.95, 0.24, axisZ ? 0.95 : 5.6),
          idx % 6 === 0 ? bumpMatY : bumpMatB,
        );
        bump.position.set(p.x, 0.11, p.z);
        this.potholeGroup.add(bump);
        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(axisZ ? 5.6 : 0.28, 0.25, axisZ ? 0.28 : 5.6),
          idx % 6 === 0 ? bumpMatB : bumpMatY,
        );
        stripe.position.set(p.x, 0.115, p.z);
        this.potholeGroup.add(stripe);
      } else {
        // 3D recessed pothole with raised crumbled asphalt rim
        const crater = new THREE.Mesh(craterGeo, potholeMat);
        crater.position.set(p.x, 0.015, p.z);
        const rim = new THREE.Mesh(rimGeo, rimMat);
        rim.rotation.x = Math.PI / 2;
        rim.position.set(p.x, 0.06, p.z);
        this.potholeGroup.add(crater, rim);
      }
    });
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

    const route =
      mode.id === 'MARKET_ROAD_CHALLENGE'
        ? KANO_ROUTES.find((r) => r.id === 'kurmi-rush') || KANO_ROUTES[0]
        : mode.id === 'KEKE_RACE'
          ? KANO_ROUTES.find((r) => r.id === 'zoo-road') || KANO_ROUTES[0]
          : KANO_ROUTES.find((r) => r.id === this.activeRouteId) || KANO_ROUTES[0];
    this.activeRouteId = route.id;
    this.px = mode.id === 'KEKE_RACE' ? 0 : route.spawnX;
    this.pz = mode.id === 'KEKE_RACE' ? 14 : route.spawnZ;
    this.onFlyover = false;
    this.slopePitch = 0;
    this.py = this.getSurfaceElevation(this.px, this.pz, 0.02, false);
    this.heading = mode.id === 'KEKE_RACE' ? 0 : route.spawnHeading;
    this.speed = 0;
    this.lateralVel = 0;
    this.steerAngle = 0;
    this.keys.clear();
    this.touchInput = { throttle: 0, steer: 0, brake: 0, drift: false };

    this.raceCheckpointIndex = 0;
    this.raceCheckpointsHit = 0;
    this.racePosition = 4;
    this.nextRaceGateDist = 0;
    if (mode.id === 'KEKE_RACE') {
      this.positionRaceGate();
    } else {
      this.raceGateGroup.visible = false;
    }
    if (mode.id === 'MARKET_ROAD_CHALLENGE') {
      this.buildMarketChallengeCorridor();
    } else {
      this.clearMarketChallengeCorridor();
    }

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
    this.ensurePickups(42);
    this.audio.unlock();
    this.screen = 'PLAYING';
    this.saveResumeSnapshot();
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

  private freezeStaticWorld(root: THREE.Object3D): void {
    root.updateMatrixWorld(true);
    root.traverse((obj) => {
      if (!(obj as THREE.SkinnedMesh).isSkinnedMesh) {
        obj.matrixAutoUpdate = false;
      }
    });
  }

  public getDiagnosticsSnapshot(): EngineDiagnosticsSnapshot {
    const assetStats = this.assets.getStats();
    const gp = typeof navigator !== 'undefined' && navigator.getGamepads
      ? Array.from(navigator.getGamepads()).some(Boolean)
      : false;
    const info = this.renderer.info;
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
      drawCalls: info?.render?.calls ?? 0,
      triangles: info?.render?.triangles ?? 0,
      textures: info?.memory?.textures ?? 0,
      geometries: info?.memory?.geometries ?? 0,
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

    // Keep the user's selected day/night atmosphere consistent — never abruptly flip sky/world mid-play!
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
    this.ensurePickups(42);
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

  private clearMarketChallengeCorridor(): void {
    while (this.marketChallengeGroup.children.length > 0) {
      const child = this.marketChallengeGroup.children[0];
      this.marketChallengeGroup.remove(child);
    }
    this.marketChallengeGroup.visible = false;
  }

  /**
   * Builds a bustling, unmistakable Kasuwar Kurmi Market Road Challenge corridor
   * directly ahead of the spawn point (-120, -16 facing South along -120):
   * welcome gantry arch, rows of real .glb stalls + canopies, orange market cones,
   * and queued market shoppers so the challenge immediately looks and feels like Kano!
   */
  private buildMarketChallengeCorridor(): void {
    this.clearMarketChallengeCorridor();
    const g = this.marketChallengeGroup;
    const baseX = -120;

    // 1. Vibrant Kasuwar Kurmi Market Welcome Arch spanning the road cleanly overhead (y=5.4m)
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.55 });
    const poleGeo = new THREE.BoxGeometry(0.55, 6.2, 0.55);
    [-7.8, 7.8].forEach((ox) => {
      const p = new THREE.Mesh(poleGeo, pillarMat);
      p.position.set(baseX + ox, 3.1, -26);
      g.add(p);
    });
    const bc = document.createElement('canvas');
    bc.width = 1024;
    bc.height = 192;
    const bctx = bc.getContext('2d');
    if (bctx) {
      bctx.fillStyle = '#7c2d12';
      bctx.fillRect(0, 0, 1024, 192);
      bctx.fillStyle = '#facc15';
      bctx.fillRect(0, 0, 1024, 16);
      bctx.fillRect(0, 176, 1024, 16);
      bctx.fillStyle = '#ffffff';
      bctx.font = '900 58px system-ui, -apple-system, sans-serif';
      bctx.textAlign = 'center';
      bctx.textBaseline = 'middle';
      bctx.fillText('KASUWAR KURMI MARKET', 512, 74);
      bctx.fillStyle = '#fde047';
      bctx.font = '800 34px system-ui, -apple-system, sans-serif';
      bctx.fillText('MARKET ROAD CHALLENGE · 1.5x FARES · MAX 5 PAX', 512, 134);
    }
    const btex = new THREE.CanvasTexture(bc);
    btex.colorSpace = THREE.SRGBColorSpace;
    btex.generateMipmaps = false;
    btex.minFilter = THREE.LinearFilter;
    btex.magFilter = THREE.LinearFilter;
    const bMat = new THREE.MeshBasicMaterial({ map: btex, side: THREE.DoubleSide, toneMapped: false });
    const banner = new THREE.Mesh(new THREE.PlaneGeometry(15.6, 2.7), bMat);
    banner.position.set(baseX, 5.65, -26);
    g.add(banner);

    // 2. Dense rows of real .glb market stalls & colorful canopies lining both curbs (-26 .. -94)
    const stallKeys = ['stall-veg', 'stall-pots', 'stall-fish', 'stall-meat'];
    const canopyColors = [0xdc2626, 0xea580c, 0x059669, 0x0284c7, 0xca8a04, 0x7c3aed];
    const canopyGeo = new THREE.BoxGeometry(3.8, 0.14, 3.2);
    const legGeo = new THREE.CylinderGeometry(0.06, 0.06, 2.5, 6);
    const legMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.7 });
    const canopyMats = canopyColors.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.78 }));

    let stallIdx = 0;
    for (let z = -30; z >= -92; z -= 8.5) {
      if (Math.abs(z + 60) < 9.5) continue; // Keep cross-street completely clear!
      [-1, 1].forEach((side) => {
        const sx = baseX + side * 9.6;
        const sKey = stallKeys[stallIdx % stallKeys.length];
        const cloned = this.assets.clone(sKey);
        if (cloned) {
          cloned.group.position.set(sx, 0.03, z);
          cloned.group.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
          cloned.group.traverse((o) => {
            if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = false;
          });
          g.add(cloned.group);
        } else {
          const roof = new THREE.Mesh(canopyGeo, canopyMats[stallIdx % canopyMats.length]);
          roof.position.set(sx, 2.55, z);
          g.add(roof);
          const leg = new THREE.Mesh(legGeo, legMat);
          leg.position.set(sx - side * 1.4, 1.25, z);
          g.add(leg);
        }
        stallIdx++;
      });
    }

    // 3. Orange/white market lane cones marking busy pedestrian curb shoulders
    const coneGeo = new THREE.ConeGeometry(0.28, 0.72, 8);
    const coneMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.55 });
    const stripeMat = new THREE.MeshBasicMaterial({ color: 0xf8fafc });
    const stripeGeo = new THREE.CylinderGeometry(0.14, 0.2, 0.14, 8);
    for (let z = -22; z >= -90; z -= 9) {
      if (Math.abs(z + 60) < 8.5) continue;
      [-6.0, 6.0].forEach((ox) => {
        const cone = new THREE.Mesh(coneGeo, coneMat);
        cone.position.set(baseX + ox, 0.36, z);
        const band = new THREE.Mesh(stripeGeo, stripeMat);
        band.position.set(baseX + ox, 0.42, z);
        g.add(cone, band);
      });
    }

    // 4. Lively crowds of real GLB shoppers lining the market stalls
    const shopperKeys = ['keke-female', 'man-suit', 'hausa-flagging', 'muslim-girl', 'hijab-woman-2', 'hijab-woman'];
    for (let i = 0; i < 14; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const sz = -28 - (i % 7) * 9.5;
      if (Math.abs(sz + 60) < 8) continue;
      const sKey = shopperKeys[i % shopperKeys.length];
      const sc = this.assets.clone(sKey);
      if (!sc) continue;
      sc.group.position.set(baseX + side * (7.2 + (i % 2) * 0.65), 0.04, sz);
      sc.group.rotation.y = side === -1 ? Math.PI / 2 : -Math.PI / 2;
      sc.group.traverse((o) => {
        if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = false;
      });
      g.add(sc.group);
    }

    // Freeze static matrix updates for mobile FPS
    g.traverse((obj) => {
      obj.updateMatrix();
      if ((obj as THREE.Mesh).isMesh || obj === g) {
        obj.matrixAutoUpdate = false;
      }
    });
    g.visible = true;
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
    // Authentic Kano street mix: Kekes, Okadas, sedans, SUVs, City Buses, Box Trucks, Ambulances, KAROTA & Fuel Tankers ("Yankees")!
    const poolKeys = [
      'keke-4', 'keke-5', 'keke-3', 'keke-4', 'keke-5',
      'okada', 'okada', 'okada',
      'car-1190', 'suv-1402', 'bmw', 'kia',
      'city_bus', 'truck-box', 'ambulance', 'karota', 'tanker',
      'keke-3', 'keke-4', 'city_bus', 'truck-box', 'tanker',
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

      // Heavy Nigerian Fuel Tankers ("Yankees") with cylindrical stainless/painted tank
      if (key === 'tanker') {
        const tankMesh = buildFuelTanker(i % 2 === 0 ? 0xb91c1c : 0x065f46, i % 2 === 0 ? 0xfacc15 : 0xf8fafc);
        this.scene.add(tankMesh);
        const tankAgent: TrafficAgent = {
          mesh: tankMesh,
          axis,
          dir: this.save.settings.roadTrafficMode === 'ONE_WAY' ? 1 : dir,
          laneCoord,
          pos,
          baseSpeed: 5.4 + Math.random() * 1.4,
          speed: 5.2,
          halfLen: 5.2,
          halfWidth: 1.25,
        };
        this.positionTraffic(tankAgent);
        this.traffic.push(tankAgent);
        continue;
      }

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
    let tx = t.axis === 'z' ? t.laneCoord : t.pos;
    let tz = t.axis === 'z' ? t.pos : t.laneCoord;
    let yawOffset = 0;

    // Smoothly deflect ground-level vehicles around the 3 Kano Roundabout center islands
    for (let r = 0; r < KANO_ROUNDABOUTS.length; r++) {
      const rb = KANO_ROUNDABOUTS[r];
      const safeR = rb.islandRadius + t.halfWidth + 2.15;
      const along = t.axis === 'z' ? tz - rb.z : tx - rb.x;
      if (Math.abs(along) < safeR + 4.5) {
        const across = t.axis === 'z' ? tx - rb.x : tz - rb.z;
        const needSq = safeR * safeR - along * along;
        if (needSq > 0) {
          const minAcross = Math.sqrt(needSq);
          if (Math.abs(across) < minAcross) {
            const side = across === 0 ? (t.dir >= 0 ? -1 : 1) : Math.sign(across);
            const push = side * minAcross;
            if (t.axis === 'z') tx = rb.x + push;
            else tz = rb.z + push;
            yawOffset = side * -Math.sign(along || 1) * 0.34;
          }
        }
      }
    }

    // Cross-traffic along X & service-road traffic (|x| > 5.0) ALWAYS stay flat at ground level.
    // Only Z-axis vehicles traveling strictly inside the flyover lanes climb the 200m bridge deck!
    const onBridge =
      t.axis === 'z' &&
      Math.abs(tx) <= FLYOVER_DECK_HALF_W - Math.min(1.1, t.halfWidth) - 0.15 &&
      tz >= FLYOVER_Z_START - 0.25 &&
      tz <= FLYOVER_Z_END + 0.25;
    let ty = this.getSurfaceElevation(tx, tz, 0.02, onBridge);
    let targetPitch = 0;
    if (onBridge) {
      // Sample wheelbase points cleanly inside the ramp so long buses & tankers ride smoothly without tumbling or burying!
      const span = Math.min(3.8, t.halfLen * 0.85);
      const frontZ = tz + span * t.dir;
      const backZ = tz - span * t.dir;
      const frontY = this.getSurfaceElevation(tx, frontZ, 0.02, true);
      const backY = this.getSurfaceElevation(tx, backZ, 0.02, true);
      const rawPitch = -Math.atan2(frontY - backY, span * 2);
      targetPitch = THREE.MathUtils.clamp(rawPitch, -0.125, 0.125);
      ty = Math.max(ty, (frontY + backY) * 0.5) + 0.08 + Math.abs(Math.sin(targetPitch)) * Math.min(0.32, t.halfLen * 0.08);
    }
    t.mesh.rotation.order = 'YXZ';
    t.mesh.position.set(tx, ty, tz);
    // Smoothly blend pitch so entering/exiting the flyover ramp NEVER snaps or dives suddenly
    const smoothPitch = onBridge ? THREE.MathUtils.lerp(t.mesh.rotation.x, targetPitch, 0.28) : 0;
    if (t.axis === 'z') {
      t.mesh.rotation.y = (t.dir === 1 ? 0 : Math.PI) + yawOffset;
      t.mesh.rotation.x = smoothPitch;
    } else {
      t.mesh.rotation.y = (t.dir === 1 ? Math.PI / 2 : -Math.PI / 2) + yawOffset;
      t.mesh.rotation.x = 0;
    }
    t.mesh.rotation.z = 0;
  }

  private static readonly CHARACTER_OUTFIT_PALETTE = [
    0xf8fafc, // Crisp white kaftan / hijab
    0x2563eb, // Royal Kano blue
    0x059669, // Emerald green
    0xe11d48, // Bright crimson / burgundy
    0xf59e0b, // Sahel saffron gold
    0x7c3aed, // Royal purple
    0x0d9488, // Bright teal
    0xea580c, // Terracotta orange
    0x38bdf8, // Sky blue
    0xec4899, // Rose pink
    0x65a30d, // Olive green
    0x475569, // Charcoal slate
  ];

  private static readonly CHARACTER_PANTS_PALETTE = [
    0x1f2937, 0x0f172a, 0x3b2f2f, 0x1e3a5f, 0x292524, 0x374151,
  ];

  /**
   * Cycles evenly across the 4 genuinely distinct natural-pose GLB silhouettes on disk
   * (man-suit, keke-female, hausa-flagging, hijab-woman — alternating hijab-woman-2 inside the hijab slot
   * so identical hijab geometry does NOT dominate 40–60% of the crowd).
   */
  private pickDistinctCivilianKey(seed: number, allowAltHijab = true): string | null {
    const distinctSlots = ['man-suit', 'keke-female', 'hausa-flagging', 'hijab-woman'] as const;
    const base = Math.abs(seed);
    for (let off = 0; off < distinctSlots.length; off++) {
      let key: string = distinctSlots[(base + off) % distinctSlots.length];
      if (key === 'hijab-woman' && allowAltHijab && Math.floor(base / 4) % 2 === 1 && this.assets.has('hijab-woman-2')) {
        key = 'hijab-woman-2';
      }
      if (this.assets.has(key)) return key;
    }
    return null;
  }

  private tintCharacterClone(group: THREE.Group, glbKey: string, seed: number): void {
    const s = Math.abs(seed);
    const outfitHex = KanoRunEngine.CHARACTER_OUTFIT_PALETTE[s % KanoRunEngine.CHARACTER_OUTFIT_PALETTE.length];
    const tieHex = KanoRunEngine.CHARACTER_OUTFIT_PALETTE[(s * 5 + 3) % KanoRunEngine.CHARACTER_OUTFIT_PALETTE.length];
    const pantsHex = KanoRunEngine.CHARACTER_PANTS_PALETTE[(s * 3 + 1) % KanoRunEngine.CHARACTER_PANTS_PALETTE.length];
    const outfitCol = new THREE.Color(outfitHex);
    const tieCol = new THREE.Color(tieHex);
    const pantsCol = new THREE.Color(pantsHex);

    // Subtle height & build variation so repeated GLB silhouettes read like distinct Kano residents
    const hScale = 0.94 + (s % 7) * 0.02;
    const wScale = 0.94 + ((s * 3) % 5) * 0.03;
    group.scale.set(wScale, hScale, wScale);

    group.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;
      mesh.castShadow = false;
      const remap = (mat: THREE.Material) => {
        const name = (mat.name || '').toLowerCase();
        // Never tint skin, eyes, or hair so faces look natural
        if (/skin|eye|hair|face|head|body/.test(name)) return mat;
        const c = mat.clone() as THREE.MeshStandardMaterial;
        if (!c.color) return c;
        if (glbKey === 'man-suit') {
          if (/pant|trouser|shoe|boot|leg/.test(name)) {
            c.color.copy(pantsCol);
          } else if (/tie/.test(name)) {
            c.color.copy(tieCol);
          } else if (/shirt|detail/.test(name)) {
            c.color.copy(outfitCol);
          }
        } else if (glbKey === 'hijab-woman' || glbKey === 'hijab-woman-2') {
          // Blend from white so baked fabric folds stay crisp and vibrant instead of turning muddy
          const w = c.map ? 0.56 : 0.85;
          c.color.setHex(0xffffff).lerp(outfitCol, w);
        } else {
          // Single-atlas GLBs (keke-female, hausa-flagging): keep warm natural skin while shifting garment hue
          c.color.setHex(0xffffff).lerp(outfitCol, 0.36);
        }
        return c;
      };
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(remap) : remap(mesh.material);
    });
  }

  private spawnGlbPed(
    key: string,
    axis: 'x' | 'z',
    dir: 1 | -1,
    fixedCoord: number,
    pos: number,
    speed: number,
    role?: KanoCharacterRole,
    tintSeed?: number,
  ): boolean {
    const cloned = this.assets.clone(key);
    if (!cloned) return false;
    const seed = tintSeed ?? this.peds.length * 7 + Math.round(Math.abs(pos));
    this.tintCharacterClone(cloned.group, key, seed);
    let mixer: THREE.AnimationMixer | undefined;
    if (cloned.animations.length > 0) {
      mixer = new THREE.AnimationMixer(cloned.group);
      const wantJog = speed > 1.75;
      const walkClip =
        cloned.animations.find((c) => (wantJog ? /run|walk|move/i : /walk|move/i).test(c.name)) ||
        cloned.animations[0];
      const action = mixer.clipAction(walkClip);
      action.timeScale = Math.max(0.55, speed * (wantJog ? 0.56 : 0.72));
      action.play();
      // Offset starting phase so rigged GLBs never flash in T-pose or walk in robotic lockstep
      mixer.update(0.08 + (Math.abs(seed) % 10) * 0.11);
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
      isGlb: true,
      glbKey: key,
    });
    return true;
  }

  private spawnPedestrians(count: number): void {
    // Authentic Kano street crowd using ALL 6 civilian .glb models on disk
    // (keke-female, man-suit, hausa-flagging, muslim-girl, hijab-woman-2, hijab-woman),
    // keeping procedural ONLY for Almajiri squads (shiny kwano bowls) & Mai Amalanke wheelbarrow pushers
    // because no .glb files exist for them in public/assets/models/.
    // Avoid rigid T-pose muslim-girl-lite.glb in crowds; rotate the natural/animated civilian GLBs with varied clothing tints
    const civilianGlbPool = [
      'man-suit',
      'keke-female',
      'hausa-flagging',
      'hijab-woman',
      'hijab-woman-2',
    ];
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
      [0x475569, 0xe2e8f0],
      [0x6b7280, 0xd1d5db],
    ];

    const pickLoadedCivilian = (idx: number): string | null =>
      this.pickDistinctCivilianKey(idx, true);

    // Guaranteed opening showcase right along Kofar Nassarawa / Zoo Road using distinct real GLB characters
    const openingSpots: Array<{ role: KanoCharacterRole; x: number; z: number; dir: 1 | -1; speed: number; idx: number }> = [
      { role: 'hausa-man', x: -7.6, z: 20, dir: 1, speed: 1.38, idx: 0 },
      { role: 'hijab-woman', x: 7.6, z: 18, dir: -1, speed: 1.42, idx: 1 },
      { role: 'hausa-man', x: 20.6, z: 26, dir: -1, speed: 1.28, idx: 2 },
      { role: 'hijab-woman', x: -20.6, z: 44, dir: 1, speed: 1.35, idx: 3 },
      { role: 'hausa-man', x: 20.6, z: 52, dir: -1, speed: 1.48, idx: 4 },
      { role: 'hijab-woman', x: 20.6, z: 22, dir: -1, speed: 1.32, idx: 5 },
    ];
    for (const s of openingSpots) {
      const glbKey = pickLoadedCivilian(s.idx);
      if (glbKey && this.spawnGlbPed(glbKey, 'z', s.dir, s.x, s.z, s.speed, s.role, s.idx * 5 + 3)) {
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

    // 5 authentic Almajiri squads walking in tight groups of 5 boys holding shiny kwano bowls
    const almajiriSquads: Array<{ axis: 'x' | 'z'; fixed: number; pos: number; dir: 1 | -1 }> = [
      { axis: 'z', fixed: 7.6, pos: 24, dir: -1 },      // Zoo Road / Opening
      { axis: 'z', fixed: -7.6, pos: -22, dir: 1 },     // Central Mosque
      { axis: 'x', fixed: -52.2, pos: -98, dir: 1 },    // Kurmi Market
      { axis: 'x', fixed: -52.2, pos: 96, dir: -1 },    // Sabon Gari Market
      { axis: 'z', fixed: -127.6, pos: -80, dir: 1 },   // Old City / Kofar Wambai
    ];
    almajiriSquads.forEach((sq, si) => {
      for (let m = 0; m < 5; m++) {
        const ap = almajiriPairs[(si + m) % almajiriPairs.length];
        const built = buildKanoCharacter('almajiri', ap[0], ap[1]);
        this.scene.add(built.group);
        const latOff = (m % 2 === 0 ? -0.42 : 0.42);
        const longOff = -m * 1.05 * sq.dir;
        this.peds.push({
          group: built.group,
          axis: sq.axis,
          dir: sq.dir,
          fixedCoord: sq.fixed + latOff,
          pos: sq.pos + longOff,
          speed: 1.04,
          phase: si * 1.3 + m * 0.65,
          bobOffset: 0.02,
          role: 'almajiri',
          leftLeg: built.leftLeg,
          rightLeg: built.rightLeg,
          leftArm: built.leftArm,
          rightArm: built.rightArm,
        });
      }
    });

    for (let i = 0; i < count; i++) {
      const axis: 'x' | 'z' = i % 2 === 0 ? 'z' : 'x';
      const dir: 1 | -1 = Math.random() > 0.5 ? 1 : -1;
      const roadPool = i < 28 ? [-120, -60, 0, 60, 120] : ROAD_CENTERS;
      const roadC = roadPool[Math.floor(Math.random() * roadPool.length)];
      const sideMag = axis === 'z' && roadC === 0 ? 20.8 : 7.8;
      const sideOffset = (Math.random() > 0.5 ? 1 : -1) * sideMag;
      const speed = 1.25 + Math.random() * 0.85;
      const pos = (Math.random() * 2 - 1) * (i < 28 ? 140 : 260);

      // Wheelbarrow pushers (Mai Amalanke) ~14% of sidewalk crowd
      if (i % 7 === 2) {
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

      // Use real .glb models for ALL regular sidewalk walkers (cycling all 6 civilian GLBs)
      const glbKey = pickLoadedCivilian(i);
      if (glbKey) {
        const mappedRole: KanoCharacterRole =
          glbKey === 'man-suit' || glbKey === 'hausa-flagging' ? 'hausa-man' : 'hijab-woman';
        if (this.spawnGlbPed(glbKey, axis, dir, roadC + sideOffset, pos, speed, mappedRole)) {
          continue;
        }
      }

      // Stage 1 pre-load fallback (automatically upgraded to real GLBs in mountSecondaryGlbShowcase!)
      const roll = (i * 37) % 100;
      let role: KanoCharacterRole = 'hausa-man';
      let pair: [number, number] = hausaRobePairs[i % hausaRobePairs.length];
      if (roll < 38) {
        role = 'hijab-woman';
        pair = hijabPairs[i % hijabPairs.length];
      } else if (roll < 74) {
        role = 'hausa-man';
        pair = hausaRobePairs[i % hausaRobePairs.length];
      } else {
        role = 'hawker-female';
        pair = hawkerPairs[i % hawkerPairs.length];
      }

      const built = buildKanoCharacter(role, pair[0], pair[1]);
      this.scene.add(built.group);
      this.peds.push({
        group: built.group,
        axis,
        dir,
        fixedCoord: roadC + sideOffset,
        pos,
        speed: role === 'hawker-female' ? speed * 0.85 : speed,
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
  private spawnSchoolStudentsAndWorkers(): void {
    // 50 school students returning home using distinct natural-pose GLBs (skipping rigid T-pose muslim-girl-lite.glb)
    const schoolRoads = [-120, -60, 0, 60, 120];
    for (let i = 0; i < 50; i++) {
      const axis: 'x' | 'z' = i % 2 === 0 ? 'z' : 'x';
      const roadC = schoolRoads[i % schoolRoads.length];
      const sideMag = axis === 'z' && roadC === 0 ? 21.0 : 8.1;
      const fixedCoord = roadC + (i % 4 < 2 ? sideMag : -sideMag);
      const cluster = Math.floor(i / 5);
      const pos = ((cluster * 47) % 280) - 140 + (i % 5) * 1.6;
      const dir: 1 | -1 = cluster % 2 === 0 ? 1 : -1;
      const key = this.pickDistinctCivilianKey(i, true) || 'hijab-woman';
      const role: KanoCharacterRole = key === 'man-suit' || key === 'hausa-flagging' ? 'hausa-man' : 'hijab-woman';
      this.spawnGlbPed(key, axis, dir, fixedCoord, pos, 1.38 + (i % 3) * 0.14, role, i * 3 + 11);
    }
    // 20 office/market workers returning home across all distinct GLBs
    for (let i = 0; i < 20; i++) {
      const axis: 'x' | 'z' = i % 2 === 0 ? 'x' : 'z';
      const roadC = schoolRoads[i % schoolRoads.length];
      const sideMag = axis === 'z' && roadC === 0 ? 21.4 : 8.4;
      const fixedCoord = roadC + (i % 2 === 0 ? sideMag : -sideMag);
      const pos = ((i * 39) % 260) - 130;
      const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
      const key = this.pickDistinctCivilianKey(i + 2, true) || 'hausa-flagging';
      const role: KanoCharacterRole = key === 'man-suit' || key === 'hausa-flagging' ? 'hausa-man' : 'hijab-woman';
      this.spawnGlbPed(key, axis, dir, fixedCoord, pos, 1.55 + (i % 3) * 0.12, role, i * 5 + 2);
    }
  }

  private spawnKekeQueueStops(): void {
    // Organic staggered cluster (NEVER a rigid flat T-pose line!) using all distinct natural-pose GLBs
    const clusterOffsets: Array<[number, number, number]> = [
      [-1.35, 1.85, 0.28],
      [-0.25, 2.55, -0.18],
      [0.85, 1.95, 0.14],
      [1.65, 2.75, -0.34],
      [-0.85, 3.25, 0.42],
    ];
    this.queueStops = KEKE_QUEUE_STOPS.map((qs, qi) => {
      const waitingMeshes: THREE.Group[] = [];
      const waitingMixers: THREE.AnimationMixer[] = [];
      for (let k = 0; k < qs.waitingCount; k++) {
        const actualKey = this.pickDistinctCivilianKey(qi * 3 + k, true);
        if (!actualKey) continue;
        const cloned = this.assets.clone(actualKey);
        if (!cloned) continue;
        this.tintCharacterClone(cloned.group, actualKey, qi * 13 + k * 5);
        cloned.group.userData.glbKey = actualKey;
        const off = clusterOffsets[k % clusterOffsets.length];
        cloned.group.position.set(qs.x + off[0], 0.04, qs.z + off[1]);
        cloned.group.rotation.y = Math.PI + off[2];
        if (cloned.animations.length > 0) {
          const mixer = new THREE.AnimationMixer(cloned.group);
          const idleClip =
            cloned.animations.find((c) => /idle|standing|clap/i.test(c.name)) || cloned.animations[0];
          mixer.clipAction(idleClip).play();
          mixer.update(0.12 * (k + 1));
          cloned.group.userData.mixer = mixer;
          waitingMixers.push(mixer);
        }
        this.scene.add(cloned.group);
        waitingMeshes.push(cloned.group);
      }
      return {
        id: qs.id,
        name: qs.name,
        x: qs.x,
        z: qs.z,
        destinationName: qs.destinationName,
        destX: qs.destX,
        destZ: qs.destZ,
        farePerPax: qs.farePerPax,
        queueBonus: qs.queueBonus,
        maxWaiting: qs.waitingCount,
        waitingMeshes,
        waitingMixers,
        refillTimer: 0,
      };
    });
  }

  private spawnEnvironmentDust(count: number): void {
    if (this.envDustPoints) {
      this.scene.remove(this.envDustPoints);
      this.envDustPoints.geometry.dispose();
      (this.envDustPoints.material as THREE.Material).dispose();
    }
    const positions = new Float32Array(count * 3);
    const vels = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 90;
      positions[i * 3 + 1] = 0.6 + Math.random() * 14;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 90;
      vels[i * 3] = 1.6 + Math.random() * 1.8;
      vels[i * 3 + 1] = (Math.random() - 0.5) * 0.25;
      vels[i * 3 + 2] = (Math.random() - 0.5) * 0.9;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const mat = new THREE.PointsMaterial({
      color: 0xdcb486,
      size: 0.42,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false;
    this.scene.add(pts);
    this.envDustPoints = pts;
    this.envDustPositions = positions;
    this.envDustVel = vels;
  }

  private spawnEnforcementUnits(): void {
    // 1. Articulated KAROTA Officers (natural waving/directing stance + red/green STOP/GO baton paddle).
    // karota-officer.glb on disk has 0 bones & 0 animations (frozen T-pose arms wide open), so we render
    // our animated buildKarotaOfficer() uniform rig instead so officers look alive and natural.
    const spawnKarotaUnit = (x: number, z: number, rotY: number, axis: 'ns' | 'ew', phase: number, isMarketOfficer: boolean) => {
      const rig = buildKarotaOfficer();
      rig.group.position.set(x, 0.04, z);
      rig.group.rotation.y = rotY;
      rig.group.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) (obj as THREE.Mesh).castShadow = false;
      });
      this.scene.add(rig.group);
      this.karotaPosts.push({ x, z, axis, group: rig.group, rig, paddleMat: rig.paddleMat, phase, isMarketOfficer });
    };

    KAROTA_TRAFFIC_POSTS.forEach((post, idx) => {
      spawnKarotaUnit(post.x, post.z, post.rotY, post.axis, idx * 0.9, false);
    });

    // 2. Market Checkpoints: ticket booth + 5 REAL GLB KAROTA officers + parked patrol car!
    MARKET_CHECKPOINTS.forEach((mp, idx) => {
      const prop = buildMarketCheckpointProp(mp.name, mp.ticketFee, mp.overloadFine);
      prop.position.set(mp.x, 0, mp.z);
      prop.rotation.y = mp.rotY;
      this.scene.add(prop);

      // Market ticket collector standing beside booth (real GLB!)
      const colGlb = this.assets.clone('hausa-flagging') || this.assets.clone('man-suit');
      if (colGlb) {
        colGlb.group.position.set(mp.x + 8.6, 0.04, mp.z + 1.4);
        colGlb.group.rotation.y = -Math.PI / 2;
        this.scene.add(colGlb.group);
      }

      // 5 KAROTA officers lined cleanly along the checkpoint shoulder!
      for (let k = 0; k < 5; k++) {
        const ox = mp.x + (k < 3 ? 7.6 : -7.6);
        const oz = mp.z - 3.6 + (k % 3) * 2.6;
        spawnKarotaUnit(ox, oz, k < 3 ? -Math.PI / 2 : Math.PI / 2, 'ns', idx * 1.4 + k * 0.6, true);
      }

      // Parked KAROTA patrol car beside the checkpoint
      const patrolCar = this.assets.clone('karota');
      if (patrolCar) {
        patrolCar.group.position.set(mp.x + 10.6, 0.04, mp.z - 5.2);
        patrolCar.group.rotation.y = 0;
        this.scene.add(patrolCar.group);
      }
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
      } else if (dist < this.animPedDist) {
        // Alert directing posture & sway for static GLB KAROTA officers at checkpoints
        kp.group.position.y = 0.02 + Math.abs(Math.sin(elapsed * (halt ? 4.4 : 2.8) + kp.phase)) * 0.025;
        kp.group.rotation.z = Math.sin(elapsed * (halt ? 5.2 : 2.6) + kp.phase) * (halt ? 0.055 : 0.032);
        kp.group.rotation.x = halt ? -0.04 : 0.015;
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
  private pushAnimalClearOfBuildings(
    x: number,
    z: number,
    radius = 0.62,
  ): { x: number; z: number; hit: boolean; nx: number; nz: number } {
    let px = x;
    let pz = z;
    let hit = false;
    let nx = 0;
    let nz = 0;
    const cols = this.world?.colliders;
    if (!cols) return { x: px, z: pz, hit: false, nx: 0, nz: 0 };
    for (let pass = 0; pass < 2; pass++) {
      let moved = false;
      for (const box of cols) {
        const push = resolveCircleColliderPush(px, pz, 0.04, radius, box);
        if (push) {
          px = push.x;
          pz = push.z;
          nx = push.nx;
          nz = push.nz;
          hit = true;
          moved = true;
        }
      }
      if (!moved) break;
    }
    return { x: px, z: pz, hit, nx, nz };
  }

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
      const safe = this.pushAnimalClearOfBuildings(x, z, 0.72);
      cloned.group.position.set(safe.x, 0.04 + getLocalAreaBumpY(safe.x, safe.z), safe.z);
      this.scene.add(cloned.group);
      this.animals.push({
        group: cloned.group,
        kind: 'goat',
        isGlb: true,
        mixer,
        x: safe.x,
        z: safe.z,
        homeX: safe.x,
        homeZ: safe.z,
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
    if (this.assets.has('cow') && !this.cowsSpawned) {
      this.cowsSpawned = true;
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
        const safe = this.pushAnimalClearOfBuildings(cx, cz, 1.0);
        cloned.group.position.set(safe.x, 0.04 + getLocalAreaBumpY(safe.x, safe.z), safe.z);
        this.scene.add(cloned.group);
        this.animals.push({
          group: cloned.group,
          kind: 'goat',
          isGlb: true,
          mixer,
          x: safe.x,
          z: safe.z,
          homeX: safe.x,
          homeZ: safe.z,
          heading: Math.random() * Math.PI * 2,
          speed: 0.75,
          phase: Math.random() * Math.PI * 2,
          turnTimer: 2.5 + Math.random() * 2.5,
        });
      }
    }

    if (this.assets.has('keke-female') && !this.extraKekeFemaleSpawned) {
      this.extraKekeFemaleSpawned = true;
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

    // Rebalance ALL crowds (including Stage 1 GLB pedestrians!) whenever new distinct character GLBs arrive
    const availSig = ['man-suit', 'keke-female', 'hausa-flagging', 'hijab-woman', 'hijab-woman-2']
      .filter((k) => this.assets.has(k))
      .join(',');
    if (availSig === this.crowdUpgradeSig) return;
    this.crowdUpgradeSig = availSig;

    let pedSwapIdx = 0;
    for (const p of this.peds) {
      if (p.isPusher || p.role === 'almajiri') continue;
      const targetKey = this.pickDistinctCivilianKey(pedSwapIdx, true);
      pedSwapIdx++;
      if (!targetKey || (p.isGlb && p.glbKey === targetKey)) continue;
      const cloned = this.assets.clone(targetKey);
      if (!cloned) continue;
      const seed = pedSwapIdx * 7 + Math.round(Math.abs(p.pos));
      this.tintCharacterClone(cloned.group, targetKey, seed);
      let mixer: THREE.AnimationMixer | undefined;
      if (cloned.animations.length > 0) {
        mixer = new THREE.AnimationMixer(cloned.group);
        const wantJog = p.speed > 1.75;
        const walkClip =
          cloned.animations.find((c) => (wantJog ? /run|walk|move/i : /walk|move/i).test(c.name)) ||
          cloned.animations[0];
        const action = mixer.clipAction(walkClip);
        action.timeScale = Math.max(0.55, p.speed * (wantJog ? 0.56 : 0.72));
        action.play();
        mixer.update(0.08 + (seed % 10) * 0.11);
      }
      cloned.group.position.copy(p.group.position);
      cloned.group.rotation.copy(p.group.rotation);
      cloned.group.visible = p.group.visible;
      this.scene.remove(p.group);
      this.scene.add(cloned.group);
      p.group = cloned.group;
      p.mixer = mixer;
      p.bobOffset = 0.04;
      p.leftLeg = undefined;
      p.rightLeg = undefined;
      p.leftArm = undefined;
      p.rightArm = undefined;
      p.isGlb = true;
      p.glbKey = targetKey;
      p.role = targetKey === 'man-suit' || targetKey === 'hausa-flagging' ? 'hausa-man' : 'hijab-woman';
    }

    // Rebalance waiting pickups evenly across the 4 distinct natural-pose GLBs
    let paxSwapIdx = 0;
    for (const w of this.waitingPickups) {
      const targetKey = this.pickDistinctCivilianKey(paxSwapIdx, true);
      paxSwapIdx++;
      if (!targetKey || w.glbKey === targetKey) continue;
      const cloned = this.assets.clone(targetKey);
      if (!cloned) continue;
      this.tintCharacterClone(cloned.group, targetKey, w.job.id * 7 + paxSwapIdx);
      let mixer: THREE.AnimationMixer | undefined;
      if (cloned.animations.length > 0) {
        mixer = new THREE.AnimationMixer(cloned.group);
        const wave =
          cloned.animations.find((c) => /clap|wave|idle/i.test(c.name)) || cloned.animations[0];
        mixer.clipAction(wave).play();
        mixer.update(0.08 + (paxSwapIdx % 6) * 0.14);
      }
      cloned.group.position.copy(w.group.position);
      cloned.group.rotation.copy(w.group.rotation);
      cloned.group.visible = w.group.visible;
      this.scene.remove(w.group);
      this.scene.add(cloned.group);
      w.group = cloned.group;
      w.mixer = mixer;
      w.rightArm = undefined;
      w.glbKey = targetKey;
    }

    // Rebalance waiting characters at Keke Queue Stops & rebuild mixers cleanly (no stale mixer leaks!)
    const clusterOffsets: Array<[number, number, number]> = [
      [-1.35, 1.85, 0.28],
      [-0.25, 2.55, -0.18],
      [0.85, 1.95, 0.14],
      [1.65, 2.75, -0.34],
      [-0.85, 3.25, 0.42],
    ];
    this.queueStops.forEach((qs, qi) => {
      const nextMixers: THREE.AnimationMixer[] = [];
      for (let k = 0; k < qs.waitingMeshes.length; k++) {
        const key = this.pickDistinctCivilianKey(qi * 3 + k, true);
        if (!key) continue;
        const old = qs.waitingMeshes[k];
        if (old.userData?.glbKey === key) {
          if (old.userData?.mixer) nextMixers.push(old.userData.mixer as THREE.AnimationMixer);
          continue;
        }
        const cloned = this.assets.clone(key);
        if (!cloned) continue;
        this.tintCharacterClone(cloned.group, key, qi * 11 + k * 3);
        cloned.group.userData.glbKey = key;
        const off = clusterOffsets[k % clusterOffsets.length];
        cloned.group.position.set(qs.x + off[0], 0.04, qs.z + off[1]);
        cloned.group.rotation.y = Math.PI + off[2];
        if (cloned.animations.length > 0) {
          const mixer = new THREE.AnimationMixer(cloned.group);
          const idleClip =
            cloned.animations.find((c) => /idle|standing|clap/i.test(c.name)) || cloned.animations[0];
          mixer.clipAction(idleClip).play();
          mixer.update(0.12 * (k + 1));
          cloned.group.userData.mixer = mixer;
          nextMixers.push(mixer);
        }
        this.scene.remove(old);
        this.scene.add(cloned.group);
        qs.waitingMeshes[k] = cloned.group;
      }
      qs.waitingMixers = nextMixers;
    });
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

      const nextX = a.x + Math.sin(a.heading) * a.speed * dt;
      const nextZ = a.z + Math.cos(a.heading) * a.speed * dt;
      const res = this.pushAnimalClearOfBuildings(nextX, nextZ, 0.65);
      a.x = res.x;
      a.z = res.z;
      if (res.hit) {
        // Turn cleanly away from buildings/walls/poles — goats NEVER clip through walls!
        a.heading = Math.atan2(res.nx, res.nz) + (Math.random() - 0.5) * 0.85;
        a.turnTimer = 1.4 + Math.random() * 1.4;
      }

      a.phase += dt * (a.kind === 'chicken' ? 9 : 6.2);
      const stepBounce = dist < this.animPedDist && !a.mixer ? Math.abs(Math.sin(a.phase)) * 0.055 : 0;
      a.group.position.set(a.x, 0.04 + getLocalAreaBumpY(a.x, a.z) + stepBounce, a.z);
      a.group.rotation.y = a.heading;

      if (dist < this.animPedDist) {
        if (a.mixer) {
          a.mixer.update(dt);
        } else if (!a.isGlb && a.rig) {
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
        } else {
          // Subtle lively trotting pitch/roll for static GLB goats & cows
          a.group.rotation.x = Math.sin(a.phase * 2) * 0.04;
          a.group.rotation.z = Math.sin(a.phase) * 0.05;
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

    // Recycle only very far-away waiting pickups so passengers never vanish while you're driving toward them!
    for (let i = this.waitingPickups.length - 1; i >= 0; i--) {
      const w = this.waitingPickups[i];
      if (Math.hypot(w.job.originX - this.px, w.job.originZ - this.pz) > 360) {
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
      const marker = this.createBeacon(0xf59e0b, 3.4, 24);
      const sign = this.createRoadSignSprite(
        `PICKUP · ₦${baseFare}`,
        `TO: ${dest.label}`,
        `${paxName} · Stop here`,
        '#f59e0b',
      );
      const psm = sign.material as THREE.SpriteMaterial;
      psm.depthTest = false;
      psm.toneMapped = false;
      sign.renderOrder = 6;
      sign.scale.set(5.2, 1.73, 1);
      sign.position.set(0, 6.2, 0);
      marker.add(sign);
      marker.position.set(origin.x, 0, origin.z);
      this.scene.add(marker);

      let pGroup: THREE.Group | null = null;
      let mixer: THREE.AnimationMixer | undefined;
      let rightArm: THREE.Mesh | undefined;

      let chosenKey = this.pickDistinctCivilianKey(this.nextJobId + guard, true);
      if (chosenKey && chosenKey === this.lastPaxGlbKey) {
        chosenKey = this.pickDistinctCivilianKey(this.nextJobId + guard + 1, true) || chosenKey;
      }
      const cloned = chosenKey ? this.assets.clone(chosenKey) : null;
      if (cloned && chosenKey) {
        this.lastPaxGlbKey = chosenKey;
        pGroup = cloned.group;
        this.tintCharacterClone(pGroup, chosenKey, this.nextJobId * 7 + guard);
        if (cloned.animations.length > 0) {
          mixer = new THREE.AnimationMixer(pGroup);
          const wave =
            cloned.animations.find((c) => /clap|wave|idle/i.test(c.name)) || cloned.animations[0];
          mixer.clipAction(wave).play();
          mixer.update(0.08 + (guard % 5) * 0.14);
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
        glbKey: chosenKey ?? undefined,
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

    // Texel-snap shadow frustum target so shadows never shimmer and only re-rasterize on meaningful movement/sun shift
    const shadowRes = Math.max(256, this.sunLight.shadow.mapSize.x || 1024);
    const texelSize = (46 * 2) / shadowRes;
    const snapX = Math.round(this.px / texelSize) * texelSize;
    const snapZ = Math.round(this.pz / texelSize) * texelSize;
    this.sunLight.position.set(snapX + cosA * 85, Math.max(14, elev * 95), snapZ + 46);
    this.sunLight.target.position.set(snapX, 0, snapZ);

    this.shadowTick++;
    const moveThreshold = this.isMobileDevice ? 1.85 : 1.0;
    const dxSh = snapX - this.shadowLastX;
    const dzSh = snapZ - this.shadowLastZ;
    const movedForShadow = dxSh * dxSh + dzSh * dzSh >= moveThreshold * moveThreshold;
    const sunMoved = Math.abs(angle - this.shadowLastAngle) >= 0.012;
    const periodic = this.isMobileDevice ? this.shadowTick % 8 === 0 : this.shadowTick % 4 === 0;
    if (this.renderer.shadowMap.enabled && (movedForShadow || sunMoved || (Math.abs(this.speed) > 0.4 && periodic))) {
      this.renderer.shadowMap.needsUpdate = true;
      this.shadowLastX = snapX;
      this.shadowLastZ = snapZ;
      this.shadowLastAngle = angle;
    }

    if (elev > 0.35) {
      _colA.set(0x8dc2f0);
      _colB.set(0xe2cca4).lerp(_colA, Math.min(1, (elev - 0.35) / 0.5) * 0.45);
      this.sunLight.color.set(0xfff4de);
      this.sunLight.intensity = 2.65 + (elev - 0.35) * 0.35;
      this.hemiLight.color.set(0xc0dffb);
      this.hemiLight.groundColor.set(0x9a6b42);
      this.hemiLight.intensity = 0.78;
      this.rimLight.intensity = 0.55;
      this.scene.environmentIntensity = 0.74;
      this.renderer.toneMappingExposure = 1.0;
    } else if (elev > 0.0) {
      const t = elev / 0.35;
      _colA.set(0xe9d8bc);
      _colB.set(0xe89b5e).lerp(_colA, t);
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

    // Periodic lightweight autosave snapshot for Resume Saved Game (every 15s, never every frame)
    this.resumeAutosaveTimer -= dt;
    if (this.resumeAutosaveTimer <= 0) {
      this.resumeAutosaveTimer = 15;
      this.saveResumeSnapshot();
    }

    // Keke NAPEP Race glowing checkpoint gate progression
    if (mode.id === 'KEKE_RACE' && this.raceCheckpoints.length > 0) {
      const cp = this.raceCheckpoints[this.raceCheckpointIndex % this.raceCheckpoints.length];
      const gateDist = Math.hypot(this.px - cp.x, this.pz - cp.z);
      this.nextRaceGateDist = Math.round(gateDist);
      this.raceGateGroup.children[0] && (this.raceGateGroup.children[0].scale.setScalar(1 + Math.sin(performance.now() * 0.008) * 0.03));
      if (gateDist < 7.8) {
        this.raceCheckpointsHit += 1;
        this.raceCheckpointIndex = (this.raceCheckpointIndex + 1) % this.raceCheckpoints.length;
        this.racePosition = Math.max(1, 4 - Math.floor(this.raceCheckpointsHit / 2));
        this.runScorePoints += 500 + this.raceCheckpointsHit * 75;
        this.runEarnings += 350;
        if (this.modeTimeRemaining !== null) this.modeTimeRemaining = Math.min(120, this.modeTimeRemaining + 5);
        this.audio.playCash();
        this.positionRaceGate();
        this.callbacks.onSaveMutate((prev) => ({
          ...prev,
          cash: prev.cash + 350,
          totalRewardsEarned: prev.totalRewardsEarned + 350,
          scorePoints: prev.scorePoints + 500 + this.raceCheckpointsHit * 75,
        }));
        this.pushNotification(
          `Gate #${this.raceCheckpointsHit} Cleared!`,
          `+₦350 · +5s · Position #${this.racePosition}`,
          'positive',
        );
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

    // Endless seamless Kano road loop (period = 720m, exact multiple of BLOCK_SIZE 60m!).
    // Zero invisible wall, zero slowdown, zero dead end — drive straight forever!
    const loopEdge = 360;
    const loopSpan = 720;
    let bx = nextX;
    let bz = nextZ;
    let dxWrap = 0;
    let dzWrap = 0;
    if (bx > loopEdge) { bx -= loopSpan; dxWrap = -loopSpan; }
    else if (bx < -loopEdge) { bx += loopSpan; dxWrap = loopSpan; }
    if (bz > loopEdge) { bz -= loopSpan; dzWrap = -loopSpan; }
    else if (bz < -loopEdge) { bz += loopSpan; dzWrap = loopSpan; }
    this.px = bx;
    this.pz = bz;
    if (dxWrap !== 0 || dzWrap !== 0) {
      this.camera.position.x += dxWrap;
      this.camera.position.z += dzWrap;
      this.camLookTarget.x += dxWrap;
      this.camLookTarget.z += dzWrap;
      if (Number.isFinite(this.shadowLastX)) this.shadowLastX += dxWrap;
      if (Number.isFinite(this.shadowLastZ)) this.shadowLastZ += dzWrap;
    }

    // Building, pole & landmark collisions (ALWAYS strictly dissipative — NEVER speeds up!)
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
          // Guaranteed energy loss: cancel inward component cleanly & damp remaining speed
          this.speed = this.speed * 0.35;
          if (Math.abs(this.speed) < 1.1) this.speed = 0;
        }
        this.lateralVel *= 0.3;
        collided = true;
      }
    }

    // Traffic collisions using oriented boxes (ALWAYS slows down, NEVER speeds up!)
    for (const t of this.traffic) {
      if (Math.abs(this.py - t.mesh.position.y) > 1.6) continue;
      const tx = t.axis === 'z' ? t.laneCoord : t.pos;
      const tz = t.axis === 'z' ? t.pos : t.laneCoord;
      const hx = (t.axis === 'z' ? t.halfWidth : t.halfLen) + 0.85;
      const hz = (t.axis === 'z' ? t.halfLen : t.halfWidth) + 0.85;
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
          this.speed = this.speed * 0.25;
          if (Math.abs(this.speed) < 1.1) this.speed = 0;
        }
        this.lateralVel *= 0.25;
        t.speed = Math.min(t.speed, 1.0);
        collided = true;
      }
    }

    // Solid Pedestrian / KAROTA Officer / Livestock collision protection (never run through people or animals!)
    const checkPersonStop = (ox: number, oz: number, minR: number, label: string) => {
      const ddx = this.px - ox;
      const ddz = this.pz - oz;
      const dist = Math.hypot(ddx, ddz);
      if (dist < minR && dist > 0.001) {
        const pushX = ddx / dist;
        const pushZ = ddz / dist;
        this.px = ox + pushX * minR;
        this.pz = oz + pushZ * minR;
        this.speed *= 0.15;
        if (Math.abs(this.speed) < 1.2) this.speed = 0;
        if (this.collisionCooldown <= 0) {
          this.collisionCooldown = 0.85;
          this.audio.playHorn();
          this.pushNotification('Watch Out!', `Stopped before hitting ${label}.`, 'warning');
        }
      }
    };
    if (this.py < 1.2) {
      for (const p of this.peds) {
        if (!p.group.visible) continue;
        const pedX = p.axis === 'z' ? p.fixedCoord : p.pos;
        const pedZ = p.axis === 'z' ? p.pos : p.fixedCoord;
        checkPersonStop(pedX, pedZ, 1.45, 'pedestrians');
      }
      for (const kp of this.karotaPosts) {
        if (!kp.group.visible) continue;
        checkPersonStop(kp.x, kp.z, 1.5, 'a KAROTA officer');
      }
      for (const a of this.animals) {
        if (!a.group.visible) continue;
        checkPersonStop(a.x, a.z, 1.55, 'livestock');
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
          this.shakeTime = 0.24;
          this.shakeMag = 0.26;
          // Physical Keke suspension bounce & pitch jolt over potholes & speed bumps!
          this.suspBumpY = 0.24;
          this.suspPitch = 0.085;
          this.suspRoll = (Math.random() > 0.5 ? 1 : -1) * 0.065;
          this.emitDust(this.px, 0.25, this.pz, 5);
          this.audio.playCollision(0.55);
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

    // Planted, rock-steady Keke NAPEP handling — minimal lean on hard turns, zero tippy left/right tilting
    const targetPitch = (throttle > 0 ? -0.01 : brake > 0 && this.speed > 2 ? 0.012 : 0) / suspStiff;
    const targetRoll = THREE.MathUtils.clamp(angularVel * Math.abs(this.speed) * 0.00055, -0.022, 0.022) / suspStiff;
    this.suspPitch = THREE.MathUtils.damp(this.suspPitch, targetPitch, 8.5, dt);
    this.suspRoll = THREE.MathUtils.damp(this.suspRoll, targetRoll, 9.5, dt);
    this.suspBumpY = THREE.MathUtils.damp(this.suspBumpY, 0, 10.0, dt);

    this.wheelSpin += (this.speed / 0.29) * dt;
    this.keke.root.position.set(this.px, this.py + this.suspBumpY, this.pz);
    this.keke.root.rotation.y = this.heading;
    this.keke.bodyGroup.rotation.x = this.suspPitch + this.slopePitch;
    this.keke.bodyGroup.rotation.z = this.suspRoll;
    if (this.keke.frontFork) this.keke.frontFork.rotation.y = this.steerAngle;
    if (this.keke.wheels) this.keke.wheels.forEach((w) => (w.rotation.x = this.wheelSpin));
    if (this.keke.taillightMat) this.keke.taillightMat.emissiveIntensity = brake > 0 || drift ? 2.6 : 0.45;

    // Engine heat & resting cool-down simulation (long fast drives warm the engine!)
    if (this.isResting) {
      this.speed = 0;
      this.engineTemp = Math.max(25, this.engineTemp - 14.5 * dt);
      this.energyLocal = Math.min(100, this.energyLocal + 7.5 * dt);
      if (this.engineTemp <= 42) this.engineOverheated = false;
      if (Math.random() < 0.14) this.emitDust(this.px, 1.1, this.pz - fwdZ * 0.7, 1);
    } else if (Math.abs(this.speed) > 0.5) {
      this.engineTemp = Math.min(100, this.engineTemp + (0.65 + (Math.abs(this.speed) / maxSpeed) * 1.45) * dt);
      if (this.engineTemp >= 95 && !this.engineOverheated) {
        this.engineOverheated = true;
        this.pushNotification('Engine Overheating!', 'Pull over to the kerb and tap Cool / Rest!', 'warning');
      }
      if (this.engineOverheated) {
        this.speed *= Math.max(0, 1 - 1.1 * dt);
        if (Math.random() < 0.25) this.emitDust(this.px, 1.15, this.pz - fwdZ * 0.7, 1);
      }
    } else {
      this.engineTemp = Math.max(28, this.engineTemp - 2.8 * dt);
      if (this.engineTemp < 78) this.engineOverheated = false;
    }

    // KAROTA Road-Parking Fine: stopping in the MIDDLE of an active asphalt lane (not red light or Keke Stop)
    if (this.roadParkedCooldown > 0) this.roadParkedCooldown = Math.max(0, this.roadParkedCooldown - dt);
    const nearKekeStop = this.queueStops.some((qs) => Math.hypot(this.px - qs.x, this.pz - qs.z) < 8.5);
    const nearestRoadDist = Math.min(
      ...ROAD_CENTERS.flatMap((rc) => [Math.abs(this.px - rc), Math.abs(this.pz - rc)]),
    );
    const inRoadMiddle =
      onRoad &&
      nearestRoadDist < 3.4 &&
      !this.onFlyover &&
      !this.trafficSignalHud?.color?.startsWith('R') &&
      !nearKekeStop &&
      !this.nearStation &&
      !this.isResting &&
      Math.abs(this.speed) < 0.75;
    if (inRoadMiddle && this.roadParkedCooldown <= 0 && this.screen === 'PLAYING') {
      this.roadParkedTimer += dt;
      if (this.roadParkedTimer > 1.2) {
        const secsLeft = Math.max(0, Math.ceil(4.6 - this.roadParkedTimer));
        this.roadParkedAlert = { secondsLeft: secsLeft, fine: 500 };
      }
      if (this.roadParkedTimer >= 4.6) {
        this.roadParkedTimer = 0;
        this.roadParkedCooldown = 14;
        this.roadParkedAlert = null;
        this.audio.playWhistle();
        this.callbacks.onSaveMutate((prev) => ({
          ...prev,
          cash: Math.max(0, prev.cash - 500),
          todayExpenses: { ...prev.todayExpenses, fines: prev.todayExpenses.fines + 500 },
        }));
        this.pushNotification(
          'KAROTA Fine: ₦500',
          'Parked on the road! Please park at the kerb next time.',
          'warning',
        );
      }
    } else {
      this.roadParkedTimer = Math.max(0, this.roadParkedTimer - dt * 2.5);
      if (this.roadParkedTimer < 0.8) this.roadParkedAlert = null;
    }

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
          this.pushNotification('Getting Tired!', 'Tap a roadside snack or rest to recharge.', 'warning');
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
    const pulse = 0.64 + Math.sin(elapsed * 5) * 0.24;
    this.navChevronMat.opacity = pulse;

    for (let i = 0; i < this.navChevrons.length; i++) {
      const m = this.navChevrons[i];
      const s = 4.5 + i * spacing + scroll * 0.55;
      if (s >= pathLen - 3.5 || s > 120) {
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

      const tx0 = t.axis === 'z' ? t.laneCoord : t.pos;
      const tz0 = t.axis === 'z' ? t.pos : t.laneCoord;
      for (let j = 0; j < this.traffic.length; j++) {
        if (i === j) continue;
        const o = this.traffic[j];
        // Ignore vehicles on a different vertical deck (flyover vs cross-road underneath!)
        if (Math.abs(t.mesh.position.y - o.mesh.position.y) > 1.8) continue;
        if (o.axis === t.axis && o.dir === t.dir && Math.abs(o.laneCoord - t.laneCoord) < Math.max(2.2, t.halfWidth + o.halfWidth)) {
          const minSep = t.halfLen + o.halfLen + 2.8;
          const centerGap = (o.pos - t.pos) * t.dir;
          const bumperGap = centerGap - (t.halfLen + o.halfLen);
          if (centerGap > 0 && bumperGap < 4.6) {
            targetSpeed = 0;
            // Hard anti-overlap clamp so vehicles NEVER clip inside one another!
            if (centerGap < minSep) {
              t.pos = o.pos - minSep * t.dir;
              t.speed = 0;
            }
          } else if (centerGap > 0 && bumperGap < 11.5) {
            targetSpeed = Math.min(targetSpeed, Math.max(0.8, o.speed * 0.88));
          }
        } else if (o.axis !== t.axis && i > j) {
          // Cross-intersection yielding & hard physical anti-overlap so cars never glide through each other
          const ox0 = o.axis === 'z' ? o.laneCoord : o.pos;
          const oz0 = o.axis === 'z' ? o.pos : o.laneCoord;
          const safeCross = t.halfLen + o.halfLen + 3.4;
          const dxC = ox0 - tx0;
          if (Math.abs(dxC) >= safeCross) continue;
          const dzC = oz0 - tz0;
          if (Math.abs(dzC) >= safeCross) continue;
          const distSq = dxC * dxC + dzC * dzC;
          if (distSq < safeCross * safeCross) {
            targetSpeed = 0;
            const tightCross = t.halfLen + o.halfWidth + 2.2;
            if (distSq < tightCross * tightCross) {
              t.speed = 0;
              t.pos -= t.dir * 0.25;
            }
          }
        }
      }
      // Protect pedestrians & buildings: ground-level vehicles yield to anyone close ahead and never clip walls!
      const isGroundVisible = t.mesh.visible && t.mesh.position.y < 0.8;
      if (isGroundVisible && targetSpeed > 0.5) {
        const checkAhead = t.halfLen + 2.4;
        for (let pi = 0; pi < this.peds.length; pi++) {
          const ped = this.peds[pi];
          if (!ped.group.visible) continue;
          const pX = ped.axis === 'z' ? ped.fixedCoord : ped.pos;
          const pZ = ped.axis === 'z' ? ped.pos : ped.fixedCoord;
          const dAlong = ((t.axis === 'z' ? pZ : pX) - t.pos) * t.dir;
          if (dAlong < -0.5 || dAlong > checkAhead) continue;
          const dAcross = Math.abs((t.axis === 'z' ? pX : pZ) - t.laneCoord);
          if (dAcross < t.halfWidth + 1.1) {
            targetSpeed = 0;
            // Gently keep pedestrian back on the clear sidewalk curb
            const curbSide = (t.axis === 'z' ? pX : pZ) >= t.laneCoord ? 1 : -1;
            ped.fixedCoord += curbSide * dt * 2.4;
            break;
          }
        }
      }

      t.speed = THREE.MathUtils.damp(t.speed, targetSpeed, stoppedAtSignal || targetSpeed === 0 ? 10.5 : 4.2, dt);
      t.pos += t.speed * t.dir * dt;
      if (t.pos > wrapLimit) t.pos = -wrapLimit;
      if (t.pos < -wrapLimit) t.pos = wrapLimit;

      // GTA-style traffic streaming: recycle distant vehicles closely around the player's visible intersections
      const tx = t.axis === 'z' ? t.laneCoord : t.pos;
      const tz = t.axis === 'z' ? t.pos : t.laneCoord;
      const distToPlayer = Math.hypot(tx - this.px, tz - this.pz);
      const recycleDist = Math.max(145, this.cullTrafficDist + 15);
      let recycled = false;
      if (distToPlayer > recycleDist) {
        recycled = true;
        const nearestC = ROAD_CENTERS.reduce((best, c) =>
          Math.abs(c - (t.axis === 'z' ? this.px : this.pz)) < Math.abs(best - (t.axis === 'z' ? this.px : this.pz)) ? c : best,
        );
        const sideStep = Math.random() < 0.68 ? 0 : Math.random() > 0.5 ? 60 : -60;
        const chosenCenter = THREE.MathUtils.clamp(nearestC + sideStep, -240, 240);
        // On Zoo Road boulevard (x=0), never put recycled vehicles on parapet walls — choose bridge lane or service road!
        const laneOffset =
          t.axis === 'z' && chosenCenter === 0 && Math.random() < 0.45
            ? t.dir === 1 ? -11.5 : 11.5
            : t.axis === 'z' ? (t.dir === 1 ? -3.0 : 3.0) : (t.dir === 1 ? 3.0 : -3.0);
        t.laneCoord = chosenCenter + laneOffset;
        const playerFwd = t.axis === 'z' ? Math.cos(this.heading) : Math.sin(this.heading);
        const aheadBias = Math.random() < 0.72 ? (playerFwd >= 0 ? 1 : -1) : Math.random() > 0.5 ? 1 : -1;
        t.pos = THREE.MathUtils.clamp(
          (t.axis === 'z' ? this.pz : this.px) + aheadBias * (48 + Math.random() * 68),
          -wrapLimit,
          wrapLimit,
        );
      }

      // Distance culling for smooth low-end Android rendering
      const wasVisible = t.mesh.visible;
      t.mesh.visible = distToPlayer < this.cullTrafficDist;
      if (t.mesh.visible && (!wasVisible || recycled || t.speed > 0.02)) {
        this.positionTraffic(t);
        // Hard building-collider push-back so traffic vehicles NEVER run through any building or stall
        if (this.world && t.mesh.position.y < 0.8) {
          const curX = t.mesh.position.x;
          const curZ = t.mesh.position.z;
          const colRadius = Math.min(1.15, t.halfWidth);
          for (let ci = 0; ci < this.world.colliders.length; ci++) {
            const box = this.world.colliders[ci];
            if (curX + colRadius < box.minX || curX - colRadius > box.maxX || curZ + colRadius < box.minZ || curZ - colRadius > box.maxZ) {
              continue;
            }
            const push = resolveCircleColliderPush(curX, curZ, t.mesh.position.y, colRadius, box);
            if (push) {
              t.mesh.position.x = push.x;
              t.mesh.position.z = push.z;
              t.speed = Math.min(t.speed, 1.5);
              break;
            }
          }
        }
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

      const isProceduralLimbs = Boolean(!p.mixer && p.leftLeg && p.rightLeg && p.leftArm && p.rightArm);
      if (p.mixer && pedDist < this.animPedDist) {
        p.mixer.update(dt);
      } else if (isProceduralLimbs && p.leftLeg && p.rightLeg && p.leftArm && p.rightArm) {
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

      // Give non-rigged GLB pedestrians a lively human walking stride (bounce + hip roll + forward lean + twist)
      // so they NEVER appear to slide stiffly like statues!
      const isUnriggedGlb = !p.mixer && !isProceduralLimbs;
      const animateStride = pedDist < this.animPedDist;
      const bob = p.mixer
        ? 0
        : isUnriggedGlb
          ? (animateStride ? Math.abs(Math.sin(p.phase)) * 0.095 : 0)
          : p.role === 'hawker-female'
            ? 0
            : Math.abs(Math.sin(p.phase)) * 0.055;
      const baseYaw = p.axis === 'z' ? (p.dir === 1 ? 0 : Math.PI) : (p.dir === 1 ? Math.PI / 2 : -Math.PI / 2);
      if (p.axis === 'z') {
        p.group.position.set(p.fixedCoord, p.bobOffset + bob, p.pos);
      } else {
        p.group.position.set(p.pos, p.bobOffset + bob, p.fixedCoord);
      }
      if (isUnriggedGlb && animateStride) {
        p.group.rotation.set(
          0.055 + Math.abs(Math.sin(p.phase)) * 0.03,
          baseYaw + Math.sin(p.phase) * 0.1,
          Math.sin(p.phase) * 0.075,
        );
      } else {
        p.group.rotation.set(0, baseYaw, 0);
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
    let nearestHollerDist = 46;
    const canBoardMore = this.onboardJobs.length < this.maxPassengerCapacity;
    for (let i = this.waitingPickups.length - 1; i >= 0; i--) {
      const w = this.waitingPickups[i];
      if (w.mixer) w.mixer.update(dt);
      if (w.rightArm) {
        w.rightArm.rotation.x = -2.4 + Math.sin(elapsed * 7 + i) * 0.45;
      } else {
        // Lively roadside hailing bounce & sway for static GLB waiting passengers
        w.group.position.y = 0.02 + Math.abs(Math.sin(elapsed * 4.6 + i)) * 0.055;
        w.group.rotation.z = Math.sin(elapsed * 4.2 + i) * 0.06;
      }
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
          this.scene.remove(w.marker);
          // Animate passenger walking smoothly from curb into the Keke NAPEP!
          this.boardingAnims.push({
            group: w.group,
            kind: 'ENTERING',
            startX: w.job.originX,
            startZ: w.job.originZ,
            endX: this.px,
            endZ: this.pz,
            t: 0,
            duration: 0.78,
            mixer: w.mixer,
          });
          this.boardingEvent = {
            id: this.nextBoardingEventId++,
            kind: 'ENTERING',
            passengerName: boarded.passengerName,
            seatLabel: seat.seatLabel,
            destinationName: boarded.destinationName,
          };
          this.boardingEventTimer = 2.8;
          this.waitingPickups.splice(i, 1);

          this.addDropoffBeaconForJob(boarded);
          this.syncOnboardVisuals();
          this.audio.playPickup();
          this.audio.speakDestination(boarded.destinationName, false);
          this.setStreetChatter('HOLLER', boarded.passengerName, `${boarded.destinationName}!`, 4.0);
          const lapNote = seat.isLapping ? ' · Lapping (-25% fare)' : '';
          const loadLabel = this.onboardJobs.length > 5 ? `Overload ${this.onboardJobs.length}/8` : `${this.onboardJobs.length}/5 seats`;
          this.pushNotification(
            `${boarded.passengerName} entered (${seat.seatLabel})`,
            `To ${boarded.destinationName} · ₦${boarded.baseFare}${lapNote} · ${loadLabel}`,
            seat.isLapping ? 'warning' : 'positive',
          );
          this.ensurePickups(42);
          nearestHollerPickup = null;
          break;
        }
      }
    }

    // Keep waiting passengers densely populated near the player as they drive across Kano
    if (this.screen === 'PLAYING' && this.waitingPickups.length < 34) {
      this.ensurePickups(42);
    }

    // Keke NAPEP Queue Stops: fill multiple standing passengers heading to one shared destination!
    this.activeQueueStop = null;
    if (this.screen === 'PLAYING' && this.py < 1.2) {
      const clusterOffsets: Array<[number, number, number]> = [
        [-1.35, 1.85, 0.28],
        [-0.25, 2.55, -0.18],
        [0.85, 1.95, 0.14],
        [1.65, 2.75, -0.34],
        [-0.85, 3.25, 0.42],
      ];
      for (const qs of this.queueStops) {
        const dStop = Math.hypot(this.px - qs.x, this.pz - qs.z);
        // Tick live idle animations for nearby queue-stop passengers
        if (dStop < 45) {
          for (const mx of qs.waitingMixers) mx.update(dt);
        }
        if (qs.waitingMeshes.length < qs.maxWaiting) {
          qs.refillTimer += dt;
          if (qs.refillTimer >= 26) {
            qs.refillTimer = 0;
            const qKey = this.pickDistinctCivilianKey(this.nextJobId + qs.waitingMeshes.length, true);
            const c = qKey ? this.assets.clone(qKey) : null;
            if (c && qKey) {
              this.tintCharacterClone(c.group, qKey, this.nextJobId * 7 + qs.waitingMeshes.length);
              c.group.userData.glbKey = qKey;
              const off = clusterOffsets[qs.waitingMeshes.length % clusterOffsets.length];
              c.group.position.set(qs.x + off[0], 0.04, qs.z + off[1]);
              c.group.rotation.y = Math.PI + off[2];
              if (c.animations.length > 0) {
                const mx = new THREE.AnimationMixer(c.group);
                const clip = c.animations.find((cl) => /idle|standing|clap/i.test(cl.name)) || c.animations[0];
                mx.clipAction(clip).play();
                c.group.userData.mixer = mx;
                qs.waitingMixers.push(mx);
              }
              this.scene.add(c.group);
              qs.waitingMeshes.push(c.group);
            }
          }
        }
        if (dStop < 11.5) {
          this.activeQueueStop = {
            name: qs.name,
            destinationName: qs.destinationName,
            waitingCount: qs.waitingMeshes.length,
            bonus: qs.queueBonus,
          };
          if (dStop < 6.8 && Math.abs(this.speed) < 3.5 && qs.waitingMeshes.length > 0 && this.onboardJobs.length < 5) {
            let filled = 0;
            while (qs.waitingMeshes.length > 0 && this.onboardJobs.length < 5) {
              const paxMesh = qs.waitingMeshes.pop()!;
              const used = new Set(this.onboardJobs.map((j) => j.seatIndex));
              let freeSlot = 0;
              while (used.has(freeSlot) && freeSlot < 5) freeSlot++;
              const seat = this.getSeatAssignment(freeSlot);
              const qName = PASSENGER_NAMES[(this.nextJobId + filled) % PASSENGER_NAMES.length];
              const job: PassengerJob = {
                id: this.nextJobId++,
                passengerName: qName,
                originName: qs.name,
                destinationName: qs.destinationName,
                originX: qs.x,
                originZ: qs.z,
                destX: qs.destX,
                destZ: qs.destZ,
                distance: Math.round(Math.hypot(qs.destX - qs.x, qs.destZ - qs.z)),
                baseFare: qs.farePerPax,
                timeLimit: 95,
                timeRemaining: 95,
                patience: 100,
                rideQuality: 100,
                state: 'ONBOARD',
                shirtColor: 0x10b981,
                seatIndex: freeSlot,
                seatType: seat.seatType,
                seatLabel: seat.seatLabel,
                isLapping: false,
              };
              this.onboardJobs.push(job);
              this.addDropoffBeaconForJob(job);
              this.boardingAnims.push({
                group: paxMesh,
                kind: 'ENTERING',
                startX: paxMesh.position.x,
                startZ: paxMesh.position.z,
                endX: this.px,
                endZ: this.pz,
                t: 0,
                duration: 0.7 + filled * 0.14,
              });
              filled++;
            }
            if (filled > 0) {
              this.syncOnboardVisuals();
              this.audio.playPickup();
              this.audio.speakDestination(qs.destinationName);
              this.boardingEvent = {
                id: this.nextBoardingEventId++,
                kind: 'ENTERING',
                passengerName: `${filled} queued riders`,
                seatLabel: `${this.onboardJobs.length}/5 seats`,
                destinationName: qs.destinationName,
              };
              this.boardingEventTimer = 3.2;
              if (filled >= 3) {
                this.callbacks.onSaveMutate((prev) => ({ ...prev, cash: prev.cash + qs.queueBonus }));
                this.pushNotification(
                  `Queue Full Bonus +₦${qs.queueBonus}!`,
                  `${filled} passengers boarded for ${qs.destinationName}.`,
                  'positive',
                );
              }
            }
          }
        }
      }
    }

    // Passenger calls out their destination name loudly + visual callout banner when Keke approaches!
    if (nearestHollerPickup && this.hollerCooldown <= 0 && this.onboardJobs.length < this.maxPassengerCapacity && !this.pendingScenario) {
      this.lastHollerPickupId = nearestHollerPickup.job.id;
      this.hollerCooldown = 6.2;
      this.audio.speakDestination(nearestHollerPickup.job.destinationName, false);
      this.setStreetChatter(
        'HOLLER',
        nearestHollerPickup.job.passengerName,
        `${nearestHollerPickup.job.destinationName}! ₦${nearestHollerPickup.job.baseFare}`,
        4.6,
      );
    }

    if (this.onboardJobs.length > 0 && this.screen === 'PLAYING') {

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
        // Announce drop-off stop clearly when nearing destination so driver hears & stops cleanly
        if (distToDest < 44 && !this.dropoffAlertedJobIds.has(job.id)) {
          this.dropoffAlertedJobIds.add(job.id);
          this.audio.speakDestination(job.destinationName, true);
          this.setStreetChatter('NEWS', job.passengerName, `Stop here · ${job.destinationName}!`, 4.8);
        }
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
          // Spawn distinct tinted GLB passenger stepping OUT onto the destination curb!
          const dropKey = this.pickDistinctCivilianKey(job.id, true);
          const dropCloned = dropKey ? this.assets.clone(dropKey) : null;
          if (dropCloned && dropKey) {
            this.tintCharacterClone(dropCloned.group, dropKey, job.id * 7 + 3);
            this.scene.add(dropCloned.group);
            this.boardingAnims.push({
              group: dropCloned.group,
              kind: 'DROPPING',
              startX: this.px,
              startZ: this.pz,
              endX: job.destX,
              endZ: job.destZ,
              t: 0,
              duration: 1.05,
            });
          }
          this.boardingEvent = {
            id: this.nextBoardingEventId++,
            kind: 'DROPPING',
            passengerName: job.passengerName,
            seatLabel: job.seatLabel || 'Seat',
            destinationName: job.destinationName,
            amount: fare + tip,
          };
          this.boardingEventTimer = 3.0;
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

    // Update animated 3D boarding & drop-off passengers
    for (let i = this.boardingAnims.length - 1; i >= 0; i--) {
      const ba = this.boardingAnims[i];
      ba.t += dt;
      const u = Math.min(1, ba.t / ba.duration);
      const ease = u * u * (3 - 2 * u);
      const tx = ba.kind === 'ENTERING' ? this.px : ba.endX;
      const tz = ba.kind === 'ENTERING' ? this.pz : ba.endZ;
      const curX = THREE.MathUtils.lerp(ba.startX, tx, ease);
      const curZ = THREE.MathUtils.lerp(ba.startZ, tz, ease);
      ba.group.position.set(curX, 0.04 + Math.abs(Math.sin(ba.t * 11)) * 0.09, curZ);
      ba.group.rotation.set(
        0.05 + Math.abs(Math.sin(ba.t * 11)) * 0.03,
        Math.atan2(tx - ba.startX, tz - ba.startZ),
        Math.sin(ba.t * 11) * 0.075,
      );
      if (ba.mixer) ba.mixer.update(dt);
      if (ba.t >= ba.duration) {
        this.scene.remove(ba.group);
        this.boardingAnims.splice(i, 1);
      }
    }

    // Drift subtle ambient Harmattan/Sahel dust motes around the player (30 Hz GPU upload)
    if (this.envDustPoints && this.envDustPositions && this.envDustVel) {
      this.envDustAccumDt += dt;
      if (this.envDustAccumDt >= 0.032) {
        const dustDt = this.envDustAccumDt;
        this.envDustAccumDt = 0;
        const attr = this.envDustPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
        const arr = this.envDustPositions;
        const vel = this.envDustVel;
        for (let i = 0; i < arr.length; i += 3) {
          arr[i] += vel[i] * dustDt;
          arr[i + 1] += vel[i + 1] * dustDt;
          arr[i + 2] += vel[i + 2] * dustDt;
          if (arr[i] - this.px > 46) arr[i] = this.px - 46;
          else if (arr[i] - this.px < -46) arr[i] = this.px + 46;
          if (arr[i + 2] - this.pz > 46) arr[i + 2] = this.pz - 46;
          else if (arr[i + 2] - this.pz < -46) arr[i + 2] = this.pz + 46;
          if (arr[i + 1] < 0.4) arr[i + 1] = 12;
          else if (arr[i + 1] > 14) arr[i + 1] = 0.8;
        }
        attr.needsUpdate = true;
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
      // Clean unobstructed hero 3/4 arc along the open road center so NO poles or signboards cross the lens
      this.orbitAngle += dt * 0.24;
      const sway = Math.sin(this.orbitAngle) * 2.65;
      const dist = 7.4 + Math.cos(this.orbitAngle * 0.6) * 0.55;
      const camY = 2.75 + Math.sin(this.orbitAngle * 0.5) * 0.25;
      _v1.set(this.px + sway, camY, this.pz - dist);
      this.camera.position.lerp(_v1, reduced ? 1 : 1 - Math.exp(-3.5 * dt));
      this.camera.lookAt(this.px, 1.25, this.pz + 4.5);
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 46, 4, dt);
      this.camera.updateProjectionMatrix();
      return;
    }

    const mode = this.save.settings.cameraMode;
    const fwdX = Math.sin(this.heading);
    const fwdZ = Math.cos(this.heading);
    const spec = this.getActiveVehicleSpec();
    const speedRatio = Math.min(1, Math.abs(this.speed) / (spec.maxSpeed * 0.68));

    const isPortrait = this.camera.aspect < 0.85;
    const isReversing = this.speed < -0.6;
    const speedPull = reduced ? 0 : speedRatio * 1.15 + (isReversing ? 0.95 : 0);
    let camBack = (isPortrait ? 7.2 : 6.4) + speedPull;
    let camUp = (isPortrait ? 3.85 : 3.25) + (this.onFlyover ? 0.35 : 0);
    let lookAhead = (isPortrait ? 2.6 : 3.4) + (reduced ? 0 : speedRatio * 2.2);
    let targetFov = (isPortrait ? 64 : 58) + (reduced ? 0 : speedRatio * 6);

    if (mode === 'CLOSE') {
      camBack = (isPortrait ? 5.8 : 4.9) + speedPull * 0.55;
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

    // Gentle cornering look-ahead lead so players see oncoming traffic/signs before rounding turns
    const rightX = Math.cos(this.heading);
    const rightZ = -Math.sin(this.heading);
    const steerLead = mode === 'COCKPIT' || reduced ? 0 : -this.steerAngle * Math.min(1, Math.abs(this.speed) / 8) * 2.8;

    _v1.set(this.px - fwdX * camBack, this.py + camUp, this.pz - fwdZ * camBack);
    _v2.set(
      this.px + fwdX * lookAhead + rightX * steerLead,
      this.py + (mode === 'COCKPIT' ? 1.3 : 1.15),
      this.pz + fwdZ * lookAhead + rightZ * steerLead,
    );

    if (this.shakeTime > 0 && !reduced) {
      this.shakeTime -= dt;
      _v1.x += (Math.random() - 0.5) * this.shakeMag;
      _v1.y += (Math.random() - 0.5) * this.shakeMag;
    }

    const dampLambda = mode === 'COCKPIT' ? 24 : 6.2;
    this.camera.position.x = THREE.MathUtils.damp(this.camera.position.x, _v1.x, dampLambda, dt);
    this.camera.position.y = THREE.MathUtils.damp(this.camera.position.y, _v1.y, dampLambda, dt);
    this.camera.position.z = THREE.MathUtils.damp(this.camera.position.z, _v1.z, dampLambda, dt);
    if (!this.camLookInitialized || reduced) {
      this.camLookTarget.copy(_v2);
      this.camLookInitialized = true;
    } else {
      const lookDamp = mode === 'COCKPIT' ? 24 : 8.2;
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

    this.updateNearbyAdAttribution();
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
      boardingEvent: this.boardingEvent,
      engineTemp: Math.round(this.engineTemp),
      engineOverheated: this.engineOverheated,
      isResting: this.isResting,
      roadParkedAlert: this.roadParkedAlert,
      activeQueueStop: this.activeQueueStop,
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
      raceCheckpointsHit: this.activeModeId === 'KEKE_RACE' ? this.raceCheckpointsHit : undefined,
      racePosition: this.activeModeId === 'KEKE_RACE' ? this.racePosition : undefined,
      nextRaceGateDist: this.activeModeId === 'KEKE_RACE' ? this.nextRaceGateDist : undefined,
      nearbyAdId: this.nearbyAdId,
      nearbyAdLabel: this.nearbyAdLabel,
      gameOver: this.gameOver,
    });
  }

  private updateNearbyAdAttribution(): void {
    let nearestId: string | null = null;
    let nearestDist = 38;
    for (const ad of RUFFNECK_BILLBOARD_PLACEMENTS) {
      const d = Math.hypot(ad.x - this.px, ad.z - this.pz);
      if (d < nearestDist) {
        nearestDist = d;
        nearestId = ad.id;
      }
    }
    if (nearestId) {
      const camp = resolveActiveCampaign(nearestId);
      this.nearbyAdId = nearestId;
      this.nearbyAdLabel = camp.cta;
      if (this.screen === 'PLAYING') {
        trackAdImpression(camp.campaignId, camp.categoryLabel, camp.zoneType);
      }
    } else {
      this.nearbyAdId = null;
      this.nearbyAdLabel = null;
    }
  }

  private handleAdPointerDown = (e: PointerEvent): void => {
    this.adTapStart.x = e.clientX;
    this.adTapStart.y = e.clientY;
  };

  private handleAdPointerUp = (e: PointerEvent): void => {
    if (!this.callbacks.onAdTap || this.ruffneckAdHitMeshes.length === 0) return;
    if (Math.hypot(e.clientX - this.adTapStart.x, e.clientY - this.adTapStart.y) > 8) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.adPointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.adPointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.adRaycaster.setFromCamera(this.adPointerNdc, this.camera);
    const hits = this.adRaycaster.intersectObjects(this.ruffneckAdHitMeshes, false);
    if (hits.length > 0 && hits[0].distance < 110) {
      const adId = hits[0].object.userData?.ruffneckAdId;
      if (typeof adId === 'string') {
        const camp = resolveActiveCampaign(adId);
        trackAdClick(camp.campaignId, camp.categoryLabel, 'billboard');
        this.callbacks.onAdTap(adId);
      }
    }
  };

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
      const stepDt = this.fpsAccum;
      this.fpsAccum = 0;
      this.fpsFrames = 0;

      // Adaptive DPR governor: keeps low-end Android phones smooth without hurting sharpness on capable GPUs
      if (!this.isSoftwareGl && this.screen === 'PLAYING' && this.assetsReady) {
        const floorDpr = this.isMobileDevice ? 0.85 : 1.0;
        if (this.fpsValue > 0 && this.fpsValue < 34) {
          this.lowFpsAccum += stepDt;
          this.highFpsAccum = 0;
          if (this.lowFpsAccum >= 2.0 && this.adaptiveDpr > floorDpr) {
            this.adaptiveDpr = Math.max(floorDpr, Number((this.adaptiveDpr - 0.12).toFixed(2)));
            this.renderer.setPixelRatio(this.adaptiveDpr);
            this.composer?.setPixelRatio(this.adaptiveDpr);
            this.lowFpsAccum = 0;
          }
        } else if (this.fpsValue >= 52) {
          this.highFpsAccum += stepDt;
          this.lowFpsAccum = 0;
          if (this.highFpsAccum >= 4.0 && this.adaptiveDpr < this.maxPresetDpr) {
            this.adaptiveDpr = Math.min(this.maxPresetDpr, Number((this.adaptiveDpr + 0.1).toFixed(2)));
            this.renderer.setPixelRatio(this.adaptiveDpr);
            this.composer?.setPixelRatio(this.adaptiveDpr);
            this.highFpsAccum = 0;
          }
        } else {
          this.lowFpsAccum = 0;
          this.highFpsAccum = 0;
        }
      }
    }

    if (this.notifTimer > 0) {
      this.notifTimer -= dt;
      if (this.notifTimer <= 0) this.notification = null;
    }
    if (this.tripSummaryTimer > 0) {
      this.tripSummaryTimer -= dt;
      if (this.tripSummaryTimer <= 0) this.lastTripSummary = null;
    }
    if (this.boardingEventTimer > 0) {
      this.boardingEventTimer -= dt;
      if (this.boardingEventTimer <= 0) this.boardingEvent = null;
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
    this.bloomPass?.resolution.set(Math.max(1, Math.floor(w / 2)), Math.max(1, Math.floor(h / 2)));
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
    this.renderer.domElement.removeEventListener('pointerdown', this.handleAdPointerDown);
    this.renderer.domElement.removeEventListener('pointerup', this.handleAdPointerUp);
    this.ruffneckAdHitMeshes = [];
    this.audio.dispose();
    this.clearAllDropoffBeacons();
    this.keke?.dispose();
    this.world?.dispose();
    this.navChevronGeo.dispose();
    this.navChevronMat.dispose();
    this.sharedShadowGeo.dispose();
    this.sharedShadowMat?.dispose();
    this.raceGateGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
        else m.material?.dispose();
      }
    });
    this.sky.dispose();
    this.textures.dispose();
    this.scene.environment?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
