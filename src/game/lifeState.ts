import type { DriverAvatarId } from './types';

export type DriverRigKind = 'male' | 'female_hijab' | 'female_standard';

export interface ShiftSummary {
  day: number;
  grossFares: number;
  fuelSpend: number;
  partWearSpend: number;
  leviesAndFines: number;
  ownerDelivery: number;
  netProfit: number;
  quotaMet: boolean;
}

export interface ShiftStartModifiers {
  topSpeedMultiplier: number; // e.g. 0.88..1.02
  patienceMultiplier: number; // e.g. 0.82..1.08
  breakdownRisk: number; // 0..0.45
  startingEnergy: number; // 0..100
  note: string;
}

export interface LifeStateRecord {
  cash: number;
  savings: number;
  debt: number; // remaining owner/hire-purchase arrears
  buyoutProgress: number; // 0..100 % toward owning the Keke
  energy: number; // 0..100
  stress: number; // 0..100
  familyTrust: number; // 0..100
  reputation: number; // 0..100
  day: number;
  driverRig: DriverRigKind;
  fuelLitrePrice: number; // ₦1,200 - ₦1,400/L 2027 baseline range
  breakdownRisk: number; // 0..0.45
  macroHeadline: string;
  activeEventIndex: number;
  resolvedEventIds: string[];
  lastSettlement: ShiftSummary | null;
}

export const LIFE_STATE_STORAGE_KEY = 'kano_run_life_state_v1';

export const MACRO_SHOCK_HEADLINES: Array<{
  id: string;
  headline: string;
  fuelLitrePrice: number;
  fareResistancePct: number;
}> = [
  { id: 'fx-bump', headline: 'CBN 2027 watch: Fuel holding around ₦1,260/L · Watch idling.', fuelLitrePrice: 1260, fareResistancePct: 5 },
  { id: 'oil-spike', headline: 'Global crude bump pushes Kano depots to ₦1,380/L today.', fuelLitrePrice: 1380, fareResistancePct: 12 },
  { id: 'levy-check', headline: 'Corridor union dues & receipt checks active at major parks.', fuelLitrePrice: 1310, fareResistancePct: 8 },
  { id: 'faith-wave', headline: 'Jumu’ah / market rush boosts clean-fare tips across town.', fuelLitrePrice: 1240, fareResistancePct: -4 },
  { id: 'spare-import', headline: 'Import FX lifts tyre & chain prices — dodge flooded potholes.', fuelLitrePrice: 1340, fareResistancePct: 9 },
];

export function resolveDriverRig(avatarId?: DriverAvatarId): DriverRigKind {
  if (avatarId === 'hijab-woman') return 'female_hijab';
  if (avatarId === 'keke-female' || avatarId === 'student-girl') return 'female_standard';
  return 'male';
}

export function createDefaultLifeState(avatarId?: DriverAvatarId, cash = 2500): LifeStateRecord {
  const macro = MACRO_SHOCK_HEADLINES[0];
  return {
    cash: Math.max(0, Math.round(cash)),
    savings: 2500,
    debt: 12000,
    buyoutProgress: 12,
    energy: 88,
    stress: 24,
    familyTrust: 64,
    reputation: 62,
    day: 1,
    driverRig: resolveDriverRig(avatarId),
    fuelLitrePrice: macro.fuelLitrePrice,
    breakdownRisk: 0.05,
    macroHeadline: macro.headline,
    activeEventIndex: 0,
    resolvedEventIds: [],
    lastSettlement: null,
  };
}

const clamp = (v: number, min: number, max: number): number => Math.max(min, Math.min(max, v));

export function loadLifeStateRecord(avatarId?: DriverAvatarId, cash = 2500): LifeStateRecord {
  const fallback = createDefaultLifeState(avatarId, cash);
  try {
    const raw = localStorage.getItem(LIFE_STATE_STORAGE_KEY);
    if (!raw) return fallback;
    const p = JSON.parse(raw) as Partial<LifeStateRecord>;
    return {
      ...fallback,
      ...p,
      driverRig: resolveDriverRig(avatarId),
      cash: Math.max(0, Math.round(p.cash ?? fallback.cash)),
      savings: Math.max(0, Math.round(p.savings ?? fallback.savings)),
      debt: Math.max(0, Math.round(p.debt ?? fallback.debt)),
      buyoutProgress: clamp(Math.round(p.buyoutProgress ?? fallback.buyoutProgress), 0, 100),
      energy: clamp(Math.round(p.energy ?? fallback.energy), 0, 100),
      stress: clamp(Math.round(p.stress ?? fallback.stress), 0, 100),
      familyTrust: clamp(Math.round(p.familyTrust ?? fallback.familyTrust), 0, 100),
      reputation: clamp(Math.round(p.reputation ?? fallback.reputation), 0, 100),
      fuelLitrePrice: clamp(Math.round(p.fuelLitrePrice ?? fallback.fuelLitrePrice), 1150, 1500),
      breakdownRisk: clamp(Number(p.breakdownRisk ?? fallback.breakdownRisk), 0, 0.45),
      resolvedEventIds: Array.isArray(p.resolvedEventIds) ? p.resolvedEventIds : [],
    };
  } catch {
    return fallback;
  }
}

export function saveLifeStateRecord(state: LifeStateRecord): void {
  try {
    localStorage.setItem(LIFE_STATE_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors
  }
}

export function computeShiftSettlement(input: {
  day: number;
  grossFares: number;
  fuelSpend: number;
  partWearSpend: number;
  leviesAndFines: number;
  ownerDelivery?: number;
}): ShiftSummary {
  const ownerDelivery = Math.round(input.ownerDelivery ?? 3500);
  const grossFares = Math.round(input.grossFares);
  const fuelSpend = Math.round(input.fuelSpend);
  const partWearSpend = Math.round(input.partWearSpend);
  const leviesAndFines = Math.round(input.leviesAndFines);
  const netProfit = grossFares - fuelSpend - partWearSpend - leviesAndFines - ownerDelivery;
  return {
    day: input.day,
    grossFares,
    fuelSpend,
    partWearSpend,
    leviesAndFines,
    ownerDelivery,
    netProfit,
    quotaMet: grossFares >= ownerDelivery,
  };
}

export function applySettlementToLifeState(prev: LifeStateRecord, summary: ShiftSummary): LifeStateRecord {
  const macro = MACRO_SHOCK_HEADLINES[summary.day % MACRO_SHOCK_HEADLINES.length];
  const debtDelta = summary.quotaMet ? -1500 : 1200;
  const buyoutDelta = summary.quotaMet ? 3 : 0;
  const stressDelta = (summary.quotaMet ? -5 : 11) + (summary.leviesAndFines > 0 ? 5 : 0);
  const trustDelta = summary.quotaMet ? 4 : -4;
  return {
    ...prev,
    debt: Math.max(0, prev.debt + debtDelta),
    buyoutProgress: clamp(prev.buyoutProgress + buyoutDelta, 0, 100),
    stress: clamp(prev.stress + stressDelta, 0, 100),
    familyTrust: clamp(prev.familyTrust + trustDelta, 0, 100),
    fuelLitrePrice: macro.fuelLitrePrice,
    macroHeadline: macro.headline,
    lastSettlement: summary,
  };
}

export function computeShiftStartModifiers(state: LifeStateRecord): ShiftStartModifiers {
  const fatigued = state.energy < 40;
  const stressed = state.stress >= 70;
  const topSpeedMultiplier = clamp(1 - (fatigued ? 0.08 : 0) - (stressed ? 0.04 : 0), 0.85, 1.02);
  const patienceMultiplier = clamp(1 + (state.energy >= 75 ? 0.06 : 0) - (stressed ? 0.14 : 0), 0.78, 1.08);
  const note = fatigued && stressed
    ? 'Tired & stressed — slightly slower pace and shorter passenger patience.'
    : stressed
      ? 'High stress — keep horn calm and brake gently today.'
      : fatigued
        ? 'Low energy — rest at a curb bay when possible.'
        : 'Well-rested shift! Full pace and calm rider patience.';
  return {
    topSpeedMultiplier: Number(topSpeedMultiplier.toFixed(2)),
    patienceMultiplier: Number(patienceMultiplier.toFixed(2)),
    breakdownRisk: clamp(state.breakdownRisk, 0, 0.45),
    startingEnergy: clamp(state.energy, 15, 100),
    note,
  };
}
