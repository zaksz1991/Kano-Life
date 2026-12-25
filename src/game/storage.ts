import {
  CameraMode,
  CareerSave,
  DailyExpenses,
  GameSettings,
  GraphicsPreset,
  LanguageCode,
  NaijaCulture,
  PowertrainType,
  TimeOfDayMode,
} from './types';

export const SAVE_VERSION = 2;
export const STORAGE_KEY = 'kano_run_career_v1';
export const STORAGE_BACKUP_KEY = 'kano_run_career_backup_v1';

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
    touchControls: isTouch,
    cameraMode: 'CHASE',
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

export function createDefaultSave(now = new Date()): CareerSave {
  return {
    version: SAVE_VERSION,
    cash: 1200,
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
const VALID_CULTURES: NaijaCulture[] = ['Hausa', 'Yoruba', 'Igbo'];
const VALID_POWERTRAINS: PowertrainType[] = ['PETROL', 'CNG', 'ELECTRIC'];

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

  return {
    version: SAVE_VERSION,
    cash: finiteNonNeg(p.cash, defaults.cash),
    scorePoints: finiteInt(p.scorePoints, 0),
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
      touchControls: typeof rawSet.touchControls === 'boolean' ? rawSet.touchControls : defaults.settings.touchControls,
      cameraMode: VALID_CAM.includes(rawSet.cameraMode as CameraMode)
        ? (rawSet.cameraMode as CameraMode)
        : defaults.settings.cameraMode,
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
