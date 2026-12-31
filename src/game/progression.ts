import { GameModeId } from './types';

export interface CareerChapter {
  id: string;
  order: number;
  title: string;
  hausaTag: string;
  routeId: string;
  modeId: GameModeId;
  summary: string;
  accentHex: string;
  starTargets: [number, number, number];
}

export interface GhostSample {
  t: number;
  x: number;
  z: number;
  h: number;
}

export interface GhostRecording {
  score: number;
  durationSec: number;
  savedAt: string;
  samples: GhostSample[];
}

export interface DailyStreakState {
  current: number;
  best: number;
  lastDate: string;
  completedToday: boolean;
}

export const CAREER_CHAPTERS: CareerChapter[] = [
  {
    id: 'ch-1-zoo-sprint',
    order: 1,
    title: 'Zoo Road Rookie',
    hausaTag: 'Hanyar Zoo · Warm-Up',
    routeId: 'zoo-road',
    modeId: 'TIME_ATTACK',
    summary: 'Flyover dash with fast pickups and clean drops before the clock runs out.',
    accentHex: '#10b981',
    starTargets: [900, 1800, 3000],
  },
  {
    id: 'ch-2-kurmi-frenzy',
    order: 2,
    title: 'Kurmi Market Frenzy',
    hausaTag: 'Kasuwar Kurmi · Rush',
    routeId: 'kurmi-rush',
    modeId: 'MARKET_ROAD_CHALLENGE',
    summary: 'Thread through crowded market alleys and stack high-value trader trips.',
    accentHex: '#f59e0b',
    starTargets: [1200, 2400, 3800],
  },
  {
    id: 'ch-3-sabon-gp',
    order: 3,
    title: 'Sabon Gari Grand Prix',
    hausaTag: 'Gasar Keke · 10 Gates',
    routeId: 'sabon-gari',
    modeId: 'KEKE_RACE',
    summary: 'Beat all 3 AI Keke rivals across 10 stadium gates to claim the podium.',
    accentHex: '#c084fc',
    starTargets: [5500, 8200, 10800],
  },
  {
    id: 'ch-4-karkara-bumps',
    order: 4,
    title: 'Karkara Sand & Bumps',
    hausaTag: 'Karkara · Suspension Test',
    routeId: 'local-village',
    modeId: 'POTHOLES_CHALLENGE',
    summary: 'Keep your Keke smooth across sandy roads and rough neighborhood bumps.',
    accentHex: '#f97316',
    starTargets: [1000, 2100, 3400],
  },
  {
    id: 'ch-5-dawanau-grain',
    order: 5,
    title: 'Dawanau Grain Rush',
    hausaTag: 'Kasuwar Dawanau · Fuel Run',
    routeId: 'dawanau-grain-run',
    modeId: 'FUEL_CHALLENGE',
    summary: 'Maximize every drop of fuel on long grain-market runs for 3 stars.',
    accentHex: '#06b6d4',
    starTargets: [1100, 2200, 3600],
  },
];

const CHAPTERS_STORAGE_KEY = 'kano_run_chapters_v1';
const STREAK_STORAGE_KEY = 'kano_run_streak_v1';
const GHOST_STORAGE_KEY = 'kano_run_ta_ghost_v1';

function todayKey(date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function yesterdayKey(date = new Date()): string {
  const prev = new Date(date);
  prev.setDate(prev.getDate() - 1);
  return todayKey(prev);
}

export function getChapterById(id: string | null | undefined): CareerChapter | undefined {
  if (!id) return undefined;
  return CAREER_CHAPTERS.find((c) => c.id === id);
}

export function computeStarsForChapter(chapter: CareerChapter, score: number, podiumRank?: number): number {
  let stars = 0;
  if (score >= chapter.starTargets[0]) stars = 1;
  if (score >= chapter.starTargets[1]) stars = 2;
  if (score >= chapter.starTargets[2]) stars = 3;
  // Reward clean podium finishes in the Keke Race chapter
  if (chapter.modeId === 'KEKE_RACE' && typeof podiumRank === 'number') {
    if (podiumRank === 1) stars = Math.max(stars, 3);
    else if (podiumRank === 2) stars = Math.max(stars, 2);
    else if (podiumRank <= 3) stars = Math.max(stars, 1);
  }
  return stars;
}

export function loadChapterStars(): Record<string, number> {
  try {
    const raw = localStorage.getItem(CHAPTERS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const out: Record<string, number> = {};
    for (const ch of CAREER_CHAPTERS) {
      const val = Number(parsed[ch.id]);
      if (Number.isFinite(val) && val > 0) out[ch.id] = Math.min(3, Math.floor(val));
    }
    return out;
  } catch {
    return {};
  }
}

export function recordChapterResult(chapterId: string, starsEarned: number): Record<string, number> {
  const current = loadChapterStars();
  const clamped = Math.max(0, Math.min(3, Math.floor(starsEarned)));
  if (clamped > (current[chapterId] ?? 0)) {
    current[chapterId] = clamped;
    try {
      localStorage.setItem(CHAPTERS_STORAGE_KEY, JSON.stringify(current));
    } catch {
      // ignore storage quota errors
    }
  }
  return current;
}

export function getTotalChapterStars(starsMap: Record<string, number>): { earned: number; max: number } {
  const earned = CAREER_CHAPTERS.reduce((sum, ch) => sum + (starsMap[ch.id] ?? 0), 0);
  return { earned, max: CAREER_CHAPTERS.length * 3 };
}

export function loadDailyStreak(): DailyStreakState {
  const today = todayKey();
  const yesterday = yesterdayKey();
  try {
    const raw = localStorage.getItem(STREAK_STORAGE_KEY);
    if (!raw) return { current: 0, best: 0, lastDate: '', completedToday: false };
    const parsed = JSON.parse(raw) as Partial<DailyStreakState>;
    const lastDate = typeof parsed.lastDate === 'string' ? parsed.lastDate : '';
    const best = Number.isFinite(parsed.best) ? Math.max(0, Math.floor(parsed.best as number)) : 0;
    const rawCurrent = Number.isFinite(parsed.current) ? Math.max(0, Math.floor(parsed.current as number)) : 0;
    const completedToday = lastDate === today;
    const alive = lastDate === today || lastDate === yesterday;
    return {
      current: alive ? rawCurrent : 0,
      best,
      lastDate,
      completedToday,
    };
  } catch {
    return { current: 0, best: 0, lastDate: '', completedToday: false };
  }
}

export function recordDailyChallengeCompletion(): DailyStreakState {
  const today = todayKey();
  const yesterday = yesterdayKey();
  const state = loadDailyStreak();
  if (state.lastDate === today) return state;
  const nextCurrent = state.lastDate === yesterday ? state.current + 1 : 1;
  const next: DailyStreakState = {
    current: nextCurrent,
    best: Math.max(state.best, nextCurrent),
    lastDate: today,
    completedToday: true,
  };
  try {
    localStorage.setItem(STREAK_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export function loadTimeAttackGhost(): GhostRecording | null {
  try {
    const raw = localStorage.getItem(GHOST_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<GhostRecording>;
    if (!Array.isArray(parsed.samples) || parsed.samples.length < 4) return null;
    if (!Number.isFinite(parsed.score)) return null;
    return {
      score: Math.max(0, Number(parsed.score)),
      durationSec: Number.isFinite(parsed.durationSec) ? Number(parsed.durationSec) : 0,
      savedAt: typeof parsed.savedAt === 'string' ? parsed.savedAt : '',
      samples: parsed.samples.slice(0, 480).map((s) => ({
        t: Number((s as GhostSample).t) || 0,
        x: Number((s as GhostSample).x) || 0,
        z: Number((s as GhostSample).z) || 0,
        h: Number((s as GhostSample).h) || 0,
      })),
    };
  } catch {
    return null;
  }
}

export function saveTimeAttackGhostIfBest(score: number, durationSec: number, samples: GhostSample[]): boolean {
  if (samples.length < 4 || score <= 0) return false;
  const existing = loadTimeAttackGhost();
  if (existing && score <= existing.score) return false;
  const compact: GhostRecording = {
    score: Math.round(score),
    durationSec: Number(durationSec.toFixed(1)),
    savedAt: todayKey(),
    samples: samples.slice(0, 480).map((s) => ({
      t: Math.round(s.t * 100) / 100,
      x: Math.round(s.x * 100) / 100,
      z: Math.round(s.z * 100) / 100,
      h: Math.round(s.h * 1000) / 1000,
    })),
  };
  try {
    localStorage.setItem(GHOST_STORAGE_KEY, JSON.stringify(compact));
    return true;
  } catch {
    return false;
  }
}
