import { CareerSave, DailyExpenses, GameSettings, GraphicsPreset } from './types';

const STORAGE_KEY = 'kano_run_career_v1';

export function emptyDailyExpenses(): DailyExpenses {
  return { fuel: 0, repairs: 0, food: 0, family: 0, fines: 0, savings: 0 };
}

export function detectGraphicsPreset(): GraphicsPreset {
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
    }
  } catch {
    // Ignore probe errors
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
    graphics: detectGraphicsPreset(),
    timeOfDayMode: 'CYCLE',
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

function getTodayIso(): string {
  return new Date().toISOString().slice(0, 10);
}

export function createDefaultSave(): CareerSave {
  return {
    cash: 1200,
    totalEarnings: 0,
    dailyEarnings: 0,
    lastPlayDate: getTodayIso(),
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

export function loadCareerSave(): CareerSave {
  if (typeof window === 'undefined') return createDefaultSave();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultSave();
    const parsed = JSON.parse(raw) as Partial<CareerSave>;
    const defaults = createDefaultSave();
    const today = getTodayIso();

    let streakDays = parsed.streakDays ?? 1;
    let dailyEarnings = parsed.dailyEarnings ?? 0;

    if (parsed.lastPlayDate && parsed.lastPlayDate !== today) {
      const prev = new Date(parsed.lastPlayDate).getTime();
      const now = new Date(today).getTime();
      const dayDiff = Math.round((now - prev) / 86_400_000);
      if (dayDiff === 1) streakDays += 1;
      else if (dayDiff > 1) streakDays = 1;
      dailyEarnings = 0;
    }

    return {
      ...defaults,
      ...parsed,
      lastPlayDate: today,
      streakDays,
      dailyEarnings,
      todayExpenses: { ...defaults.todayExpenses, ...(parsed.todayExpenses || {}) },
      upgrades: { ...defaults.upgrades, ...(parsed.upgrades || {}) },
      settings: {
        ...defaults.settings,
        ...(parsed.settings || {}),
        accessibility: {
          ...defaults.settings.accessibility,
          ...(parsed.settings?.accessibility || {}),
        },
      },
    };
  } catch {
    return createDefaultSave();
  }
}

export function saveCareer(save: CareerSave): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetCareerSave(): CareerSave {
  const fresh = createDefaultSave();
  saveCareer(fresh);
  return fresh;
}
