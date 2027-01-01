import {
  CameraMode,
  CareerSave,
  DailyExpenses,
  DriverAvatarId,
  DriverTraitId,
  GameSettings,
  GraphicsPreset,
  HealthStatus,
  LanguageCode,
  LifeProfilePrefs,
  NaijaCulture,
  PersistentNpc,
  PowertrainType,
  RelationshipMoment,
  RelationshipStage,
  RoadTrafficMode,
  SocialMeters,
  TimeOfDayMode,
  WeatherMode,
} from './types';

export const SAVE_VERSION = 2;
export const STORAGE_KEY = 'kano_run_career_v1';
export const STORAGE_BACKUP_KEY = 'kano_run_career_backup_v1';
export const LOCAL_PLAYER_COUNT_KEY = 'kano_run_player_count_v1';
export const LOCAL_SEEN_PROFILES_KEY = 'kano_run_seen_profiles_v1';
export const LOCAL_LEADERBOARD_KEY = 'kano_run_leaderboard_v1';

export interface LocalLeaderboardEntry {
  id: string;
  playerName: string;
  playerLocation: string;
  tribe: NaijaCulture;
  bestScore: number;
  totalEarnings: number;
  tripsCompleted: number;
  rating: number;
  achievementsCount: number;
  updatedAt: string;
}

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getBrowserStorage(): StorageLike | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function emptyDailyExpenses(): DailyExpenses {
  return { fuel: 0, repairs: 0, food: 0, family: 0, fines: 0, savings: 0 };
}

export function resolveEffectiveGraphicsPreset(preset: GraphicsPreset): Exclude<GraphicsPreset, 'AUTO'> {
  if (preset !== 'AUTO') return preset;
  return detectGraphicsPreset();
}

export function detectGraphicsPreset(): Exclude<GraphicsPreset, 'AUTO'> {
  if (typeof window === 'undefined') return 'MEDIUM';
  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent) || window.innerWidth < 768;
  const cores = navigator.hardwareConcurrency || 4;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory || 4;

  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (gl) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const rendererStr = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
      gl.getExtension('WEBGL_lose_context')?.loseContext();
      if (/SwiftShader|llvmpipe|softpipe|Software/i.test(rendererStr)) {
        return 'MEDIUM';
      }
    } else {
      return 'LOW';
    }
  } catch {
    return 'LOW';
  }

  if (isMobile) {
    const lowAndroid = /Android\s([4-9]|10)\b/i.test(navigator.userAgent);
    return mem <= 4 || cores <= 4 || lowAndroid ? 'LOW' : 'MEDIUM';
  }
  if (cores >= 8 && mem >= 8) return 'HIGH';
  return 'MEDIUM';
}

export function getDefaultSettings(): GameSettings {
  const isTouch =
    typeof window !== 'undefined' &&
    ('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth < 900);
  const reducedMotion =
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  return {
    graphics: 'AUTO',
    language: 'en',
    timeOfDayMode: 'DAY',
    audioEnabled: true,
    audioVolume: 0.72,
    ambientVolume: 0.45,
    voiceVolume: 0.9,
    engineVolume: 0.75,
    radioVolume: 0.7,
    subtitlesEnabled: true,
    hausaDialogueEnabled: true,
    muteAll: false,
    touchControls: isTouch,
    cameraMode: 'CHASE',
    roadTrafficMode: 'TWO_WAY',
    weatherMode: 'AUTO',
    displayOrientation: 'AUTO',
    accessibility: {
      colorblindMode: false,
      highContrast: false,
      largeTouchTargets: isTouch,
      reducedMotion: Boolean(reducedMotion),
      showControlsHint: true,
    },
  };
}

export function getTodayIso(now = new Date()): string {
  return now.toISOString().slice(0, 10);
}

export function getDefaultLifeProfile(): LifeProfilePrefs {
  return {
    partnerName: 'Aisha',
    neighbourName: 'Malam Musa',
    friendName: 'Sani',
    footballTeam: 'Kano Pillars',
    musicTaste: 'Hausa music',
    movieChoice: 'Kannywood drama',
    religiousTopic: 'Hadith, character and everyday conduct',
    gatheringInterest: 'No group preference',
    speakerInterest: 'No specific speaker',
  };
}

export function getDefaultSocialMeters(): SocialMeters {
  return {
    love: 52,
    trust: 60,
    patience: 58,
    compassion: 62,
    respect: 60,
    joy: 56,
    anger: 14,
    resentment: 10,
    sadness: 12,
    grief: 5,
    stress: 28,
    neighbourTrust: 55,
  };
}

export function getDefaultNpcs(profile: LifeProfilePrefs = getDefaultLifeProfile()): PersistentNpc[] {
  return [
    {
      id: 'partner',
      name: profile.partnerName || 'Aisha',
      role: 'Partner',
      trust: 60,
      closeness: 55,
      respect: 62,
      tension: 12,
      lastNote: 'Checking in after a long day on Kano roads.',
    },
    {
      id: 'neighbour',
      name: profile.neighbourName || 'Malam Musa',
      role: 'Neighbour',
      trust: 56,
      closeness: 48,
      respect: 64,
      tension: 10,
      lastNote: 'Always greets you near the compound gate.',
    },
    {
      id: 'friend',
      name: profile.friendName || 'Sani',
      role: 'Friend',
      trust: 64,
      closeness: 66,
      respect: 60,
      tension: 8,
      lastNote: 'Fellow Mai Keke at Kofar Nassarawa park.',
    },
    {
      id: 'family',
      name: 'Gida (Home)',
      role: 'Family',
      trust: 70,
      closeness: 72,
      respect: 74,
      tension: 14,
      lastNote: 'Counting on steady Cefane & prayers.',
    },
    {
      id: 'mechanic',
      name: 'Mai Gyara Bello',
      role: 'Mechanic',
      trust: 58,
      closeness: 45,
      respect: 60,
      tension: 6,
      lastNote: 'Keeps your Keke engine & tyres reliable.',
    },
  ];
}

export function clampMeter(val: unknown, fallback: number): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(100, Math.round(n)));
}

export function createDefaultSave(now = new Date()): CareerSave {
  return {
    version: SAVE_VERSION,
    playerName: '',
    playerLocation: '',
    playerAvatar: 'hausa-man',
    profileSetupDone: false,
    resumeSnapshot: null,
    cash: 1200,
    bankBalance: 8000,
    scorePoints: 0,
    bestRunScore: 0,
    totalEarnings: 0,
    totalRewardsEarned: 0,
    dailyEarnings: 0,
    lastPlayDate: getTodayIso(now),
    streakDays: 1,
    dailyClaimedDate: '',
    xp: 0,
    level: 1,
    reputation: 4.5,
    totalRatings: 1,
    ratingSum: 4.5,
    tripsCompleted: 0,
    smoothTrips: 0,
    nightTrips: 0,
    distanceKm: 0,
    driftMeters: 0,
    fuel: 100,
    health: 100,
    // Real-life Kano driver state
    dayNumber: 1,
    energy: 92,
    mood: 80,
    communityRespect: 45,
    adashiBalance: 0,
    adashiDaysPaid: 0,
    kekeOwnershipBalance: 18000,
    ownsStarterKeke: false,
    hasPermit: false,
    familyPaidToday: false,
    fuelPricePerPct: 6,
    todayExpenses: emptyDailyExpenses(),
    // Fleet
    activeVehicleId: 'keke-classic',
    unlockedVehicles: ['keke-classic'],
    activePowertrain: 'PETROL',
    unlockedPowertrains: ['PETROL'],
    activePaintId: 'kano-yellow',
    unlockedPaints: ['kano-yellow'],
    upgrades: {
      engine: 0,
      tires: 0,
      tank: 0,
      suspension: 0,
    },
    claimedChallenges: [],
    claimedAchievements: [],
    completedNaijaChallenges: [],
    activeNaijaCulture: 'Hausa',
    driverTrait: 'trustworthy',
    relationshipStage: 'Single',
    girlfriendsCount: 0,
    kidsCount: 0,
    marriageSavings: 0,
    weddingTarget: 50000,
    healthStatus: 'Healthy',
    sicknessLabel: '',
    lifeProfile: getDefaultLifeProfile(),
    socialMeters: getDefaultSocialMeters(),
    npcs: getDefaultNpcs(),
    relationshipHistory: [
      {
        id: 'init-1',
        day: 1,
        title: 'Fresh start on Kano roads',
        impactText: 'Stay calm, trustworthy, and steady with your people.',
        tone: 'positive',
      },
    ],
    resolvedStoryIds: [],
    streakSavers: 2,
    claimedDailyTasks: [],
    weeklyBonusClaimed: false,
    hunger: 88,
    thirst: 86,
    hygiene: 90,
    stress: 18,
    happiness: 80,
    drivingPreset: 'BALANCED',
    ownershipMode: 'HIRE_PURCHASE',
    settings: getDefaultSettings(),
  };
}

function finiteNonNeg(val: unknown, fallback: number, max = Number.MAX_SAFE_INTEGER): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n) || n < 0) return fallback;
  return Math.min(max, n);
}

function finiteInt(val: unknown, fallback: number, min = 0, max = Number.MAX_SAFE_INTEGER): number {
  const n = typeof val === 'number' ? val : Number(val);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

function safeStringArray(val: unknown, fallback: string[]): string[] {
  if (!Array.isArray(val)) return [...fallback];
  return Array.from(new Set(val.filter((x): x is string => typeof x === 'string' && x.length > 0)));
}

const VALID_GFX: GraphicsPreset[] = ['AUTO', 'LOW', 'MEDIUM', 'HIGH', 'ULTRA'];
const VALID_LANGS: LanguageCode[] = ['en', 'ha', 'yo', 'ig'];
const VALID_TOD: TimeOfDayMode[] = ['CYCLE', 'DAWN', 'DAY', 'SUNSET', 'NIGHT'];
const VALID_CAM: CameraMode[] = ['CHASE', 'CLOSE', 'HIGH', 'COCKPIT'];
const VALID_AVATARS: DriverAvatarId[] = [
  'hausa-man',
  'executive',
  'dan-kano',
  'sabon-gari-bro',
  'zoo-road-captain',
  'dawanau-chief',
  'city-veteran',
  'hijab-woman',
  'keke-female',
  'student-girl',
];
const VALID_ROAD_MODES: RoadTrafficMode[] = ['TWO_WAY', 'ONE_WAY'];
const VALID_WEATHER: WeatherMode[] = ['AUTO', 'CLEAR', 'HARMATTAN', 'RAIN', 'STORM'];
const VALID_CULTURES: NaijaCulture[] = ['Hausa', 'Yoruba', 'Igbo'];
const VALID_POWERTRAINS: PowertrainType[] = ['PETROL', 'CNG', 'ELECTRIC'];
const VALID_REL_STAGES: RelationshipStage[] = ['Single', 'Dating', 'Engaged', 'Married'];
const VALID_TRAITS: DriverTraitId[] = [
  'trustworthy',
  'good-dresser',
  'introvert',
  'political',
  'stingy',
  'rough-driver',
  'romantic',
  'calm',
];
const VALID_HEALTH_STATUS: HealthStatus[] = ['Healthy', 'Tired', 'Sick'];

/**
 * Safely migrates and sanitizes any raw parsed save object (v0/v1 -> v2).
 * Protects against NaN, negative wallets, corrupted arrays, or invalid enums.
 */
export function migrateAndSanitizeSave(rawInput: unknown, now = new Date()): CareerSave {
  const defaults = createDefaultSave(now);
  if (!rawInput || typeof rawInput !== 'object') return defaults;

  const p = rawInput as Partial<CareerSave>;
  const today = getTodayIso(now);

  let streakDays = finiteInt(p.streakDays, 1, 1, 9999);
  let dailyEarnings = finiteNonNeg(p.dailyEarnings, 0);

  if (typeof p.lastPlayDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.lastPlayDate) && p.lastPlayDate !== today) {
    const prev = new Date(p.lastPlayDate).getTime();
    const cur = new Date(today).getTime();
    if (Number.isFinite(prev) && Number.isFinite(cur)) {
      const dayDiff = Math.round((cur - prev) / 86_400_000);
      if (dayDiff === 1) streakDays += 1;
      else if (dayDiff > 1) streakDays = 1;
      dailyEarnings = 0;
    }
  }

  const rawExp = (p.todayExpenses && typeof p.todayExpenses === 'object' ? p.todayExpenses : {}) as Partial<DailyExpenses>;
  const rawUp = (p.upgrades && typeof p.upgrades === 'object' ? p.upgrades : {}) as Partial<CareerSave['upgrades']>;
  const rawSet = (p.settings && typeof p.settings === 'object' ? p.settings : {}) as Partial<GameSettings>;
  const rawAcc = (rawSet.accessibility && typeof rawSet.accessibility === 'object' ? rawSet.accessibility : {}) as Partial<GameSettings['accessibility']>;

  const unlockedVehicles = safeStringArray(p.unlockedVehicles, defaults.unlockedVehicles);
  if (!unlockedVehicles.includes('keke-classic')) unlockedVehicles.unshift('keke-classic');

  const unlockedPaints = safeStringArray(p.unlockedPaints, defaults.unlockedPaints);
  if (!unlockedPaints.includes('kano-yellow')) unlockedPaints.unshift('kano-yellow');

  const unlockedPowertrains = safeStringArray(p.unlockedPowertrains, defaults.unlockedPowertrains).filter((x): x is PowertrainType =>
    VALID_POWERTRAINS.includes(x as PowertrainType),
  );
  if (!unlockedPowertrains.includes('PETROL')) unlockedPowertrains.unshift('PETROL');

  const activeVehicleId = typeof p.activeVehicleId === 'string' && unlockedVehicles.includes(p.activeVehicleId)
    ? p.activeVehicleId
    : 'keke-classic';

  const activePaintId = typeof p.activePaintId === 'string' && unlockedPaints.includes(p.activePaintId)
    ? p.activePaintId
    : 'kano-yellow';

  const activePowertrain = typeof p.activePowertrain === 'string' && unlockedPowertrains.includes(p.activePowertrain as PowertrainType)
    ? (p.activePowertrain as PowertrainType)
    : 'PETROL';

  const totalRatings = finiteInt(p.totalRatings, 1, 1);
  const ratingSum = finiteNonNeg(p.ratingSum, defaults.ratingSum);
  const reputation = Math.max(1.0, Math.min(5.0, Number((ratingSum / totalRatings).toFixed(2))));

  const kekeOwnershipBalance = finiteNonNeg(p.kekeOwnershipBalance, defaults.kekeOwnershipBalance, 18000);

  const rawResume =
    p.resumeSnapshot && typeof p.resumeSnapshot === 'object'
      ? (p.resumeSnapshot as unknown as Record<string, unknown>)
      : null;
  const resumeSnapshot =
    rawResume && typeof rawResume.routeId === 'string' && rawResume.routeId.length > 0
      ? {
          routeId: rawResume.routeId.slice(0, 64),
          modeId: (typeof rawResume.modeId === 'string' ? rawResume.modeId : 'CAREER') as NonNullable<CareerSave['resumeSnapshot']>['modeId'],
          px: Number.isFinite(Number(rawResume.px)) ? Math.max(-420, Math.min(420, Number(rawResume.px))) : 0,
          pz: Number.isFinite(Number(rawResume.pz)) ? Math.max(-420, Math.min(420, Number(rawResume.pz))) : 12,
          heading: Number.isFinite(Number(rawResume.heading)) ? Number(rawResume.heading) : 0,
          fuel: Math.max(0, Math.min(100, finiteNonNeg(rawResume.fuel, 100, 100))),
          health: Math.max(0, Math.min(100, finiteNonNeg(rawResume.health, 100, 100))),
          energy: Math.max(0, Math.min(100, finiteNonNeg(rawResume.energy, 80, 100))),
          savedAt: typeof rawResume.savedAt === 'string' ? rawResume.savedAt : now.toISOString(),
        }
      : null;

  const playerName =
    typeof p.playerName === 'string' ? p.playerName.trim().replace(/\s+/g, ' ').slice(0, 40) : '';
  const playerLocation =
    typeof p.playerLocation === 'string' ? p.playerLocation.trim().replace(/\s+/g, ' ').slice(0, 60) : '';

  return {
    version: SAVE_VERSION,
    playerName,
    playerLocation,
    playerAvatar:
      typeof p.playerAvatar === 'string' && VALID_AVATARS.includes(p.playerAvatar as DriverAvatarId)
        ? (p.playerAvatar as DriverAvatarId)
        : 'hausa-man',
    profileSetupDone: Boolean(p.profileSetupDone && playerName.length > 0 && playerLocation.length > 0),
    resumeSnapshot,
    cash: finiteNonNeg(p.cash, defaults.cash),
    scorePoints: finiteInt(p.scorePoints, 0),
    bankBalance: finiteNonNeg(p.bankBalance, 8000, 10_000_000),
    bestRunScore: finiteInt(p.bestRunScore, 0),
    totalEarnings: finiteNonNeg(p.totalEarnings, 0),
    totalRewardsEarned: finiteNonNeg(p.totalRewardsEarned, 0),
    dailyEarnings,
    lastPlayDate: today,
    streakDays,
    dailyClaimedDate: typeof p.dailyClaimedDate === 'string' ? p.dailyClaimedDate : '',
    xp: finiteNonNeg(p.xp, 0),
    level: finiteInt(p.level, 1, 1, 999),
    reputation,
    totalRatings,
    ratingSum,
    tripsCompleted: finiteInt(p.tripsCompleted, 0),
    smoothTrips: finiteInt(p.smoothTrips, 0),
    nightTrips: finiteInt(p.nightTrips, 0),
    distanceKm: finiteNonNeg(p.distanceKm, 0),
    driftMeters: finiteNonNeg(p.driftMeters, 0),
    fuel: Math.max(0, Math.min(100, finiteNonNeg(p.fuel, 100, 100))),
    health: Math.max(0, Math.min(100, finiteNonNeg(p.health, 100, 100))),
    dayNumber: finiteInt(p.dayNumber, 1, 1),
    energy: Math.max(0, Math.min(100, finiteNonNeg(p.energy, defaults.energy, 100))),
    mood: Math.max(0, Math.min(100, finiteNonNeg(p.mood, defaults.mood, 100))),
    communityRespect: Math.max(0, Math.min(100, finiteNonNeg(p.communityRespect, defaults.communityRespect, 100))),
    adashiBalance: finiteNonNeg(p.adashiBalance, 0),
    adashiDaysPaid: finiteInt(p.adashiDaysPaid, 0, 0, 4),
    kekeOwnershipBalance,
    ownsStarterKeke: Boolean(p.ownsStarterKeke) || kekeOwnershipBalance === 0,
    hasPermit: Boolean(p.hasPermit),
    familyPaidToday: Boolean(p.familyPaidToday),
    fuelPricePerPct: Math.max(4, Math.min(20, finiteNonNeg(p.fuelPricePerPct, 6, 20))),
    todayExpenses: {
      fuel: finiteNonNeg(rawExp.fuel, 0),
      repairs: finiteNonNeg(rawExp.repairs, 0),
      food: finiteNonNeg(rawExp.food, 0),
      family: finiteNonNeg(rawExp.family, 0),
      fines: finiteNonNeg(rawExp.fines, 0),
      savings: finiteNonNeg(rawExp.savings, 0),
    },
    activeVehicleId,
    unlockedVehicles,
    activePowertrain,
    unlockedPowertrains,
    activePaintId,
    unlockedPaints,
    upgrades: {
      engine: finiteInt(rawUp.engine, 0, 0, 3),
      tires: finiteInt(rawUp.tires, 0, 0, 3),
      tank: finiteInt(rawUp.tank, 0, 0, 3),
      suspension: finiteInt(rawUp.suspension, 0, 0, 3),
    },
    claimedChallenges: safeStringArray(p.claimedChallenges, []),
    claimedAchievements: safeStringArray(p.claimedAchievements, []),
    completedNaijaChallenges: safeStringArray(p.completedNaijaChallenges, []),
    activeNaijaCulture: VALID_CULTURES.includes(p.activeNaijaCulture as NaijaCulture)
      ? (p.activeNaijaCulture as NaijaCulture)
      : 'Hausa',
    driverTrait: VALID_TRAITS.includes(p.driverTrait as DriverTraitId) ? (p.driverTrait as DriverTraitId) : 'trustworthy',
    relationshipStage: VALID_REL_STAGES.includes(p.relationshipStage as RelationshipStage)
      ? (p.relationshipStage as RelationshipStage)
      : 'Single',
    girlfriendsCount: finiteInt(p.girlfriendsCount, 0, 0, 4),
    kidsCount: finiteInt(p.kidsCount, 0, 0, 8),
    marriageSavings: finiteNonNeg(p.marriageSavings, 0, 500000),
    weddingTarget: Math.max(10000, finiteNonNeg(p.weddingTarget, 50000, 500000)),
    healthStatus: VALID_HEALTH_STATUS.includes(p.healthStatus as HealthStatus) ? (p.healthStatus as HealthStatus) : 'Healthy',
    sicknessLabel: typeof p.sicknessLabel === 'string' ? p.sicknessLabel.slice(0, 60) : '',
    hunger: Math.max(0, Math.min(100, finiteNonNeg(p.hunger, defaults.hunger ?? 88, 100))),
    thirst: Math.max(0, Math.min(100, finiteNonNeg(p.thirst, defaults.thirst ?? 86, 100))),
    hygiene: Math.max(0, Math.min(100, finiteNonNeg(p.hygiene, defaults.hygiene ?? 90, 100))),
    stress: Math.max(0, Math.min(100, finiteNonNeg(p.stress, defaults.stress ?? 18, 100))),
    happiness: Math.max(0, Math.min(100, finiteNonNeg(p.happiness, defaults.happiness ?? 80, 100))),
    drivingPreset:
      p.drivingPreset === 'CASUAL' || p.drivingPreset === 'BALANCED' || p.drivingPreset === 'SIMULATION'
        ? p.drivingPreset
        : 'BALANCED',
    ownershipMode:
      p.ownershipMode === 'RENTED' || p.ownershipMode === 'HIRE_PURCHASE' || p.ownershipMode === 'OWNED'
        ? p.ownershipMode
        : Boolean(p.ownsStarterKeke) || kekeOwnershipBalance === 0
          ? 'OWNED'
          : 'HIRE_PURCHASE',
    lifeProfile: (() => {
      const def = getDefaultLifeProfile();
      const raw = (p.lifeProfile && typeof p.lifeProfile === 'object' ? p.lifeProfile : {}) as Partial<LifeProfilePrefs>;
      const str = (v: unknown, fb: string) => (typeof v === 'string' && v.trim() ? v.trim().slice(0, 60) : fb);
      return {
        partnerName: str(raw.partnerName, def.partnerName),
        neighbourName: str(raw.neighbourName, def.neighbourName),
        friendName: str(raw.friendName, def.friendName),
        footballTeam: str(raw.footballTeam, def.footballTeam),
        musicTaste: str(raw.musicTaste, def.musicTaste),
        movieChoice: str(raw.movieChoice, def.movieChoice),
        religiousTopic: str(raw.religiousTopic, def.religiousTopic),
        gatheringInterest: str(raw.gatheringInterest, def.gatheringInterest),
        speakerInterest: str(raw.speakerInterest, def.speakerInterest),
      };
    })(),
    socialMeters: (() => {
      const def = getDefaultSocialMeters();
      const raw = (p.socialMeters && typeof p.socialMeters === 'object' ? p.socialMeters : {}) as Partial<SocialMeters>;
      return {
        love: clampMeter(raw.love, def.love),
        trust: clampMeter(raw.trust, def.trust),
        patience: clampMeter(raw.patience, def.patience),
        compassion: clampMeter(raw.compassion, def.compassion),
        respect: clampMeter(raw.respect, def.respect),
        joy: clampMeter(raw.joy, def.joy),
        anger: clampMeter(raw.anger, def.anger),
        resentment: clampMeter(raw.resentment, def.resentment),
        sadness: clampMeter(raw.sadness, def.sadness),
        grief: clampMeter(raw.grief, def.grief),
        stress: clampMeter(raw.stress, def.stress),
        neighbourTrust: clampMeter(raw.neighbourTrust, def.neighbourTrust),
      };
    })(),
    npcs: (() => {
      const defList = getDefaultNpcs();
      if (!Array.isArray(p.npcs) || p.npcs.length === 0) return defList;
      return p.npcs.slice(0, 8).map((n, i) => {
        const fb = defList[i] || defList[0];
        if (!n || typeof n !== 'object') return fb;
        return {
          id: typeof n.id === 'string' && n.id ? n.id.slice(0, 24) : fb.id,
          name: typeof n.name === 'string' && n.name.trim() ? n.name.trim().slice(0, 40) : fb.name,
          role: (['Partner', 'Neighbour', 'Friend', 'Family', 'Mechanic', 'Union'].includes(n.role)
            ? n.role
            : fb.role) as PersistentNpc['role'],
          trust: clampMeter(n.trust, fb.trust),
          closeness: clampMeter(n.closeness, fb.closeness),
          respect: clampMeter(n.respect, fb.respect),
          tension: clampMeter(n.tension, fb.tension),
          lastNote: typeof n.lastNote === 'string' ? n.lastNote.slice(0, 120) : fb.lastNote,
        };
      });
    })(),
    relationshipHistory: Array.isArray(p.relationshipHistory)
      ? (p.relationshipHistory
          .filter((m): m is RelationshipMoment => Boolean(m && typeof m.title === 'string' && typeof m.id === 'string'))
          .slice(0, 20)
          .map((m) => ({
            id: m.id.slice(0, 40),
            day: finiteInt(m.day, 1, 1),
            title: m.title.slice(0, 80),
            impactText: typeof m.impactText === 'string' ? m.impactText.slice(0, 140) : '',
            tone: m.tone === 'positive' || m.tone === 'negative' ? m.tone : 'neutral',
          })))
      : defaults.relationshipHistory,
    resolvedStoryIds: safeStringArray(p.resolvedStoryIds, []),
    streakSavers: finiteInt(p.streakSavers, 2, 0, 2),
    claimedDailyTasks: safeStringArray(p.claimedDailyTasks, []),
    weeklyBonusClaimed: Boolean(p.weeklyBonusClaimed),
    settings: {
      graphics: VALID_GFX.includes(rawSet.graphics as GraphicsPreset)
        ? (rawSet.graphics as GraphicsPreset)
        : defaults.settings.graphics,
      language: VALID_LANGS.includes(rawSet.language as LanguageCode)
        ? (rawSet.language as LanguageCode)
        : defaults.settings.language,
      timeOfDayMode: VALID_TOD.includes(rawSet.timeOfDayMode as TimeOfDayMode)
        ? (rawSet.timeOfDayMode as TimeOfDayMode)
        : defaults.settings.timeOfDayMode,
      audioEnabled: typeof rawSet.audioEnabled === 'boolean' ? rawSet.audioEnabled : defaults.settings.audioEnabled,
      audioVolume: Math.max(0, Math.min(1, finiteNonNeg(rawSet.audioVolume, defaults.settings.audioVolume, 1))),
      ambientVolume: Math.max(0, Math.min(1, finiteNonNeg(rawSet.ambientVolume, defaults.settings.ambientVolume, 1))),
      voiceVolume: Math.max(0, Math.min(1, finiteNonNeg(rawSet.voiceVolume, defaults.settings.voiceVolume ?? 0.9, 1))),
      engineVolume: Math.max(0, Math.min(1, finiteNonNeg(rawSet.engineVolume, defaults.settings.engineVolume ?? 0.75, 1))),
      radioVolume: Math.max(0, Math.min(1, finiteNonNeg(rawSet.radioVolume, defaults.settings.radioVolume ?? 0.7, 1))),
      subtitlesEnabled: typeof rawSet.subtitlesEnabled === 'boolean' ? rawSet.subtitlesEnabled : true,
      hausaDialogueEnabled:
        typeof rawSet.hausaDialogueEnabled === 'boolean' ? rawSet.hausaDialogueEnabled : true,
      muteAll: typeof rawSet.muteAll === 'boolean' ? rawSet.muteAll : false,
      touchControls: typeof rawSet.touchControls === 'boolean' ? rawSet.touchControls : defaults.settings.touchControls,
      cameraMode: VALID_CAM.includes(rawSet.cameraMode as CameraMode)
        ? (rawSet.cameraMode as CameraMode)
        : defaults.settings.cameraMode,
      roadTrafficMode: VALID_ROAD_MODES.includes(rawSet.roadTrafficMode as RoadTrafficMode)
        ? (rawSet.roadTrafficMode as RoadTrafficMode)
        : 'TWO_WAY',
      weatherMode: VALID_WEATHER.includes(rawSet.weatherMode as WeatherMode)
        ? (rawSet.weatherMode as WeatherMode)
        : 'AUTO',
      displayOrientation:
        rawSet.displayOrientation === 'PORTRAIT' || rawSet.displayOrientation === 'LANDSCAPE'
          ? rawSet.displayOrientation
          : 'AUTO',
      accessibility: {
        colorblindMode: Boolean(rawAcc.colorblindMode),
        highContrast: Boolean(rawAcc.highContrast),
        largeTouchTargets:
          typeof rawAcc.largeTouchTargets === 'boolean'
            ? rawAcc.largeTouchTargets
            : defaults.settings.accessibility.largeTouchTargets,
        reducedMotion:
          typeof rawAcc.reducedMotion === 'boolean'
            ? rawAcc.reducedMotion
            : defaults.settings.accessibility.reducedMotion,
        showControlsHint:
          typeof rawAcc.showControlsHint === 'boolean'
            ? rawAcc.showControlsHint
            : defaults.settings.accessibility.showControlsHint,
      },
    },
  };
}

export function loadCareerSave(storage: StorageLike | null = getBrowserStorage(), now = new Date()): CareerSave {
  if (!storage) return createDefaultSave(now);
  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) {
      // Attempt recovery from backup if primary was accidentally cleared
      const backupRaw = storage.getItem(STORAGE_BACKUP_KEY);
      if (!backupRaw) return createDefaultSave(now);
      return migrateAndSanitizeSave(JSON.parse(backupRaw), now);
    }
    const parsed = JSON.parse(raw) as Partial<CareerSave>;
    const migrated = migrateAndSanitizeSave(parsed, now);

    // Keep backup snapshot before overwriting older version
    if ((parsed.version ?? 1) < SAVE_VERSION) {
      try {
        storage.setItem(STORAGE_BACKUP_KEY, raw);
      } catch {
        // Ignore quota errors
      }
      saveCareer(migrated, storage);
    }
    return migrated;
  } catch {
    // Recovery fallback to backup snapshot if main JSON is corrupted
    try {
      const backupRaw = storage.getItem(STORAGE_BACKUP_KEY);
      if (backupRaw) return migrateAndSanitizeSave(JSON.parse(backupRaw), now);
    } catch {
      // Fall through to clean default
    }
    return createDefaultSave(now);
  }
}

export function saveCareer(save: CareerSave, storage: StorageLike | null = getBrowserStorage()): boolean {
  if (!storage) return false;
  try {
    const serialized = JSON.stringify({ ...save, version: SAVE_VERSION });
    storage.setItem(STORAGE_KEY, serialized);
    return true;
  } catch {
    return false;
  }
}

export function backupAndResetCareerSave(
  storage: StorageLike | null = getBrowserStorage(),
  now = new Date(),
): CareerSave {
  if (storage) {
    try {
      const prev = storage.getItem(STORAGE_KEY);
      if (prev) storage.setItem(STORAGE_BACKUP_KEY, prev);
    } catch {
      // Ignore quota errors
    }
  }
  const fresh = createDefaultSave(now);
  saveCareer(fresh, storage);
  return fresh;
}

export function resetCareerSave(): CareerSave {
  return backupAndResetCareerSave();
}

export function canUseLocalStorage(storage: StorageLike | null = getBrowserStorage()): boolean {
  if (!storage) return false;
  try {
    const testKey = '__kano_run_probe__';
    storage.setItem(testKey, '1');
    const ok = storage.getItem(testKey) === '1';
    storage.removeItem(testKey);
    return ok;
  } catch {
    return false;
  }
}

export function getLocalPlayerCount(storage: StorageLike | null = getBrowserStorage()): number {
  if (!storage) return 0;
  try {
    const n = Number(storage.getItem(LOCAL_PLAYER_COUNT_KEY) || '0');
    return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
  } catch {
    return 0;
  }
}

/**
 * Increments the local player counter once per distinct driver profile key (name + location).
 */
export function registerLocalPlayerIncrement(
  playerName: string,
  playerLocation: string,
  storage: StorageLike | null = getBrowserStorage(),
): number {
  if (!storage) return 1;
  const cleanKey = `${playerName.trim().toLowerCase()}|${playerLocation.trim().toLowerCase()}`;
  if (!cleanKey || cleanKey === '|') return getLocalPlayerCount(storage);
  try {
    const seenRaw = storage.getItem(LOCAL_SEEN_PROFILES_KEY);
    const seen: string[] = seenRaw ? JSON.parse(seenRaw) : [];
    const safeSeen = Array.isArray(seen) ? seen.filter((x): x is string => typeof x === 'string') : [];
    let count = getLocalPlayerCount(storage);
    if (!safeSeen.includes(cleanKey)) {
      safeSeen.push(cleanKey);
      count = Math.max(count + 1, safeSeen.length);
      storage.setItem(LOCAL_SEEN_PROFILES_KEY, JSON.stringify(safeSeen.slice(-200)));
      storage.setItem(LOCAL_PLAYER_COUNT_KEY, String(count));
    }
    return count;
  } catch {
    return getLocalPlayerCount(storage);
  }
}

export function loadLocalLeaderboard(storage: StorageLike | null = getBrowserStorage()): LocalLeaderboardEntry[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(LOCAL_LEADERBOARD_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (r): r is LocalLeaderboardEntry =>
        Boolean(r) &&
        typeof r.id === 'string' &&
        typeof r.playerName === 'string' &&
        typeof r.playerLocation === 'string' &&
        VALID_CULTURES.includes(r.tribe as NaijaCulture) &&
        typeof r.bestScore === 'number' &&
        Number.isFinite(r.bestScore),
    );
  } catch {
    return [];
  }
}

export function recordLocalLeaderboardEntry(
  save: CareerSave,
  storage: StorageLike | null = getBrowserStorage(),
): LocalLeaderboardEntry[] {
  const name = (save.playerName || '').trim().slice(0, 40);
  const loc = (save.playerLocation || '').trim().slice(0, 60);
  if (!name) return loadLocalLeaderboard(storage);
  const tribe: NaijaCulture = VALID_CULTURES.includes(save.activeNaijaCulture) ? save.activeNaijaCulture : 'Hausa';
  const id = `${name.toLowerCase()}|${loc.toLowerCase() || 'kano'}`;
  const list = loadLocalLeaderboard(storage);
  const idx = list.findIndex((item) => item.id === id);
  const candidateBest = Math.max(
    idx >= 0 ? list[idx].bestScore : 0,
    Math.floor(Number(save.bestRunScore) || 0),
    Math.floor(Number(save.scorePoints) || 0),
  );
  const entry: LocalLeaderboardEntry = {
    id,
    playerName: name,
    playerLocation: loc || 'Kano',
    tribe,
    bestScore: candidateBest,
    totalEarnings: Math.max(0, Number(save.totalEarnings) || 0),
    tripsCompleted: Math.max(0, Math.floor(Number(save.tripsCompleted) || 0)),
    rating: Math.max(1, Math.min(5, Number(save.reputation) || 4.5)),
    achievementsCount: (save.claimedAchievements || []).length,
    updatedAt: new Date().toISOString(),
  };
  const next = idx >= 0 ? list.map((item, i) => (i === idx ? entry : item)) : [...list, entry];
  try {
    storage?.setItem(LOCAL_LEADERBOARD_KEY, JSON.stringify(next.slice(0, 200)));
  } catch {
    // ignore storage quota errors
  }
  return next;
}

/**
 * Pure ranking helper returning the top 3 players for a specific tribe,
 * or the overall top 3 players across all tribes when tribe is omitted.
 */
export function getTopThreePlayers<
  T extends { playerName: string; playerLocation: string; tribe: NaijaCulture; bestScore: number; totalEarnings: number },
>(rows: T[], tribe?: NaijaCulture): T[] {
  const dedup = new Map<string, T>();
  for (const row of rows) {
    if (tribe && row.tribe !== tribe) continue;
    const key = `${row.playerName.trim().toLowerCase()}|${row.playerLocation.trim().toLowerCase()}`;
    const prev = dedup.get(key);
    if (!prev || row.bestScore > prev.bestScore || (row.bestScore === prev.bestScore && row.totalEarnings > prev.totalEarnings)) {
      dedup.set(key, row);
    }
  }
  return Array.from(dedup.values())
    .sort((a, b) => b.bestScore - a.bestScore || b.totalEarnings - a.totalEarnings)
    .slice(0, 3);
}

