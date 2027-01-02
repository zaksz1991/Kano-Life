/**
 * 5-Level Kano Challenge Cup System (Fictional / Arcade Bracket Mode)
 * Persists unlock state, completion stars, and best finish times in localStorage.
 */

export type ChallengeModeKind =
  | 'WARD_SPRINT'
  | 'FARE_RUSH'
  | 'FLYOVER_FUEL'
  | 'GRIDLOCK_HUSTLE'
  | 'GRAND_DERBY';

export type ChallengeTrafficLevel = 'LIGHT' | 'MODERATE' | 'DENSE';

export interface ChallengeLevelSpec {
  id: number;
  kind: ChallengeModeKind;
  title: string;
  modeTag: string;
  routeId: string;
  laps: number;
  gateGoal: number;
  passengerGoal: number;
  timeLimitSec: number;
  startFuel: number;
  rivalSpeedMultiplier: number;
  trafficLevel: ChallengeTrafficLevel;
  weatherPreset: 'CLEAR' | 'HARMATTAN' | 'SUNSET' | 'NIGHT';
  payoutFirst: number;
  payoutSecond: number;
  payoutFinish: number;
  parTimeSec: number;
  objective: string;
  howToWin: string;
  rules: string[];
  accentHex: string;
}

export interface ChallengeLevelProgress {
  completed: boolean;
  stars: number;
  bestTimeSec: number | null;
  bestRank: number | null;
  attempts: number;
}

export interface ChallengeCupSave {
  highestUnlocked: number;
  levels: Record<number, ChallengeLevelProgress>;
}

export const CHALLENGE_CUP_STORAGE_KEY = 'kano_run_challenge_cup_v1';

export const CHALLENGE_LEVELS: ChallengeLevelSpec[] = [
  {
    id: 1,
    kind: 'WARD_SPRINT',
    title: 'Ward Sprint',
    modeTag: '1-Lap Bracket Race',
    routeId: 'zoo-road',
    laps: 1,
    gateGoal: 8,
    passengerGoal: 0,
    timeLimitSec: 95,
    startFuel: 100,
    rivalSpeedMultiplier: 0.94,
    trafficLevel: 'LIGHT',
    weatherPreset: 'CLEAR',
    payoutFirst: 3000,
    payoutSecond: 1800,
    payoutFinish: 900,
    parTimeSec: 52,
    objective: 'Clear 8 Kano loop gates ahead of rival bracket Kekes.',
    howToWin: 'Finish Top 2 to unlock Fare Rush; place 1st under 52s for 3 stars.',
    rules: [
      '15s wrong-way grace timer before enforcement penalty.',
      'Traffic lights exempted on active race circuit.',
      'Manual radio lock — stations stay where you set them.',
    ],
    accentHex: '#f59e0b',
  },
  {
    id: 2,
    kind: 'FARE_RUSH',
    title: 'Fare Rush',
    modeTag: 'First-to-Full Seats',
    routeId: 'sabon-gari',
    laps: 1,
    gateGoal: 10,
    passengerGoal: 5,
    timeLimitSec: 120,
    startFuel: 90,
    rivalSpeedMultiplier: 1.0,
    trafficLevel: 'MODERATE',
    weatherPreset: 'CLEAR',
    payoutFirst: 4200,
    payoutSecond: 2400,
    payoutFinish: 1200,
    parTimeSec: 78,
    objective: 'Pick up & drop off 5 passengers while staying ahead of the pack.',
    howToWin: 'Complete 5 clean trips before time runs out; avoid >3 hard bumps.',
    rules: [
      'Passengers complain & dock rating after more than 3 hard hits.',
      'Drop-off signboards highlight green/blue curbside bays.',
      'Traffic lights exempted during active cup heats.',
    ],
    accentHex: '#10b981',
  },
  {
    id: 3,
    kind: 'FLYOVER_FUEL',
    title: 'Flyover & Fuel Run',
    modeTag: '2-Lap Endurance',
    routeId: 'kofar-nassarawa',
    laps: 2,
    gateGoal: 14,
    passengerGoal: 0,
    timeLimitSec: 135,
    startFuel: 56,
    rivalSpeedMultiplier: 1.05,
    trafficLevel: 'MODERATE',
    weatherPreset: 'SUNSET',
    payoutFirst: 5800,
    payoutSecond: 3200,
    payoutFinish: 1600,
    parTimeSec: 88,
    objective: 'Complete 2 flyover laps (14 gates) managing fuel and chassis health.',
    howToWin: 'Hit the roadside Shell pit stop once if needed and finish Top 2.',
    rules: [
      'Starting tank is 56% — plan one fast refuel stop.',
      'Full 15s wrong-way grace across flyover ramps.',
      'Smooth cornering preserves tires & fuel.',
    ],
    accentHex: '#0ea5e9',
  },
  {
    id: 4,
    kind: 'GRIDLOCK_HUSTLE',
    title: 'Gridlock Hustle',
    modeTag: 'Traffic & Checkpoint Cup',
    routeId: 'kurmi-rush',
    laps: 2,
    gateGoal: 16,
    passengerGoal: 0,
    timeLimitSec: 130,
    startFuel: 85,
    rivalSpeedMultiplier: 1.1,
    trafficLevel: 'DENSE',
    weatherPreset: 'HARMATTAN',
    payoutFirst: 7500,
    payoutSecond: 4100,
    payoutFinish: 2000,
    parTimeSec: 92,
    objective: 'Thread dense Kano traffic to clear 16 gates with clean near-misses.',
    howToWin: 'Finish Top 2 in Harmattan dust with tight lane discipline.',
    rules: [
      'Denser civilian & Karota lanes raise collision risk.',
      'Near-misses build bonus points and turbo momentum.',
      '15s wrong-way grace remains active on every turn.',
    ],
    accentHex: '#f97316',
  },
  {
    id: 5,
    kind: 'GRAND_DERBY',
    title: 'Grand Derby',
    modeTag: '3-Lap Championship',
    routeId: 'zoo-road',
    laps: 3,
    gateGoal: 20,
    passengerGoal: 0,
    timeLimitSec: 165,
    startFuel: 100,
    rivalSpeedMultiplier: 1.16,
    trafficLevel: 'DENSE',
    weatherPreset: 'NIGHT',
    payoutFirst: 12000,
    payoutSecond: 6500,
    payoutFinish: 3000,
    parTimeSec: 112,
    objective: 'Win the 3-lap night championship (20 gates) against adaptive rivals.',
    howToWin: 'Take 1st Place overall in your fictional bracket cup.',
    rules: [
      'Adaptive rivals surge when you lead the final lap.',
      'Manual radio lock & traffic-light exemption active.',
      'Maximum trophy payout & 3-star champion crown.',
    ],
    accentHex: '#a855f7',
  },
];

export function createDefaultChallengeCupSave(): ChallengeCupSave {
  return {
    highestUnlocked: 1,
    levels: {},
  };
}

export function getChallengeLevelById(id?: number | null): ChallengeLevelSpec {
  if (!id) return CHALLENGE_LEVELS[0];
  return CHALLENGE_LEVELS.find((lvl) => lvl.id === id) || CHALLENGE_LEVELS[0];
}

export function loadChallengeCupSave(): ChallengeCupSave {
  if (typeof localStorage === 'undefined') return createDefaultChallengeCupSave();
  try {
    const raw = localStorage.getItem(CHALLENGE_CUP_STORAGE_KEY);
    if (!raw) return createDefaultChallengeCupSave();
    const parsed = JSON.parse(raw) as Partial<ChallengeCupSave>;
    const highestUnlocked = Math.max(1, Math.min(CHALLENGE_LEVELS.length, Number(parsed.highestUnlocked) || 1));
    const levels: Record<number, ChallengeLevelProgress> = {};
    if (parsed.levels && typeof parsed.levels === 'object') {
      for (const [k, v] of Object.entries(parsed.levels)) {
        const num = Number(k);
        if (!Number.isFinite(num) || !v || typeof v !== 'object') continue;
        levels[num] = {
          completed: Boolean(v.completed),
          stars: Math.max(0, Math.min(3, Number(v.stars) || 0)),
          bestTimeSec: typeof v.bestTimeSec === 'number' && Number.isFinite(v.bestTimeSec) ? v.bestTimeSec : null,
          bestRank: typeof v.bestRank === 'number' && Number.isFinite(v.bestRank) ? v.bestRank : null,
          attempts: Math.max(0, Number(v.attempts) || 0),
        };
      }
    }
    return { highestUnlocked, levels };
  } catch {
    return createDefaultChallengeCupSave();
  }
}

export function saveChallengeCupSave(data: ChallengeCupSave): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(CHALLENGE_CUP_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Storage quota full or blocked — skip silently.
  }
}

export function computeChallengeStars(
  level: ChallengeLevelSpec,
  rank: number,
  elapsedSec: number,
  completedObjective: boolean,
): number {
  if (!completedObjective) return 0;
  if (rank === 1 && elapsedSec <= level.parTimeSec) return 3;
  if (rank <= 2) return 2;
  return 1;
}

export function recordChallengeLevelResult(
  levelId: number,
  rank: number,
  elapsedSec: number,
  completedObjective: boolean,
): ChallengeCupSave {
  const level = getChallengeLevelById(levelId);
  const current = loadChallengeCupSave();
  const prev = current.levels[level.id] || {
    completed: false,
    stars: 0,
    bestTimeSec: null,
    bestRank: null,
    attempts: 0,
  };
  const stars = computeChallengeStars(level, rank, elapsedSec, completedObjective);
  const cleanElapsed = Math.max(1, Math.round(elapsedSec * 10) / 10);
  current.levels[level.id] = {
    completed: prev.completed || completedObjective,
    stars: Math.max(prev.stars, stars),
    bestTimeSec:
      completedObjective && (prev.bestTimeSec === null || cleanElapsed < prev.bestTimeSec)
        ? cleanElapsed
        : prev.bestTimeSec,
    bestRank: prev.bestRank === null || rank < prev.bestRank ? rank : prev.bestRank,
    attempts: prev.attempts + 1,
  };
  if (completedObjective && (level.id === 5 || rank <= 2)) {
    current.highestUnlocked = Math.max(
      current.highestUnlocked,
      Math.min(CHALLENGE_LEVELS.length, level.id + 1),
    );
  }
  saveChallengeCupSave(current);
  return current;
}
