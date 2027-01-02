import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import {
  DAILY_OWNER_QUOTA,
  DRIVER_AVATARS,
  FUEL_PUMP_STATES,
  FUEL_STATIONS,
  type FuelPumpMode,
  GAME_MODES,
  getLocalAreaBumpY,
  getNearestDistrict,
  isPointInLocalSandArea,
  PART_WEAR_RATES,
  resolveRouteReputationTier,
  KANO_ROUTES,
  KANO_SHOPS_AND_PLAZAS,
  KANO_TOP_MARKETS,
  KAROTA_TRAFFIC_POSTS,
  KEKE_QUEUE_STOPS,
  KEKE_RACE_TEAMS,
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
  STREET_STOPS,
  VEHICLES,
  WORLD_HALF_SIZE,
  xpRequiredForLevel,
} from './data';
import { trackAdClick, trackAdImpression, trackEvent } from './analytics';
import {
  type ChallengeLevelSpec,
  getChallengeLevelById,
  recordChallengeLevelResult,
} from './challengeCup';
import { RUFFNECK_BILLBOARD_PLACEMENTS } from './ruffneckAds';
import { resolveActiveCampaign } from './ruffneckCatalog';
import {
  applyEnforcementCharge,
  applyScenarioOutcome,
  applyTripCompletion,
  ARREST_PENALTY_FINE,
  evaluateKarotaTicket,
  formatMissionValue,
  getChallengeMetricValue,
  getReadyRewardsSummary,
  KAROTA_TICKET_LIMIT,
  refuelVehicle,
  repairVehicle,
  settleKarotaArrest,
  towAndRecoverVehicle,
} from './economy';
import { formatPaxHoller, getTranslations } from './i18n';
import {
  computeStarsForChapter,
  getChapterById,
  GhostRecording,
  GhostSample,
  loadTimeAttackGhost,
  recordChapterResult,
  recordDailyChallengeCompletion,
  saveTimeAttackGhostIfBest,
} from './progression';
import { resolveEffectiveGraphicsPreset } from './storage';
import {
  FAITH_ADVISORY_ZONES,
  HomeRoutineAction,
  KANO_CURB_BAYS,
  KANO_LIFE_PLACES,
  KANO_OPINION_TOPICS,
  LifePlace,
  OpinionOption,
  OpinionTopic,
  PrayerAction,
  REPAIR_PART_SLOTS,
  ShopItem,
} from './lifePlaces';
import {
  ActiveStreetStopHud,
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
  RaceBracket,
  RoadTrafficMode,
  ScenarioChoice,
  TimeOfDayMode,
  WeatherMode,
} from './types';
import {
  DRIVE_SNACKS,
  type FamilyCallSpec,
  KANO_FAMILY_CALLS,
  KANO_LIFE_SCENARIOS,
  KANO_RADIO_STATIONS,
} from './lifeData';
import { applyKekePaintToGlb, KanoAssetLibrary } from './assets';
import { KanoAudioEngine } from './audio';
import { AtmosphericSky, createAtmosphericSky } from './sky';
import { KanoWeatherSystem, WEATHER_META } from './weather';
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
  hitWobble?: number;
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
  staggerTimer?: number;
  knockVx?: number;
  knockVz?: number;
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
  private baseFogDensity = 0.0014;
  private sky: AtmosphericSky;
  private weatherSystem: KanoWeatherSystem;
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
  private sparkPool: DustParticle[] = [];
  private crashSprites: { sprite: THREE.Sprite; life: number; maxLife: number; vy: number }[] = [];
  private hitstopTimer = 0;
  private pedHitCooldown = 0;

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
  private yawVel = 0;
  private prevSpeed = 0;
  private visualSlipAngle = 0;
  private driftCharge = 0;
  private driftBoostTimer = 0;
  private wasDrifting = false;
  private roadRipplePhase = 0;
  private suspPitch = 0;
  private suspPitchVel = 0;
  private suspRoll = 0;
  private suspRollVel = 0;
  private suspBumpY = 0;
  private suspVelY = 0;
  private camBankAngle = 0;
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
  private roadArtifactsGroup: THREE.Group | null = null;
  private roadArtifacts: Array<{
    kind: 'SHIELD' | 'TURBO' | 'GEM' | 'FUEL' | 'ARMOR' | 'ARTIFACT';
    x: number;
    z: number;
    baseY: number;
    phase: number;
    respawnTimer: number;
    group: THREE.Group;
  }> = [];
  private shieldTimer = 0;
  private turboTimer = 0;
  private gemsCollected = 0;
  private nearMissCount = 0;
  private onboardImpactCount = 0;
  private autoPaused = false;
  private nearMissCooldown = 0;
  private karotaFight: null | {
    officerName: string;
    driverGrip: number;
    officerHp: number;
    playerStamina: number;
    cooldown: number;
    swingTimer: number;
    incomingSwing: boolean;
    dodgingTimer: number;
    negotiateCost: number;
    officerRef: KarotaPostAgent | null;
  } = null;
  private karotaFightCooldown = 0;
  private canFightKarota = false;
  private incomingFamilyCall: FamilyCallSpec | null = null;
  private familyCallTimer = 78;
  private familyCallCursor = 0;
  private roadParkedWarned = false;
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
  private trackedMissionId = '';
  private trackedMissionProgress = -1;
  private trackedMissionBucket = -1;
  private missionNotifCooldown = 0;
  private missionCheckAccum = 0;
  private lastTripSummary: HudSnapshot['lastTripSummary'] = null;
  private tripSummaryTimer = 0;
  private boardingEvent: HudSnapshot['boardingEvent'] = null;
  private boardingEventTimer = 0;
  private nextBoardingEventId = 1;
  private boardingAnims: BoardingAnim[] = [];
  private engineTemp = 28; // 0..100 C-scaled gauge
  private engineOverheated = false;
  private partWear = { tyres: 100, brakes: 100, chain: 100 };
  private activeFuelPumpIdx = -1;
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
  private activeStreetStop: ActiveStreetStopHud | null = null;
  private kekeSeatedDriver: THREE.Object3D | null = null;
  private onFoot = false;
  private driverIntroActive = false;
  private driverIntroTimer = 0;
  private driverIntroStartX = 0;
  private driverIntroStartZ = 0;
  private driverFootX = 0;
  private driverFootZ = 0;
  private driverFootHeading = 0;
  private driverWalkPhase = 0;
  private driverOnFootGroup: THREE.Group | null = null;
  private driverOnFootMixer: THREE.AnimationMixer | null = null;
  private driverOnFootAvatarKey = '';
  private parkedKekeBeacon: THREE.Group | null = null;
  private pendingEtiquetteAction: null | {
    actionLabel: string;
    run: () => void;
  } = null;
  private pendingEtiquettePrompt: HudSnapshot['pendingEtiquettePrompt'] = null;
  private alertedPrayerKeys = new Set<string>();
  private prayerAlert: HudSnapshot['prayerAlert'] = null;
  private nearLifePlace: LifePlace | null = null;
  private nearNpcTalk: { name: string; dist: number } | null = null;
  private opinionTopicCursor = 0;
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
  private activeChapterId: string | null = null;
  private ghostGroup: THREE.Group | null = null;
  private ghostRecording: GhostRecording | null = null;
  private ghostSamples: GhostSample[] = [];
  private ghostElapsed = 0;
  private ghostSampleTimer = 0;
  private speechBubblePool: THREE.Sprite[] = [];
  private speechTexCache = new Map<string, THREE.CanvasTexture>();
  private speechTopIdx = [-1, -1, -1, -1];
  private speechTopDist = [999, 999, 999, 999];
  private speechTopKind = [0, 0, 0, 0];
  private lockedPickupId: number | null = null;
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
  private racePosition = 4;
  private raceCountdown = 0;
  private raceRivalName = '';
  private raceRivalGapM = 0;
  private activeRaceBracket: RaceBracket = 'TRIBE';
  private activeRaceTeamId = 'tribe-hausa';
  private activeChallengeLevel: ChallengeLevelSpec | null = null;
  private raceElapsedSec = 0;
  private stage2TimerId = 0;
  private roadSignTextureCache = new Map<string, THREE.CanvasTexture>();
  private teamEmblemTextureCache = new Map<string, THREE.Texture>();
  private teamEmblemLoader = new THREE.TextureLoader();
  private playerDecalGroup: THREE.Group | null = null;
  private raceRivals: Array<{
    name: string;
    group: THREE.Group;
    x: number;
    z: number;
    heading: number;
    speed: number;
    baseSpeed: number;
    laneOffset: number;
    cpIndex: number;
    cpHit: number;
    phase: number;
  }> = [];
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
      antialias: !this.isSoftwareGl && !isLowPreset,
      stencil: false,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && !isLowPreset && !this.isSmallMobile;
    this.renderer.shadowMap.autoUpdate = false;
    this.renderer.shadowMap.needsUpdate = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    const initRawDpr = this.isSoftwareGl
      ? 1
      : isLowPreset
        ? Math.min(window.devicePixelRatio, 1.25)
        : effectivePreset === 'MEDIUM'
          ? Math.min(window.devicePixelRatio, 1.5)
          : effectivePreset === 'HIGH'
            ? Math.min(window.devicePixelRatio, 1.85)
            : Math.min(window.devicePixelRatio, 2.0);
    const clampedInitDpr = Math.min(initRawDpr, 1.5);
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
    this.fog = new THREE.FogExp2(0xd8e8f5, this.isSmallMobile ? 0.0012 : this.isMobileDevice ? 0.001 : 0.0008);
    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color(0xd8e8f5);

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

    // Dynamic Kano Weather System (Harmattan dust haze, tropical rain, storms, lightning & puddles)
    this.baseFogDensity = this.isSmallMobile ? 0.0012 : this.isMobileDevice ? 0.001 : 0.0008;
    this.weatherSystem = new KanoWeatherSystem({
      scene: this.scene,
      isMobile: this.isMobileDevice,
      isSoftwareGl: this.isSoftwareGl,
      isSmallMobile: this.isSmallMobile,
    });
    this.weatherSystem.setMode(initialSave.settings.weatherMode || 'AUTO');
    this.weatherSystem.onWeatherChanged = (next) => {
      if (this.screen !== 'PLAYING') return;
      if (next === 'HARMATTAN') {
        this.pushNotification('Harmattan Haze', 'Sahara dust rolling in · +15% surge fares.', 'info');
      } else if (next === 'RAIN') {
        this.pushNotification('Tropical Rain', 'Wet roads ahead — ease braking · +20% surge.', 'info');
      } else if (next === 'STORM') {
        this.pushNotification('Thunderstorm!', 'Heavy Damina rain & lightning · +30% surge.', 'warning');
      } else {
        this.pushNotification('Clear Skies', 'Roads drying across Kano.', 'info');
      }
    };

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
        0.12,
        0.35,
        0.96,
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

    // Bright orange/gold metallic collision spark pool
    const sGeo = new THREE.BoxGeometry(0.14, 0.14, 0.24);
    const sMat = new THREE.MeshBasicMaterial({ color: 0xfbbf24, toneMapped: false });
    for (let i = 0; i < 16; i++) {
      const m = new THREE.Mesh(sGeo, sMat);
      m.visible = false;
      this.scene.add(m);
      this.sparkPool.push({ mesh: m, vel: new THREE.Vector3(), life: 0, maxLife: 0.38 });
    }

    // Pooled 3D comic/arcade impact burst sprites ("BOOM!", "💥")
    const makeCrashTex = (text: string, ring: string) => {
      const c = document.createElement('canvas');
      c.width = 160;
      c.height = 160;
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, 160, 160);
        ctx.fillStyle = ring;
        ctx.beginPath();
        for (let k = 0; k < 16; k++) {
          const rad = k % 2 === 0 ? 68 : 38;
          const ang = (k / 16) * Math.PI * 2;
          const px = 80 + Math.cos(ang) * rad;
          const py = 80 + Math.sin(ang) * rad;
          if (k === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.lineWidth = 5;
        ctx.strokeStyle = '#7c2d12';
        ctx.stroke();
        ctx.font = '900 34px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#fef9c3';
        ctx.fillText(text, 80, 82);
      }
      const tex = new THREE.CanvasTexture(c);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    };
    const crashTexA = makeCrashTex('BAM!', '#f97316');
    const crashTexB = makeCrashTex('POW!', '#ef4444');
    for (let i = 0; i < 6; i++) {
      const sp = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: i % 2 === 0 ? crashTexA : crashTexB,
          transparent: true,
          depthWrite: false,
          toneMapped: false,
        }),
      );
      sp.visible = false;
      sp.renderOrder = 10;
      this.scene.add(sp);
      this.crashSprites.push({ sprite: sp, life: 0, maxLife: 0.45, vy: 2.2 });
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
      {
        voiceVolume: this.save.settings.voiceVolume,
        engineVolume: this.save.settings.engineVolume,
        radioVolume: this.save.settings.radioVolume,
        subtitlesEnabled: this.save.settings.subtitlesEnabled,
        hausaDialogueEnabled: this.save.settings.hausaDialogueEnabled,
        muteAll: this.save.settings.muteAll,
      },
    );

    // Boot real GLB assets asynchronously while showing live atmospheric sky
    void this.initWorldWithAssets(maxAniso);

    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  private async initWorldWithAssets(maxAniso: number): Promise<void> {
    try {
      this.callbacks.onLoadProgress?.(8, false);
      // Apply any custom GLB/GLTF models installed from Google Drive or local disk
      await this.assets.loadCustomOverrides();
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
      this.spawnRoadArtifacts();

      if (!this.isSoftwareGl && !this.isMobileDevice) {
        this.renderer.compile(this.scene, this.camera);
      }

      this.assetsReady = true;
      this.renderer.shadowMap.needsUpdate = true;
      this.updateDayNight(0, 0);
      this.callbacks.onLoadProgress?.(100, true);
      this.emitHud();

      // Stage 2: Defer secondary GLB streaming slightly so first playable frame paints & responds immediately on mobile
      this.stage2TimerId = window.setTimeout(() => {
        if (this.disposed) return;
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
      }, 120);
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
    const cacheKey = `${badge}|${title}|${sub}|${accentHex}|${bgHex}`;
    let tex = this.roadSignTextureCache.get(cacheKey);
    if (!tex) {
      const canvas = document.createElement('canvas');
      canvas.width = 1024;
      canvas.height = 256;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.fillStyle = bgHex || '#090d16';
        ctx.beginPath();
        ctx.roundRect(14, 14, 996, 228, 30);
        ctx.fill();
        ctx.lineWidth = 14;
        ctx.strokeStyle = accentHex;
        ctx.stroke();

        ctx.fillStyle = accentHex;
        ctx.beginPath();
        ctx.roundRect(42, 30, 500, 54, 14);
        ctx.fill();
        ctx.fillStyle = '#090d16';
        ctx.font = '900 32px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const ellipsize = (str: string, max: number): string =>
          str.length > max ? `${str.slice(0, Math.max(1, max - 1)).trimEnd()}…` : str;
        ctx.fillText(ellipsize(badge, 24), 292, 58, 470);

        ctx.fillStyle = '#ffffff';
        ctx.font = '900 58px system-ui, -apple-system, sans-serif';
        ctx.textAlign = 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(ellipsize(title, 22), 44, 132, 920);

        ctx.fillStyle = '#fde047';
        ctx.font = '800 40px system-ui, -apple-system, sans-serif';
        ctx.fillText(ellipsize(sub, 34), 44, 198, 920);
      }
      tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.generateMipmaps = true;
      tex.wrapS = THREE.ClampToEdgeWrapping;
      tex.wrapT = THREE.ClampToEdgeWrapping;
      tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy?.() || 4);
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      tex.needsUpdate = true;
      this.roadSignTextureCache.set(cacheKey, tex);
    }
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true, toneMapped: false });
    const sprite = new THREE.Sprite(mat);
    // Crisp 4:1 POT aspect ratio — legible without blocking the center road sightline
    sprite.scale.set(3.8, 0.95, 1);
    return sprite;
  }

  private getTeamEmblemTexture(emblemUrl: string): THREE.Texture {
    let tex = this.teamEmblemTextureCache.get(emblemUrl);
    if (!tex) {
      tex = this.teamEmblemLoader.load(emblemUrl);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy?.() || 4);
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.magFilter = THREE.LinearFilter;
      this.teamEmblemTextureCache.set(emblemUrl, tex);
    }
    return tex;
  }

  private attachTeamLiveryDecals(target: THREE.Group, emblemUrl: string, accentHex: string): THREE.Group {
    const decals = new THREE.Group();
    decals.name = 'team-livery-decals';
    const tex = this.getTeamEmblemTexture(emblemUrl);
    const decalMat = new THREE.MeshBasicMaterial({
      map: tex,
      toneMapped: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    const borderMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(accentHex), toneMapped: false });
    const sideGeo = new THREE.PlaneGeometry(0.62, 0.62);
    const borderGeo = new THREE.PlaneGeometry(0.7, 0.7);
    const roofGeo = new THREE.PlaneGeometry(0.76, 0.76);

    const addSide = (x: number, rotY: number) => {
      const frame = new THREE.Mesh(borderGeo, borderMat);
      frame.position.set(x, 0.92, -0.18);
      frame.rotation.y = rotY;
      const img = new THREE.Mesh(sideGeo, decalMat);
      img.position.set(x + (x > 0 ? 0.01 : -0.01), 0.92, -0.18);
      img.rotation.y = rotY;
      decals.add(frame, img);
    };
    addSide(0.72, Math.PI / 2);
    addSide(-0.72, -Math.PI / 2);

    const roof = new THREE.Mesh(roofGeo, decalMat);
    roof.position.set(0, 1.72, -0.18);
    roof.rotation.x = -Math.PI / 2;
    decals.add(roof);

    target.add(decals);
    return decals;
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
    const cloned =
      this.assets.clone('man-suit') ||
      this.assets.clone('hausa-man') ||
      this.assets.clone('man-casual') ||
      this.assets.clone('man-long-sleeves') ||
      this.assets.clone('bald-man');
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
      this.kekeSeatedDriver = playerDriver;
      if (playerDriver) {
        playerDriver.position.set(0, avatarSpec.glbKey === 'man-suit' ? 0.24 : 0.14, 0.32);
        playerDriver.visible = !this.onFoot && !this.driverIntroActive;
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
          // Cached sign textures are shared; dispose only the per-sprite material.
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
    const isLap = Boolean(job.isLapping);
    const accentHex = isLap ? 0x38bdf8 : 0x22c55e;
    const accentStr = isLap ? '#38bdf8' : '#22c55e';
    const b = this.createBeacon(accentHex, 5.8, 52);

    // Extra inner ground ring so the green stop zone is unmistakable on roads
    const innerRing = new THREE.Mesh(
      new THREE.RingGeometry(2.4, 3.1, 28),
      new THREE.MeshBasicMaterial({
        color: accentHex,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.72,
        depthWrite: false,
      }),
    );
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = 0.14;
    b.add(innerRing);

    // 1. Eye-level roadside signboard (ALWAYS visible in portrait mobile & chase cameras!)
    const lowSign = this.createRoadSignSprite(
      isLap ? 'DROP-OFF · BLUE' : 'DROP-OFF · GREEN',
      job.destinationName,
      `${job.passengerName} · ₦${job.baseFare}`,
      accentStr,
      '#052e16',
    );
    const lsm = lowSign.material as THREE.SpriteMaterial;
    lsm.depthTest = false;
    lsm.toneMapped = false;
    lowSign.renderOrder = 14;
    lowSign.scale.set(6.4, 2.15, 1);
    lowSign.position.set(0, 3.65, 0);
    b.add(lowSign);

    // 2. Tall landmark sky sign visible above rooftops & heavy traffic
    const highSign = this.createRoadSignSprite(
      isLap ? 'DROP-OFF · BLUE' : 'DROP-OFF · GREEN',
      job.destinationName,
      `${job.passengerName} · ${job.seatLabel || 'Seat'} · ₦${job.baseFare}`,
      accentStr,
      '#052e16',
    );
    const hsm = highSign.material as THREE.SpriteMaterial;
    hsm.depthTest = false;
    hsm.toneMapped = false;
    highSign.renderOrder = 13;
    highSign.scale.set(7.8, 2.6, 1);
    highSign.position.set(0, 9.6, 0);
    b.add(highSign);

    const destY = this.getSurfaceElevation(job.destX, job.destZ, 0.16, false);
    b.position.set(job.destX, destY, job.destZ);
    this.scene.add(b);
    this.dropoffBeacons.set(job.id, b);
    this.dropoffBeacon.position.set(job.destX, destY, job.destZ);
    this.dropoffBeacon.visible = true;
  }

  private removeDropoffBeaconForJob(jobId: number): void {
    const b = this.dropoffBeacons.get(jobId);
    if (!b) return;
    this.scene.remove(b);
    b.traverse((obj) => {
      if ((obj as THREE.Sprite).isSprite) {
        const sp = obj as THREE.Sprite;
        // Cached sign textures are shared across signs; dispose only the per-sprite material.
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
      new THREE.CylinderGeometry(radius * 0.24, radius * 0.44, height, 14, 1, true),
      new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: 0.42,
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
    const prevWeatherMode = this.save.settings.weatherMode || 'AUTO';
    // Sync external updates (e.g. Garage refuel/repair, LifePanel food, Reset)
    if (Math.abs(newSave.fuel - this.save.fuel) > 0.5) this.fuelLocal = newSave.fuel;
    if (Math.abs(newSave.health - this.save.health) > 0.5) this.healthLocal = newSave.health;
    if (Math.abs(newSave.energy - this.save.energy) > 0.5) this.energyLocal = newSave.energy;
    this.save = newSave;

    this.audio.setConfig(
      newSave.settings.audioEnabled,
      newSave.settings.audioVolume,
      newSave.settings.ambientVolume,
      {
        voiceVolume: newSave.settings.voiceVolume,
        engineVolume: newSave.settings.engineVolume,
        radioVolume: newSave.settings.radioVolume,
        subtitlesEnabled: newSave.settings.subtitlesEnabled,
        hausaDialogueEnabled: newSave.settings.hausaDialogueEnabled,
        muteAll: newSave.settings.muteAll,
      },
    );

    if (prevGfx !== newSave.settings.graphics) {
      this.applyGraphicsPreset(newSave.settings.graphics);
    }

    const nextWeatherMode = newSave.settings.weatherMode || 'AUTO';
    if (prevWeatherMode !== nextWeatherMode) {
      this.weatherSystem.setMode(nextWeatherMode);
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
    if (cloned.animations.length > 0) {
      const sitClip =
        cloned.animations.find((c) => /sitting/i.test(c.name)) ||
        cloned.animations.find((c) => /idle|standing/i.test(c.name)) ||
        cloned.animations[0];
      const mixer = new THREE.AnimationMixer(g);
      mixer.clipAction(sitClip).play();
      mixer.update(0.25);
    }
    return g;
  }

  public applyGraphicsPreset(preset: GraphicsPreset): void {
    const effective = resolveEffectiveGraphicsPreset(preset);
    const rawDprCap = this.isSoftwareGl
      ? 1
      : effective === 'LOW'
        ? Math.min(window.devicePixelRatio, 1.25)
        : effective === 'MEDIUM'
          ? Math.min(window.devicePixelRatio, 1.5)
          : effective === 'HIGH'
            ? Math.min(window.devicePixelRatio, 1.85)
            : Math.min(window.devicePixelRatio, 2.0);
    const dprCap = this.isMobileDevice ? Math.min(rawDprCap, effective === 'HIGH' || effective === 'ULTRA' ? 1.85 : 1.5) : rawDprCap;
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
      this.bloomPass.strength = effective === 'ULTRA' ? 0.16 : 0.11;
    }

    this.cullTrafficDist = effective === 'LOW' || this.isSmallMobile ? 128 : this.isMobileDevice ? 158 : effective === 'MEDIUM' ? 205 : 265;
    this.cullPedDist = effective === 'LOW' || this.isSmallMobile ? 76 : this.isMobileDevice ? 102 : effective === 'MEDIUM' ? 135 : 175;
    this.animPedDist = effective === 'LOW' || this.isSmallMobile ? 62 : this.isMobileDevice ? 82 : effective === 'MEDIUM' ? 108 : 130;

    this.baseFogDensity = effective === 'LOW' || this.isSmallMobile ? 0.0013 : this.isMobileDevice ? 0.0011 : effective === 'MEDIUM' ? 0.00095 : 0.0008;
    this.fog.density = this.baseFogDensity;
    this.camera.far = effective === 'LOW' || this.isSmallMobile ? 320 : this.isMobileDevice ? 420 : effective === 'MEDIUM' ? 520 : 680;
    this.camera.updateProjectionMatrix();
  }

  public setScreen(screen: GameScreen): void {
    this.screen = screen;
    if (screen === 'PAUSED' || screen === 'TITLE') {
      this.keys.clear();
      this.touchInput = { throttle: 0, steer: 0, brake: 0, drift: false };
      this.saveResumeSnapshot();
    } else if (screen === 'PLAYING') {
      this.autoPaused = false;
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
    this.resetDynamics();
    this.fuelLocal = Math.max(15, snap.fuel);
    this.healthLocal = Math.max(20, snap.health);
    this.energyLocal = Math.max(20, snap.energy);
    const isGateMode = mode.id === 'KEKE_RACE' || mode.id === 'SPEED_FAST';
    this.raceGateGroup.visible = isGateMode;
    if (isGateMode) this.positionRaceGate();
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
    const pillarGeo = new THREE.BoxGeometry(0.62, 6.2, 0.62);
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.25, emissive: 0x92400e, emissiveIntensity: 0.35 });
    const leftPillar = new THREE.Mesh(pillarGeo, pillarMat);
    leftPillar.position.set(-5.8, 3.1, 0);
    const rightPillar = new THREE.Mesh(pillarGeo, pillarMat);
    rightPillar.position.set(5.8, 3.1, 0);
    this.raceGateGroup.add(leftPillar, rightPillar);

    const barGeo = new THREE.BoxGeometry(12.2, 0.9, 0.72);
    const barMat = new THREE.MeshStandardMaterial({ color: 0x10b981, roughness: 0.3, metalness: 0.2, emissive: 0x059669, emissiveIntensity: 0.5 });
    const bar = new THREE.Mesh(barGeo, barMat);
    bar.position.set(0, 6.1, 0);
    this.raceGateGroup.add(bar);

    const archGeo = new THREE.TorusGeometry(5.8, 0.26, 8, 28, Math.PI);
    const archMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    const arch = new THREE.Mesh(archGeo, archMat);
    arch.position.y = 0.25;
    this.raceGateGroup.add(arch);

    const padGeo = new THREE.RingGeometry(3.8, 6.0, 24);
    const padMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.5,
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
    this.raceGateGroup.visible = this.activeModeId === 'KEKE_RACE' || this.activeModeId === 'SPEED_FAST';
  }

  private clearRaceRivals(): void {
    for (const r of this.raceRivals) {
      this.scene.remove(r.group);
    }
    this.raceRivals = [];
    this.raceRivalName = '';
    this.raceRivalGapM = 0;
  }

  private clearGhostKeke(): void {
    if (this.ghostGroup) {
      this.ghostGroup.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry?.dispose();
          if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
          else m.material?.dispose();
        }
      });
      this.scene.remove(this.ghostGroup);
      this.ghostGroup = null;
    }
    this.ghostRecording = null;
    this.ghostSamples = [];
    this.ghostElapsed = 0;
    this.ghostSampleTimer = 0;
  }

  private spawnGhostKeke(): void {
    this.clearGhostKeke();
    const rec = loadTimeAttackGhost();
    if (!rec) return;
    this.ghostRecording = rec;
    const holder = new THREE.Group();
    const ghostMat = new THREE.MeshStandardMaterial({
      color: 0xfde047,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.75,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
      roughness: 0.3,
    });
    const canopyMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      emissive: 0xfbbf24,
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
      roughness: 0.5,
    });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.32, 1.12, 2.25), ghostMat);
    body.position.y = 0.76;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.22, 2.02), canopyMat);
    roof.position.y = 1.48;
    holder.add(body, roof);
    const first = rec.samples[0];
    holder.position.set(first.x, 0.04, first.z);
    holder.rotation.y = first.h;
    this.scene.add(holder);
    this.ghostGroup = holder;
  }

  private updateGhostKeke(dt: number, elapsed: number): void {
    if (this.activeModeId !== 'TIME_ATTACK') return;
    if (this.screen === 'PLAYING' && !this.pendingScenario && !this.arrestState) {
      this.ghostElapsed += dt;
      this.ghostSampleTimer -= dt;
      if (this.ghostSampleTimer <= 0 && this.ghostSamples.length < 480) {
        this.ghostSampleTimer = 0.25;
        this.ghostSamples.push({ t: this.ghostElapsed, x: this.px, z: this.pz, h: this.heading });
      }
    }
    if (!this.ghostGroup || !this.ghostRecording || this.ghostRecording.samples.length < 2) return;
    const samples = this.ghostRecording.samples;
    const t = this.ghostElapsed;
    if (t >= samples[samples.length - 1].t) {
      const last = samples[samples.length - 1];
      this.ghostGroup.position.set(last.x, 0.05 + Math.sin(elapsed * 5) * 0.04, last.z);
      this.ghostGroup.rotation.y = last.h;
      return;
    }
    let idx = 0;
    while (idx < samples.length - 2 && samples[idx + 1].t < t) idx += 1;
    const a = samples[idx];
    const b = samples[idx + 1];
    const span = Math.max(0.001, b.t - a.t);
    const alpha = THREE.MathUtils.clamp((t - a.t) / span, 0, 1);
    const gx = a.x + (b.x - a.x) * alpha;
    const gz = a.z + (b.z - a.z) * alpha;
    const dh = Math.atan2(Math.sin(b.h - a.h), Math.cos(b.h - a.h));
    const gy = this.getSurfaceElevation(gx, gz, 0.04, false) + Math.sin(elapsed * 6) * 0.03;
    this.ghostGroup.position.set(gx, gy, gz);
    this.ghostGroup.rotation.y = a.h + dh * alpha;
  }

  private createTeamLabelSprite(text: string, bgHex: string, fgHex = '#ffffff'): THREE.Sprite {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 72;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = bgHex;
      ctx.beginPath();
      ctx.roundRect(8, 8, 240, 56, 16);
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#ffffff';
      ctx.stroke();
      ctx.fillStyle = fgHex;
      ctx.font = '900 32px "Barlow Condensed", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text.toUpperCase(), 128, 37);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.scale.set(2.9, 0.82, 1);
    sprite.position.set(0, 2.75, 0);
    sprite.renderOrder = 20;
    return sprite;
  }

  private spawnRaceRivals(): void {
    this.clearRaceRivals();
    const bracketTeams = KEKE_RACE_TEAMS.filter((t) => t.bracket === this.activeRaceBracket);
    const rivalTeams = bracketTeams.filter((t) => t.id !== this.activeRaceTeamId);
    const glbKeys = ['keke-5', 'keke-3', 'keke-4'];
    const gridSlots = [
      { offsetX: -2.8, startZ: 17.5, lane: -2.4, baseSpeed: 15.8 },
      { offsetX: 2.8, startZ: 16.0, lane: 2.3, baseSpeed: 16.5 },
      { offsetX: -1.4, startZ: 21.0, lane: -0.2, baseSpeed: 17.1 },
    ];
    const speedMul = this.activeChallengeLevel?.rivalSpeedMultiplier ?? 1;
    rivalTeams.forEach((team, i) => {
      const slot = gridSlots[i % gridSlots.length];
      const holder = new THREE.Group();
      const glb = this.assets.clone(glbKeys[i % glbKeys.length]) || this.assets.clone('keke-4');
      if (glb) {
        applyKekePaintToGlb(glb.group, team.bodyHex, team.canopyHex);
        this.attachTeamLiveryDecals(glb.group, team.emblemUrl, team.bodyHex);
        holder.add(glb.group);
      }
      const badge = this.createTeamLabelSprite(team.label, team.bodyHex, '#ffffff');
      holder.add(badge);
      if (this.sharedShadowMat) {
        const sh = new THREE.Mesh(this.sharedShadowGeo, this.sharedShadowMat);
        sh.rotation.x = -Math.PI / 2;
        sh.position.y = 0.045;
        sh.scale.set(2.0, 3.0, 1);
        holder.add(sh);
      }
      holder.position.set(slot.offsetX, 0.02, slot.startZ);
      this.scene.add(holder);
      this.raceRivals.push({
        name: team.label,
        group: holder,
        x: slot.offsetX,
        z: slot.startZ,
        heading: 0,
        speed: 0,
        baseSpeed: slot.baseSpeed * speedMul,
        laneOffset: slot.lane,
        cpIndex: 0,
        cpHit: 0,
        phase: i * 1.9,
      });
    });
  }

  private updateRaceRivals(dt: number, elapsed: number): void {
    if (this.raceRivals.length === 0 || this.raceCheckpoints.length === 0) return;
    if (this.raceCountdown > 0) {
      for (const r of this.raceRivals) {
        r.group.position.set(r.x, 0.02 + Math.sin(elapsed * 22 + r.phase) * 0.008, r.z);
        r.group.rotation.set(0, r.heading, 0);
      }
      return;
    }

    const playerProgress = this.raceCheckpointsHit * 10000 - this.nextRaceGateDist;
    let rank = 1;
    let nearestName = '';
    let nearestGap = Infinity;

    for (const r of this.raceRivals) {
      const cp = this.raceCheckpoints[r.cpIndex % this.raceCheckpoints.length];
      const tx = cp.x + (cp.rotY === 0 ? r.laneOffset : 0);
      const tz = cp.z + (cp.rotY !== 0 ? r.laneOffset : 0);
      const dx = tx - r.x;
      const dz = tz - r.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 8.5) {
        r.cpHit += 1;
        r.cpIndex = (r.cpIndex + 1) % this.raceCheckpoints.length;
      }

      const rivalProgress = r.cpHit * 10000 - dist;
      if (rivalProgress > playerProgress) rank += 1;

      const worldGap = Math.hypot(r.x - this.px, r.z - this.pz);
      if (worldGap < nearestGap) {
        nearestGap = worldGap;
        nearestName = r.name;
      }

      // Gentle rubber-banding keeps pack racing exciting & competitive
      const diff = playerProgress - rivalProgress;
      const rubberBand = THREE.MathUtils.clamp(diff * 0.0012, -2.4, 3.8);
      const targetSpd = THREE.MathUtils.clamp(r.baseSpeed + rubberBand + Math.sin(elapsed * 0.7 + r.phase) * 0.9, 10, 22.5);
      r.speed = THREE.MathUtils.damp(r.speed, targetSpd, 2.2, dt);

      const targetHeading = Math.atan2(dx, dz);
      let deltaH = targetHeading - r.heading;
      while (deltaH > Math.PI) deltaH -= Math.PI * 2;
      while (deltaH < -Math.PI) deltaH += Math.PI * 2;
      const turn = THREE.MathUtils.clamp(deltaH, -2.4 * dt, 2.4 * dt);
      r.heading += turn;

      r.x += Math.sin(r.heading) * r.speed * dt;
      r.z += Math.cos(r.heading) * r.speed * dt;

      // Soft paint-trading separation from player Keke
      const pdx = this.px - r.x;
      const pdz = this.pz - r.z;
      const pdist = Math.hypot(pdx, pdz);
      if (pdist < 2.25 && pdist > 0.001) {
        const push = (2.25 - pdist) * 0.5;
        const nx = pdx / pdist;
        const nz = pdz / pdist;
        this.px += nx * push;
        this.pz += nz * push;
        r.x -= nx * push;
        r.z -= nz * push;
        if (this.collisionCooldown <= 0) {
          this.collisionCooldown = 0.45;
          this.audio.playCollision(0.28);
          this.suspRollVel += nx * 1.1;
        }
      }

      const gy = this.getSurfaceElevation(r.x, r.z, 0.02, false);
      const leanZ = THREE.MathUtils.clamp(deltaH * 0.08, -0.09, 0.09);
      r.group.position.set(r.x, gy, r.z);
      r.group.rotation.set(0, r.heading, leanZ);
    }

    this.racePosition = rank;
    this.raceRivalName = nearestName;
    this.raceRivalGapM = Number.isFinite(nearestGap) ? Math.round(nearestGap) : 0;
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
    this.lockedPickupId = null;
    for (const sp of this.speechBubblePool) {
      sp.visible = false;
    }
  }

  private getSpeechBubbleTexture(line1: string, line2: string, style: 'pickup' | 'locked' | 'stop'): THREE.CanvasTexture {
    const key = `${style}|${line1}|${line2}`;
    const existing = this.speechTexCache.get(key);
    if (existing) return existing;

    // Cap cache strictly for mid-range Android memory budget
    if (this.speechTexCache.size >= 28) {
      const oldestKey = this.speechTexCache.keys().next().value;
      if (oldestKey) {
        this.speechTexCache.get(oldestKey)?.dispose();
        this.speechTexCache.delete(oldestKey);
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 192;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, 512, 192);
      const border = style === 'locked' ? '#10b981' : style === 'stop' ? '#38bdf8' : '#f59e0b';
      const fill = style === 'locked' ? '#052e16' : style === 'stop' ? '#082f49' : '#fffdf6';
      const textMain = style === 'pickup' ? '#18110c' : '#ffffff';
      const textSub = style === 'pickup' ? '#b45309' : style === 'locked' ? '#6ee7b7' : '#bae6fd';

      // Crisp rounded pill body at 2x resolution for sharp mobile rendering
      const x = 16;
      const y = 12;
      const w = 480;
      const h = 136;
      const r = 36;
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(284, y + h);
      ctx.lineTo(256, 182);
      ctx.lineTo(228, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();

      ctx.fillStyle = fill;
      ctx.fill();
      ctx.lineWidth = 9;
      ctx.strokeStyle = border;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = textMain;
      ctx.font = '800 44px system-ui, -apple-system, sans-serif';
      const mainTrim = line1.length > 18 ? `${line1.slice(0, 17)}…` : line1;
      ctx.fillText(mainTrim, 256, 60);

      ctx.fillStyle = textSub;
      ctx.font = '700 32px system-ui, -apple-system, sans-serif';
      const subTrim = line2.length > 22 ? `${line2.slice(0, 21)}…` : line2;
      ctx.fillText(subTrim, 256, 112);
    }

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy?.() || 4);
    tex.generateMipmaps = true;
    this.speechTexCache.set(key, tex);
    return tex;
  }

  private ensureSpeechBubblePool(): void {
    if (this.speechBubblePool.length > 0) return;
    for (let i = 0; i < 4; i++) {
      const mat = new THREE.SpriteMaterial({
        transparent: true,
        depthTest: true,
        depthWrite: false,
      });
      const sp = new THREE.Sprite(mat);
      sp.visible = false;
      sp.scale.set(3.2, 1.2, 1);
      sp.renderOrder = 12;
      this.scene.add(sp);
      this.speechBubblePool.push(sp);
    }
  }

  private updateSpeechBubbles(elapsed: number): void {
    if (this.speechBubblePool.length === 0) {
      if (this.screen === 'PLAYING') this.ensureSpeechBubblePool();
      else return;
    }
    const show =
      this.screen === 'PLAYING' &&
      !this.pendingScenario &&
      !this.arrestState &&
      this.activeModeId !== 'KEKE_RACE' &&
      this.onboardJobs.length < this.maxPassengerCapacity;
    if (!show) {
      for (let i = 0; i < this.speechBubblePool.length; i++) {
        this.speechBubblePool[i].visible = false;
      }
      return;
    }

    const idxArr = this.speechTopIdx;
    const distArr = this.speechTopDist;
    const kindArr = this.speechTopKind;
    for (let k = 0; k < 4; k++) {
      idxArr[k] = -1;
      distArr[k] = 32;
      kindArr[k] = 0;
    }

    const insertCandidate = (kind: number, idx: number, d: number) => {
      if (d >= distArr[3]) return;
      let pos = 3;
      while (pos > 0 && d < distArr[pos - 1]) {
        idxArr[pos] = idxArr[pos - 1];
        distArr[pos] = distArr[pos - 1];
        kindArr[pos] = kindArr[pos - 1];
        pos--;
      }
      idxArr[pos] = idx;
      distArr[pos] = d;
      kindArr[pos] = kind;
    };

    for (let i = 0; i < this.waitingPickups.length; i++) {
      const w = this.waitingPickups[i];
      const d = Math.hypot(w.job.originX - this.px, w.job.originZ - this.pz);
      if (d < 32) {
        // Slightly prioritize a tapped/locked passenger so their bubble stays visible
        insertCandidate(0, i, w.job.id === this.lockedPickupId ? Math.max(0.5, d - 12) : d);
      }
    }

    for (let i = 0; i < this.queueStops.length; i++) {
      const qs = this.queueStops[i];
      if (qs.waitingMeshes.length <= 0) continue;
      const d = Math.hypot(qs.x - this.px, qs.z - this.pz);
      if (d < 32) insertCandidate(1, i, d);
    }

    for (let k = 0; k < 4; k++) {
      const sp = this.speechBubblePool[k];
      const slotIdx = idxArr[k];
      if (slotIdx < 0) {
        sp.visible = false;
        continue;
      }

      const mat = sp.material as THREE.SpriteMaterial;
      const bob = Math.sin(elapsed * 3.8 + k * 1.4) * 0.09;
      let realDist = 0;

      if (kindArr[k] === 0) {
        const w = this.waitingPickups[slotIdx];
        if (!w) {
          sp.visible = false;
          continue;
        }
        const isLocked = w.job.id === this.lockedPickupId;
        realDist = Math.hypot(w.job.originX - this.px, w.job.originZ - this.pz);
        const shortDest = w.job.destinationName.split(' ')[0];
        const line1 = isLocked ? `Locked → ${shortDest}` : `Mai Keke! → ${shortDest}`;
        const line2 = isLocked ? `₦${w.job.baseFare} · Pull up!` : `₦${w.job.baseFare} · Tap to hail`;
        const tex = this.getSpeechBubbleTexture(line1, line2, isLocked ? 'locked' : 'pickup');
        if (mat.map !== tex) {
          mat.map = tex;
          mat.needsUpdate = true;
        }
        sp.position.set(w.job.originX, 2.55 + bob, w.job.originZ);
        sp.userData.bubbleKind = 'pickup';
        sp.userData.pickupId = w.job.id;
        sp.userData.queueIndex = -1;
      } else {
        const qs = this.queueStops[slotIdx];
        if (!qs) {
          sp.visible = false;
          continue;
        }
        realDist = Math.hypot(qs.x - this.px, qs.z - this.pz);
        const shortDest = qs.destinationName.split(' ')[0];
        const line1 = `${qs.waitingMeshes.length} → ${shortDest}`;
        const line2 = `Stop Bonus +₦${qs.queueBonus}`;
        const tex = this.getSpeechBubbleTexture(line1, line2, 'stop');
        if (mat.map !== tex) {
          mat.map = tex;
          mat.needsUpdate = true;
        }
        sp.position.set(qs.x, 3.05 + bob, qs.z);
        sp.userData.bubbleKind = 'stop';
        sp.userData.pickupId = -1;
        sp.userData.queueIndex = slotIdx;
      }

      const fade = THREE.MathUtils.clamp((32 - realDist) / 7, 0, 1);
      mat.opacity = 0.94 * fade;
      const sc = 0.92 + fade * 0.14;
      sp.scale.set(3.2 * sc, 1.2 * sc, 1);
      sp.visible = fade > 0.04;
    }
  }

  private boardWaitingPickupAtIndex(i: number): boolean {
    const w = this.waitingPickups[i];
    if (!w) return false;
    if (this.onboardJobs.length >= this.maxPassengerCapacity) return false;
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
    if (this.lockedPickupId === w.job.id) this.lockedPickupId = null;
    this.scene.remove(w.marker);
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
    const tripBadge = boarded.tripType === 'DROP' ? 'DROP Charter' : 'ALONG Shared';
    const lapNote = seat.isLapping ? ' · Lapping (-25% fare)' : '';
    const loadLabel =
      this.onboardJobs.length > 5
        ? `Overload ${this.onboardJobs.length}/8`
        : `${this.onboardJobs.length}/5 seats`;
    this.pushNotification(
      `${boarded.passengerName} · ${tripBadge}`,
      `To ${boarded.destinationName} · ₦${boarded.baseFare}${lapNote} · ${loadLabel}`,
      boarded.tripType === 'DROP' ? 'info' : seat.isLapping ? 'warning' : 'positive',
    );
    this.ensurePickups(42);
    return true;
  }

  private disposeSpeechBubbles(): void {
    for (const sp of this.speechBubblePool) {
      this.scene.remove(sp);
      sp.material.dispose();
    }
    this.speechBubblePool = [];
    this.speechTexCache.forEach((tex) => tex.dispose());
    this.speechTexCache.clear();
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

    // Realistic cracked asphalt pothole craters & weathered charcoal speed bumps (zero garish colors!)
    const bumpMatDark = new THREE.MeshStandardMaterial({ color: 0x27272a, roughness: 0.9 });
    const bumpStripeMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.88 });
    const potholeMat = new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.97 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.94 });
    const craterGeo = new THREE.CylinderGeometry(1.38, 1.02, 0.05, 12);
    const rimGeo = new THREE.RingGeometry(1.06, 1.56, 12);

    positions.forEach((p, idx) => {
      if (idx % 3 === 0) {
        // Realistic weathered asphalt speed bump with worn off-white warning strip
        const axisZ = idx % 2 === 0;
        const bump = new THREE.Mesh(
          new THREE.BoxGeometry(axisZ ? 5.6 : 0.95, 0.2, axisZ ? 0.95 : 5.6),
          bumpMatDark,
        );
        bump.position.set(p.x, 0.09, p.z);
        this.potholeGroup.add(bump);
        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(axisZ ? 5.2 : 0.22, 0.21, axisZ ? 0.22 : 5.2),
          bumpStripeMat,
        );
        stripe.position.set(p.x, 0.095, p.z);
        this.potholeGroup.add(stripe);
      } else {
        // Flat realistic dark cracked asphalt pothole with dusty gray crumbled rim
        const crater = new THREE.Mesh(craterGeo, potholeMat);
        crater.position.set(p.x, 0.015, p.z);
        const rim = new THREE.Mesh(rimGeo, rimMat);
        rim.rotation.x = -Math.PI / 2;
        rim.position.set(p.x, 0.025, p.z);
        this.potholeGroup.add(crater, rim);
      }
    });
  }

  public startMode(
    modeId: GameModeId,
    options?: {
      routeId?: string;
      chapterId?: string;
      raceBracket?: RaceBracket;
      raceTeam?: string;
      challengeLevelId?: number;
    },
  ): void {
    const mode = GAME_MODES.find((m) => m.id === modeId) || GAME_MODES[0];
    this.activeModeId = mode.id;
    this.activeChapterId = options?.chapterId ?? null;
    if (options?.raceBracket) this.activeRaceBracket = options.raceBracket;
    if (options?.raceTeam) this.activeRaceTeamId = options.raceTeam;
    if (mode.id === 'KEKE_RACE') {
      const valid = KEKE_RACE_TEAMS.find(
        (t) => t.id === this.activeRaceTeamId && t.bracket === this.activeRaceBracket,
      );
      if (!valid) {
        const fallback = KEKE_RACE_TEAMS.find((t) => t.bracket === this.activeRaceBracket) || KEKE_RACE_TEAMS[0];
        this.activeRaceTeamId = fallback.id;
      }
      this.activeChallengeLevel = getChallengeLevelById(options?.challengeLevelId);
    } else {
      this.activeChallengeLevel = null;
    }
    this.raceElapsedSec = 0;
    this.routeFareMultiplier = mode.fareMultiplier;
    this.routeLabel = this.activeChallengeLevel ? `${mode.name} · ${this.activeChallengeLevel.title}` : mode.name;
    this.modeTimeRemaining = this.activeChallengeLevel ? this.activeChallengeLevel.timeLimitSec : mode.timeLimitSec;
    this.runScorePoints = 0;
    this.runEarnings = 0;
    this.runTrips = 0;
    this.runDistanceKm = 0;
    this.runCombo = 0;
    this.potholesHit = 0;
    this.shieldTimer = 0;
    this.turboTimer = 0;
    this.nearMissCount = 0;
    this.nearMissCooldown = 0;
    this.karotaFight = null;
    this.karotaFightCooldown = 0;
    this.gameOver = null;
    this.arrestState = null;
    this.activeTickets = [];
    this.pendingScenario = null;
    this.onboardJobs = [];
    this.onboardImpactCount = 0;
    this.activeJob = null;
    this.clearAllDropoffBeacons();
    this.syncOnboardVisuals();

    const isGateMode = mode.id === 'KEKE_RACE' || mode.id === 'SPEED_FAST';
    const requestedRoute = options?.routeId
      ? KANO_ROUTES.find((r) => r.id === options.routeId)
      : this.activeChallengeLevel
        ? KANO_ROUTES.find((r) => r.id === this.activeChallengeLevel!.routeId)
        : undefined;
    const route = requestedRoute
      ? requestedRoute
      : mode.id === 'MARKET_ROAD_CHALLENGE'
        ? KANO_ROUTES.find((r) => r.id === 'kurmi-rush') || KANO_ROUTES[0]
        : isGateMode
          ? KANO_ROUTES.find((r) => r.id === 'zoo-road') || KANO_ROUTES[0]
          : KANO_ROUTES.find((r) => r.id === this.activeRouteId) || KANO_ROUTES[0];
    this.activeRouteId = route.id;
    this.px = isGateMode ? 0 : route.spawnX;
    this.pz = isGateMode ? 14 : route.spawnZ;
    this.onFlyover = false;
    this.slopePitch = 0;
    this.py = this.getSurfaceElevation(this.px, this.pz, 0.02, false);
    this.heading = isGateMode ? 0 : route.spawnHeading;
    this.resetDynamics();
    this.keys.clear();
    this.touchInput = { throttle: 0, steer: 0, brake: 0, drift: false };

    this.raceCheckpointIndex = 0;
    this.raceCheckpointsHit = 0;
    this.racePosition = mode.id === 'KEKE_RACE' ? (this.activeRaceBracket === 'TRIBE' ? 3 : 4) : 1;
    this.raceCountdown = mode.id === 'KEKE_RACE' ? 3.2 : 0;
    this.nextRaceGateDist = 0;
    this.activeStreetStop = null;
    if (this.playerDecalGroup) {
      this.playerDecalGroup.parent?.remove(this.playerDecalGroup);
      this.playerDecalGroup = null;
    }
    if (isGateMode) {
      this.positionRaceGate();
      if (mode.id === 'KEKE_RACE') {
        this.spawnRaceRivals();
        const myTeam = KEKE_RACE_TEAMS.find((t) => t.id === this.activeRaceTeamId);
        if (myTeam && this.keke) {
          applyKekePaintToGlb(this.keke.root, myTeam.bodyHex, myTeam.canopyHex);
          this.playerDecalGroup = this.attachTeamLiveryDecals(this.keke.root, myTeam.emblemUrl, myTeam.bodyHex);
        }
      } else {
        this.clearRaceRivals();
      }
    } else {
      this.raceGateGroup.visible = false;
      this.clearRaceRivals();
    }
    if (mode.id === 'TIME_ATTACK') {
      this.spawnGhostKeke();
    } else {
      this.clearGhostKeke();
    }
    if (mode.id === 'MARKET_ROAD_CHALLENGE') {
      this.buildMarketChallengeCorridor();
    } else {
      this.clearMarketChallengeCorridor();
    }

    if (this.activeChallengeLevel) {
      this.fuelLocal = this.activeChallengeLevel.startFuel;
      this.callbacks.onSaveMutate((prev) => ({ ...prev, fuel: this.activeChallengeLevel!.startFuel }));
    } else if (mode.startFuel !== null) {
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

    this.spawnPotholeHazards(
      mode.potholeDensity === 'HIGH' || this.activeChallengeLevel?.trafficLevel === 'DENSE' ? 46 : 20,
    );
    this.clearWaitingPickups();
    this.ensurePickups(42);
    this.audio.unlock();
    this.screen = 'PLAYING';
    // Start-of-game GTA-style walk-up & enter Keke animation (skip in fast race countdowns)
    if (mode.id !== 'KEKE_RACE' && mode.id !== 'SPEED_FAST' && mode.id !== 'TIME_ATTACK') {
      this.startDriverWalkInIntro();
    } else {
      this.endDriverWalkInIntro();
    }
    this.saveResumeSnapshot();
    trackEvent('mode_started', { modeId: mode.id });
    this.pushNotification(mode.name, mode.description, 'positive');
    this.emitHud();
  }

  private ensureDriverOnFootMesh(): THREE.Group | null {
    const avatarSpec =
      DRIVER_AVATARS.find((a) => a.id === (this.save.playerAvatar || 'hausa-man')) || DRIVER_AVATARS[0];
    const desiredKey = avatarSpec.glbKey;
    if (this.driverOnFootGroup && this.driverOnFootAvatarKey === desiredKey) {
      return this.driverOnFootGroup;
    }
    if (this.driverOnFootGroup) {
      this.scene.remove(this.driverOnFootGroup);
      this.driverOnFootGroup = null;
      this.driverOnFootMixer = null;
    }
    const cloned =
      this.assets.clone(desiredKey) ||
      this.assets.clone('hausa-man') ||
      this.assets.clone('female') ||
      this.assets.clone('hausa-flagging');
    const holder = new THREE.Group();
    if (cloned) {
      this.tintCharacterClone(cloned.group, desiredKey, 7);
      holder.add(cloned.group);
      if (cloned.animations.length > 0) {
        this.driverOnFootMixer = new THREE.AnimationMixer(cloned.group);
        const walkClip =
          cloned.animations.find((c) => /walk|run|move|take/i.test(c.name)) || cloned.animations[0];
        const act = this.driverOnFootMixer.clipAction(walkClip);
        act.play();
        act.paused = true;
      }
    } else {
      const fallback = buildKanoCharacter('hausa-man', 0xf5f0e6, 0x065f46);
      holder.add(fallback.group);
    }
    holder.visible = false;
    this.scene.add(holder);
    this.driverOnFootGroup = holder;
    this.driverOnFootAvatarKey = desiredKey;
    return holder;
  }

  private ensureParkedKekeBeacon(): THREE.Group {
    if (this.parkedKekeBeacon) return this.parkedKekeBeacon;
    const beacon = this.createBeacon(0x38bdf8, 3.8, 34);
    const label = this.createRoadSignSprite(
      'YOUR KEKE',
      'PARKED HERE',
      'Walk back & press F to drive',
      '#38bdf8',
      '#082f49',
    );
    const sm = label.material as THREE.SpriteMaterial;
    sm.depthTest = false;
    sm.toneMapped = false;
    label.renderOrder = 12;
    label.scale.set(6.8, 2.25, 1);
    label.position.set(0, 6.2, 0);
    beacon.add(label);
    beacon.visible = false;
    this.scene.add(beacon);
    this.parkedKekeBeacon = beacon;
    return beacon;
  }

  public returnToKeke(): void {
    if (!this.onFoot) return;
    this.onFoot = false;
    if (this.driverOnFootGroup) this.driverOnFootGroup.visible = false;
    if (this.parkedKekeBeacon) this.parkedKekeBeacon.visible = false;
    if (this.kekeSeatedDriver) this.kekeSeatedDriver.visible = true;
    this.pushNotification('Back in Your Keke', 'Ready to roll across Kano!', 'positive');
    this.emitHud();
  }

  public resolveEtiquetteChoice(apologized: boolean): void {
    const pending = this.pendingEtiquetteAction;
    this.pendingEtiquetteAction = null;
    this.pendingEtiquettePrompt = null;
    if (!pending) return;
    if (apologized) {
      this.callbacks.onSaveMutate((prev) => ({
        ...prev,
        communityRespect: Math.min(100, prev.communityRespect + 2),
        mood: Math.min(100, prev.mood + 3),
      }));
      this.pushNotification(
        'Polite Driver!',
        `"Dan Allah ku yi hakuri, zan sayi abu kadan." — Passengers smiled & agreed!`,
        'positive',
      );
    } else {
      this.onboardJobs.forEach((j) => {
        j.rideQuality = Math.max(25, j.rideQuality - 14);
        j.patience = Math.max(10, j.patience - 18);
      });
      this.callbacks.onSaveMutate((prev) => ({
        ...prev,
        mood: Math.max(0, prev.mood - 6),
        communityRespect: Math.max(0, prev.communityRespect - 2),
      }));
      const lead = this.onboardJobs[0]?.passengerName || 'Passenger';
      this.setStreetChatter('HOLLER', lead, 'Haba! You stopped without asking us first!', 5.0);
      this.pushNotification(
        'Passengers Complained!',
        `Next time excuse yourself before buying while riders are onboard! (-14% ride quality)`,
        'warning',
      );
    }
    pending.run();
    this.emitHud();
  }

  public dismissPrayerAlert(): void {
    this.prayerAlert = null;
    this.emitHud();
  }

  private startDriverWalkInIntro(): void {
    const rightX = Math.cos(this.heading);
    const rightZ = -Math.sin(this.heading);
    this.driverIntroStartX = this.px + rightX * 4.4;
    this.driverIntroStartZ = this.pz + rightZ * 4.4;
    this.driverFootX = this.driverIntroStartX;
    this.driverFootZ = this.driverIntroStartZ;
    this.driverFootHeading = Math.atan2(this.px - this.driverFootX, this.pz - this.driverFootZ);
    this.driverIntroActive = true;
    this.driverIntroTimer = 0;
    this.onFoot = false;
    this.speed = 0;
    if (this.kekeSeatedDriver) this.kekeSeatedDriver.visible = false;
    const mesh = this.ensureDriverOnFootMesh();
    if (mesh) {
      mesh.visible = true;
      mesh.position.set(this.driverFootX, this.py, this.driverFootZ);
      mesh.rotation.y = this.driverFootHeading;
    }
  }

  private endDriverWalkInIntro(): void {
    this.driverIntroActive = false;
    this.driverIntroTimer = 0;
    if (this.driverOnFootGroup && !this.onFoot) {
      this.driverOnFootGroup.visible = false;
    }
    if (this.kekeSeatedDriver && !this.onFoot) {
      this.kekeSeatedDriver.visible = true;
    }
  }

  public toggleOnFoot(): void {
    if (this.screen !== 'PLAYING' || !this.keke) return;
    if (this.driverIntroActive) {
      this.endDriverWalkInIntro();
      this.emitHud();
      return;
    }
    if (!this.onFoot) {
      if (Math.abs(this.speed) > 5.5) {
        this.pushNotification('Slow Down First', 'Brake below 20 km/h to step out of your Keke.', 'info');
        return;
      }
      this.onFoot = true;
      this.speed = 0;
      this.lateralVel = 0;
      const rightX = Math.cos(this.heading);
      const rightZ = -Math.sin(this.heading);
      this.driverFootX = this.px + rightX * 2.15;
      this.driverFootZ = this.pz + rightZ * 2.15;
      this.driverFootHeading = this.heading;
      if (this.kekeSeatedDriver) this.kekeSeatedDriver.visible = false;
      const mesh = this.ensureDriverOnFootMesh();
      if (mesh) {
        mesh.visible = true;
        mesh.position.set(this.driverFootX, this.py, this.driverFootZ);
        mesh.rotation.y = this.driverFootHeading;
      }
      const kb = this.ensureParkedKekeBeacon();
      kb.position.set(this.px, this.py, this.pz);
      kb.visible = true;
      this.pushNotification('On Foot', 'Use Walk controls to enter Mosque, Shops & talk! Follow the cyan beacon back to your Keke.', 'positive');
    } else {
      const dist = Math.hypot(this.driverFootX - this.px, this.driverFootZ - this.pz);
      if (dist > 8.5) {
        this.pushNotification('Walk Closer', `Your Keke is ${Math.round(dist)}m away — follow the cyan beacon or tap Return.`, 'info');
        return;
      }
      this.onFoot = false;
      if (this.driverOnFootGroup) this.driverOnFootGroup.visible = false;
      if (this.parkedKekeBeacon) this.parkedKekeBeacon.visible = false;
      if (this.kekeSeatedDriver) this.kekeSeatedDriver.visible = true;
      this.pushNotification('Back in Driver Seat', 'Ready to roll across Kano!', 'positive');
    }
    this.emitHud();
  }

  public getNearLifePlace(): LifePlace | null {
    return this.nearLifePlace;
  }

  public getNextOpinionTopic(): OpinionTopic {
    const topic = KANO_OPINION_TOPICS[this.opinionTopicCursor % KANO_OPINION_TOPICS.length];
    this.opinionTopicCursor++;
    return topic;
  }

  public performPrayerAction(action: PrayerAction): void {
    if (this.save.cash < action.cost) {
      this.pushNotification('Low Cash', `Need ₦${action.cost} for this offering.`, 'warning');
      return;
    }
    this.energyLocal = Math.min(100, this.energyLocal + action.energyGain);
    this.callbacks.onSaveMutate((prev) => ({
      ...prev,
      cash: Math.max(0, prev.cash - action.cost),
      energy: this.energyLocal,
      mood: Math.min(100, (prev.mood ?? 70) + action.moodGain),
      reputation: Math.min(5, Number((prev.reputation + action.respectGain * 0.015).toFixed(2))),
    }));
    this.audio.playPickup();
    this.pushNotification('Blessings & Peace', `+${action.moodGain} Peace · +${action.karmaGain} Karma`, 'positive');
    this.emitHud();
  }

  public performHomeAction(action: HomeRoutineAction): void {
    if (this.save.cash < action.cost) {
      this.pushNotification('Low Cash', `Need ₦${action.cost} for this routine.`, 'warning');
      return;
    }
    this.energyLocal = Math.max(0, Math.min(100, this.energyLocal + action.energyGain));
    if (action.wakeMorning) {
      this.timeOfDay = 0.22; // 05:17–05:30 AM crisp dawn start
    }
    this.callbacks.onSaveMutate((prev) => ({
      ...prev,
      cash: Math.max(0, prev.cash - action.cost + (action.cashEarned ?? 0)),
      dayNumber: action.wakeMorning ? prev.dayNumber + 1 : prev.dayNumber,
      energy: this.energyLocal,
      hunger: Math.max(0, Math.min(100, (prev.hunger ?? 88) + action.hungerGain)),
      thirst: Math.max(0, Math.min(100, (prev.thirst ?? 86) + action.thirstGain)),
      hygiene: Math.max(0, Math.min(100, (prev.hygiene ?? 90) + action.hygieneGain)),
      stress: Math.max(0, Math.min(100, (prev.stress ?? 18) + action.stressDelta)),
      happiness: Math.max(0, Math.min(100, (prev.happiness ?? prev.mood ?? 80) + action.happinessGain)),
      mood: Math.max(0, Math.min(100, (prev.mood ?? 70) + Math.round(action.happinessGain * 0.7))),
      communityRespect: Math.max(0, Math.min(100, (prev.communityRespect ?? 50) + action.respectGain)),
      reputation: Math.min(5, Number((prev.reputation + (action.karmaGain ?? 0) * 0.015).toFixed(2))),
      socialMeters: prev.socialMeters
        ? {
            ...prev.socialMeters,
            stress: Math.max(0, Math.min(100, prev.socialMeters.stress + action.stressDelta)),
            joy: Math.max(0, Math.min(100, prev.socialMeters.joy + Math.round(action.happinessGain * 0.5))),
          }
        : undefined,
    }));
    this.audio.playPickup();
    this.pushNotification(
      action.wakeMorning ? 'Good Morning, Kano!' : 'Home Routine Complete',
      action.wakeMorning
        ? '05:30 AM · Energy restored · Ready to hustle!'
        : `+${action.energyGain}E · Needs refreshed`,
      'positive',
    );
    this.emitHud();
  }

  public buyShopItem(item: ShopItem): void {
    if (this.save.cash < item.price) {
      this.pushNotification('Insufficient Cash', `Need ₦${item.price.toLocaleString()} for ${item.name}.`, 'warning');
      return;
    }
    const execBuy = () => {
      this.energyLocal = Math.min(100, this.energyLocal + item.energyGain);
      if (item.healthGain) this.healthLocal = Math.min(100, this.healthLocal + item.healthGain);
      this.callbacks.onSaveMutate((prev) => ({
        ...prev,
        cash: Math.max(0, prev.cash - item.price),
        energy: this.energyLocal,
        health: this.healthLocal,
        mood: Math.min(100, (prev.mood ?? 70) + item.moodGain),
        reputation: Math.min(5, Number((prev.reputation + item.respectGain * 0.015).toFixed(2))),
      }));
      this.audio.playPickup();
      this.pushNotification(`Bought ${item.name}`, `+${item.energyGain}E · +${item.respectGain} Respect`, 'positive');
      this.emitHud();
    };
    if (this.onboardJobs.length > 0 && !this.pendingEtiquetteAction) {
      this.pendingEtiquetteAction = { actionLabel: item.name, run: execBuy };
      this.pendingEtiquettePrompt = {
        actionLabel: `Buy ${item.name}`,
        passengerCount: this.onboardJobs.length,
        leadPassenger: this.onboardJobs[0].passengerName,
      };
      this.emitHud();
      return;
    }
    execBuy();
  }

  public answerOpinion(opt: OpinionOption): void {
    this.callbacks.onSaveMutate((prev) => ({
      ...prev,
      cash: Math.max(0, prev.cash + opt.cashDelta),
      reputation: Math.max(1, Math.min(5, Number((prev.reputation + opt.respectDelta * 0.015).toFixed(2)))),
      mood: Math.max(0, Math.min(100, (prev.mood ?? 70) + opt.moodDelta)),
    }));
    this.audio.playPickup();
    this.pushNotification(
      'Street Talk Bonus!',
      `${opt.cashDelta > 0 ? `+₦${opt.cashDelta} · ` : ''}+${opt.respectDelta} Respect`,
      'positive',
    );
    this.emitHud();
  }

  public restartRun(): void {
    this.startMode(this.activeModeId, this.activeChapterId ? { routeId: this.activeRouteId, chapterId: this.activeChapterId } : undefined);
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
    this.resetDynamics();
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
    const podiumRank =
      this.activeModeId === 'KEKE_RACE' && reason === 'COMPLETED' ? this.racePosition : undefined;
    if (this.activeModeId === 'KEKE_RACE' && this.activeChallengeLevel) {
      const done = reason === 'COMPLETED';
      recordChallengeLevelResult(
        this.activeChallengeLevel.id,
        this.racePosition,
        Math.max(1, this.raceElapsedSec),
        done,
      );
    }
    const chapter = getChapterById(this.activeChapterId);
    let starsEarned: number | undefined;
    if (chapter) {
      starsEarned = computeStarsForChapter(chapter, this.runScorePoints, podiumRank);
      recordChapterResult(chapter.id, starsEarned);
    }
    const beatGhost =
      this.activeModeId === 'TIME_ATTACK'
        ? saveTimeAttackGhostIfBest(this.runScorePoints, this.ghostElapsed, this.ghostSamples)
        : false;
    let streakDays: number | undefined;
    if (this.activeModeId !== 'FREE_ROAM' && (reason === 'COMPLETED' || reason === 'TIME_UP')) {
      streakDays = recordDailyChallengeCompletion().current;
    }
    const gateGoal = this.activeChallengeLevel?.gateGoal ?? 10;
    const title =
      podiumRank === 1
        ? '1st Place Champion!'
        : podiumRank !== undefined
          ? `Finished #${podiumRank} on Podium`
          : titles[reason];
    const detail =
      podiumRank !== undefined
        ? `${this.activeChallengeLevel?.title ?? 'Race Cup'} · ${this.raceCheckpointsHit}/${gateGoal} gates · +₦${this.runEarnings.toLocaleString()}`
        : `${this.runTrips} trips · ${this.runDistanceKm.toFixed(2)} km`;

    this.gameOver = {
      reason,
      title,
      detail,
      modeId: this.activeModeId,
      scorePoints: this.runScorePoints,
      runEarnings: this.runEarnings,
      tripsCompleted: this.runTrips,
      distanceKm: Number(this.runDistanceKm.toFixed(2)),
      walletAfter: this.save.cash,
      bestScore: best,
      podiumRank,
      starsEarned,
      chapterTitle: chapter?.title,
      beatGhost: beatGhost || undefined,
      streakDays,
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
    this.resetDynamics();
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
      const prevFuel = this.fuelLocal;
      this.fuelLocal = 100;
      this.callbacks.onSaveMutate((prev) => refuelVehicle({ ...prev, fuel: prevFuel }).save);
      this.audio.playPickup();
      this.pushNotification('Refueled!', `Paid ₦${check.amount ?? 0} · Tank at 100%. Position preserved.`, 'positive');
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

  public performStreetStopAction(actionId: string): void {
    const bankBal = Number.isFinite(this.save.bankBalance) ? (this.save.bankBalance as number) : 8000;
    const cash = this.save.cash;
    const mutateBankAndCash = (nextCash: number, nextBank: number, extra?: Partial<CareerSave>) => {
      this.callbacks.onSaveMutate((prev) => ({
        ...prev,
        ...extra,
        cash: Math.max(0, Math.round(nextCash)),
        bankBalance: Math.max(0, Math.round(nextBank)),
      }));
    };

    // Fuel Station quick-fill options
    if (actionId === 'refuel_full') {
      const check = refuelVehicle({ ...this.save, fuel: this.fuelLocal });
      if (!check.ok) {
        this.pushNotification(
          check.reason === 'ALREADY_FULL' ? 'Tank Full' : 'Insufficient Cash',
          check.reason === 'ALREADY_FULL' ? 'Tank is already at 100%.' : 'Need cash or withdraw at POS/ATM.',
          check.reason === 'ALREADY_FULL' ? 'info' : 'warning',
        );
        return;
      }
      const pumpMode = this.getFuelPumpMode(Math.max(0, this.activeFuelPumpIdx));
      const pumpSpec = FUEL_PUMP_STATES[pumpMode];
      const baseRate = Math.max(10, this.save.fuelPricePerPct || 25);
      const effectiveRate = Math.max(8, Math.round(baseRate * pumpSpec.priceMultiplier));
      const neededPct = Math.max(0, 100 - this.fuelLocal);
      const fullCost = Math.round(neededPct * effectiveRate);
      if (neededPct < 0.5) {
        this.pushNotification('Tank Full', 'No fuel needed right now.', 'info');
        return;
      }
      if (cash < fullCost) {
        this.pushNotification('Insufficient Cash', `Need ₦${fullCost.toLocaleString()} for full tank.`, 'warning');
        return;
      }
      this.fuelLocal = 100;
      if (pumpSpec.energyCost > 0) this.energyLocal = Math.max(5, this.energyLocal - pumpSpec.energyCost);
      if (pumpSpec.tempImpact > 0) this.engineTemp = Math.min(92, this.engineTemp + pumpSpec.tempImpact);
      this.callbacks.onSaveMutate((prev) => ({
        ...prev,
        cash: Math.max(0, prev.cash - fullCost),
        fuel: 100,
        energy: this.energyLocal,
        todayExpenses: { ...prev.todayExpenses, fuel: prev.todayExpenses.fuel + fullCost },
      }));
      this.audio.playPickup();
      this.pushNotification('Full Tank!', `${pumpSpec.label} · Paid ₦${fullCost.toLocaleString()}.`, 'positive');
      this.emitHud();
      return;
    }
    if (actionId === 'refuel_1000' || actionId === 'refuel_2500') {
      const cost = actionId === 'refuel_1000' ? 1000 : 2500;
      if (this.fuelLocal >= 99.5) {
        this.pushNotification('Tank Full', 'No fuel needed right now.', 'info');
        return;
      }
      if (cash < cost) {
        this.pushNotification('Low Pocket Cash', `Need ₦${cost} cash. Withdraw at POS or ATM.`, 'warning');
        return;
      }
      const pumpMode = this.getFuelPumpMode(Math.max(0, this.activeFuelPumpIdx));
      const pumpSpec = FUEL_PUMP_STATES[pumpMode];
      const baseRate = Math.max(10, this.save.fuelPricePerPct || 25);
      const effectiveRate = Math.max(8, Math.round(baseRate * pumpSpec.priceMultiplier));
      const gain = Math.min(100 - this.fuelLocal, cost / effectiveRate);
      this.fuelLocal = Math.min(100, this.fuelLocal + gain);
      if (pumpSpec.energyCost > 0) this.energyLocal = Math.max(5, this.energyLocal - pumpSpec.energyCost);
      if (pumpSpec.tempImpact > 0) this.engineTemp = Math.min(92, this.engineTemp + pumpSpec.tempImpact);
      this.callbacks.onSaveMutate((prev) => ({
        ...prev,
        cash: Math.max(0, prev.cash - cost),
        fuel: this.fuelLocal,
        energy: this.energyLocal,
        todayExpenses: { ...prev.todayExpenses, fuel: prev.todayExpenses.fuel + cost },
      }));
      this.audio.playPickup();
      this.pushNotification('Fuel Pumped!', `${pumpSpec.label} · ₦${cost.toLocaleString()} · Tank ${Math.round(this.fuelLocal)}%.`, 'positive');
      this.emitHud();
      return;
    }

    // Repair Garage (full body + individual worn parts)
    const partSlot = REPAIR_PART_SLOTS.find((p) => p.actionId === actionId);
    if (partSlot) {
      const curr = this.partWear[partSlot.id];
      if (curr >= 99) {
        this.pushNotification(`${partSlot.label} Good`, 'No service needed right now.', 'info');
        return;
      }
      const cost = Math.max(partSlot.minCost, Math.round((100 - curr) * partSlot.costPerPct));
      if (cash < cost) {
        this.pushNotification('Insufficient Cash', `Need ₦${cost.toLocaleString()} to service ${partSlot.label}.`, 'warning');
        return;
      }
      this.partWear[partSlot.id] = 100;
      this.callbacks.onSaveMutate((prev) => ({
        ...prev,
        cash: Math.max(0, prev.cash - cost),
        todayExpenses: { ...prev.todayExpenses, repairs: prev.todayExpenses.repairs + cost },
      }));
      this.audio.playPickup();
      this.pushNotification(`${partSlot.label} Serviced!`, `Paid ₦${cost.toLocaleString()} · ${partSlot.effectNote}.`, 'positive');
      this.emitHud();
      return;
    }
    if (actionId === 'repair_full') {
      const check = repairVehicle({ ...this.save, health: this.healthLocal });
      if (!check.ok && this.partWear.tyres >= 99 && this.partWear.brakes >= 99 && this.partWear.chain >= 99) {
        this.pushNotification('Keke Solid', 'Body & parts are all in top shape.', 'info');
        return;
      }
      if (!check.ok && check.reason === 'INSUFFICIENT_CASH') {
        this.pushNotification('Insufficient Cash', 'Need cash or withdraw at POS/ATM.', 'warning');
        return;
      }
      this.healthLocal = 100;
      this.partWear = { tyres: 100, brakes: 100, chain: 100 };
      this.callbacks.onSaveMutate((prev) => (check.ok ? repairVehicle({ ...prev, health: prev.health }).save : prev));
      this.audio.playPickup();
      this.pushNotification('Full Overhaul Done!', `Paid ₦${check.amount ?? 0} · Body & parts at 100%.`, 'positive');
      this.emitHud();
      return;
    }

    // Food / Eat Stalls (restores driver energy & mood)
    const foodMap: Record<string, { cost: number; energy: number; mood: number; label: string }> = {
      eat_water: { cost: 200, energy: 14, mood: 6, label: 'Pure Water & Zobo' },
      eat_tea: { cost: 400, energy: 28, mood: 12, label: 'Mai Shayi Tea & Bread' },
      eat_meal: { cost: 1200, energy: 65, mood: 24, label: 'Hot Tuwo / Rice & Stew' },
    };
    const food = foodMap[actionId];
    if (food) {
      if (cash < food.cost) {
        this.pushNotification('Not Enough Cash', `Need ₦${food.cost} for ${food.label}. Try POS/ATM.`, 'warning');
        return;
      }
      const execFood = () => {
        this.energyLocal = Math.min(100, this.energyLocal + food.energy);
        this.callbacks.onSaveMutate((prev) => ({
          ...prev,
          cash: Math.max(0, prev.cash - food.cost),
          energy: this.energyLocal,
          mood: Math.min(100, prev.mood + food.mood),
        }));
        this.audio.playCash();
        this.pushNotification('Well Fed!', `${food.label} · Energy ${Math.round(this.energyLocal)}%.`, 'positive');
        this.emitHud();
      };
      if (this.onboardJobs.length > 0 && !this.pendingEtiquetteAction) {
        this.pendingEtiquetteAction = { actionLabel: food.label, run: execFood };
        this.pendingEtiquettePrompt = {
          actionLabel: `Stop for ${food.label}`,
          passengerCount: this.onboardJobs.length,
          leadPassenger: this.onboardJobs[0].passengerName,
        };
        this.emitHud();
        return;
      }
      execFood();
      return;
    }

    // Provision Shop / Mini-Mart
    if (actionId === 'shop_snack') {
      const cost = 650;
      if (cash < cost) {
        this.pushNotification('Not Enough Cash', 'Need ₦650 for Gala & Malt.', 'warning');
        return;
      }
      const execSnack = () => {
        this.energyLocal = Math.min(100, this.energyLocal + 35);
        mutateBankAndCash(cash - cost, bankBal, {
          energy: this.energyLocal,
          mood: Math.min(100, this.save.mood + 14),
        });
        this.audio.playPickup();
        this.pushNotification('Shop Bought!', `Gala & Malt · Energy ${Math.round(this.energyLocal)}%.`, 'positive');
      };
      if (this.onboardJobs.length > 0 && !this.pendingEtiquetteAction) {
        this.pendingEtiquetteAction = { actionLabel: 'Gala & Malt', run: execSnack };
        this.pendingEtiquettePrompt = {
          actionLabel: 'Buy Gala & Malt at Provision Shop',
          passengerCount: this.onboardJobs.length,
          leadPassenger: this.onboardJobs[0].passengerName,
        };
        this.emitHud();
        return;
      }
      execSnack();
      this.emitHud();
      return;
    }
    if (actionId === 'shop_airtime') {
      const cost = 500;
      if (cash < cost) {
        this.pushNotification('Not Enough Cash', 'Need ₦500 for Airtime recharge.', 'warning');
        return;
      }
      mutateBankAndCash(cash - cost, bankBal, {
        mood: Math.min(100, this.save.mood + 16),
        communityRespect: Math.min(100, (this.save.communityRespect ?? 50) + 4),
      });
      this.audio.playPickup();
      this.pushNotification('Airtime Loaded!', '₦500 recharge · Respect & mood up!', 'positive');
      this.emitHud();
      return;
    }
    if (actionId === 'shop_oil') {
      const cost = 1500;
      if (cash < cost) {
        this.pushNotification('Not Enough Cash', 'Need ₦1,500 for Engine Oil.', 'warning');
        return;
      }
      this.healthLocal = Math.min(100, this.healthLocal + 22);
      this.engineTemp = Math.max(40, this.engineTemp - 28);
      mutateBankAndCash(cash - cost, bankBal, { health: this.healthLocal });
      this.audio.playPickup();
      this.pushNotification('Engine Oil Added!', `Keke cooled & condition ${Math.round(this.healthLocal)}%.`, 'positive');
      this.emitHud();
      return;
    }

    // POS Merchant (₦150 fee) & Bank ATM (₦50 fee) Withdrawals & Deposits
    const txMap: Record<string, { type: 'withdraw' | 'deposit'; amount: number; fee: number; channel: string }> = {
      pos_w_2000: { type: 'withdraw', amount: 2000, fee: 150, channel: 'POS' },
      pos_w_5000: { type: 'withdraw', amount: 5000, fee: 150, channel: 'POS' },
      pos_d_2000: { type: 'deposit', amount: 2000, fee: 150, channel: 'POS' },
      pos_d_5000: { type: 'deposit', amount: 5000, fee: 150, channel: 'POS' },
      atm_w_2000: { type: 'withdraw', amount: 2000, fee: 50, channel: 'ATM' },
      atm_w_5000: { type: 'withdraw', amount: 5000, fee: 50, channel: 'ATM' },
      atm_w_10000: { type: 'withdraw', amount: 10000, fee: 50, channel: 'ATM' },
      atm_d_2000: { type: 'deposit', amount: 2000, fee: 50, channel: 'ATM' },
      atm_d_5000: { type: 'deposit', amount: 5000, fee: 50, channel: 'ATM' },
    };
    const tx = txMap[actionId];
    if (tx) {
      if (tx.type === 'withdraw') {
        const debit = tx.amount + tx.fee;
        if (bankBal < debit) {
          this.pushNotification(
            'Insufficient Bank Funds',
            `Need ₦${debit.toLocaleString()} in bank (₦${bankBal.toLocaleString()} available).`,
            'warning',
          );
          return;
        }
        mutateBankAndCash(cash + tx.amount, bankBal - debit);
        this.audio.playCash();
        this.pushNotification(
          `${tx.channel} Withdrawal`,
          `+₦${tx.amount.toLocaleString()} cash · Fee ₦${tx.fee} · Bank ₦${(bankBal - debit).toLocaleString()}`,
          'positive',
        );
      } else {
        const debit = tx.amount + tx.fee;
        if (cash < debit) {
          this.pushNotification(
            'Insufficient Pocket Cash',
            `Need ₦${debit.toLocaleString()} cash to deposit (incl. ₦${tx.fee} fee).`,
            'warning',
          );
          return;
        }
        mutateBankAndCash(cash - debit, bankBal + tx.amount);
        this.audio.playCash();
        this.pushNotification(
          `${tx.channel} Deposit`,
          `Saved ₦${tx.amount.toLocaleString()} to Bank · Fee ₦${tx.fee}`,
          'positive',
        );
      }
      this.emitHud();
    }
  }

  public triggerRandomScenario(category?: LifeScenario['category']): void {
    if (this.pendingScenario) return;
    const categoryPool = category
      ? KANO_LIFE_SCENARIOS.filter((s) => s.category === category && s.id !== this.lastScenarioId)
      : [];
    const fallbackCategoryPool = category
      ? KANO_LIFE_SCENARIOS.filter((s) => s.category === category)
      : [];
    const pool =
      categoryPool.length > 0
        ? categoryPool
        : fallbackCategoryPool.length > 0
          ? fallbackCategoryPool
          : KANO_LIFE_SCENARIOS.filter((s) => s.id !== this.lastScenarioId);
    const chosen = pool[Math.floor(Math.random() * pool.length)] || KANO_LIFE_SCENARIOS[0];
    this.lastScenarioId = chosen.id;
    this.pendingScenario = chosen;
    const isCall =
      chosen.category === 'Family' ||
      /girlfriend|amarya|wife|mama|mother|home|call|phone|marriage|date|wedding/i.test(
        `${chosen.id} ${chosen.title} ${chosen.description}`,
      );
    this.speed *= isCall ? 0.25 : 0.6;
    if (isCall) this.audio.playPhoneRing();
    else this.audio.playPickup();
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

  public applyShiftStartModifiers(mods: {
    startingEnergy: number;
    patienceMultiplier: number;
    breakdownRisk: number;
    note?: string;
  }): void {
    this.energyLocal = Math.max(15, Math.min(100, mods.startingEnergy));
    if (mods.breakdownRisk > 0.12) {
      // Patchy repairs or missed maintenance start the shift with lower chain health
      this.partWear.chain = Math.max(35, Math.min(this.partWear.chain, 100 - Math.round(mods.breakdownRisk * 100)));
    }
    if (this.onboardJobs.length > 0 && mods.patienceMultiplier < 1) {
      this.onboardJobs.forEach((j) => {
        j.patience = Math.max(25, Math.round(j.patience * mods.patienceMultiplier));
      });
    }
    if (mods.note) {
      this.pushNotification('Shift Briefing', mods.note, mods.breakdownRisk > 0.15 ? 'warning' : 'info');
    }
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
    this.karotaFight = null;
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

  public startKarotaFight(): void {
    if (this.screen !== 'PLAYING' || this.arrestState || this.karotaFight) return;
    if (this.karotaFightCooldown > 0) {
      this.pushNotification('Ease Off!', 'KAROTA squad is watching — wait a moment first.', 'info');
      return;
    }
    // Step out of the Keke automatically so the driver physically confronts KAROTA face-to-face!
    if (!this.onFoot) {
      this.speed = 0;
      this.lateralVel = 0;
      this.toggleOnFoot();
    }
    const px = this.driverFootX;
    const pz = this.driverFootZ;
    let nearest: KarotaPostAgent | null = null;
    let bestD = 32;
    for (const kp of this.karotaPosts) {
      const d = Math.hypot(px - kp.x, pz - kp.z);
      if (d < bestD) {
        bestD = d;
        nearest = kp;
      }
    }
    // Turn driver toward nearest officer (or forward along street)
    if (nearest) {
      this.driverFootHeading = Math.atan2(nearest.x - px, nearest.z - pz);
    }
    this.speed = 0;
    this.lateralVel = 0;
    this.karotaFight = {
      officerName: nearest?.isMarketOfficer ? 'KAROTA Checkpoint Officer' : 'KAROTA Patrol Officer',
      driverGrip: 52,
      officerHp: 100,
      playerStamina: 100,
      cooldown: 0,
      swingTimer: 2.8,
      incomingSwing: false,
      dodgingTimer: 0,
      negotiateCost: 600,
      officerRef: nearest,
    };
    this.audio.playWhistle();
    this.pushNotification(
      'KAROTA Confrontation!',
      'Punch (P), Dodge incoming swings, Negotiate ₦600, or break away!',
      'warning',
    );
    this.emitHud();
  }

  public dodgeKarota(): void {
    if (!this.karotaFight || this.karotaFight.dodgingTimer > 0) return;
    const f = this.karotaFight;
    f.dodgingTimer = 0.65;
    f.playerStamina = Math.min(100, f.playerStamina + 16);
    if (f.incomingSwing) {
      f.incomingSwing = false;
      f.swingTimer = 3.1;
      f.driverGrip = Math.min(100, f.driverGrip + 16);
      this.pushNotification('Clean Dodge!', 'You slipped the officer’s lunge! +16 Grip & counter window.', 'positive');
    }
    this.emitHud();
  }

  public negotiateKarota(): void {
    const f = this.karotaFight;
    if (!f) return;
    const cost = f.negotiateCost;
    if (this.save.cash < cost) {
      this.pushNotification('Not Enough Cash', `Need ₦${cost.toLocaleString()} to settle on the spot.`, 'warning');
      return;
    }
    this.karotaFight = null;
    this.karotaFightCooldown = 22;
    this.callbacks.onSaveMutate((prev) => ({
      ...prev,
      cash: Math.max(0, prev.cash - cost),
      todayExpenses: { ...prev.todayExpenses, fines: prev.todayExpenses.fines + cost },
    }));
    this.audio.playCash();
    this.pushNotification('Settled Peacefully', `Paid ₦${cost.toLocaleString()} citation — no arrest.`, 'info');
    this.emitHud();
  }

  public escapeKarota(): void {
    const f = this.karotaFight;
    if (!f) return;
    if (f.officerHp > 55 && f.driverGrip < 65 && f.dodgingTimer <= 0) {
      this.pushNotification('Blocked!', 'Land punches or Dodge an officer swing first to break free.', 'warning');
      return;
    }
    this.karotaFight = null;
    this.karotaFightCooldown = 16;
    this.runScorePoints += 180;
    this.callbacks.onSaveMutate((prev) => ({ ...prev, scorePoints: prev.scorePoints + 180 }));
    this.pushNotification('Escaped!', 'You slipped clear — return to your Keke and roll out!', 'positive');
    this.emitHud();
  }

  public answerFamilyCall(choiceId: string): void {
    const call = this.incomingFamilyCall;
    if (!call) return;
    const choice = call.choices.find((c) => c.id === choiceId);
    this.incomingFamilyCall = null;
    this.familyCallTimer = 110;
    if (!choice) {
      this.emitHud();
      return;
    }
    if (choice.cashDelta && choice.cashDelta < 0 && this.save.cash < Math.abs(choice.cashDelta)) {
      this.pushNotification('Low Cash', 'Not enough cash right now — promised to send later.', 'warning');
      this.emitHud();
      return;
    }
    this.callbacks.onSaveMutate((prev) => ({
      ...prev,
      cash: Math.max(0, prev.cash + (choice.cashDelta ?? 0)),
      mood: Math.max(0, Math.min(100, (prev.mood ?? 70) + (choice.moodDelta ?? 0))),
      communityRespect: Math.max(0, Math.min(100, (prev.communityRespect ?? 50) + (choice.respectDelta ?? 0))),
      energy: Math.max(0, Math.min(100, (prev.energy ?? 80) + (choice.energyDelta ?? 0))),
      todayExpenses:
        choice.cashDelta && choice.cashDelta < 0
          ? { ...prev.todayExpenses, family: prev.todayExpenses.family + Math.abs(choice.cashDelta) }
          : prev.todayExpenses,
    }));
    this.energyLocal = Math.max(0, Math.min(100, this.energyLocal + (choice.energyDelta ?? 0)));
    this.audio.playCash();
    this.pushNotification(`${call.caller}`, choice.replyNote, 'positive');
    this.emitHud();
  }

  public dismissFamilyCall(): void {
    if (!this.incomingFamilyCall) return;
    this.incomingFamilyCall = null;
    this.familyCallTimer = 95;
    this.emitHud();
  }

  public punchKarota(): void {
    if (this.screen !== 'PLAYING' || this.arrestState) return;
    if (!this.karotaFight) {
      this.startKarotaFight();
      return;
    }
    const f = this.karotaFight;
    if (f.cooldown > 0 || f.playerStamina < 10) return;
    f.cooldown = 0.22;
    f.playerStamina = Math.max(0, f.playerStamina - 12);
    f.driverGrip = Math.min(100, f.driverGrip + 18);
    f.officerHp = Math.max(0, f.officerHp - 22);
    this.shakeTime = 0.14;
    this.shakeMag = 0.2;
    this.audio.playPunchImpact(f.officerHp <= 25);
    const originX = this.onFoot ? this.driverFootX : this.px;
    const originZ = this.onFoot ? this.driverFootZ : this.pz;
    const fx = f.officerRef ? f.officerRef.x : originX + Math.sin(this.driverFootHeading) * 1.4;
    const fz = f.officerRef ? f.officerRef.z : originZ + Math.cos(this.driverFootHeading) * 1.4;
    if (f.officerRef) {
      this.driverFootHeading = Math.atan2(fx - originX, fz - originZ);
    }
    this.emitImpactBurst(fx, 1.25, fz, 0.78, true);
    if (f.officerRef) {
      const dx = fx - originX;
      const dz = fz - originZ;
      const dist = Math.max(0.5, Math.hypot(dx, dz));
      f.officerRef.group.rotation.x = -0.38;
      f.officerRef.group.position.x += (dx / dist) * 0.22;
      f.officerRef.group.position.z += (dz / dist) * 0.22;
    }
    if (f.officerHp <= 0 || f.driverGrip >= 100) {
      this.karotaFight = null;
      this.karotaFightCooldown = 14;
      this.runScorePoints += 350;
      this.callbacks.onSaveMutate((prev) => ({
        ...prev,
        scorePoints: prev.scorePoints + 350,
        communityRespect: Math.min(100, prev.communityRespect + 5),
      }));
      this.audio.playCash();
      this.pushNotification('Broke Free!', 'You shrugged off KAROTA! +350 pts · +5 Respect — roll out!', 'positive');
    }
    this.emitHud();
  }

  private spawnRoadArtifacts(): void {
    if (this.roadArtifactsGroup) {
      this.scene.remove(this.roadArtifactsGroup);
      this.roadArtifacts = [];
    }
    const group = new THREE.Group();
    const kinds: Array<'SHIELD' | 'TURBO' | 'GEM' | 'FUEL' | 'ARMOR' | 'ARTIFACT'> = [
      'SHIELD',
      'TURBO',
      'GEM',
      'FUEL',
      'ARMOR',
      'ARTIFACT',
    ];
    // Hand-placed along safe Kano road corridors so every mode hits exciting pickups fast
    const spots: Array<[number, number]> = [
      [3.5, 42], [-3.5, 76], [3.5, 118], [-3.5, 162], [3.5, 210],
      [38, 3.5], [82, -3.5], [128, 3.5], [176, -3.5],
      [-38, -3.5], [-82, 3.5], [-128, -3.5], [-176, 3.5],
      [-3.5, -42], [3.5, -86], [-3.5, -132], [3.5, -178],
      [96, 62], [-96, 62], [96, -62], [-96, -62],
      [54, -96], [-54, 96], [148, 4],
    ];
    const sharedRingGeo = new THREE.TorusGeometry(0.95, 0.08, 8, 18);
    const sharedOctGeo = new THREE.OctahedronGeometry(0.56, 0);
    const sharedBoxGeo = new THREE.BoxGeometry(0.72, 0.86, 0.44);
    const sharedConeGeo = new THREE.ConeGeometry(0.45, 0.92, 6);
    const sharedCylGeo = new THREE.CylinderGeometry(0.42, 0.28, 0.78, 8);
    const ringMatMap: Record<string, THREE.MeshStandardMaterial> = {
      SHIELD: new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0284c7, emissiveIntensity: 0.75, metalness: 0.7, roughness: 0.2 }),
      TURBO: new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xe11d48, emissiveIntensity: 0.75, metalness: 0.55, roughness: 0.25 }),
      GEM: new THREE.MeshStandardMaterial({ color: 0x10b981, emissive: 0x059669, emissiveIntensity: 0.75, metalness: 0.4, roughness: 0.15 }),
      FUEL: new THREE.MeshStandardMaterial({ color: 0xf59e0b, emissive: 0xb45309, emissiveIntensity: 0.65, metalness: 0.35, roughness: 0.32 }),
      ARMOR: new THREE.MeshStandardMaterial({ color: 0x94a3b8, emissive: 0x2563eb, emissiveIntensity: 0.6, metalness: 0.82, roughness: 0.22 }),
      ARTIFACT: new THREE.MeshStandardMaterial({ color: 0xfacc15, emissive: 0xca8a04, emissiveIntensity: 0.85, metalness: 0.9, roughness: 0.14 }),
    };

    spots.forEach(([x, z], idx) => {
      const kind = kinds[idx % kinds.length];
      const mat = ringMatMap[kind];
      const item = new THREE.Group();
      const baseRing = new THREE.Mesh(sharedRingGeo, mat);
      baseRing.rotation.x = Math.PI / 2;
      baseRing.position.y = 0.08;
      item.add(baseRing);

      const coreGeo =
        kind === 'SHIELD'
          ? sharedOctGeo
          : kind === 'TURBO'
            ? sharedConeGeo
            : kind === 'GEM'
              ? sharedOctGeo
              : kind === 'FUEL'
                ? sharedBoxGeo
                : kind === 'ARMOR'
                  ? sharedBoxGeo
                  : sharedCylGeo;
      const core = new THREE.Mesh(coreGeo, mat);
      core.position.y = 1.05;
      if (kind === 'TURBO') core.rotation.z = Math.PI * 0.22;
      if (kind === 'ARMOR') core.scale.set(1.05, 1.05, 0.42);
      item.add(core);

      const cap = new THREE.Mesh(
        new THREE.TorusGeometry(0.55, 0.055, 6, 12),
        new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: 0xfbbf24, emissiveIntensity: 0.4, metalness: 0.8, roughness: 0.2 }),
      );
      cap.position.y = 1.05;
      item.add(cap);

      const groundY = this.getSurfaceElevation(x, z, 0, false);
      item.position.set(x, groundY, z);
      group.add(item);
      this.roadArtifacts.push({
        kind,
        x,
        z,
        baseY: groundY,
        phase: idx * 0.7,
        respawnTimer: 0,
        group: item,
      });
    });

    this.roadArtifactsGroup = group;
    this.scene.add(group);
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
    bc.height = 256;
    const bctx = bc.getContext('2d');
    if (bctx) {
      bctx.fillStyle = '#7c2d12';
      bctx.fillRect(0, 0, 1024, 256);
      bctx.fillStyle = '#facc15';
      bctx.fillRect(0, 0, 1024, 20);
      bctx.fillRect(0, 236, 1024, 20);
      bctx.fillStyle = '#ffffff';
      bctx.font = '900 66px system-ui, -apple-system, sans-serif';
      bctx.textAlign = 'center';
      bctx.textBaseline = 'middle';
      bctx.fillText('KASUWAR KURMI MARKET', 512, 98, 960);
      bctx.fillStyle = '#fde047';
      bctx.font = '800 38px system-ui, -apple-system, sans-serif';
      bctx.fillText('MARKET ROAD CHALLENGE · 1.5x FARES · MAX 5 PAX', 512, 178, 960);
    }
    const btex = new THREE.CanvasTexture(bc);
    btex.colorSpace = THREE.SRGBColorSpace;
    btex.wrapS = THREE.ClampToEdgeWrapping;
    btex.wrapT = THREE.ClampToEdgeWrapping;
    btex.generateMipmaps = true;
    btex.minFilter = THREE.LinearMipmapLinearFilter;
    btex.magFilter = THREE.LinearFilter;
    btex.anisotropy = Math.min(16, this.renderer.capabilities.getMaxAnisotropy());
    btex.needsUpdate = true;
    const bMat = new THREE.MeshBasicMaterial({ map: btex, side: THREE.DoubleSide, toneMapped: false, fog: false });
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
      this.tintCharacterClone(sc.group, sKey, i * 7 + 5);
      if (sc.animations.length > 0) {
        const idleClip =
          sc.animations.find((c) => /idle|standing|clap/i.test(c.name)) || sc.animations[0];
        const mixer = new THREE.AnimationMixer(sc.group);
        mixer.clipAction(idleClip).play();
        mixer.update(0.2 + (i % 6) * 0.18);
      }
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

  private resetDynamics(): void {
    this.speed = 0;
    this.prevSpeed = 0;
    this.steerAngle = 0;
    this.lateralVel = 0;
    this.yawVel = 0;
    this.visualSlipAngle = 0;
    this.driftCharge = 0;
    this.driftBoostTimer = 0;
    this.wasDrifting = false;
    this.suspBumpY = 0;
    this.suspVelY = 0;
    this.suspPitch = 0;
    this.suspPitchVel = 0;
    this.suspRoll = 0;
    this.suspRollVel = 0;
    this.camBankAngle = 0;
  }

  public setWeatherMode(mode: WeatherMode): void {
    this.weatherSystem.setMode(mode);
    this.callbacks.onSaveMutate((prev) => ({
      ...prev,
      settings: { ...prev.settings, weatherMode: mode },
    }));
    this.emitHud();
  }

  public cycleWeather(): WeatherMode {
    const order: WeatherMode[] = ['AUTO', 'CLEAR', 'HARMATTAN', 'RAIN', 'STORM'];
    const cur = this.save.settings.weatherMode || 'AUTO';
    const next = order[(order.indexOf(cur) + 1) % order.length];
    this.setWeatherMode(next);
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

      // Replace boxy procedural bicycle/rider with authentic real .glb motorcycle & scooter riders!
      const isScooterSlot = i === 2 || i === 7 || i === 12 || i === 17 || i === 24 || i === 31;
      if (isScooterSlot) {
        const riderKey = (['riding-motorcycle', 'vespa-rider', 'vespa-riders', 'okada'] as const)[i % 4];
        const glbRider = this.assets.clone(riderKey) || this.assets.clone('okada');
        if (glbRider) {
          const usedRiderKey = this.assets.has(riderKey) ? riderKey : 'okada';
          // Raw okada.glb has no baked rider — always mount a real or fallback seated rider!
          if (usedRiderKey === 'okada') {
            const rider =
              this.createRealSeatedDriver(0.9, riderShirts[i % riderShirts.length], 0x1f2937) ||
              buildOkadaRider(riderShirts[i % riderShirts.length], 0x1f2937, riderShirts[(i + 2) % riderShirts.length]);
            rider.position.set(0, this.assets.has('man-suit') ? 0.28 : 0.06, -0.14);
            glbRider.group.add(rider);
          }
          this.scene.add(glbRider.group);
          const riderAgent: TrafficAgent = {
            mesh: glbRider.group,
            axis,
            dir,
            laneCoord: roadC + (axis === 'z' ? (dir === 1 ? -4.8 : 4.8) : (dir === 1 ? 4.8 : -4.8)),
            pos,
            baseSpeed: 7.4 + Math.random() * 2.2,
            speed: 7.2,
            halfLen: 1.15,
            halfWidth: 0.52,
            hasRider: true,
          };
          this.positionTraffic(riderAgent, true);
          this.traffic.push(riderAgent);
          continue;
        }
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
        this.positionTraffic(tankAgent, true);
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

        // Always guarantee seated riders on open bikes & traffic Kekes (with clean fallback if GLB driver is still streaming)
        const paxShirt = riderShirts[(i + 2) % riderShirts.length];
        const isBareBike =
          usedKey === 'okada' ||
          usedKey === 'classic-motorcycle' ||
          usedKey === 'honda-motorcycle' ||
          usedKey === 'motorcycle-low-poly';
        if (isBareBike) {
          const rider =
            this.createRealSeatedDriver(0.9, shirt, pants) ||
            buildOkadaRider(shirt, pants, paxShirt);
          rider.position.set(0, this.assets.has('man-suit') ? 0.28 : 0.06, -0.14);
          mesh.add(rider);
          mountedRider = true;
        } else if (usedKey.startsWith('keke')) {
          const driver =
            this.createRealSeatedDriver(0.84, shirt, pants) ||
            buildOkadaRider(shirt, pants, shirt);
          driver.position.set(0, this.assets.has('man-suit') ? 0.24 : 0.08, 0.32);
          mesh.add(driver);
          mountedRider = true;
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
      this.positionTraffic(agent, true);
      this.traffic.push(agent);
    }
  }

  private positionTraffic(t: TrafficAgent, snapPitch = false): void {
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
      // Sample wheelbase points across the exact smoothstep ramp (max slope ~0.249 rad) so wheels stay flush!
      const span = Math.min(3.4, Math.max(1.0, t.halfLen * 0.78));
      const frontZ = tz + span * t.dir;
      const backZ = tz - span * t.dir;
      const frontY = this.getSurfaceElevation(tx, frontZ, 0.02, true);
      const backY = this.getSurfaceElevation(tx, backZ, 0.02, true);
      const rawPitch = -Math.atan2(frontY - backY, span * 2);
      targetPitch = THREE.MathUtils.clamp(rawPitch, -0.28, 0.28);
      ty = Math.max(ty, (frontY + backY) * 0.5) + 0.015;
    }
    t.mesh.rotation.order = 'YXZ';
    t.mesh.position.set(tx, ty, tz);
    // Snap pitch on initial spawn/recycle so vehicles never hover or tilt awkwardly on frame 1
    const smoothPitch = onBridge
      ? snapPitch
        ? targetPitch
        : THREE.MathUtils.lerp(t.mesh.rotation.x, targetPitch, 0.45)
      : 0;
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
   * Cycles evenly across all 5 distinct natural-pose GLB silhouettes on disk
   * (man-suit, keke-female, hausa-flagging, hijab-woman/hijab-woman-2, muslim-girl).
   * Static T-pose arms are relaxed downward on load in assets.ts.
   */
  private pickDistinctCivilianKey(seed: number, allowAltHijab = true): string | null {
    const distinctSlots = [
      'hausa-man', 'lady-hijab', 'man-casual', 'female', 'bald-man',
      'full-hijab', 'man-long-sleeves', 'hijab-a', 'hijab-b', 'hijab-c',
      'mama-trader', 'woman-crossed', 'pedestrian',
      'man-suit', 'keke-female', 'hausa-flagging', 'hijab-woman', 'muslim-girl',
      'workers', 'child-seller',
    ] as const;
    const base = Math.abs(seed);
    for (let off = 0; off < distinctSlots.length; off++) {
      let key: string = distinctSlots[(base + off) % distinctSlots.length];
      if (key === 'hijab-woman' && allowAltHijab && Math.floor(base / 5) % 2 === 1 && this.assets.has('hijab-woman-2')) {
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
        } else if (glbKey === 'hijab-woman' || glbKey === 'hijab-woman-2' || glbKey === 'muslim-girl') {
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
    // 1. Use REAL .glb KAROTA Officer models (karota-officer.glb / karota-lifestyle.glb / police-man.glb)
    // with a small floating STOP/GO baton badge instead of boxy procedural dolls!
    const spawnKarotaUnit = (x: number, z: number, rotY: number, axis: 'ns' | 'ew', phase: number, isMarketOfficer: boolean) => {
      const glbKey = isMarketOfficer
        ? 'karota-lifestyle'
        : phase % 2 > 0.8
          ? 'karota-officer-khaki'
          : 'karota-officer';
      const cloned =
        this.assets.clone(glbKey) ||
        this.assets.clone('karota-officer-khaki') ||
        this.assets.clone('karota-officer') ||
        this.assets.clone('karota-lifestyle') ||
        this.assets.clone('police-man');
      const rig = buildKarotaOfficer();
      if (cloned) {
        const holder = new THREE.Group();
        cloned.group.traverse((obj) => {
          if ((obj as THREE.Mesh).isMesh) (obj as THREE.Mesh).castShadow = false;
        });
        holder.add(cloned.group);
        // Subtle crisp KAROTA chest/paddle indicator above officer shoulder
        const paddleMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
        const paddle = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.05, 10), paddleMat);
        paddle.rotation.x = Math.PI / 2;
        paddle.position.set(0.45, 1.48, 0.25);
        holder.add(paddle);
        holder.position.set(x, 0.04, z);
        holder.rotation.y = rotY;
        this.scene.add(holder);
        this.karotaPosts.push({ x, z, axis, group: holder, rig: { ...rig, group: holder, paddleMat }, paddleMat, phase, isMarketOfficer });
        return;
      }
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

      // Market ticket collector standing beside booth (static natural GLB — never un-animated man-suit!)
      const colGlb = this.assets.clone('hausa-flagging') || this.assets.clone('keke-female');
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

    // 4. NO PARKING sign wrong-parking enforcement (fair 10s countdown + EXEMPTIONS for real traffic & life situations!)
    const waitingAtTrafficLight =
      Boolean(this.trafficSignalHud) &&
      this.trafficSignalHud!.color !== 'GREEN' &&
      this.trafficSignalHud!.distanceM <= 24;
    const fwdX = Math.sin(this.heading);
    const fwdZ = Math.cos(this.heading);
    const blockedByTrafficAhead = this.traffic.some((t) => {
      if (!t.mesh.visible) return false;
      const dx = t.mesh.position.x - this.px;
      const dz = t.mesh.position.z - this.pz;
      const along = dx * fwdX + dz * fwdZ;
      const lateral = Math.abs(dx * fwdZ - dz * fwdX);
      return along > 0.5 && along < 11.5 && lateral < 3.4 && t.speed < 2.2;
    });
    const nearPassengerStop =
      this.waitingPickups.some((w) => Math.hypot(w.job.originX - this.px, w.job.originZ - this.pz) < 10.5) ||
      this.onboardJobs.some((j) => Math.hypot(j.destX - this.px, j.destZ - this.pz) < 10.5);
    const nearLegalBay =
      KANO_LIFE_PLACES.some((lp) => Math.hypot(this.px - lp.x, this.pz - lp.z) <= lp.radius + 4) ||
      KANO_CURB_BAYS.some((cb) => Math.hypot(this.px - cb.x, this.pz - cb.z) <= cb.radius) ||
      this.onboardJobs.some((j) => Math.hypot(this.px - j.destX, this.pz - j.destZ) <= 11);
    const ticketExempt =
      waitingAtTrafficLight ||
      blockedByTrafficAhead ||
      nearPassengerStop ||
      nearLegalBay ||
      this.onFoot ||
      Boolean(this.activeStreetStop) ||
      Boolean(this.karotaFight) ||
      Boolean(this.arrestState);

    let matchedZone: (typeof NO_PARKING_ZONES)[number] | null = null;
    for (const np of NO_PARKING_ZONES) {
      if (Math.hypot(this.px - np.x, this.pz - np.z) <= np.radius) {
        matchedZone = np;
        break;
      }
    }

    if (matchedZone && Math.abs(this.speed) < 0.9 && this.noParkingCooldown <= 0 && !ticketExempt) {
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

    // Place real goat.glb models strictly OFF asphalt road corridors (sandy pastures & compound yards)
    const pastureAnchors: Array<[number, number]> = [
      [-24, 30], [26, 36], [-26, 48], [28, 56],
      [-232, 114], [-248, 128], [-220, 138], [-264, 114], [-240, 146], [-210, 118],
      [-28, 58], [30, 88], [-32, 122], [32, 156],
      [-118, -56], [-132, -72], [118, -54], [134, -74],
    ];

    const goatCount = Math.min(count, 10);
    for (let i = 0; i < goatCount; i++) {
      const [ax, az] = pastureAnchors[i % pastureAnchors.length];
      let x = ax + (Math.random() - 0.5) * 6;
      let z = az + (Math.random() - 0.5) * 6;
      // Push clear of every asphalt road centerline
      for (const rc of ROAD_CENTERS) {
        if (Math.abs(x - rc) < 11.5) x = rc + (x >= rc ? 13 : -13);
        if (Math.abs(z - rc) < 11.5) z = rc + (z >= rc ? 13 : -13);
      }
      addGlbAnimal('goat', x, z, 0.72 + Math.random() * 0.18);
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

      // Attach seated rider on ALL open motorcycles & traffic kekes (guaranteed fallback so zero vehicles run riderless!)
      if (!t.hasRider && t.currentKey) {
        const shirt = t.shirtHex ?? 0x1d4ed8;
        const pants = t.pantsHex ?? 0x1f2937;
        const isBareBike =
          t.currentKey === 'okada' ||
          t.currentKey === 'classic-motorcycle' ||
          t.currentKey === 'honda-motorcycle' ||
          t.currentKey === 'motorcycle-low-poly';
        if (isBareBike) {
          const rider =
            this.createRealSeatedDriver(0.9, shirt, pants) ||
            buildOkadaRider(shirt, pants, 0xf59e0b);
          rider.position.set(0, this.assets.has('man-suit') ? 0.28 : 0.06, -0.14);
          t.mesh.add(rider);
          t.hasRider = true;
        } else if (t.currentKey.startsWith('keke')) {
          const driver =
            this.createRealSeatedDriver(0.84, shirt, pants) ||
            buildOkadaRider(shirt, pants, shirt);
          driver.position.set(0, this.assets.has('man-suit') ? 0.24 : 0.08, 0.32);
          t.mesh.add(driver);
          t.hasRider = true;
        }
      }
    }

    // Rebalance ALL crowds (including Stage 1 GLB pedestrians!) whenever new distinct character GLBs arrive
    const availSig = ['man-suit', 'keke-female', 'hausa-flagging', 'hijab-woman', 'hijab-woman-2', 'muslim-girl']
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

    // Guarantee waving starter passengers along the outer sidewalk curbs beside diverse Kano destinations
    const starterOrigins =
      Math.hypot(this.px, this.pz - 12) < 40 && this.waitingPickups.length < 6
        ? [
            { x: -20.6, z: 30, label: 'Kofar Nassarawa' },
            { x: 20.6, z: 38, label: 'Kasuwar Kurmi' },
            { x: -20.6, z: 50, label: 'Sabon Gari Market' },
            { x: 20.6, z: 74, label: 'Kantin Kwari Market' },
            { x: -7.4, z: 8, label: 'Gidan Rumfa' },
            { x: 7.4, z: -12, label: 'Dawanau Market' },
          ]
        : [];
    let starterIdx = 0;

    const nearbySorted = [...points].sort(
      (a, b) => Math.hypot(a.x - this.px, a.z - this.pz) - Math.hypot(b.x - this.px, b.z - this.pz),
    );
    const nearPool = nearbySorted.slice(0, Math.min(36, nearbySorted.length));
    const marketPoints = KANO_TOP_MARKETS.map((m) => ({ x: m.x + 12, z: m.z + 12, label: m.name }));

    while (this.waitingPickups.length < targetCount && guard < 140) {
      guard++;
      const wantStarter = starterIdx < starterOrigins.length;
      const wantNear = this.waitingPickups.length < 10;
      const pool =
        this.activeModeId === 'MARKET_ROAD_CHALLENGE' && guard % 2 === 0
          ? marketPoints
          : wantNear
            ? nearPool
            : points;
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

      const destPool =
        this.activeModeId === 'MARKET_ROAD_CHALLENGE' && Math.random() < 0.7
          ? marketPoints
          : points;
      let dest = destPool[Math.floor(Math.random() * destPool.length)];
      let dist = Math.hypot(dest.x - origin.x, dest.z - origin.z);
      let tries = 0;
      while ((dist < 70 || dist > 290) && tries < 24) {
        dest = destPool[Math.floor(Math.random() * destPool.length)];
        dist = Math.hypot(dest.x - origin.x, dest.z - origin.z);
        tries++;
      }
      // Guarantee rich variety across ALL 60 Kano routes & 10 top markets in spoken & displayed names
      const destLabel =
        this.activeModeId === 'MARKET_ROAD_CHALLENGE'
          ? KANO_TOP_MARKETS[(this.nextJobId + guard) % KANO_TOP_MARKETS.length].name
          : KANO_ROUTES[(this.nextJobId + guard * 3) % KANO_ROUTES.length].name;
      dest = { ...dest, label: destLabel };

      const isDropCharter = Math.random() < 0.28;
      const baseFare = Math.round(((350 + dist * 4.5) * (isDropCharter ? 2.05 : 1.0)) / 50) * 50;
      const timeLimit = Math.round((30 + dist * 0.34) * (isDropCharter ? 0.82 : 1.0));

      const paxName = PASSENGER_NAMES[Math.floor(Math.random() * PASSENGER_NAMES.length)];
      const marker = this.createBeacon(isDropCharter ? 0xec4899 : 0xf59e0b, 3.8, 28);
      const sign = this.createRoadSignSprite(
        `PICKUP · ${isDropCharter ? 'DROP' : 'ALONG'} · ₦${baseFare}`,
        `TO: ${dest.label}`,
        isDropCharter ? `${paxName} · Charter` : `${paxName} · Shared`,
        isDropCharter ? '#ec4899' : '#f59e0b',
      );
      const psm = sign.material as THREE.SpriteMaterial;
      psm.depthTest = true;
      psm.toneMapped = false;
      sign.renderOrder = 6;
      sign.scale.set(4.0, 1.0, 1);
      sign.position.set(0, 4.4, 0);
      sign.userData.isPickupTooltip = true;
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
          const idleClip = cloned.animations.find((c) => /idle|stand/i.test(c.name));
          if (idleClip) {
            mixer = new THREE.AnimationMixer(pGroup);
            mixer.clipAction(idleClip).play();
            mixer.update(0.08 + (guard % 5) * 0.14);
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
          shirtColor: isDropCharter ? 0xec4899 : 0xe11d48,
          tripType: isDropCharter ? 'DROP' : 'ALONG',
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

  private emitImpactBurst(x: number, y: number, z: number, intensity = 0.8, showBadge = true): void {
    const sparkCount = Math.max(3, Math.min(8, Math.round(intensity * 7)));
    let spawned = 0;
    for (const p of this.sparkPool) {
      if (p.life <= 0) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 2.6 + Math.random() * 5.2 * Math.max(0.5, intensity);
        p.mesh.position.set(x, y, z);
        p.vel.set(Math.cos(ang) * spd, 2.2 + Math.random() * 3.8, Math.sin(ang) * spd);
        p.life = 0.28 + Math.random() * 0.2;
        p.maxLife = p.life;
        p.mesh.scale.setScalar(0.9 + Math.random() * 0.7);
        p.mesh.visible = true;
        spawned++;
        if (spawned >= sparkCount) break;
      }
    }
    this.emitDust(x, Math.max(0.35, y - 0.2), z, Math.max(2, Math.round(intensity * 5)));
    if (showBadge) {
      for (const cs of this.crashSprites) {
        if (cs.life <= 0) {
          cs.sprite.position.set(x, y + 1.15, z);
          cs.sprite.scale.setScalar(1.3 + intensity * 0.9);
          (cs.sprite.material as THREE.SpriteMaterial).opacity = 1;
          cs.life = 0.42;
          cs.maxLife = 0.42;
          cs.vy = 2.4;
          cs.sprite.visible = true;
          break;
        }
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

    // Advance dynamic Harmattan dust haze & tropical rain / storm system
    this.weatherSystem.update(
      dt,
      elapsed,
      this.px,
      this.pz,
      this.camera.position.x,
      this.camera.position.z,
      this.speed,
      elev,
      this.screen === 'PLAYING',
      this.save.settings.accessibility.reducedMotion,
    );
    const ws = this.weatherSystem.state;
    if (ws.thunderQueued > 0) {
      this.audio.playThunder(ws.thunderQueued);
    }
    this.audio.updateWeatherAudio(ws.rain, ws.dust, ws.storm, dt, elapsed);

    _sunDir.set(cosA * 0.85, Math.max(-0.2, elev), 0.42).normalize();
    this.sky.mesh.position.set(this.px, 0, this.pz);
    this.sky.update(_sunDir, elev, elapsed, {
      dust: ws.dust,
      rain: ws.rain,
      storm: ws.storm,
      lightningFlash: ws.lightningFlash,
    });

    // Texel-snap shadow frustum target so shadows never shimmer and only re-rasterize on meaningful movement/sun shift
    const shadowRes = Math.max(256, this.sunLight.shadow.mapSize.x || 1024);
    const texelSize = (46 * 2) / shadowRes;
    const snapX = Math.round(this.px / texelSize) * texelSize;
    const snapZ = Math.round(this.pz / texelSize) * texelSize;
    this.sunLight.position.set(snapX + cosA * 85, Math.max(14, elev * 95), snapZ + 46);
    this.sunLight.target.position.set(snapX, 0, snapZ);

    this.shadowTick++;
    const moveThreshold = this.isMobileDevice ? 4.2 : 1.1;
    const dxSh = snapX - this.shadowLastX;
    const dzSh = snapZ - this.shadowLastZ;
    const movedForShadow = dxSh * dxSh + dzSh * dzSh >= moveThreshold * moveThreshold;
    const sunMoved = Math.abs(angle - this.shadowLastAngle) >= 0.015;
    const periodic = this.isMobileDevice ? this.shadowTick % 24 === 0 : this.shadowTick % 5 === 0;
    const allowPeriodic = !(this.isMobileDevice && this.fpsValue > 0 && this.fpsValue < 26);
    if (this.renderer.shadowMap.enabled && (movedForShadow || sunMoved || (allowPeriodic && Math.abs(this.speed) > 0.4 && periodic))) {
      this.renderer.shadowMap.needsUpdate = true;
      this.shadowLastX = snapX;
      this.shadowLastZ = snapZ;
      this.shadowLastAngle = angle;
    }

    const dayFactor = THREE.MathUtils.clamp((elev + 0.04) / 0.42, 0, 1);

    if (elev > 0.35) {
      _colA.set(0x6cb4f5);
      _colB.set(0xead9be).lerp(_colA, Math.min(1, (elev - 0.35) / 0.45) * 0.68);
      this.sunLight.color.set(0xfff5e4);
      this.sunLight.intensity = 2.85 + (elev - 0.35) * 0.4;
      this.hemiLight.color.set(0xb8dcfb);
      this.hemiLight.groundColor.set(0x8a5e3c);
      this.hemiLight.intensity = 0.72;
      this.rimLight.intensity = 0.58;
      this.scene.environmentIntensity = 0.78;
      this.renderer.toneMappingExposure = 1.04;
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

    // Apply Harmattan warm haze & overcast tropical rain/storm lighting shifts (lighter so city stays crisp)
    if (ws.dust > 0.01) {
      _colA.set(dayFactor > 0.25 ? 0xe0bd8a : 0x453526);
      _colB.lerp(_colA, ws.dust * 0.52);
      this.sunLight.color.lerp(_colA.set(0xffd299), ws.dust * 0.38);
      this.sunLight.intensity *= 1 - ws.dust * 0.22;
      this.hemiLight.color.lerp(_colA.set(0xe8c79b), ws.dust * 0.38);
      this.hemiLight.groundColor.lerp(_colA.set(0xb57b46), ws.dust * 0.35);
    }
    if (ws.rain > 0.01) {
      _colA.set(dayFactor > 0.25 ? 0x6f8196 : 0x101928);
      _colB.lerp(_colA, Math.min(1, ws.rain * 0.72));
      this.sunLight.color.lerp(_colA.set(0xbfd3ea), ws.rain * 0.55);
      this.sunLight.intensity *= 1 - ws.rain * 0.44;
      this.hemiLight.color.lerp(_colA.set(0x7c93ad), ws.rain * 0.48);
      this.hemiLight.intensity += ws.rain * 0.16;
      this.scene.environmentIntensity += ws.rain * 0.14;
    }
    if (ws.storm > 0.01) {
      _colA.set(dayFactor > 0.25 ? 0x465263 : 0x090f1a);
      _colB.lerp(_colA, ws.storm * 0.58);
      this.sunLight.intensity *= 1 - ws.storm * 0.26;
    }
    if (ws.lightningFlash > 0.02) {
      const f = ws.lightningFlash;
      _colB.lerp(_colA.set(0xdbeafe), f * 0.55);
      this.hemiLight.intensity += f * 2.1;
      this.sunLight.intensity += f * 2.4;
      this.renderer.toneMappingExposure += f * 0.28;
    }

    // Dynamic exponential fog density (crisp visibility on mobile while keeping atmospheric depth)
    const targetFogDensity =
      this.baseFogDensity +
      ws.dust * 0.002 +
      ws.rain * 0.0015 +
      ws.storm * 0.0014;
    this.fog.density = targetFogDensity;

    (this.scene.background as THREE.Color).copy(_colB);
    this.fog.color.copy(_colB);

    // Subtle glossy wet asphalt reflection as roads get soaked during rain
    const isNight = elev < 0.08;
    const wet = ws.wetness;
    if (this.world) {
      const targetRough = THREE.MathUtils.lerp(0.88, 0.22, wet);
      const targetMetal = THREE.MathUtils.lerp(0.04, 0.26, wet);
      const darkTint = THREE.MathUtils.lerp(1.0, 0.62, wet);
      this.world.roadMat.roughness = targetRough;
      this.world.roadMat.metalness = targetMetal;
      this.world.roadMat.color.setRGB(darkTint, darkTint, darkTint * (1 + wet * 0.05));
      this.world.roadMatH.roughness = targetRough;
      this.world.roadMatH.metalness = targetMetal;
      this.world.roadMatH.color.setRGB(darkTint, darkTint, darkTint * (1 + wet * 0.05));
      this.world.padMat.roughness = Math.max(0.2, targetRough - 0.02);
      this.world.padMat.metalness = targetMetal;
      this.world.padMat.color.setRGB(0.84 * darkTint, 0.83 * darkTint, 0.82 * darkTint * (1 + wet * 0.06));

      const lowVis = isNight || ws.storm > 0.35 || ws.dust > 0.62 || ws.rain > 0.55;
      this.world.lampBulbMat.emissiveIntensity = isNight ? 4.2 : lowVis ? 2.9 : elev < 0.25 ? 1.2 : 0.14;
      this.world.lampGlowMat.opacity = isNight ? 0.52 : lowVis ? 0.38 : elev < 0.25 ? 0.2 : 0.0;
    }
    const headlightsOn = isNight || ws.storm > 0.3 || ws.dust > 0.58 || ws.rain > 0.45;
    if (this.keke?.headlightMat) {
      this.keke.headlightMat.emissiveIntensity = isNight ? 3.4 : headlightsOn ? 2.4 : 0.55;
    }
    if (this.keke?.headlightSpot) {
      this.keke.headlightSpot.intensity = isNight ? 55 : headlightsOn ? 32 : 0;
    }
    if (this.envDustPoints) {
      (this.envDustPoints.material as THREE.PointsMaterial).opacity =
        0.38 * (1 - ws.rain * 0.85) + ws.dust * 0.32;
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
    let base = 1.0;
    if ((hoursFloat >= 7 && hoursFloat <= 9.5) || (hoursFloat >= 17 && hoursFloat <= 19.5)) {
      base = 1.4;
    }
    return Number((base + this.weatherSystem.getSurgeBonus()).toFixed(2));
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
    const isSpeedFast = mode.id === 'SPEED_FAST';
    const turboMult = this.turboTimer > 0 ? 1.38 : 1.0;
    const grip = this.weatherSystem.getGripFactor();
    const maxSpeed = spec.maxSpeed * 0.84 * (isSpeedFast ? 1.24 : 1.0) * turboMult * pt.maxSpeedMultiplier * (1 + up.engine * 0.08) * tiredFactor * damageFactor * (0.9 + loadFactor * 0.1);
    const accelPower = spec.accel * 0.78 * (isSpeedFast ? 1.22 : 1.0) * (this.turboTimer > 0 ? 1.32 : 1.0) * pt.accelMultiplier * (1 + up.engine * 0.1) * loadFactor * (0.92 + grip * 0.08);
    const brakingPower = spec.braking * 1.25 * (1 + up.tires * 0.08) * (0.76 + grip * 0.24);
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

    // 1. Start-of-game walk-up & enter Keke cinematic (tap Gas/Steer anytime to hop straight in)
    if (this.driverIntroActive) {
      if (throttle > 0.25 || brake > 0.25 || Math.abs(steerIn) > 0.35) {
        this.endDriverWalkInIntro();
      } else {
        this.driverIntroTimer += dt;
        const dur = 2.15;
        const t = Math.min(1, this.driverIntroTimer / dur);
        const rightX = Math.cos(this.heading);
        const rightZ = -Math.sin(this.heading);
        const targetX = this.px + rightX * 0.95;
        const targetZ = this.pz + rightZ * 0.95;
        this.driverFootX = THREE.MathUtils.lerp(this.driverIntroStartX, targetX, t);
        this.driverFootZ = THREE.MathUtils.lerp(this.driverIntroStartZ, targetZ, t);
        this.driverFootHeading = Math.atan2(targetX - this.driverIntroStartX, targetZ - this.driverIntroStartZ);
        this.driverWalkPhase += dt * 9.5;
        const bob = Math.abs(Math.sin(this.driverWalkPhase)) * 0.085;
        const mesh = this.ensureDriverOnFootMesh();
        if (mesh) {
          mesh.visible = true;
          mesh.position.set(this.driverFootX, this.py + bob, this.driverFootZ);
          mesh.rotation.y = this.driverFootHeading;
          mesh.rotation.z = Math.sin(this.driverWalkPhase) * 0.04;
        }
        if (t >= 1) {
          this.endDriverWalkInIntro();
          this.audio.playPickup();
          this.pushNotification('Engine Ready!', 'Welcome to Kano Run — pick up riders or press F to step out.', 'positive');
        }
        return;
      }
    }

    // 2. GTA-style On-Foot Free Exploration mode (Mosque, Church, Shops, NPC Opinion Debates!)
    if (this.onFoot) {
      const fwdMove = throttle - brake;
      const moveSpeed = drift ? 8.8 : 5.9;
      if (Math.abs(steerIn) > 0.04) {
        this.driverFootHeading += steerIn * 3.25 * dt;
      }
      if (Math.abs(fwdMove) > 0.05) {
        const fx = Math.sin(this.driverFootHeading);
        const fz = Math.cos(this.driverFootHeading);
        let nx = this.driverFootX + fx * fwdMove * moveSpeed * dt;
        let nz = this.driverFootZ + fz * fwdMove * moveSpeed * dt;
        for (const box of this.world.colliders) {
          const push = resolveCircleColliderPush(nx, nz, this.py, 0.55, box);
          if (push) {
            nx = push.x;
            nz = push.z;
          }
        }
        // Solid on-foot collision with traffic vehicles, waiting passengers, and pedestrians
        for (const t of this.traffic) {
          if (!t.mesh.visible || Math.abs(t.mesh.position.y - this.py) > 1.5) continue;
          const hx = (t.axis === 'z' ? t.halfWidth : t.halfLen) + 0.55;
          const hz = (t.axis === 'z' ? t.halfLen : t.halfWidth) + 0.55;
          const dx = nx - t.mesh.position.x;
          const dz = nz - t.mesh.position.z;
          const ox = hx - Math.abs(dx);
          const oz = hz - Math.abs(dz);
          if (ox > 0 && oz > 0) {
            if (ox < oz) nx += (dx >= 0 ? 1 : -1) * ox;
            else nz += (dz >= 0 ? 1 : -1) * oz;
            if (t.speed > 2.5 && this.pedHitCooldown <= 0) {
              this.pedHitCooldown = 0.9;
              this.shakeTime = 0.22;
              this.shakeMag = 0.24;
              this.audio.playCollision(0.55);
              this.emitImpactBurst(nx, 0.9, nz, 0.6, true);
              this.pushNotification('Watch Traffic!', 'Steer clear of moving vehicles on foot.', 'warning');
            }
          }
        }
        for (const w of this.waitingPickups) {
          const dx = nx - w.job.originX;
          const dz = nz - w.job.originZ;
          const d = Math.hypot(dx, dz);
          if (d < 0.95 && d > 0.001) {
            nx = w.job.originX + (dx / d) * 0.95;
            nz = w.job.originZ + (dz / d) * 0.95;
          }
        }
        this.driverFootX = THREE.MathUtils.clamp(nx, -385, 385);
        this.driverFootZ = THREE.MathUtils.clamp(nz, -385, 385);
        this.driverWalkPhase += dt * (drift ? 12.5 : 8.5);
      }
      const mesh = this.ensureDriverOnFootMesh();
      if (mesh) {
        const isMoving = Math.abs(fwdMove) > 0.05;
        const bob = isMoving ? Math.abs(Math.sin(this.driverWalkPhase)) * 0.085 : 0;
        const gY = this.getSurfaceElevation(this.driverFootX, this.driverFootZ, 0.16, false);
        mesh.visible = true;
        mesh.position.set(this.driverFootX, gY + bob, this.driverFootZ);
        mesh.rotation.y = this.driverFootHeading;
        mesh.rotation.x = isMoving ? 0.07 * Math.sign(fwdMove) : 0;
        mesh.rotation.z = isMoving ? Math.sin(this.driverWalkPhase) * 0.05 : 0;
        if (this.driverOnFootMixer) {
          this.driverOnFootMixer.update(dt * (isMoving ? (drift ? 1.55 : 1.15) : 0));
        }
      }
      const kb = this.ensureParkedKekeBeacon();
      kb.position.set(this.px, this.py, this.pz);
      kb.rotation.y += dt * 1.9;
      const kekeDist = Math.hypot(this.driverFootX - this.px, this.driverFootZ - this.pz);
      const beaconScale = THREE.MathUtils.clamp(1 + Math.max(0, kekeDist - 12) * 0.018, 1, 2.2);
      kb.scale.set(beaconScale, 1, beaconScale);
      kb.visible = true;
      this.updateLifeProximity(this.driverFootX, this.driverFootZ);
      return;
    }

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

    // Keke NAPEP Race countdown hold & live checkpoint gate progression
    if (this.raceCountdown > 0) {
      const prevSec = Math.ceil(this.raceCountdown);
      this.raceCountdown = Math.max(0, this.raceCountdown - dt);
      if (Math.ceil(this.raceCountdown) < prevSec && this.raceCountdown > 0) {
        this.audio.playReverseBeep();
      } else if (this.raceCountdown <= 0) {
        this.audio.playHorn();
        this.pushNotification('GO! Race Started!', 'Pass all 3 rival Kekes across the 10 Kano gates.', 'positive');
      }
      this.speed = 0;
      this.lateralVel = 0;
      return;
    }

    if ((mode.id === 'KEKE_RACE' || mode.id === 'SPEED_FAST') && this.raceCheckpoints.length > 0) {
      if (mode.id === 'KEKE_RACE') this.raceElapsedSec += dt;
      const lvl = this.activeChallengeLevel;
      const gateGoal = mode.id === 'KEKE_RACE' ? (lvl?.gateGoal ?? 10) : 10;
      const cp = this.raceCheckpoints[this.raceCheckpointIndex % this.raceCheckpoints.length];
      const gateDist = Math.hypot(this.px - cp.x, this.pz - cp.z);
      this.nextRaceGateDist = Math.round(gateDist);
      if (this.raceGateGroup.children[3]) {
        this.raceGateGroup.children[3].scale.setScalar(1 + Math.sin(performance.now() * 0.008) * 0.03);
      }
      if (gateDist < 7.8) {
        this.raceCheckpointsHit += 1;
        this.raceCheckpointIndex = (this.raceCheckpointIndex + 1) % this.raceCheckpoints.length;
        const speedBonus = mode.id === 'SPEED_FAST' && Math.abs(this.speed) > 15 ? 250 : 0;
        const finishingRace = mode.id === 'KEKE_RACE' && this.raceCheckpointsHit >= gateGoal;
        const podiumBonus = finishingRace
          ? this.racePosition === 1
            ? (lvl?.payoutFirst ?? 2500)
            : this.racePosition === 2
              ? (lvl?.payoutSecond ?? 1400)
              : (lvl?.payoutFinish ?? 700)
          : 0;
        const pts = 500 + this.raceCheckpointsHit * 75 + speedBonus + podiumBonus;
        const payout = (mode.id === 'SPEED_FAST' ? 450 : 350) + podiumBonus;
        this.runScorePoints += pts;
        this.runEarnings += payout;
        if (this.modeTimeRemaining !== null) this.modeTimeRemaining = Math.min(180, this.modeTimeRemaining + 5);
        this.audio.playCash();
        this.positionRaceGate();
        this.callbacks.onSaveMutate((prev) => ({
          ...prev,
          cash: prev.cash + payout,
          totalRewardsEarned: prev.totalRewardsEarned + payout,
          scorePoints: prev.scorePoints + pts,
        }));
        if (finishingRace) {
          this.pushNotification(
            `${lvl?.title ?? 'Race'} Complete · #${this.racePosition}!`,
            `+₦${payout} podium bonus!`,
            'positive',
          );
          this.triggerGameOver('COMPLETED');
          return;
        }
        this.pushNotification(
          mode.id === 'SPEED_FAST'
            ? `Speed Gate #${this.raceCheckpointsHit}!`
            : `Gate #${this.raceCheckpointsHit}/${gateGoal} Cleared!`,
          `+₦${payout} · +5s${speedBonus > 0 ? ' · Fast Bonus!' : ` · Pos #${this.racePosition}/${this.activeRaceBracket === 'TRIBE' ? 3 : 4}`}`,
          'positive',
        );
      }
    }

    const onRoad = isPointOnRoad(this.px, this.pz);
    const inSand = isPointInLocalSandArea(this.px, this.pz);
    const surfaceGrip = onRoad ? (inSand ? 0.88 : 1.0) : 0.74;
    const effectiveGrip = Math.min(1.0, grip * surfaceGrip);
    const drag = onRoad ? 1.02 : 2.15;

    // Mini traction surge when releasing a sustained smooth drift!
    if (this.driftBoostTimer > 0) this.driftBoostTimer = Math.max(0, this.driftBoostTimer - dt);
    const boostMul = this.driftBoostTimer > 0 ? 1.0 + Math.min(0.18, this.driftBoostTimer * 0.28) : 1.0;

    if (throttle > 0) {
      // Snappy Kano Keke low-end launch torque with smooth top-end taper
      const speedRatio = Math.min(1, Math.abs(this.speed) / Math.max(1, maxSpeed));
      const curveFactor = Math.max(0.32, 1 - Math.pow(speedRatio, 1.32) * 0.68);
      this.speed += accelPower * 1.08 * boostMul * throttle * curveFactor * dt;
    }
    if (brake > 0) {
      if (this.speed > 1.0) {
        this.speed -= brakingPower * 1.12 * brake * dt;
      } else {
        this.speed -= accelPower * 0.52 * brake * dt;
      }
    }
    if (drift && Math.abs(this.speed) > 4) {
      // Gentle speed scrubbing so sweeping roundabouts stay fast & controllable
      this.speed *= Math.max(0, 1 - (onRoad ? 0.52 : 0.82) * dt);
    }
    if (throttle === 0 && brake === 0) {
      const sign = Math.sign(this.speed);
      const coastDecel = drag + (Math.abs(this.speed) > 10 ? 2.4 : 1.9);
      this.speed = sign * Math.max(0, Math.abs(this.speed) - coastDecel * dt);
    } else if (!onRoad && Math.abs(this.speed) > maxSpeed * 0.78) {
      this.speed *= Math.max(0, 1 - 1.75 * dt);
    }
    const maxWithBoost = maxSpeed * (this.driftBoostTimer > 0 ? 1.1 : 1.0);
    this.speed = THREE.MathUtils.clamp(this.speed, -maxSpeed * 0.42, maxWithBoost);

    // Driving Physics Preset tuning (CASUAL / BALANCED / SIMULATION) for authentic 3-wheel Keke handling
    const preset = this.save.drivingPreset || 'BALANCED';
    const steerExp = preset === 'CASUAL' ? 1.04 : preset === 'SIMULATION' ? 1.24 : 1.12;
    const stabilityK = preset === 'CASUAL' ? 0.036 : preset === 'SIMULATION' ? 0.02 : 0.028;
    const yawDampMul = preset === 'CASUAL' ? 1.22 : preset === 'SIMULATION' ? 0.88 : 1.08;
    const slipMul = preset === 'CASUAL' ? 0.68 : preset === 'SIMULATION' ? 1.26 : 0.94;
    const latDampMul = preset === 'CASUAL' ? 1.25 : preset === 'SIMULATION' ? 0.82 : 1.06;

    // Progressive steering curve: crisp center precision + agile Kano roundabout maneuvers
    const steerMag = Math.abs(steerIn);
    const curvedSteer = Math.sign(steerIn) * Math.pow(steerMag, steerExp);
    const maxSteerAngle = drift ? 0.54 : preset === 'SIMULATION' ? 0.49 : 0.46;
    const targetSteer = THREE.MathUtils.clamp(curvedSteer, -1, 1) * maxSteerAngle;
    const returningCenter = Math.abs(targetSteer) < Math.abs(this.steerAngle);
    const counterSteering = targetSteer * this.yawVel < -0.02;
    const steerDamp = (returningCenter ? 14.8 : counterSteering ? 17.5 : 10.8) * yawDampMul;
    this.steerAngle = THREE.MathUtils.damp(this.steerAngle, targetSteer, steerDamp, dt);

    const absSpeed = Math.abs(this.speed);
    const speedTurnFactor = THREE.MathUtils.clamp(absSpeed / 2.6, 0, 1);
    const highSpeedStability = 1 / (1 + absSpeed * stabilityK);
    const reverseSign = this.speed >= -0.2 ? 1 : -1;
    const driftTurnBoost = drift ? 1.4 + (1 - effectiveGrip) * 0.25 : 1.0 + Math.max(0, 0.9 - effectiveGrip) * 0.35;
    const targetYawVel =
      this.steerAngle * handling * speedTurnFactor * highSpeedStability * driftTurnBoost * reverseSign * 1.16;
    // Planted angular momentum eliminates wobble on quick lane weaves
    const yawDamp = (drift ? 8.2 : counterSteering ? 15.0 : 12.8) * yawDampMul;
    this.yawVel = THREE.MathUtils.damp(this.yawVel, targetYawVel, yawDamp, dt);
    this.heading += this.yawVel * dt;

    // Smooth rear-slip drift physics with automatic mild tail-kick on slick/high-speed corners
    const activeDrift = drift && absSpeed > 5.0 && Math.abs(this.yawVel) > 0.28;
    const autoSlide = !drift && absSpeed > 12.2 && Math.abs(this.yawVel) > 0.68 && effectiveGrip < 0.94;
    const slipScale =
      (activeDrift
        ? 0.14 + (1 - effectiveGrip) * 0.08
        : autoSlide
          ? (0.94 - effectiveGrip) * 0.14
          : 0) * slipMul;
    const targetLat = THREE.MathUtils.clamp(-this.yawVel * absSpeed * slipScale, -5.8, 5.8);
    const latDamp = (activeDrift ? 5.2 : onRoad ? 9.6 : 5.8) * latDampMul;
    this.lateralVel = THREE.MathUtils.damp(this.lateralVel, targetLat, latDamp, dt);

    // Visual tail swing (rear kicks out cleanly toward outside of corner during drifts)
    const targetVisualSlip = THREE.MathUtils.clamp(Math.atan2(this.lateralVel, Math.max(3.5, absSpeed)) * 1.12, -0.28, 0.28);
    this.visualSlipAngle = THREE.MathUtils.damp(this.visualSlipAngle, targetVisualSlip, activeDrift ? 6.5 : 9.2, dt);

    // Build drift charge & grant smooth exit traction surge on release!
    if (activeDrift) {
      this.driftCharge = Math.min(1.15, this.driftCharge + dt);
      this.wasDrifting = true;
    } else if (this.wasDrifting) {
      if (this.driftCharge >= 0.42 && throttle > 0.2) {
        this.driftBoostTimer = Math.min(0.7, 0.32 + this.driftCharge * 0.34);
      }
      this.driftCharge = 0;
      this.wasDrifting = false;
    }

    const fwdX = Math.sin(this.heading);
    const fwdZ = Math.cos(this.heading);
    const rightX = Math.cos(this.heading);
    const rightZ = -Math.sin(this.heading);

    const nextX = this.px + (fwdX * this.speed + rightX * this.lateralVel) * dt;
    const nextZ = this.pz + (fwdZ * this.speed + rightZ * this.lateralVel) * dt;

    const movedDist = Math.hypot(nextX - this.px, nextZ - this.pz);
    this.distAccumMeters += movedDist;
    // Dual rear-tire dust / spray plumes on drifts & sandy Kano streets
    if (activeDrift || (autoSlide && Math.random() < 0.5)) {
      this.driftAccumMeters += movedDist;
      if (Math.random() < (activeDrift ? 0.85 : 0.45)) {
        const rearX = this.px - fwdX * 0.98;
        const rearZ = this.pz - fwdZ * 0.98;
        this.emitDust(rearX + rightX * 0.56, 0.16, rearZ + rightZ * 0.56, 1);
        this.emitDust(rearX - rightX * 0.56, 0.16, rearZ - rightZ * 0.56, 1);
      }
    } else if (!onRoad && absSpeed > 4.5 && Math.random() < 0.35) {
      const rearX = this.px - fwdX * 1.0;
      const rearZ = this.pz - fwdZ * 1.0;
      this.emitDust(rearX + (Math.random() > 0.5 ? 0.52 : -0.52) * rightX, 0.18, rearZ + (Math.random() > 0.5 ? 0.52 : -0.52) * rightZ, 1);
    }

    // Endless seamless Kano road loop (period = 780m = 13 * BLOCK_SIZE 60m).
    // Positioned at ±390m (outside the ±360 outer ring road lanes!) so driving in either lane
    // of the outer avenues NEVER triggers a mid-road teleport!
    const loopEdge = 390;
    const loopSpan = 780;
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

    // Building, pole & landmark collisions (solid rebound + dissipative energy loss)
    if (this.collisionCooldown > 0) this.collisionCooldown -= dt;
    if (this.pedHitCooldown > 0) this.pedHitCooldown -= dt;
    const r = 1.05;
    let collided = false;
    let impactSpeed = 0;
    let impactX = this.px;
    let impactZ = this.pz;
    let impactKind: 'BUILDING' | 'VEHICLE' | 'PERSON' = 'BUILDING';
    for (const box of this.world.colliders) {
      const push = resolveCircleColliderPush(this.px, this.pz, this.py, r, box);
      if (push) {
        this.px = push.x;
        this.pz = push.z;
        const vn = this.speed * (fwdX * push.nx + fwdZ * push.nz);
        if (vn < 0) {
          const hitV = Math.abs(vn);
          if (hitV > impactSpeed) {
            impactSpeed = hitV;
            impactX = this.px - push.nx * (r * 0.7);
            impactZ = this.pz - push.nz * (r * 0.7);
            impactKind = 'BUILDING';
          }
          // Solid inelastic rebound along wall normal so hitting a building jolts you back realistically!
          this.px += push.nx * Math.min(0.42, hitV * 0.025);
          this.pz += push.nz * Math.min(0.42, hitV * 0.025);
          this.speed = hitV > 4.2 ? -Math.sign(this.speed) * Math.min(4.8, hitV * 0.24) : 0;
        }
        this.lateralVel *= 0.2;
        collided = true;
      }
    }

    // Traffic collisions using ACTUAL rendered vehicle positions (mutual momentum shove + wobble!)
    for (const t of this.traffic) {
      if (!t.mesh.visible || Math.abs(this.py - t.mesh.position.y) > 1.6) continue;
      const tx = t.mesh.position.x;
      const tz = t.mesh.position.z;
      const hx = (t.axis === 'z' ? t.halfWidth : t.halfLen) + 0.9;
      const hz = (t.axis === 'z' ? t.halfLen : t.halfWidth) + 0.9;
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
        const tVx = (t.axis === 'x' ? t.speed * t.dir : 0);
        const tVz = (t.axis === 'z' ? t.speed * t.dir : 0);
        const relVn = (this.speed * fwdX - tVx) * nx + (this.speed * fwdZ - tVz) * nz;
        const hitV = Math.max(2.6, Math.abs(relVn));
        if (hitV > impactSpeed) {
          impactSpeed = hitV;
          impactX = (this.px + tx) * 0.5;
          impactZ = (this.pz + tz) * 0.5;
          impactKind = 'VEHICLE';
        }
        // Bounce player back & shove the struck AI vehicle with wobble!
        this.px += nx * Math.min(0.45, hitV * 0.03);
        this.pz += nz * Math.min(0.45, hitV * 0.03);
        this.speed = hitV > 4.0 ? -Math.sign(this.speed || 1) * Math.min(5.2, hitV * 0.25) : 0;
        this.lateralVel *= 0.2;
        const shoveAlong = -(t.axis === 'x' ? nx : nz) * t.dir;
        t.speed = THREE.MathUtils.clamp(shoveAlong > 0 ? Math.max(t.speed, hitV * 0.35) : 0, 0, t.baseSpeed * 1.15);
        t.hitWobble = Math.max(t.hitWobble || 0, Math.min(1, hitV / 12));
        collided = true;
      } else if (
        this.nearMissCooldown <= 0 &&
        Math.abs(this.speed) > 6.8 &&
        ox > -2.65 &&
        oz > -2.65
      ) {
        // Near-miss traffic dodge combo bonus — awards real cash & points in ALL modes!
        this.nearMissCooldown = 1.05;
        this.nearMissCount += 1;
        this.runCombo = Math.min(12, this.runCombo + 1);
        const dodgePts = 100 * Math.max(1, this.runCombo);
        const baseCash = this.activeModeId === 'TRAFFIC_DODGE' || this.activeModeId === 'HIGH_SCORE' ? 200 : 120;
        const cashBonus = baseCash * Math.min(3, Math.ceil(this.runCombo / 3));
        this.runScorePoints += dodgePts;
        this.runEarnings += cashBonus;
        this.driftBoostTimer = Math.max(this.driftBoostTimer, 0.28);
        this.callbacks.onSaveMutate((prev) => ({
          ...prev,
          scorePoints: prev.scorePoints + dodgePts,
          cash: prev.cash + cashBonus,
        }));
        this.audio.playPickup();
        this.pushNotification(
          `Near Miss Bonus ×${this.runCombo}!`,
          `+₦${cashBonus} cash · +${dodgePts} pts clean dodge!`,
          'positive',
        );
      }
    }

    // Solid Waiting Passenger, Pedestrian, KAROTA Officer & Livestock collisions (NEVER ghost through people!)
    const resolvePersonCollision = (
      ox: number,
      oz: number,
      minR: number,
      label: string,
      onKnock?: (dirX: number, dirZ: number, spd: number) => void,
    ) => {
      const ddx = this.px - ox;
      const ddz = this.pz - oz;
      const dist = Math.hypot(ddx, ddz);
      if (dist < minR && dist > 0.001) {
        const pushX = ddx / dist;
        const pushZ = ddz / dist;
        const curSpd = Math.abs(this.speed);
        this.px = ox + pushX * (minR + (curSpd > 3.5 ? 0.28 : 0.02));
        this.pz = oz + pushZ * (minR + (curSpd > 3.5 ? 0.28 : 0.02));

        if (curSpd >= 3.5) {
          // Real impact collision with person!
          this.speed = -Math.sign(this.speed || 1) * Math.min(3.8, curSpd * 0.22);
          this.lateralVel *= 0.15;
          onKnock?.(-pushX, -pushZ, curSpd);
          if (this.pedHitCooldown <= 0) {
            this.pedHitCooldown = 1.15;
            this.collisionCooldown = Math.max(this.collisionCooldown, 0.55);
            const intensity = Math.min(1, curSpd / 14);
            this.hitstopTimer = Math.min(0.055, curSpd * 0.003);
            this.shakeTime = 0.3;
            this.shakeMag = Math.min(0.48, 0.18 + intensity * 0.28);
            this.suspPitchVel += 1.6 * intensity;
            this.suspRollVel += (Math.random() > 0.5 ? 1 : -1) * 1.4 * intensity;
            this.audio.playCollision(Math.max(0.5, intensity));
            this.audio.playHorn();
            this.emitImpactBurst(ox, 1.0, oz, intensity, true);
            const fine = mode.allowDamage ? 300 : 0;
            if (fine > 0 && this.save.cash > 0) {
              const paid = Math.min(this.save.cash, fine);
              this.callbacks.onSaveMutate((prev) => ({
                ...prev,
                cash: Math.max(0, prev.cash - paid),
                reputation: Math.max(1, Number((prev.reputation - 0.1).toFixed(1))),
              }));
            }
            if (this.onboardJobs.length > 0 && mode.allowDamage) {
              this.onboardJobs.forEach((j) => {
                j.rideQuality = Math.max(20, j.rideQuality - 12);
              });
            }
            this.pushNotification(
              `Collision!`,
              fine > 0
                ? `Hit ${label}! -₦${fine} safety fine & rep drop.`
                : `Watch out — you bumped ${label}!`,
              'warning',
            );
          }
        } else {
          // Gentle slow bump / stop
          this.speed *= 0.12;
          if (Math.abs(this.speed) < 1.2) this.speed = 0;
          if (this.pedHitCooldown <= 0) {
            this.pedHitCooldown = 0.9;
            this.audio.playHorn();
            this.pushNotification('Watch Out!', `Stopped before hitting ${label}.`, 'warning');
          }
        }
      }
    };
    if (this.py < 1.2) {
      for (const p of this.peds) {
        if (!p.group.visible) continue;
        const pedX = p.axis === 'z' ? p.fixedCoord : p.pos;
        const pedZ = p.axis === 'z' ? p.pos : p.fixedCoord;
        resolvePersonCollision(pedX, pedZ, 1.48, 'a pedestrian', (kx, kz, spd) => {
          p.staggerTimer = 0.95;
          p.knockVx = kx * Math.min(5.5, spd * 0.45);
          p.knockVz = kz * Math.min(5.5, spd * 0.45);
        });
      }
      // Waiting passengers at bus stops are now SOLID too (slow approach from side still boards cleanly!)
      for (const w of this.waitingPickups) {
        if (!w.group.visible) continue;
        resolvePersonCollision(w.job.originX, w.job.originZ, 1.32, `${w.job.passengerName} (waiting passenger)`, () => {
          w.group.rotation.x = -0.35;
        });
      }
      for (const kp of this.karotaPosts) {
        if (!kp.group.visible) continue;
        resolvePersonCollision(kp.x, kp.z, 1.52, 'a KAROTA officer');
      }
      for (const a of this.animals) {
        if (!a.group.visible) continue;
        resolvePersonCollision(a.x, a.z, 1.58, 'livestock');
      }
    }

    if (collided && impactSpeed > 2.4 && this.collisionCooldown <= 0) {
      this.collisionCooldown = 0.42;
      if (this.shieldTimer > 0) {
        this.shieldTimer = 0;
        this.audio.playPickup();
        this.emitImpactBurst(impactX, 0.95, impactZ, 0.65, false);
        this.pushNotification('Shield Absorbed Hit!', 'Zero damage taken — grab another Shield ahead!', 'positive');
        return;
      }
      const intensity = Math.min(1, impactSpeed / 16);
      const dmg = mode.allowDamage ? Math.min(16, impactSpeed * 0.62) / (1 + up.suspension * 0.15) : 0;
      if (impactSpeed > 6.5) {
        this.hitstopTimer = Math.min(0.06, impactSpeed * 0.0028);
      }
      this.shakeTime = Math.min(0.42, 0.22 + intensity * 0.2);
      this.shakeMag = Math.min(0.54, 0.14 + impactSpeed * 0.028);
      this.suspPitchVel += (1.2 + intensity * 1.9);
      this.suspRollVel += (Math.random() > 0.5 ? 1 : -1) * (1.0 + intensity * 1.6);
      this.audio.playCollision(intensity);
      if (impactKind === 'VEHICLE') this.audio.playHorn();
      this.emitImpactBurst(impactX, 0.85, impactZ, intensity, impactSpeed > 4.2);
      if (impactSpeed > 6.0) {
        this.pushNotification(
          impactKind === 'VEHICLE' ? 'Vehicle Crash!' : 'Impact!',
          impactKind === 'VEHICLE' ? 'Bumper collision! Slow down in traffic.' : 'You slammed a roadside structure!',
          'warning',
        );
      }
      if (this.onboardJobs.length > 0 && mode.allowDamage) {
        this.onboardImpactCount += 1;
        const complaintPenalty = this.onboardImpactCount > 3 ? 2.4 : 1.6;
        this.onboardJobs.forEach((j) => {
          j.rideQuality = Math.max(20, j.rideQuality - dmg * complaintPenalty);
        });
        if (this.onboardImpactCount > 3) {
          const lead = this.onboardJobs[0];
          const complaints = [
            'Subhanallah! Careful driver — we dey bounce!',
            'Abeg slow down! One more hit and we go drop!',
            'Wallahi this drive too rough — mind your lane!',
          ];
          const line = complaints[(this.onboardImpactCount - 4) % complaints.length];
          this.setStreetChatter('GIST', lead.passengerName, line, 4.4);
          this.pushNotification(
            `Passenger Complaint (${this.onboardImpactCount} hits)!`,
            'Smooth out your driving or fare tips & ratings drop.',
            'warning',
          );
        }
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
          this.partWear.tyres = Math.max(10, this.partWear.tyres - PART_WEAR_RATES.potholeTyres);
          this.partWear.chain = Math.max(10, this.partWear.chain - PART_WEAR_RATES.potholeChain);
          this.shakeTime = 0.24;
          this.shakeMag = 0.26;
          // Spring-damper Keke suspension impulse: sharp downward dip then lively rebound!
          const hitScale = THREE.MathUtils.clamp(Math.abs(this.speed) / 14, 0.65, 1.35);
          this.suspVelY = -2.3 * hitScale;
          this.suspBumpY = Math.max(-0.08, this.suspBumpY - 0.04);
          this.suspPitchVel += 1.45 * hitScale;
          this.suspRollVel += (Math.random() > 0.5 ? 1 : -1) * 1.25 * hitScale;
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

    // True Second-Order Spring-Damper 3-Wheel Keke NAPEP Suspension:
    // Authentic weight transfer (squat on launch, dive on braking), plush passenger-loaded lean,
    // real rebound after potholes/bumps, subtle sand/road surface ripple, and gentle petrol engine idle hum!
    const accelRate = THREE.MathUtils.clamp((this.speed - this.prevSpeed) / Math.max(0.008, dt), -28, 22);
    this.prevSpeed = this.speed;
    const passengerLoadLean = 1 + Math.min(this.onboardJobs.length, 6) * 0.085;
    const lateralG = this.yawVel * Math.abs(this.speed);

    // Subtle road surface ripple (smooth joints on asphalt, lively bounce on sand/local roads)
    this.roadRipplePhase += Math.abs(this.speed) * dt * (onRoad && !inSand ? 1.9 : 3.4);
    const surfaceWave =
      Math.abs(this.speed) > 1.2
        ? (Math.sin(this.roadRipplePhase) * 0.65 + Math.sin(this.roadRipplePhase * 2.3 + 1.1) * 0.35) *
          (onRoad && !inSand ? 0.009 : inSand ? 0.028 : 0.042) *
          Math.min(1, Math.abs(this.speed) / 8)
        : 0;
    // Gentle authentic engine idle micro-rumble (Petrol > CNG > silent Electric)
    const idleVib =
      pt.id === 'ELECTRIC'
        ? 0
        : (pt.id === 'CNG' ? 0.003 : 0.0055) * Math.sin(performance.now() * 0.048) * (1 - Math.min(0.65, Math.abs(this.speed) / 16));

    // Underdamped spring constants (tightened cleanly as Garage Suspension upgrades increase!)
    const kY = 128 + up.suspension * 26;
    const cY = 12.2 + up.suspension * 2.3;
    const targetY = surfaceWave + idleVib;
    const accY = (targetY - this.suspBumpY) * kY - this.suspVelY * cY;
    this.suspVelY = THREE.MathUtils.clamp(this.suspVelY + accY * dt, -6, 6);
    this.suspBumpY = THREE.MathUtils.clamp(this.suspBumpY + this.suspVelY * dt, -0.14, 0.28);

    const kP = 78 + up.suspension * 16;
    const cP = 10.2 + up.suspension * 1.9;
    const targetPitch = THREE.MathUtils.clamp((-accelRate * 0.0038 * passengerLoadLean) / suspStiff, -0.075, 0.088);
    const accP = (targetPitch - this.suspPitch) * kP - this.suspPitchVel * cP;
    this.suspPitchVel = THREE.MathUtils.clamp(this.suspPitchVel + accP * dt, -4, 4);
    this.suspPitch = THREE.MathUtils.clamp(this.suspPitch + this.suspPitchVel * dt, -0.12, 0.14);

    const kR = 72 + up.suspension * 18;
    const cR = 9.4 + up.suspension * 2.1;
    const rollRipple = !onRoad || inSand ? Math.sin(this.roadRipplePhase * 0.85 + 0.6) * 0.014 * Math.min(1, Math.abs(this.speed) / 8) : 0;
    const targetRoll =
      THREE.MathUtils.clamp((lateralG * 0.0058 * passengerLoadLean) / suspStiff, -0.135, 0.135) + rollRipple;
    const accR = (targetRoll - this.suspRoll) * kR - this.suspRollVel * cR;
    this.suspRollVel = THREE.MathUtils.clamp(this.suspRollVel + accR * dt, -4.5, 4.5);
    this.suspRoll = THREE.MathUtils.clamp(this.suspRoll + this.suspRollVel * dt, -0.16, 0.16);

    // Extra impact spring jolt on hard collisions
    if (collided && impactSpeed > 3.5) {
      this.suspPitchVel -= Math.min(1.6, impactSpeed * 0.085);
      this.suspVelY -= Math.min(1.4, impactSpeed * 0.065);
    }

    this.wheelSpin += (this.speed / 0.29) * dt;
    this.keke.root.position.set(this.px, this.py + this.suspBumpY, this.pz);
    // Subtle chassis slip yaw so drifts visually swing the tail smoothly into the apex!
    this.keke.root.rotation.y = this.heading + this.visualSlipAngle;
    this.keke.bodyGroup.rotation.x = this.suspPitch + this.slopePitch;
    this.keke.bodyGroup.rotation.z = this.suspRoll;
    if (this.keke.frontFork) {
      // Counter-steer fork alignment feels razor-sharp during drifts
      this.keke.frontFork.rotation.y = this.steerAngle - this.visualSlipAngle * 0.35;
    }
    if (this.kekeSeatedDriver && !this.onFoot) {
      // Live seated driver posture: steering lean, head/torso look, throttle/brake pitch
      const targetLean = THREE.MathUtils.clamp(-this.steerAngle * 0.28, -0.15, 0.15);
      const targetYaw = THREE.MathUtils.clamp(-this.steerAngle * 0.34, -0.2, 0.2);
      const targetPitch = THREE.MathUtils.clamp((throttle - brake) * 0.09, -0.09, 0.07);
      this.kekeSeatedDriver.rotation.z = THREE.MathUtils.lerp(this.kekeSeatedDriver.rotation.z, targetLean, Math.min(1, dt * 8));
      this.kekeSeatedDriver.rotation.y = THREE.MathUtils.lerp(this.kekeSeatedDriver.rotation.y, targetYaw, Math.min(1, dt * 8));
      this.kekeSeatedDriver.rotation.x = THREE.MathUtils.lerp(this.kekeSeatedDriver.rotation.x, targetPitch, Math.min(1, dt * 7));
    }
    if (this.keke.wheels) this.keke.wheels.forEach((w) => (w.rotation.x = this.wheelSpin));
    if (this.keke.taillightMat) this.keke.taillightMat.emissiveIntensity = brake > 0 || activeDrift ? 2.8 : 0.45;

    // Balanced engine heat & resting cool-down (Garage Engine upgrades & Electric/CNG keep engine cool!)
    const heatResist = 1 + up.engine * 0.35;
    const ptHeatMult = pt.id === 'ELECTRIC' ? 0.35 : pt.id === 'CNG' ? 0.85 : 1.0;
    if (this.isResting) {
      this.speed = 0;
      this.engineTemp = Math.max(25, this.engineTemp - 18.0 * dt);
      this.energyLocal = Math.min(100, this.energyLocal + 8.5 * dt);
      if (this.engineTemp <= 42) this.engineOverheated = false;
      if (Math.random() < 0.06) this.emitDust(this.px - fwdX * 1.48, this.py + 0.24, this.pz - fwdZ * 1.48, 1);
    } else if (Math.abs(this.speed) > 0.5) {
      const weatherCool = Math.max(0.42, 1 - this.weatherSystem.getEngineCoolBonus());
      const heatGain = (((0.18 + (Math.abs(this.speed) / maxSpeed) * 0.28) * ptHeatMult) / heatResist) * weatherCool;
      this.engineTemp = Math.min(100, this.engineTemp + heatGain * dt);
      if (this.engineTemp >= 95 && !this.engineOverheated) {
        this.engineOverheated = true;
        this.pushNotification('Engine Overheating!', 'Upgrade Engine in Garage or pull over to Cool / Rest.', 'warning');
      }
      if (this.engineOverheated) {
        this.speed *= Math.max(0, 1 - 1.1 * dt);
        if (Math.random() < 0.14) this.emitDust(this.px - fwdX * 1.48, this.py + 0.24, this.pz - fwdZ * 1.48, 1);
      }
    } else {
      this.engineTemp = Math.max(28, this.engineTemp - 4.5 * dt);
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
      const secsLeft = Math.max(0, Math.ceil(15.0 - this.roadParkedTimer));
      if (this.roadParkedTimer > 1.2) {
        this.roadParkedAlert = { secondsLeft: secsLeft, fine: 500 };
      }
      if (secsLeft <= 5 && !this.roadParkedWarned) {
        this.roadParkedWarned = true;
        this.audio.playHorn();
      }
      if (this.roadParkedTimer >= 15.0) {
        this.roadParkedTimer = 0;
        this.roadParkedWarned = false;
        this.roadParkedCooldown = 18;
        this.roadParkedAlert = null;
        this.audio.playWhistle();
        this.callbacks.onSaveMutate((prev) => ({
          ...prev,
          cash: Math.max(0, prev.cash - 500),
          todayExpenses: { ...prev.todayExpenses, fines: prev.todayExpenses.fines + 500 },
        }));
        this.pushNotification(
          'KAROTA Fine: ₦500',
          'Parked in an active lane over 15s! Pull to the kerb or legal bay.',
          'warning',
        );
      }
    } else {
      this.roadParkedTimer = Math.max(0, this.roadParkedTimer - dt * 2.5);
      if (this.roadParkedTimer < 0.8) {
        this.roadParkedAlert = null;
        this.roadParkedWarned = false;
      }
    }

    // Periodic non-blocking incoming family calls during Career / Free Roam driving
    if (
      this.screen === 'PLAYING' &&
      !this.incomingFamilyCall &&
      !this.pendingScenario &&
      !this.arrestState &&
      mode.allowScenarios
    ) {
      this.familyCallTimer -= dt;
      if (this.familyCallTimer <= 0) {
        this.incomingFamilyCall = KANO_FAMILY_CALLS[this.familyCallCursor % KANO_FAMILY_CALLS.length];
        this.familyCallCursor += 1;
        this.familyCallTimer = 115;
        this.audio.playPickup();
      }
    }

    if (Math.abs(this.speed) > 0.5) {
      this.runDistanceKm += movedDist / 1000;
      // Gradual real-world mechanical wear on chain & brakes
      this.partWear.chain = Math.max(10, this.partWear.chain - PART_WEAR_RATES.driveChainPerSec * dt);
      if (brake > 0.35 || this.touchInput.brake > 0.35) {
        this.partWear.brakes = Math.max(10, this.partWear.brakes - PART_WEAR_RATES.hardBrakePerSec * dt);
      }
      if (mode.allowFuelDrain) {
        // Generous real-life range across Petrol, CNG, and Electric; Tank upgrade extends further
        const tankBonus = 1 + up.tank * 0.28;
        const burn = ((0.028 + throttle * 0.024) * pt.fuelBurnMultiplier) / tankBonus;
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
      this.callbacks.onSaveMutate((prev) => {
        const allowNeedsTick = mode.allowScenarios;
        const lowFuelStress = f < 22 ? 0.5 : 0;
        const damageStress = hl < 45 ? 0.5 : 0;
        const nextHunger = allowNeedsTick ? Math.max(0, (prev.hunger ?? 88) - dKm * 2.2) : (prev.hunger ?? 88);
        const nextThirst = allowNeedsTick ? Math.max(0, (prev.thirst ?? 86) - dKm * 3.0) : (prev.thirst ?? 86);
        const nextHygiene = allowNeedsTick ? Math.max(0, (prev.hygiene ?? 90) - dKm * 1.4) : (prev.hygiene ?? 90);
        const stressDelta = allowNeedsTick ? dKm * 0.9 + lowFuelStress + damageStress : 0;
        const nextStress = Math.max(0, Math.min(100, (prev.stress ?? 18) + stressDelta));
        const happyDrain = allowNeedsTick && (nextHunger < 25 || nextThirst < 25 || nextHygiene < 25) ? 0.8 : 0;
        const nextHappiness = Math.max(0, Math.min(100, (prev.happiness ?? prev.mood ?? 80) - happyDrain));
        return {
          ...prev,
          fuel: f,
          energy: en,
          health: hl,
          hunger: nextHunger,
          thirst: nextThirst,
          hygiene: nextHygiene,
          stress: nextStress,
          happiness: nextHappiness,
          distanceKm: prev.distanceKm + dKm,
          driftMeters: prev.driftMeters + dr,
        };
      });
    }

    this.nearStation = null;
    this.activeStreetStop = null;
    this.activeFuelPumpIdx = -1;
    this.updateLifeProximity(this.px, this.pz);
    for (let i = 0; i < FUEL_STATIONS.length; i += 1) {
      const fs = FUEL_STATIONS[i];
      if (Math.hypot(this.px - fs.x, this.pz - fs.z) < 10.5) {
        this.nearStation = 'FUEL';
        this.activeFuelPumpIdx = i;
        const pumpMode = this.getFuelPumpMode(i);
        const pumpSpec = FUEL_PUMP_STATES[pumpMode];
        const baseRate = Math.max(10, this.save.fuelPricePerPct || 25);
        const effRate = Math.max(8, Math.round(baseRate * pumpSpec.priceMultiplier));
        const fullTankCost = Math.max(0, Math.round((100 - this.fuelLocal) * effRate));
        this.activeStreetStop = {
          id: `fuel-${fs.name}`,
          kind: 'fuel',
          name: fs.name,
          subtitle: `${pumpSpec.label} · ₦${effRate}/% · Tank ${Math.round(this.fuelLocal)}%`,
          accentHex: pumpMode === 'surge' ? '#ef4444' : pumpMode === 'queue' ? '#10b981' : '#f59e0b',
          actions: [
            { id: 'refuel_1000', label: '₦1,000 Fuel', sublabel: `+${Math.round(1000 / effRate)}%` },
            { id: 'refuel_2500', label: '₦2,500 Fuel', sublabel: `+${Math.round(2500 / effRate)}%` },
            { id: 'refuel_full', label: 'Full Tank', sublabel: fullTankCost > 0 ? `₦${fullTankCost.toLocaleString()}` : 'Full' },
          ],
        };
        break;
      }
    }
    if (!this.activeStreetStop) {
      for (const rg of REPAIR_GARAGES) {
        if (Math.hypot(this.px - rg.x, this.pz - rg.z) < 10.5) {
          this.nearStation = 'REPAIR';
          const repairCost = Math.max(0, Math.round((100 - this.healthLocal) * 28));
          const partActions = REPAIR_PART_SLOTS.map((p) => {
            const pct = Math.round(this.partWear[p.id]);
            const cost = pct >= 99 ? 0 : Math.max(p.minCost, Math.round((100 - pct) * p.costPerPct));
            return {
              id: p.actionId,
              label: `${p.label} ${pct}%`,
              sublabel: cost > 0 ? `₦${cost.toLocaleString()}` : 'Good',
            };
          });
          this.activeStreetStop = {
            id: `repair-${rg.name}`,
            kind: 'repair',
            name: rg.name,
            subtitle: `Body ${Math.round(this.healthLocal)}% · Tyres ${Math.round(this.partWear.tyres)}% · Brakes ${Math.round(this.partWear.brakes)}%`,
            accentHex: '#0ea5e9',
            actions: [
              { id: 'repair_full', label: 'Full Repair', sublabel: repairCost > 0 ? `₦${repairCost.toLocaleString()}` : 'Healthy' },
              ...partActions,
            ],
          };
          break;
        }
      }
    }
    if (!this.activeStreetStop) {
      for (const ss of STREET_STOPS) {
        if (Math.hypot(this.px - ss.x, this.pz - ss.z) < 9.5) {
          const bankBal = Number.isFinite(this.save.bankBalance) ? (this.save.bankBalance as number) : 8000;
          if (ss.kind === 'food') {
            this.activeStreetStop = {
              id: ss.id,
              kind: 'food',
              name: ss.name,
              subtitle: `Energy ${Math.round(this.energyLocal)}% · ${ss.subtitle}`,
              accentHex: ss.accentHex,
              actions: [
                { id: 'eat_water', label: 'Water/Zobo', sublabel: '₦200' },
                { id: 'eat_tea', label: 'Tea & Bread', sublabel: '₦400' },
                { id: 'eat_meal', label: 'Tuwo/Rice', sublabel: '₦1,200' },
              ],
            };
          } else if (ss.kind === 'shop') {
            this.activeStreetStop = {
              id: ss.id,
              kind: 'shop',
              name: ss.name,
              subtitle: ss.subtitle,
              accentHex: ss.accentHex,
              actions: [
                { id: 'shop_snack', label: 'Gala & Malt', sublabel: '₦650' },
                { id: 'shop_airtime', label: 'Airtime', sublabel: '₦500' },
                { id: 'shop_oil', label: 'Engine Oil', sublabel: '₦1,500' },
              ],
            };
          } else if (ss.kind === 'pos') {
            this.activeStreetStop = {
              id: ss.id,
              kind: 'pos',
              name: ss.name,
              subtitle: `Bank ₦${bankBal.toLocaleString()} · ₦150 POS fee`,
              accentHex: ss.accentHex,
              actions: [
                { id: 'pos_w_2000', label: 'Get ₦2k', sublabel: '-₦2,150' },
                { id: 'pos_w_5000', label: 'Get ₦5k', sublabel: '-₦5,150' },
                { id: 'pos_d_2000', label: 'Save ₦2k', sublabel: 'Bank' },
                { id: 'pos_d_5000', label: 'Save ₦5k', sublabel: 'Bank' },
              ],
            };
          } else {
            this.activeStreetStop = {
              id: ss.id,
              kind: 'atm',
              name: ss.name,
              subtitle: `Bank ₦${bankBal.toLocaleString()} · ₦50 ATM fee`,
              accentHex: ss.accentHex,
              actions: [
                { id: 'atm_w_2000', label: 'Out ₦2k', sublabel: '₦50 fee' },
                { id: 'atm_w_5000', label: 'Out ₦5k', sublabel: '₦50 fee' },
                { id: 'atm_w_10000', label: 'Out ₦10k', sublabel: '₦50 fee' },
                { id: 'atm_d_2000', label: 'Dep ₦2k', sublabel: 'Bank' },
                { id: 'atm_d_5000', label: 'Dep ₦5k', sublabel: 'Bank' },
              ],
            };
          }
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
      this.speed > 6.5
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

    const ptLabel = this.save.activePowertrain === 'ELECTRIC' ? 'Charge' : this.save.activePowertrain === 'CNG' ? 'CNG' : 'Fuel';
    if (this.fuelLocal < 22) {
      this.navHint = `Low ${ptLabel}! Head to pump`;
      this.turnSignal = 'STRAIGHT';
    } else if (this.engineOverheated) {
      this.navHint = 'Engine hot! Stop & cool';
      this.turnSignal = 'STRAIGHT';
    } else if (this.energyLocal < 20) {
      this.navHint = 'Hungry! Eat at food stall';
      this.turnSignal = 'STRAIGHT';
    } else if (totalDist < 14) {
      this.navHint = isDropoff ? 'Akwai! Slow down — Drop-off' : 'Slow down — Pickup!';
      this.turnSignal = 'STRAIGHT';
    } else {
      let bearing = Math.atan2(tx - this.px, tz - this.pz) - this.heading;
      while (bearing > Math.PI) bearing -= Math.PI * 2;
      while (bearing < -Math.PI) bearing += Math.PI * 2;
      const prefix = isDropoff ? 'Drop' : 'Pickup';
      if (Math.abs(bearing) < 0.38) {
        this.navHint = `${prefix} straight · ${Math.round(totalDist)}m`;
        this.turnSignal = 'STRAIGHT';
      } else if (bearing > 0) {
        this.navHint = `${prefix} left · ${Math.round(totalDist)}m`;
        this.turnSignal = 'LEFT';
      } else {
        this.navHint = `${prefix} right · ${Math.round(totalDist)}m`;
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
        } else if (o.axis !== t.axis) {
          // Symmetric cross-intersection collision & hard separation so vehicles NEVER glide through each other!
          const ox0 = o.axis === 'z' ? o.laneCoord : o.pos;
          const oz0 = o.axis === 'z' ? o.pos : o.laneCoord;
          const hxSum = (t.axis === 'z' ? t.halfWidth : t.halfLen) + (o.axis === 'z' ? o.halfWidth : o.halfLen);
          const hzSum = (t.axis === 'z' ? t.halfLen : t.halfWidth) + (o.axis === 'z' ? o.halfLen : o.halfWidth);
          const dxC = ox0 - tx0;
          const dzC = oz0 - tz0;
          const oxOv = hxSum + 0.55 - Math.abs(dxC);
          const ozOv = hzSum + 0.55 - Math.abs(dzC);
          if (oxOv > 0 && ozOv > 0) {
            const relHit = t.speed + o.speed;
            if (relHit > 4.2 && t.mesh.visible && !t.hitWobble) {
              t.hitWobble = 0.65;
              o.hitWobble = 0.65;
              this.emitImpactBurst((tx0 + ox0) * 0.5, 0.85, (tz0 + oz0) * 0.5, 0.45, false);
            }
            targetSpeed = 0;
            t.speed = 0;
            t.pos -= t.dir * Math.min(1.4, (t.axis === 'x' ? oxOv : ozOv) * 0.65 + 0.15);
          } else {
            const lookAhead = ((t.axis === 'z' ? oz0 : ox0) - (t.axis === 'z' ? tz0 : tx0)) * t.dir;
            const across = Math.abs((t.axis === 'z' ? ox0 : oz0) - t.laneCoord);
            if (lookAhead > 0 && lookAhead < t.halfLen + o.halfLen + 3.8 && across < t.halfWidth + o.halfLen + 1.2) {
              targetSpeed = 0;
            }
          }
        }
      }
      // Protect pedestrians & waiting passengers: ground-level vehicles hard-stop for anyone in front!
      const isGroundVisible = t.mesh.visible && t.mesh.position.y < 0.8;
      if (isGroundVisible) {
        const checkAhead = t.halfLen + 3.1;
        for (let pi = 0; pi < this.peds.length; pi++) {
          const ped = this.peds[pi];
          if (!ped.group.visible) continue;
          const pX = ped.axis === 'z' ? ped.fixedCoord : ped.pos;
          const pZ = ped.axis === 'z' ? ped.pos : ped.fixedCoord;
          const dAlong = ((t.axis === 'z' ? pZ : pX) - t.pos) * t.dir;
          if (dAlong < -0.6 || dAlong > checkAhead) continue;
          const dAcross = Math.abs((t.axis === 'z' ? pX : pZ) - t.laneCoord);
          if (dAcross < t.halfWidth + 1.2) {
            targetSpeed = 0;
            if (dAlong < t.halfLen + 1.3) {
              t.speed = 0;
              t.hitWobble = Math.max(t.hitWobble || 0, 0.2);
            }
            const curbSide = (t.axis === 'z' ? pX : pZ) >= t.laneCoord ? 1 : -1;
            const targetEdge = t.laneCoord + curbSide * (t.halfWidth + 1.55);
            const curCoord = t.axis === 'z' ? pX : pZ;
            if ((curbSide > 0 && curCoord < targetEdge) || (curbSide < 0 && curCoord > targetEdge)) {
              ped.fixedCoord += curbSide * Math.min(Math.abs(targetEdge - curCoord), dt * 2.8);
            }
            break;
          }
        }
        if (targetSpeed > 0) {
          for (let wi = 0; wi < this.waitingPickups.length; wi++) {
            const w = this.waitingPickups[wi];
            if (!w.group.visible) continue;
            const dAlong = ((t.axis === 'z' ? w.job.originZ : w.job.originX) - t.pos) * t.dir;
            if (dAlong < -0.4 || dAlong > checkAhead) continue;
            const dAcross = Math.abs((t.axis === 'z' ? w.job.originX : w.job.originZ) - t.laneCoord);
            if (dAcross < t.halfWidth + 1.05) {
              targetSpeed = 0;
              if (dAlong < t.halfLen + 1.2) t.speed = 0;
              break;
            }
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
        this.positionTraffic(t, recycled || !wasVisible);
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
      if (t.hitWobble && t.hitWobble > 0) {
        t.hitWobble = Math.max(0, t.hitWobble - dt * 2.4);
        t.mesh.rotation.z = Math.sin(elapsed * 42) * t.hitWobble * 0.14;
      } else {
        t.mesh.rotation.z *= 0.82;
      }
    }

    for (const p of this.peds) {
      if (p.staggerTimer && p.staggerTimer > 0) {
        p.staggerTimer = Math.max(0, p.staggerTimer - dt);
        const damp = Math.exp(-5.5 * dt);
        if (p.axis === 'z') {
          p.fixedCoord += (p.knockVx || 0) * dt;
          p.pos += (p.knockVz || 0) * dt;
        } else {
          p.pos += (p.knockVx || 0) * dt;
          p.fixedCoord += (p.knockVz || 0) * dt;
        }
        p.knockVx = (p.knockVx || 0) * damp;
        p.knockVz = (p.knockVz || 0) * damp;
      } else {
        p.pos += p.speed * p.dir * dt;
      }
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
      if (p.staggerTimer && p.staggerTimer > 0) {
        p.group.rotation.set(
          -0.28 * Math.min(1, p.staggerTimer),
          baseYaw + Math.sin(p.staggerTimer * 22) * 0.25,
          Math.sin(p.staggerTimer * 26) * 0.22,
        );
      } else if (isUnriggedGlb && animateStride) {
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
      if (w.group.rotation.x !== 0) {
        w.group.rotation.x *= 0.86;
        if (Math.abs(w.group.rotation.x) < 0.01) w.group.rotation.x = 0;
      }
      w.marker.rotation.y += dt * 1.4;
      w.marker.scale.setScalar(0.95 + Math.sin(elapsed * 3.5 + i) * 0.08);
      const dist = Math.hypot(this.px - w.job.originX, this.pz - w.job.originZ);
      // Keep distant waiting-passenger tooltips hidden beyond 22m for clean sightlines
      for (const ch of w.marker.children) {
        if (ch.userData?.isPickupTooltip) ch.visible = dist <= 22;
      }

      if (this.screen === 'PLAYING' && canBoardMore && this.py < 1.2) {
        if (dist < nearestHollerDist && w.job.id !== this.lastHollerPickupId) {
          nearestHollerDist = dist;
          nearestHollerPickup = w;
        }
        if (dist < 6.8 && Math.abs(this.speed) < 15) {
          this.boardWaitingPickupAtIndex(i);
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
              const paxMixer = paxMesh.userData?.mixer as THREE.AnimationMixer | undefined;
              if (paxMixer) {
                const mxIdx = qs.waitingMixers.indexOf(paxMixer);
                if (mxIdx >= 0) qs.waitingMixers.splice(mxIdx, 1);
              }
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
                mixer: paxMixer,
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
          const distScale = THREE.MathUtils.clamp(1 + Math.max(0, Math.hypot(this.px - job.destX, this.pz - job.destZ) - 25) * 0.012, 1, 2.35);
          b.rotation.y += dt * 1.8;
          b.scale.set(
            distScale * (0.96 + Math.sin(elapsed * 4 + i) * 0.06),
            1,
            distScale * (0.96 + Math.sin(elapsed * 4 + i) * 0.06),
          );
        }

        const distToDest = Math.hypot(this.px - job.destX, this.pz - job.destZ);
        // Announce drop-off stop clearly when nearing destination so driver hears & stops cleanly
        if (distToDest < 44 && !this.dropoffAlertedJobIds.has(job.id)) {
          this.dropoffAlertedJobIds.add(job.id);
          this.audio.speakDestination(job.destinationName, true);
          this.setStreetChatter('NEWS', job.passengerName, `Akwai! · ${job.destinationName}`, 4.8);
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
          if (
            this.activeModeId === 'KEKE_RACE' &&
            this.activeChallengeLevel &&
            this.activeChallengeLevel.passengerGoal > 0 &&
            this.runTrips >= this.activeChallengeLevel.passengerGoal
          ) {
            this.runEarnings += this.activeChallengeLevel.payoutFirst;
            this.triggerGameOver('COMPLETED');
          }

          this.onboardJobs.splice(i, 1);
          this.removeDropoffBeaconForJob(job.id);
          if (this.onboardJobs.length === 0) {
            this.onboardImpactCount = 0;
            if (this.streetChatter?.kind === 'GIST') this.streetChatter = null;
          }
          this.syncOnboardVisuals();
          this.audio.playCash();
          // Spawn distinct tinted GLB passenger stepping OUT onto the destination curb!
          const dropKey = this.pickDistinctCivilianKey(job.id, true);
          const dropCloned = dropKey ? this.assets.clone(dropKey) : null;
          if (dropCloned && dropKey) {
            this.tintCharacterClone(dropCloned.group, dropKey, job.id * 7 + 3);
            let dropMixer: THREE.AnimationMixer | undefined;
            if (dropCloned.animations.length > 0) {
              dropMixer = new THREE.AnimationMixer(dropCloned.group);
              const walkClip =
                dropCloned.animations.find((c) => /walk|move/i.test(c.name)) || dropCloned.animations[0];
              dropMixer.clipAction(walkClip).play();
              dropMixer.update(0.1);
            }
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
              mixer: dropMixer,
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

    // Update animated 3D boarding & drop-off passengers — STRICTLY via left/right SIDE door openings!
    const kekeRightX = Math.cos(this.heading);
    const kekeRightZ = -Math.sin(this.heading);
    for (let i = this.boardingAnims.length - 1; i >= 0; i--) {
      const ba = this.boardingAnims[i];
      ba.t += dt;
      const u = Math.min(1, ba.t / ba.duration);
      const ease = u * u * (3 - 2 * u);
      const sideRefX = ba.kind === 'ENTERING' ? ba.startX - this.px : ba.endX - ba.startX;
      const sideRefZ = ba.kind === 'ENTERING' ? ba.startZ - this.pz : ba.endZ - ba.startZ;
      const sideSign = sideRefX * kekeRightX + sideRefZ * kekeRightZ >= 0 ? 1 : -1;
      const doorX = this.px + kekeRightX * sideSign * 1.22;
      const doorZ = this.pz + kekeRightZ * sideSign * 1.22;
      const startX = ba.kind === 'ENTERING' ? ba.startX : doorX;
      const startZ = ba.kind === 'ENTERING' ? ba.startZ : doorZ;
      const tx = ba.kind === 'ENTERING' ? doorX : ba.endX;
      const tz = ba.kind === 'ENTERING' ? doorZ : ba.endZ;
      const curX = THREE.MathUtils.lerp(startX, tx, ease);
      const curZ = THREE.MathUtils.lerp(startZ, tz, ease);
      ba.group.position.set(curX, 0.04 + Math.abs(Math.sin(ba.t * 11)) * 0.06, curZ);
      const moveDx = tx - startX;
      const moveDz = tz - startZ;
      if (Math.hypot(moveDx, moveDz) > 0.08) {
        // Riders face straight into the side door on entry and directly toward the curb on exit
        ba.group.rotation.y = Math.atan2(moveDx, moveDz);
      }
      ba.group.rotation.x = 0.025;
      ba.group.rotation.z = Math.sin(ba.t * 10) * 0.025;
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

    for (const p of this.sparkPool) {
      if (p.life > 0) {
        p.life -= dt;
        p.mesh.position.addScaledVector(p.vel, dt);
        p.vel.y -= 11.5 * dt;
        p.mesh.rotation.x += dt * 12;
        p.mesh.rotation.y += dt * 9;
        p.mesh.scale.setScalar(Math.max(0.01, (p.life / p.maxLife) * 1.15));
        if (p.life <= 0) p.mesh.visible = false;
      }
    }

    for (const cs of this.crashSprites) {
      if (cs.life > 0) {
        cs.life -= dt;
        cs.sprite.position.y += cs.vy * dt;
        cs.vy *= 0.88;
        const t = Math.max(0, cs.life / cs.maxLife);
        cs.sprite.scale.setScalar(1.3 + (1 - t) * 1.25);
        (cs.sprite.material as THREE.SpriteMaterial).opacity = t > 0.35 ? 1 : t / 0.35;
        if (cs.life <= 0) cs.sprite.visible = false;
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

    if (this.driverIntroActive || this.onFoot) {
      const fx = Math.sin(this.driverFootHeading);
      const fz = Math.cos(this.driverFootHeading);
      if (this.driverIntroActive) {
        _v1.set(this.driverFootX - fx * 4.8 + 2.2, this.py + 2.45, this.driverFootZ - fz * 4.8);
        this.camera.position.lerp(_v1, reduced ? 1 : 1 - Math.exp(-5.0 * dt));
        this.camera.lookAt(this.px, this.py + 1.15, this.pz);
      } else {
        _v1.set(this.driverFootX - fx * 4.8, this.py + 2.55, this.driverFootZ - fz * 4.8);
        this.camera.position.lerp(_v1, reduced ? 1 : 1 - Math.exp(-7.0 * dt));
        this.camera.lookAt(this.driverFootX + fx * 1.6, this.py + 1.25, this.driverFootZ + fz * 1.6);
      }
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, 54, 5, dt);
      this.camera.updateProjectionMatrix();
      return;
    }

    const mode = this.save.settings.cameraMode;
    const fwdX = Math.sin(this.heading);
    const fwdZ = Math.cos(this.heading);
    const spec = this.getActiveVehicleSpec();
    const speedRatio = Math.min(1, Math.abs(this.speed) / (spec.maxSpeed * 0.84));

    const isPortrait = this.camera.aspect < 0.85;
    const isReversing = this.speed < -0.6;
    if (isReversing && this.screen === 'PLAYING') {
      this.audio.playReverseBeep();
    }
    const speedPull = reduced ? 0 : speedRatio * 1.32 + (isReversing ? 0.95 : 0) + (this.driftBoostTimer > 0 ? 0.65 : 0);
    let camBack = (isPortrait ? 7.2 : 6.4) + speedPull;
    let camUp = (isPortrait ? 3.85 : 3.25) + (this.onFlyover ? 0.35 : 0);
    let lookAhead = (isPortrait ? 2.8 : 3.6) + (reduced ? 0 : speedRatio * 2.8);
    let targetFov = (isPortrait ? 64 : 58) + (reduced ? 0 : speedRatio * 7.5 + (this.driftBoostTimer > 0 ? 5.2 : 0));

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
      targetFov = 68 + (reduced ? 0 : speedRatio * 5 + (this.driftBoostTimer > 0 ? 3.5 : 0));
    }

    // Gentle cornering & drift velocity-offset look lead so drifts look heroic & oncoming lanes stay visible
    const rightX = Math.cos(this.heading);
    const rightZ = -Math.sin(this.heading);
    const driftCamLag = mode === 'COCKPIT' || reduced ? 0 : -this.visualSlipAngle * 2.6;
    const steerLead = mode === 'COCKPIT' || reduced ? 0 : -this.steerAngle * Math.min(1, Math.abs(this.speed) / 8) * 2.9;

    _v1.set(
      this.px - fwdX * camBack + rightX * driftCamLag * 0.55,
      this.py + camUp + (mode === 'COCKPIT' ? this.suspBumpY * 0.85 : this.suspBumpY * 0.2),
      this.pz - fwdZ * camBack + rightZ * driftCamLag * 0.55,
    );

    // Camera wall/building collision sweep so chase cameras NEVER clip inside Kano structures
    if (mode !== 'COCKPIT' && this.world?.colliders) {
      const originX = this.px;
      const originZ = this.pz;
      const desiredX = _v1.x;
      const desiredZ = _v1.z;
      const camPad = 0.65;
      let safeT = 1.0;
      const steps = 6;
      for (let s = 1; s <= steps; s++) {
        const t = s / steps;
        const sx = originX + (desiredX - originX) * t;
        const sz = originZ + (desiredZ - originZ) * t;
        let hit = false;
        for (const box of this.world.colliders) {
          if (box.maxY !== undefined && this.py > box.maxY) continue;
          if (sx > box.minX - camPad && sx < box.maxX + camPad && sz > box.minZ - camPad && sz < box.maxZ + camPad) {
            hit = true;
            break;
          }
        }
        if (hit) {
          safeT = Math.max(0.28, (s - 1) / steps);
          break;
        }
      }
      if (safeT < 1.0) {
        _v1.x = originX + (desiredX - originX) * safeT;
        _v1.z = originZ + (desiredZ - originZ) * safeT;
        // Gently elevate over low kiosks while keeping line-of-sight clear
        _v1.y = Math.max(_v1.y, this.py + 2.85 + (1 - safeT) * 1.45);
      }
      // Guarantee camera never clips underneath asphalt or flyover deck
      const minCamY = this.getSurfaceElevation(_v1.x, _v1.z, this.py, this.onFlyover) + 0.85;
      if (_v1.y < minCamY) _v1.y = minCamY;
    }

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

    // Subtle cinematic banking roll into fast turns & drifts (respects reducedMotion & keeps horizon level in HIGH cam)
    const targetBank =
      reduced || mode === 'HIGH'
        ? 0
        : THREE.MathUtils.clamp(-this.yawVel * Math.abs(this.speed) * (mode === 'COCKPIT' ? 0.0022 : 0.0014), -0.048, 0.048);
    this.camBankAngle = THREE.MathUtils.damp(this.camBankAngle, targetBank, 7.2, dt);
    if (Math.abs(this.camBankAngle) > 0.0004) {
      this.camera.rotateZ(this.camBankAngle);
    }

    const nextFov = THREE.MathUtils.damp(this.camera.fov, targetFov, 4.8, dt);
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
      const locked =
        this.lockedPickupId !== null
          ? this.waitingPickups.find((w) => w.job.id === this.lockedPickupId)
          : undefined;
      let best = locked || this.waitingPickups[0];
      let bestD = locked
        ? Math.hypot(locked.job.originX - this.px, locked.job.originZ - this.pz)
        : Infinity;
      if (!locked) {
        for (const w of this.waitingPickups) {
          const d = Math.hypot(w.job.originX - this.px, w.job.originZ - this.pz);
          if (d < bestD) {
            bestD = d;
            best = w;
          }
        }
      }
      distToTarget = Math.round(bestD);
      targetBearing = Math.atan2(best.job.originX - this.px, best.job.originZ - this.pz) - this.heading;
    }

    const minimapEntities: MinimapEntity[] = [{ x: this.px, z: this.pz, kind: 'player', heading: this.heading }];
    FUEL_STATIONS.forEach((f) => minimapEntities.push({ x: f.x, z: f.z, kind: 'fuel' }));
    REPAIR_GARAGES.forEach((r) => minimapEntities.push({ x: r.x, z: r.z, kind: 'repair' }));
    STREET_STOPS.forEach((s) => minimapEntities.push({ x: s.x, z: s.z, kind: s.kind }));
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
      bankBalance: Number.isFinite(this.save.bankBalance) ? this.save.bankBalance : 8000,
      dailyEarnings: this.save.dailyEarnings,
      dailyBalanceTarget: 3500,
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
      weather: this.weatherSystem.state.active,
      weatherMode: this.weatherSystem.state.mode,
      weatherIntensity: this.weatherSystem.getIntensity(),
      weatherLabel: WEATHER_META[this.weatherSystem.state.active].label,
      weatherWetness: this.weatherSystem.state.wetness,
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
      onFoot: this.onFoot,
      driverIntroActive: this.driverIntroActive,
      canEnterKeke: this.onFoot && Math.hypot(this.driverFootX - this.px, this.driverFootZ - this.pz) <= 6.5,
      nearLifePlace: this.nearLifePlace
        ? {
            id: this.nearLifePlace.id,
            kind: this.nearLifePlace.kind,
            name: this.nearLifePlace.name,
            subtitle: this.nearLifePlace.subtitle,
            accentHex: this.nearLifePlace.accentHex,
          }
        : null,
      nearNpcTalk: this.nearNpcTalk,
      activeStreetStop: this.activeStreetStop,
      playerX: this.onFoot ? this.driverFootX : this.px,
      playerZ: this.onFoot ? this.driverFootZ : this.pz,
      playerHeading: this.onFoot ? this.driverFootHeading : this.heading,
      worldRadius: WORLD_HALF_SIZE,
      minimapEntities,
      noParkingAlert: this.noParkingAlert,
      onboardImpactCount: this.onboardImpactCount,
      autoPaused: this.autoPaused,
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
          isBuffering: st.isBuffering,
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
      raceCheckpointsHit: this.activeModeId === 'KEKE_RACE' || this.activeModeId === 'SPEED_FAST' ? this.raceCheckpointsHit : undefined,
      racePosition: this.activeModeId === 'KEKE_RACE' || this.activeModeId === 'SPEED_FAST' ? this.racePosition : undefined,
      raceTotalRacers: this.activeModeId === 'KEKE_RACE' ? (this.activeRaceBracket === 'TRIBE' ? 3 : 4) : undefined,
      raceCountdown: this.activeModeId === 'KEKE_RACE' && this.raceCountdown > 0 ? Math.ceil(this.raceCountdown) : 0,
      raceRivalName: this.activeModeId === 'KEKE_RACE' ? this.raceRivalName : undefined,
      raceRivalGapM: this.activeModeId === 'KEKE_RACE' ? this.raceRivalGapM : undefined,
      raceBracketLabel: this.activeModeId === 'KEKE_RACE' ? (this.activeRaceBracket === 'TRIBE' ? 'Tribe Cup' : 'Party Cup') : undefined,
      raceTeamLabel: this.activeModeId === 'KEKE_RACE' ? KEKE_RACE_TEAMS.find((t) => t.id === this.activeRaceTeamId)?.label : undefined,
      raceTeamEmblemUrl: this.activeModeId === 'KEKE_RACE' ? KEKE_RACE_TEAMS.find((t) => t.id === this.activeRaceTeamId)?.emblemUrl : undefined,
      raceLevelId: this.activeModeId === 'KEKE_RACE' ? this.activeChallengeLevel?.id : undefined,
      raceLevelTitle: this.activeModeId === 'KEKE_RACE' ? this.activeChallengeLevel?.title : undefined,
      raceTargetLabel:
        this.activeModeId === 'KEKE_RACE' && this.activeChallengeLevel
          ? this.activeChallengeLevel.passengerGoal > 0
            ? 'PAX'
            : 'GATES'
          : undefined,
      raceTargetProgress:
        this.activeModeId === 'KEKE_RACE' && this.activeChallengeLevel
          ? this.activeChallengeLevel.passengerGoal > 0
            ? this.runTrips
            : this.raceCheckpointsHit
          : undefined,
      raceTargetGoal:
        this.activeModeId === 'KEKE_RACE' && this.activeChallengeLevel
          ? this.activeChallengeLevel.passengerGoal > 0
            ? this.activeChallengeLevel.passengerGoal
            : this.activeChallengeLevel.gateGoal
          : undefined,
      nextRaceGateDist: this.activeModeId === 'KEKE_RACE' || this.activeModeId === 'SPEED_FAST' ? this.nextRaceGateDist : undefined,
      ghostActive: this.activeModeId === 'TIME_ATTACK' && Boolean(this.ghostGroup),
      activeChapterTitle: getChapterById(this.activeChapterId)?.title,
      nearbyAdId: this.nearbyAdId,
      nearbyAdLabel: this.nearbyAdLabel,
      shieldSec: this.shieldTimer > 0 ? Math.ceil(this.shieldTimer) : 0,
      turboSec: this.turboTimer > 0 ? Math.ceil(this.turboTimer) : 0,
      gems: this.gemsCollected,
      nearMissCount: this.nearMissCount,
      canFightKarota: this.canFightKarota && !this.karotaFight && this.karotaFightCooldown <= 0,
      kekeDistM: this.onFoot ? Math.round(Math.hypot(this.driverFootX - this.px, this.driverFootZ - this.pz)) : 0,
      kekeBearingDeg: this.onFoot
        ? Math.round(
            THREE.MathUtils.radToDeg(
              Math.atan2(this.px - this.driverFootX, this.pz - this.driverFootZ) - this.driverFootHeading,
            ),
          )
        : 0,
      incomingFamilyCall: this.incomingFamilyCall
        ? {
            id: this.incomingFamilyCall.id,
            caller: this.incomingFamilyCall.caller,
            role: this.incomingFamilyCall.role,
            message: this.incomingFamilyCall.message,
            choices: this.incomingFamilyCall.choices.map((c) => ({
              id: c.id,
              label: c.label,
              hint: c.hint,
            })),
          }
        : null,
      pendingEtiquettePrompt: this.pendingEtiquettePrompt,
      prayerAlert: this.prayerAlert,
      partWear: {
        tyres: Math.round(this.partWear.tyres),
        brakes: Math.round(this.partWear.brakes),
        chain: Math.round(this.partWear.chain),
        engineTemp: Math.round(this.engineTemp),
      },
      fuelPumpState:
        this.activeFuelPumpIdx >= 0
          ? (() => {
              const mode = this.getFuelPumpMode(this.activeFuelPumpIdx);
              const spec = FUEL_PUMP_STATES[mode];
              const baseRate = Math.max(10, this.save.fuelPricePerPct || 25);
              return {
                mode,
                label: spec.label,
                pricePerPct: Math.max(8, Math.round(baseRate * spec.priceMultiplier)),
              };
            })()
          : null,
      shiftLedger: (() => {
        const exp = this.save.todayExpenses;
        const grossFares = Math.round(this.save.dailyEarnings || 0);
        const fuelSpend = Math.round(exp?.fuel || 0);
        const repairSpend = Math.round(exp?.repairs || 0);
        const fines = Math.round(exp?.fines || 0);
        const ownerQuota = DAILY_OWNER_QUOTA;
        const netProfit = grossFares - fuelSpend - repairSpend - fines - ownerQuota;
        return {
          grossFares,
          fuelSpend,
          repairSpend,
          fines,
          ownerQuota,
          netProfit,
          quotaMet: grossFares >= ownerQuota,
          routeTier: resolveRouteReputationTier(this.save.communityRespect || 0),
        };
      })(),
      faithWaveActive: (() => {
        const hr = (this.timeOfDay * 24) % 24;
        const isSunday = (this.save.dayNumber || 1) % 7 === 0;
        const hit = FAITH_ADVISORY_ZONES.find(
          (z) => (z.kind !== 'CHURCH' || isSunday) && hr >= z.startHour && hr <= z.endHour,
        );
        return hit ? { title: hit.title, timeLabel: hit.timeLabel, demandBoost: hit.demandBoost } : null;
      })(),
      karotaFight: this.karotaFight
        ? {
            officerName: this.karotaFight.officerName,
            driverGrip: Math.round(this.karotaFight.driverGrip),
            officerHp: Math.round(this.karotaFight.officerHp),
            playerStamina: Math.round(this.karotaFight.playerStamina),
            cooldown: this.karotaFight.cooldown,
            incomingSwing: this.karotaFight.incomingSwing,
            dodging: this.karotaFight.dodgingTimer > 0,
            negotiateCost: this.karotaFight.negotiateCost,
          }
        : null,
      gameOver: this.gameOver,
    });
  }

  private getFuelPumpMode(stationIdx: number): FuelPumpMode {
    const modes: FuelPumpMode[] = ['normal', 'queue', 'surge'];
    return modes[(stationIdx + (this.save.dayNumber || 1)) % modes.length];
  }

  private checkPrayerAndChurchAlerts(): void {
    if (this.screen !== 'PLAYING') return;
    const hoursFloat = (this.timeOfDay * 24) % 24;
    const day = this.save.dayNumber || 1;
    const schedule: Array<{
      id: string;
      title: string;
      timeLabel: string;
      message: string;
      kind: 'ISLAMIC' | 'CHURCH';
      match: boolean;
    }> = [
      {
        id: `d${day}-subh`,
        title: 'Subh Prayer Time',
        timeLabel: '5:35 AM',
        message: 'Time for Subh (Fajr) prayer. Pull over safely or visit Emirate Central Mosque.',
        kind: 'ISLAMIC',
        match: hoursFloat >= 5.58 && hoursFloat <= 5.85,
      },
      {
        id: `d${day}-zuhr`,
        title: 'Zuhr Prayer Time',
        timeLabel: '12:45 PM – 2:00 PM',
        message: 'Time for Zuhr prayer. You can park safely at the Mosque entrance.',
        kind: 'ISLAMIC',
        match: hoursFloat >= 12.75 && hoursFloat <= 14.0,
      },
      {
        id: `d${day}-asr`,
        title: 'Asr Prayer Time',
        timeLabel: '3:40 PM – 4:00 PM',
        message: 'Time for Asr prayer. Remember to excuse any onboard passengers politely.',
        kind: 'ISLAMIC',
        match: hoursFloat >= 15.67 && hoursFloat <= 16.0,
      },
      {
        id: `d${day}-maghrib`,
        title: 'Maghrib Prayer Time',
        timeLabel: '6:10 PM',
        message: 'Sunset — time for Maghrib prayer at Emirate Central Mosque.',
        kind: 'ISLAMIC',
        match: hoursFloat >= 18.17 && hoursFloat <= 18.45,
      },
      {
        id: `d${day}-ishai`,
        title: 'Ishai Prayer Time',
        timeLabel: '7:20 PM',
        message: 'Evening — time for Ishai prayer before wrapping up the day.',
        kind: 'ISLAMIC',
        match: hoursFloat >= 19.33 && hoursFloat <= 19.65,
      },
      {
        id: `d${day}-church`,
        title: 'Sunday Church Service',
        timeLabel: 'Sunday Morning',
        message: "Sunday service is open at St. George's Chapel in Sabon Gari.",
        kind: 'CHURCH',
        match: day % 7 === 0 && hoursFloat >= 8.5 && hoursFloat <= 11.2,
      },
    ];
    for (const s of schedule) {
      if (s.match && !this.alertedPrayerKeys.has(s.id)) {
        this.alertedPrayerKeys.add(s.id);
        this.prayerAlert = {
          id: s.id,
          title: s.title,
          timeLabel: s.timeLabel,
          message: s.message,
          kind: s.kind,
        };
        this.audio.playPickup();
        break;
      }
    }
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
    if (Math.hypot(e.clientX - this.adTapStart.x, e.clientY - this.adTapStart.y) > 8) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    this.adPointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this.adPointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this.adRaycaster.setFromCamera(this.adPointerNdc, this.camera);

    // 1. Check interactive 3D passenger dialogue speech bubbles FIRST
    if (this.screen === 'PLAYING' && this.speechBubblePool.length > 0) {
      const bubbleHits = this.adRaycaster.intersectObjects(this.speechBubblePool, false);
      const visibleHit = bubbleHits.find((h) => h.object.visible && h.distance < 55);
      if (visibleHit) {
        const sp = visibleHit.object;
        const kind = sp.userData.bubbleKind;
        if (kind === 'pickup') {
          const pid = Number(sp.userData.pickupId);
          const idx = this.waitingPickups.findIndex((w) => w.job.id === pid);
          if (idx >= 0) {
            const target = this.waitingPickups[idx];
            const dist = Math.hypot(target.job.originX - this.px, target.job.originZ - this.pz);
            if (dist < 14 && Math.abs(this.speed) < 16) {
              this.boardWaitingPickupAtIndex(idx);
              this.emitHud();
              return;
            }
            this.lockedPickupId = pid;
            this.audio.speakDestination(target.job.destinationName, false);
            this.setStreetChatter(
              'HOLLER',
              target.job.passengerName,
              `Waiting! To ${target.job.destinationName} · ₦${target.job.baseFare}`,
              4.2,
            );
            this.pushNotification(
              `Hailed ${target.job.passengerName}`,
              `Pull up for ${target.job.destinationName} (₦${target.job.baseFare}).`,
              'info',
            );
            this.emitHud();
            return;
          }
        } else if (kind === 'stop') {
          const qIdx = Number(sp.userData.queueIndex);
          const qs = this.queueStops[qIdx];
          if (qs) {
            this.audio.speakDestination(qs.destinationName, false);
            this.setStreetChatter(
              'HOLLER',
              qs.name,
              `${qs.waitingMeshes.length} waiting → ${qs.destinationName} (+₦${qs.queueBonus})`,
              4.2,
            );
            this.emitHud();
            return;
          }
        }
      }
    }

    // 2. Fall through to RuffNeck 3D billboard taps
    if (!this.callbacks.onAdTap || this.ruffneckAdHitMeshes.length === 0) return;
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
    const activeIncomplete = pool.filter((c) => !completed.includes(c.id));
    const allIncomplete = NAIJA_CHALLENGES.filter((c) => !completed.includes(c.id));
    const score = (c: (typeof NAIJA_CHALLENGES)[number]) => {
      const p = getChallengeMetricValue(this.save, c.metric);
      return p >= c.target ? 2 : p / Math.max(1, c.target);
    };
    const chosen =
      [...activeIncomplete].sort((a, b) => score(b) - score(a))[0] ||
      [...allIncomplete].sort((a, b) => score(b) - score(a))[0] ||
      pool[0];
    if (!chosen) return null;
    const rawProgress = getChallengeMetricValue(this.save, chosen.metric);
    const progress = Math.min(rawProgress, chosen.target);
    const remaining = Math.max(
      0,
      chosen.metric === 'distanceKm'
        ? Number((chosen.target - progress).toFixed(2))
        : Math.ceil(chosen.target - progress),
    );
    const ready = getReadyRewardsSummary(this.save);
    return {
      id: chosen.id,
      culture: chosen.culture,
      greeting: chosen.greeting,
      title: chosen.title,
      accentHex: chosen.accentHex,
      metric: chosen.metric,
      progress,
      target: chosen.target,
      remaining,
      rewardCash: chosen.rewardCash,
      done: rawProgress >= chosen.target,
      readyCount: ready.count,
      readyCash: ready.totalCash,
    };
  }

  private checkMissionProgressNotification(): void {
    const m = this.getActiveMissionSnapshot();
    if (!m) return;
    const isDiscrete = m.metric !== 'distanceKm' && m.metric !== 'driftMeters' && m.metric !== 'earnings';
    const bucket = Math.floor((m.progress / Math.max(1, m.target)) * 4);

    if (this.trackedMissionId !== m.id) {
      this.trackedMissionId = m.id;
      this.trackedMissionProgress = m.progress;
      this.trackedMissionBucket = bucket;
      return;
    }

    if (m.progress <= this.trackedMissionProgress) return;

    const wasDone = this.trackedMissionProgress >= m.target;
    this.trackedMissionProgress = m.progress;

    if (m.done && !wasDone) {
      this.trackedMissionBucket = 4;
      this.audio.playPickup();
      this.pushNotification(
        `Mission Complete! +₦${m.rewardCash.toLocaleString('en-NG')} Cash`,
        `${m.title} done — tap Mission to collect your money!`,
        'positive',
      );
      this.missionNotifCooldown = 3.5;
      return;
    }

    const shouldNotify = isDiscrete || bucket > this.trackedMissionBucket;
    this.trackedMissionBucket = Math.max(this.trackedMissionBucket, bucket);
    if (!shouldNotify || this.missionNotifCooldown > 0) return;

    const doneStr = formatMissionValue(m.metric, m.progress);
    const targetStr = formatMissionValue(m.metric, m.target);
    const leftStr = formatMissionValue(m.metric, m.remaining);
    this.pushNotification(
      `Mission: ${doneStr}/${targetStr} (${leftStr} left)`,
      `${m.title} · +₦${m.rewardCash.toLocaleString('en-NG')} cash reward`,
      'info',
    );
    this.missionNotifCooldown = 4.2;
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

      // Adaptive DPR governor: reacts swiftly on budget Android phones while keeping embedded iframes sharp
      if (!this.isSoftwareGl && this.screen === 'PLAYING' && this.assetsReady) {
        const floorDpr = window.devicePixelRatio >= 1.5 ? 1.15 : 1.0;
        if (this.fpsValue > 0 && this.fpsValue < 26) {
          this.lowFpsAccum += stepDt;
          this.highFpsAccum = 0;
          if (this.lowFpsAccum >= 1.0 && this.adaptiveDpr > floorDpr) {
            this.adaptiveDpr = Math.max(floorDpr, Number((this.adaptiveDpr - 0.15).toFixed(2)));
            this.renderer.setPixelRatio(this.adaptiveDpr);
            this.composer?.setPixelRatio(this.adaptiveDpr);
            this.lowFpsAccum = 0;
          }
        } else if (this.fpsValue >= 54) {
          this.highFpsAccum += stepDt;
          this.lowFpsAccum = 0;
          if (this.highFpsAccum >= 4.5 && this.adaptiveDpr < this.maxPresetDpr) {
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
    if (this.missionNotifCooldown > 0) {
      this.missionNotifCooldown = Math.max(0, this.missionNotifCooldown - dt);
    }
    if (this.screen === 'PLAYING' && this.assetsReady) {
      this.missionCheckAccum += dt;
      if (this.missionCheckAccum >= 0.45) {
        this.missionCheckAccum = 0;
        this.checkMissionProgressNotification();
      }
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
      if (this.hitstopTimer > 0) {
        this.hitstopTimer = Math.max(0, this.hitstopTimer - dt);
        this.updateCamera(dt);
      } else if (this.screen === 'PLAYING' && !this.pendingScenario && !this.arrestState) {
        if (this.karotaFight) {
          this.speed *= 0.6;
          this.lateralVel = 0;
          const f = this.karotaFight;
          f.cooldown = Math.max(0, f.cooldown - dt);
          if (f.dodgingTimer > 0) f.dodgingTimer = Math.max(0, f.dodgingTimer - dt);
          f.playerStamina = Math.min(100, f.playerStamina + dt * 22);
          f.driverGrip = Math.max(0, f.driverGrip - dt * 8.5);
          // Telegraphed officer counter-swing rhythm
          f.swingTimer -= dt;
          if (f.swingTimer <= 0.9 && f.swingTimer > 0 && !f.incomingSwing) {
            f.incomingSwing = true;
            this.audio.playWhistle();
          } else if (f.swingTimer <= 0) {
            if (f.dodgingTimer > 0) {
              f.driverGrip = Math.min(100, f.driverGrip + 10);
            } else {
              f.driverGrip = Math.max(0, f.driverGrip - 14);
              this.shakeTime = 0.14;
              this.shakeMag = 0.22;
              this.audio.playPunchImpact(false);
            }
            f.incomingSwing = false;
            f.swingTimer = 3.2;
          }
          if (f.officerRef) f.officerRef.group.rotation.x = THREE.MathUtils.lerp(f.officerRef.group.rotation.x, f.incomingSwing ? 0.26 : 0, Math.min(1, dt * 8));
          if (f.driverGrip <= 0) {
            const title = f.officerName;
            this.karotaFight = null;
            this.arrestState = {
              tickets: [...this.activeTickets],
              penaltyFine: ARREST_PENALTY_FINE,
              totalOwed: ARREST_PENALTY_FINE + this.activeTickets.reduce((s, t) => s + t.fine, 0),
              officerTitle: title,
            };
            this.audio.playWhistle();
            this.pushNotification('Overpowered!', 'KAROTA detained your Keke — settle the fine to roll again.', 'warning');
          }
        } else {
          this.updatePhysics(dt);
        }
      } else {
        this.audio.update(0, 0, false, this.getSunClock().phase === 'Night', dt, this.inMarketNoise);
      }
      if (this.shieldTimer > 0) this.shieldTimer = Math.max(0, this.shieldTimer - dt);
      if (this.turboTimer > 0) this.turboTimer = Math.max(0, this.turboTimer - dt);
      if (this.nearMissCooldown > 0) this.nearMissCooldown = Math.max(0, this.nearMissCooldown - dt);
      if (this.karotaFightCooldown > 0) this.karotaFightCooldown = Math.max(0, this.karotaFightCooldown - dt);
      if (this.screen === 'PLAYING' && !this.arrestState) {
        const px = this.onFoot ? this.driverFootX : this.px;
        const pz = this.onFoot ? this.driverFootZ : this.pz;
        // Driver can ALWAYS step out to fight/punch KAROTA officers (anywhere on foot or within 32m of a post!)
        this.canFightKarota = this.onFoot || this.karotaPosts.some((kp) => Math.hypot(px - kp.x, pz - kp.z) < 32);
        const nowSec = now * 0.001;
        for (const art of this.roadArtifacts) {
          if (art.respawnTimer > 0) {
            art.respawnTimer = Math.max(0, art.respawnTimer - dt);
            art.group.visible = art.respawnTimer <= 0;
            continue;
          }
          art.group.visible = true;
          const core = art.group.children[1];
          const ring = art.group.children[2];
          if (core) {
            core.rotation.y += dt * 1.9;
            core.position.y = 1.05 + Math.sin(nowSec * 2.8 + art.phase) * 0.16;
          }
          if (ring) {
            ring.rotation.x += dt * 1.4;
            ring.rotation.y -= dt * 1.1;
          }
          if (Math.hypot(px - art.x, pz - art.z) < 2.85) {
            art.respawnTimer = 26;
            art.group.visible = false;
            this.audio.playPickup();
            if (art.kind === 'SHIELD') {
              this.shieldTimer = 12;
              this.pushNotification('Shield Active (12s)!', 'Blocks your next collision damage!', 'positive');
            } else if (art.kind === 'TURBO') {
              this.turboTimer = 6;
              this.pushNotification('Turbo Boost (6s)!', '+38% Keke top speed — hang tight!', 'positive');
            } else if (art.kind === 'GEM') {
              this.gemsCollected += 1;
              this.runScorePoints += 250;
              this.healthLocal = Math.min(100, this.healthLocal + 15);
              this.callbacks.onSaveMutate((prev) => ({ ...prev, scorePoints: prev.scorePoints + 250 }));
              this.pushNotification('Life Saver Gem!', '+1 Gem · +250 pts · +15% health!', 'positive');
            } else if (art.kind === 'FUEL') {
              this.fuelLocal = Math.min(100, this.fuelLocal + 35);
              this.pushNotification('Fuel Jerrycan!', '+35% Fuel tank refill!', 'positive');
            } else if (art.kind === 'ARMOR') {
              this.healthLocal = Math.min(100, this.healthLocal + 35);
              this.pushNotification('Equipment Kit!', '+35% Keke armor & body repair!', 'positive');
            } else {
              this.runScorePoints += 400;
              this.runEarnings += 1000;
              this.callbacks.onSaveMutate((prev) => ({
                ...prev,
                cash: prev.cash + 1000,
                scorePoints: prev.scorePoints + 400,
              }));
              this.audio.playCash();
              this.pushNotification('Golden Kano Artifact!', '+₦1,000 cash · +400 score pts!', 'positive');
            }
          }
        }
      }
      if (this.hitstopTimer <= 0 && this.screen !== 'PAUSED' && !this.pendingScenario && !this.arrestState) {
        this.updateTrafficAndPeds(dt, now * 0.001);
        this.updateRaceRivals(dt, now * 0.001);
        this.updateGhostKeke(dt, now * 0.001);
        this.updateDayNight(dt, now * 0.001);
        if (this.screen === 'PLAYING' || !this.isMobileDevice) {
          this.checkPlayerRedLight(dt);
          this.updateEnforcementSystems(dt, now * 0.001);
          this.updateAnimals(dt, now * 0.001);
        }
      }
      this.updateSpeechBubbles(now * 0.001);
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
      this.checkPrayerAndChurchAlerts();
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
    else if (e.code === 'KeyR' && this.screen === 'PLAYING') this.nextRadioStation();
    else if (e.code === 'KeyE' && this.screen === 'PLAYING') this.interactStation();
    else if (e.code === 'KeyF' && this.screen === 'PLAYING') this.toggleOnFoot();
    else if (e.code === 'KeyP' && this.screen === 'PLAYING') this.punchKarota();
  };

  private updateLifeProximity(px: number, pz: number): void {
    let bestPlace: LifePlace | null = null;
    let bestPlaceD = Infinity;
    for (const lp of KANO_LIFE_PLACES) {
      const d = Math.hypot(px - lp.x, pz - lp.z);
      if (d <= lp.radius && d < bestPlaceD) {
        bestPlaceD = d;
        bestPlace = lp;
      }
    }
    this.nearLifePlace = bestPlace;

    let bestNpc: { name: string; dist: number } | null = null;
    const talkRadius = this.onFoot ? 7.5 : 8.5;
    if (this.onFoot || Math.abs(this.speed) < 5.0) {
      for (const p of this.peds) {
        const wx = p.axis === 'x' ? p.pos : p.fixedCoord;
        const wz = p.axis === 'z' ? p.pos : p.fixedCoord;
        const d = Math.hypot(px - wx, pz - wz);
        if (d <= talkRadius && (!bestNpc || d < bestNpc.dist)) {
          const label =
            p.role === 'hausa-man'
              ? 'Kano Resident'
              : p.role === 'hijab-woman'
                ? 'Sister in Kano'
                : p.role === 'hawker-female'
                  ? 'Market Trader'
                  : 'Kano Neighbor';
          bestNpc = { name: label, dist: Math.round(d) };
        }
      }
    }
    this.nearNpcTalk = bestNpc;
  }

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private handleBlur = (): void => {
    this.keys.clear();
    this.touchInput = { throttle: 0, steer: 0, brake: 0, drift: false };
    if (this.screen === 'PLAYING' && !this.disposed) {
      this.autoPaused = true;
      this.setScreen('PAUSED');
      this.emitHud();
    }
  };

  private handleVisibilityChange = (): void => {
    if (this.disposed) return;
    if (document.hidden) {
      this.keys.clear();
      this.touchInput = { throttle: 0, steer: 0, brake: 0, drift: false };
      this.hiddenPaused = true;
      if (this.screen === 'PLAYING') {
        this.autoPaused = true;
        this.setScreen('PAUSED');
        this.emitHud();
      }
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
    window.clearTimeout(this.stage2TimerId);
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
    this.roadSignTextureCache.forEach((t) => t.dispose());
    this.roadSignTextureCache.clear();
    this.teamEmblemTextureCache.forEach((t) => t.dispose());
    this.teamEmblemTextureCache.clear();
    this.keke?.dispose();
    this.world?.dispose();
    this.navChevronGeo.dispose();
    this.navChevronMat.dispose();
    this.sharedShadowGeo.dispose();
    this.sharedShadowMat?.dispose();
    this.clearRaceRivals();
    this.clearGhostKeke();
    this.disposeSpeechBubbles();
    this.raceGateGroup.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        m.geometry?.dispose();
        if (Array.isArray(m.material)) m.material.forEach((mt) => mt.dispose());
        else m.material?.dispose();
      }
    });
    this.sky.dispose();
    this.weatherSystem.dispose();
    this.textures.dispose();
    this.scene.environment?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentElement === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
