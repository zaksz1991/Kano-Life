export type DirectorSeverity = 'info' | 'warning' | 'critical';

export interface DirectorAlert {
  id: string;
  key: string;
  severity: DirectorSeverity;
  why: string;
  nextStep: string;
  actionLabel?: string;
  createdAt: number;
}

export interface DirectorSignals {
  onFoot: boolean;
  kekeDistM: number;
  fuel: number;
  lowestWearPct: number;
  onboardImpactCount: number;
  roadParkedActive: boolean;
  roadParkedSecsLeft?: number;
  tripsCompleted: number;
  netProfit: number;
  shiftHearts: number;
  nowMs?: number;
}

export interface TwoTierEconomyState {
  esusuVault: number;
  coins: number;
  shiftHearts: number;
  maxShiftHearts: number;
  achievementsUnlocked: string[];
}

export const DIRECTOR_ECON_STORAGE_KEY = 'kano_run_director_econ_v1';

export const MILESTONE_DEFINITIONS = [
  { id: 'first-clean-trip', label: 'First Clean Trip' },
  { id: 'esusu-saver', label: 'Esusu Saver (₦5k+)' },
  { id: 'quota-crusher', label: 'Quota Crusher' },
  { id: 'coin-collector', label: 'Coin Hustler (50+)' },
] as const;

export function createDefaultTwoTierEconomy(): TwoTierEconomyState {
  return {
    esusuVault: 2000,
    coins: 30,
    shiftHearts: 3,
    maxShiftHearts: 3,
    achievementsUnlocked: [],
  };
}

export function loadTwoTierEconomy(): TwoTierEconomyState {
  const fallback = createDefaultTwoTierEconomy();
  try {
    const raw = localStorage.getItem(DIRECTOR_ECON_STORAGE_KEY);
    if (!raw) return fallback;
    const p = JSON.parse(raw) as Partial<TwoTierEconomyState>;
    const maxShiftHearts = Math.max(1, Math.min(5, Math.round(p.maxShiftHearts ?? fallback.maxShiftHearts)));
    return {
      esusuVault: Math.max(0, Math.round(p.esusuVault ?? fallback.esusuVault)),
      coins: Math.max(0, Math.round(p.coins ?? fallback.coins)),
      maxShiftHearts,
      shiftHearts: Math.max(0, Math.min(maxShiftHearts, Math.round(p.shiftHearts ?? fallback.shiftHearts))),
      achievementsUnlocked: Array.isArray(p.achievementsUnlocked) ? p.achievementsUnlocked : [],
    };
  } catch {
    return fallback;
  }
}

export function saveTwoTierEconomy(state: TwoTierEconomyState): void {
  try {
    localStorage.setItem(DIRECTOR_ECON_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage errors
  }
}

export function depositToEsusu(
  state: TwoTierEconomyState,
  pocketCash: number,
  amount: number,
): { ok: boolean; state: TwoTierEconomyState; cashDelta: number } {
  const amt = Math.max(0, Math.round(amount));
  if (amt === 0 || pocketCash < amt) return { ok: false, state, cashDelta: 0 };
  return {
    ok: true,
    state: { ...state, esusuVault: state.esusuVault + amt },
    cashDelta: -amt,
  };
}

export function withdrawFromEsusu(
  state: TwoTierEconomyState,
  amount: number,
): { ok: boolean; state: TwoTierEconomyState; cashDelta: number } {
  const amt = Math.max(0, Math.round(amount));
  if (amt === 0 || state.esusuVault < amt) return { ok: false, state, cashDelta: 0 };
  return {
    ok: true,
    state: { ...state, esusuVault: state.esusuVault - amt },
    cashDelta: amt,
  };
}

export function spendCoinsForContinue(
  state: TwoTierEconomyState,
  cost = 15,
): { ok: boolean; state: TwoTierEconomyState } {
  if (state.coins < cost || state.shiftHearts >= state.maxShiftHearts) {
    return { ok: false, state };
  }
  return {
    ok: true,
    state: {
      ...state,
      coins: state.coins - cost,
      shiftHearts: Math.min(state.maxShiftHearts, state.shiftHearts + 1),
    },
  };
}

export function awardTripCoins(state: TwoTierEconomyState, rating: number): TwoTierEconomyState {
  const gain = rating >= 4.5 ? 5 : rating >= 3.5 ? 2 : 1;
  return { ...state, coins: state.coins + gain };
}

export function evaluateMilestones(
  state: TwoTierEconomyState,
  stats: { tripsCompleted: number; quotaMet: boolean },
): TwoTierEconomyState {
  const unlocked = new Set(state.achievementsUnlocked);
  if (stats.tripsCompleted >= 1) unlocked.add('first-clean-trip');
  if (state.esusuVault >= 5000) unlocked.add('esusu-saver');
  if (stats.quotaMet) unlocked.add('quota-crusher');
  if (state.coins >= 50) unlocked.add('coin-collector');
  return { ...state, achievementsUnlocked: Array.from(unlocked) };
}

export class NextStepController {
  private lastShownAt = new Map<string, number>();
  private seq = 1;
  private readonly cooldownMs: number;

  constructor(cooldownMs = 15000) {
    this.cooldownMs = cooldownMs;
  }

  public reset(): void {
    this.lastShownAt.clear();
  }

  public evaluate(signals: DirectorSignals): DirectorAlert | null {
    const now = signals.nowMs ?? Date.now();
    const candidates: Array<Omit<DirectorAlert, 'id' | 'createdAt'>> = [];

    if (signals.shiftHearts <= 0) {
      candidates.push({
        key: 'no_hearts',
        severity: 'critical',
        why: 'Out of Shift Hearts after tough road events.',
        nextStep: 'Open Ledger to spend 15 Coins for a continue or rest until Dawn.',
        actionLabel: 'Recover',
      });
    }
    if (signals.roadParkedActive) {
      candidates.push({
        key: 'wrong_park',
        severity: 'warning',
        why: `Active lane parking (${signals.roadParkedSecsLeft ?? 15}s grace).`,
        nextStep: 'Pull to the kerb, legal rest bay, or keep rolling to avoid ₦500 fine.',
      });
    }
    if (signals.fuel < 20) {
      candidates.push({
        key: 'low_fuel',
        severity: 'warning',
        why: `Tank critically low (${Math.round(signals.fuel)}%).`,
        nextStep: 'Stop at the next fuel bay (check Normal vs. Queue vs. Surge rate).',
      });
    }
    if (signals.onboardImpactCount >= 3) {
      candidates.push({
        key: 'complaints',
        severity: 'warning',
        why: `${signals.onboardImpactCount} rough hits upset passengers.`,
        nextStep: 'Ease off bumps & potholes to protect your rating and tips.',
      });
    }
    if (signals.lowestWearPct < 35) {
      candidates.push({
        key: 'low_wear',
        severity: 'warning',
        why: `Part wear low (${Math.round(signals.lowestWearPct)}%).`,
        nextStep: 'Visit a Repair Bay to service worn tyres, brakes, or chain.',
      });
    }
    if (signals.onFoot && signals.kekeDistM > 20) {
      candidates.push({
        key: 'lost_keke',
        severity: 'info',
        why: `Parked Keke is ${Math.round(signals.kekeDistM)}m away.`,
        nextStep: 'Follow the top blue compass arrow or tap Return.',
      });
    }
    if (signals.tripsCompleted >= 2 && signals.netProfit < 0) {
      candidates.push({
        key: 'quota_overdue',
        severity: 'info',
        why: 'Today’s owner quota is still uncovered.',
        nextStep: 'Take 1–2 surge fares before ending shift in Off-Duty Home.',
      });
    }

    for (const c of candidates) {
      const prev = this.lastShownAt.get(c.key) ?? -Infinity;
      if (now - prev >= this.cooldownMs) {
        this.lastShownAt.set(c.key, now);
        return {
          ...c,
          id: `dir-${this.seq++}`,
          createdAt: now,
        };
      }
    }
    return null;
  }
}
