export type HornPackId = 'CLASSIC' | 'AIRHORN' | 'MELODY' | 'VIP';

export interface HornPackSpec {
  id: HornPackId;
  name: string;
  tag: string;
  description: string;
}

export const HORN_PACKS: HornPackSpec[] = [
  {
    id: 'CLASSIC',
    name: 'Kano Classic',
    tag: 'Two-Tone Brass',
    description: 'Authentic dual-beep Adaidaita Sahu horn heard on Zoo Road.',
  },
  {
    id: 'AIRHORN',
    name: 'Express Airhorn',
    tag: 'Heavy Blast',
    description: 'Deep Sabon Gari double airhorn blast that clears crowded lanes.',
  },
  {
    id: 'MELODY',
    name: 'Naija Melody',
    tag: '3-Note Riff',
    description: 'Playful celebratory triple-note street horn for big drops.',
  },
  {
    id: 'VIP',
    name: 'VIP Convoy',
    tag: 'Sharp Blip',
    description: 'Crisp high-low diplomatic horn pack for top-tier hustlers.',
  },
];

export interface FleetUnitSpec {
  id: string;
  driverName: string;
  routeLabel: string;
  buyCost: number;
  baseRatePerMin: number;
  accentHex: string;
}

export interface FleetUnitState {
  id: string;
  level: number;
  hiredAt: number;
}

export interface FleetSaveState {
  units: FleetUnitState[];
  lastCollectedAt: number;
  lifetimeCollected: number;
}

export const FLEET_SPECS: FleetUnitSpec[] = [
  {
    id: 'fleet-dan-kano',
    driverName: 'Dan-Kano Express',
    routeLabel: 'Sabon Gari · Fagge',
    buyCost: 12000,
    baseRatePerMin: 120,
    accentHex: '#10b981',
  },
  {
    id: 'fleet-zoo-captain',
    driverName: 'Zoo Road Captain',
    routeLabel: 'Zoo Rd · Ado Bayero Mall',
    buyCost: 22000,
    baseRatePerMin: 210,
    accentHex: '#f59e0b',
  },
  {
    id: 'fleet-kurmi-trader',
    driverName: 'Kurmi Trader Unit',
    routeLabel: 'Kurmi · Emir Palace',
    buyCost: 34000,
    baseRatePerMin: 320,
    accentHex: '#38bdf8',
  },
  {
    id: 'fleet-dawanau-boss',
    driverName: 'Dawanau Heavy Boss',
    routeLabel: 'Dawanau · Grain Corridor',
    buyCost: 50000,
    baseRatePerMin: 480,
    accentHex: '#c084fc',
  },
];

const FLEET_STORAGE_KEY = 'kano_run_fleet_v1';
const HORN_STORAGE_KEY = 'kano_run_horn_v1';
const MAX_OFFLINE_MINUTES = 120;

export function getHornPack(): HornPackId {
  try {
    const raw = localStorage.getItem(HORN_STORAGE_KEY);
    if (raw === 'CLASSIC' || raw === 'AIRHORN' || raw === 'MELODY' || raw === 'VIP') return raw;
  } catch {
    // ignore storage errors
  }
  return 'CLASSIC';
}

export function setHornPack(id: HornPackId): void {
  try {
    localStorage.setItem(HORN_STORAGE_KEY, id);
  } catch {
    // ignore storage errors
  }
}

export function getFleetLevelMultiplier(level: number): number {
  if (level >= 3) return 2.2;
  if (level === 2) return 1.55;
  return 1.0;
}

export function getFleetUpgradeCost(spec: FleetUnitSpec, currentLevel: number): number {
  return Math.round((spec.buyCost * (currentLevel === 1 ? 0.65 : 1.05)) / 500) * 500;
}

export function loadFleetState(): FleetSaveState {
  try {
    const raw = localStorage.getItem(FLEET_STORAGE_KEY);
    if (!raw) return { units: [], lastCollectedAt: Date.now(), lifetimeCollected: 0 };
    const parsed = JSON.parse(raw) as Partial<FleetSaveState>;
    const validIds = new Set(FLEET_SPECS.map((s) => s.id));
    const units: FleetUnitState[] = Array.isArray(parsed.units)
      ? parsed.units
          .filter((u): u is FleetUnitState => Boolean(u && typeof u.id === 'string' && validIds.has(u.id)))
          .map((u) => ({
            id: u.id,
            level: Math.max(1, Math.min(3, Math.floor(Number(u.level) || 1))),
            hiredAt: Number.isFinite(Number(u.hiredAt)) ? Number(u.hiredAt) : Date.now(),
          }))
      : [];
    return {
      units,
      lastCollectedAt: Number.isFinite(Number(parsed.lastCollectedAt)) ? Number(parsed.lastCollectedAt) : Date.now(),
      lifetimeCollected: Math.max(0, Math.floor(Number(parsed.lifetimeCollected) || 0)),
    };
  } catch {
    return { units: [], lastCollectedAt: Date.now(), lifetimeCollected: 0 };
  }
}

function saveFleetState(state: FleetSaveState): void {
  try {
    localStorage.setItem(FLEET_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function getFleetRatePerMin(state: FleetSaveState): number {
  return state.units.reduce((sum, u) => {
    const spec = FLEET_SPECS.find((s) => s.id === u.id);
    if (!spec) return sum;
    return sum + Math.round(spec.baseRatePerMin * getFleetLevelMultiplier(u.level));
  }, 0);
}

export function getAccruedFleetCash(state: FleetSaveState, now = Date.now()): number {
  if (state.units.length === 0) return 0;
  const elapsedMin = Math.min(MAX_OFFLINE_MINUTES, Math.max(0, (now - state.lastCollectedAt) / 60000));
  const rate = getFleetRatePerMin(state);
  return Math.floor(elapsedMin * rate);
}

export function hireFleetUnit(state: FleetSaveState, unitId: string, now = Date.now()): FleetSaveState {
  if (state.units.some((u) => u.id === unitId)) return state;
  const next: FleetSaveState = {
    ...state,
    units: [...state.units, { id: unitId, level: 1, hiredAt: now }],
    lastCollectedAt: state.units.length === 0 ? now : state.lastCollectedAt,
  };
  saveFleetState(next);
  return next;
}

export function upgradeFleetUnit(state: FleetSaveState, unitId: string): FleetSaveState {
  const next: FleetSaveState = {
    ...state,
    units: state.units.map((u) => (u.id === unitId ? { ...u, level: Math.min(3, u.level + 1) } : u)),
  };
  saveFleetState(next);
  return next;
}

export function collectFleetCash(state: FleetSaveState, now = Date.now()): { next: FleetSaveState; amount: number } {
  const amount = getAccruedFleetCash(state, now);
  if (amount <= 0) return { next: state, amount: 0 };
  const next: FleetSaveState = {
    ...state,
    lastCollectedAt: now,
    lifetimeCollected: state.lifetimeCollected + amount,
  };
  saveFleetState(next);
  return { next, amount };
}
