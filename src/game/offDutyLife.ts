import type { DriverAvatarId } from './types';

export type OffDutyPhase = 'PRE_SHIFT' | 'ON_SHIFT' | 'POST_SHIFT' | 'RESTING';
export type DriverProfileKind = 'MALE' | 'FEMALE_HIJAB' | 'FEMALE_NO_HIJAB';
export type OffDutyHubId = 'compound' | 'kitchen' | 'courtyard' | 'corner';

export interface LifeHistoryEntry {
  day: number;
  title: string;
  deltaText: string;
}

export interface LifeState {
  day: number;
  phase: OffDutyPhase;
  profileKind: DriverProfileKind;
  outfitLabel: string;
  trust: number; // 0..100
  stress: number; // 0..100 (burnout risk >= 75)
  dignity: number; // 0..100
  savingsReserve: number; // safe household reserve in Naira
  hunger: number; // 0..100
  energy: number; // 0..100
  rentDueDay: number;
  rentAmount: number;
  kekeBuyoutPaid: number;
  kekeBuyoutTarget: number;
  skippedSleepStreak: number;
  activeArcId: string | null;
  arcStage: number;
  completedArcIds: string[];
  lastNote: string;
  history: LifeHistoryEntry[];
}

export interface OffDutyAction {
  id: string;
  hub: OffDutyHubId;
  label: string;
  desc: string;
  cashCost: number;
  cashEarn?: number;
  energyDelta?: number;
  hungerDelta?: number;
  trustDelta?: number;
  stressDelta?: number;
  dignityDelta?: number;
  reserveDelta?: number;
  buyoutDelta?: number;
  payRent?: boolean;
  cycleOutfit?: boolean;
  preview: string;
}

export interface OffDutyArcChoice {
  id: string;
  label: string;
  hint: string;
  cashCost?: number;
  reserveUse?: number;
  trustDelta?: number;
  stressDelta?: number;
  dignityDelta?: number;
  energyDelta?: number;
  outcomeNote: string;
}

export interface OffDutyArcSpec {
  id: string;
  title: string;
  tag: string;
  promptByProfile: Record<DriverProfileKind, string>;
  choices: OffDutyArcChoice[];
}

export const OFF_DUTY_STORAGE_KEY = 'kano_run_off_duty_life_v1';

export const OUTFITS_BY_PROFILE: Record<DriverProfileKind, string[]> = {
  MALE: ['Clean Kaftan & Zanna Cap', 'Work Polo & Trousers', 'Friday Baban Riga (White)'],
  FEMALE_HIJAB: ['Cotton Hijab & Abaya', 'Smart Work Hijab & Tunic', 'Friday Embroidered Hijab'],
  FEMALE_NO_HIJAB: ['Ankara Top & Neat Trousers', 'Work Shirt & Headwrap', 'Friday Lace & Wrapper'],
};

export function deriveProfileKind(avatarId?: DriverAvatarId): DriverProfileKind {
  if (avatarId === 'hijab-woman') return 'FEMALE_HIJAB';
  if (avatarId === 'keke-female' || avatarId === 'student-girl') return 'FEMALE_NO_HIJAB';
  return 'MALE';
}

export function createInitialLifeState(avatarId?: DriverAvatarId): LifeState {
  const profileKind = deriveProfileKind(avatarId);
  return {
    day: 1,
    phase: 'PRE_SHIFT',
    profileKind,
    outfitLabel: OUTFITS_BY_PROFILE[profileKind][0],
    trust: 62,
    stress: 26,
    dignity: 66,
    savingsReserve: 2500,
    hunger: 72,
    energy: 86,
    rentDueDay: 7,
    rentAmount: 12000,
    kekeBuyoutPaid: 45000,
    kekeBuyoutTarget: 450000,
    skippedSleepStreak: 0,
    activeArcId: 'landlord-notice',
    arcStage: 0,
    completedArcIds: [],
    lastNote: 'Quiet compound before dawn rush. Check in before pulling out the Keke.',
    history: [],
  };
}

export const OFF_DUTY_HUBS: Array<{ id: OffDutyHubId; label: string; subtitle: string }> = [
  { id: 'compound', label: 'Compound', subtitle: 'Room, outfits, reserve & bills' },
  { id: 'kitchen', label: 'Kitchen', subtitle: 'Cook, eat & share family meals' },
  { id: 'courtyard', label: 'Courtyard', subtitle: 'Elders, faith & neighbourhood' },
  { id: 'corner', label: 'Hustle', subtitle: 'Off-shift tasks & Keke buyout' },
];

export const OFF_DUTY_ACTIONS: OffDutyAction[] = [
  // Compound & Room
  {
    id: 'compound-nap',
    hub: 'compound',
    label: 'Quiet Rest on Mat',
    desc: 'Unplug away from horns and market dust.',
    cashCost: 0,
    energyDelta: 24,
    stressDelta: -18,
    preview: '+24 Energy · −18 Stress',
  },
  {
    id: 'compound-outfit',
    hub: 'compound',
    label: 'Change Outfit / Headwear',
    desc: 'Cycles clothes matching your chosen driver rig.',
    cashCost: 0,
    dignityDelta: 6,
    stressDelta: -6,
    cycleOutfit: true,
    preview: '+6 Dignity · Rig-Matched',
  },
  {
    id: 'compound-reserve',
    hub: 'compound',
    label: 'Keep ₦1,000 Reserve',
    desc: 'Move pocket cash into safe household savings.',
    cashCost: 1000,
    reserveDelta: 1000,
    stressDelta: -8,
    preview: '−₦1,000 Cash · +₦1,000 Reserve',
  },
  {
    id: 'compound-rent',
    hub: 'compound',
    label: 'Settle Rent Payment',
    desc: 'Pay down compound rent ahead of due day.',
    cashCost: 3000,
    payRent: true,
    trustDelta: 10,
    stressDelta: -16,
    dignityDelta: 8,
    preview: '−₦3,000 · +10 Trust · −16 Stress',
  },
  // Kitchen & Eating Spot
  {
    id: 'kitchen-tuwo',
    hub: 'kitchen',
    label: 'Tuwo & Miyan Kuka',
    desc: 'Heavy Kano classic for long shifts.',
    cashCost: 450,
    hungerDelta: 48,
    energyDelta: 22,
    stressDelta: -10,
    preview: '−₦450 · +48 Hunger · +22 Energy',
  },
  {
    id: 'kitchen-masa',
    hub: 'kitchen',
    label: 'Masa & Yaji',
    desc: 'Warm rice cakes from the street tray.',
    cashCost: 300,
    hungerDelta: 30,
    energyDelta: 14,
    stressDelta: -6,
    preview: '−₦300 · +30 Hunger · +14 Energy',
  },
  {
    id: 'kitchen-indomie',
    hub: 'kitchen',
    label: 'Indomie & Egg',
    desc: 'Fast late-night bite after parking up.',
    cashCost: 500,
    hungerDelta: 36,
    energyDelta: 12,
    preview: '−₦500 · +36 Hunger · +12 Energy',
  },
  {
    id: 'kitchen-kunu',
    hub: 'kitchen',
    label: 'Tea / Chilled Kunu',
    desc: 'Cool nerves & stay hydrated.',
    cashCost: 150,
    hungerDelta: 14,
    energyDelta: 10,
    stressDelta: -10,
    preview: '−₦150 · +10 Energy · −10 Stress',
  },
  {
    id: 'kitchen-share',
    hub: 'kitchen',
    label: 'Share Meal at Home',
    desc: 'Eat together with household & talk gently.',
    cashCost: 1200,
    hungerDelta: 44,
    trustDelta: 14,
    stressDelta: -16,
    dignityDelta: 8,
    preview: '−₦1,200 · +14 Trust · −16 Stress',
  },
  // Courtyard / Neighbours / Mosque or Church Grounds
  {
    id: 'courtyard-elders',
    hub: 'courtyard',
    label: 'Greet Elders & Listen',
    desc: 'Respectful advice resets pride & impatience.',
    cashCost: 0,
    trustDelta: 8,
    dignityDelta: 10,
    stressDelta: -10,
    preview: '+8 Trust · +10 Dignity · −10 Stress',
  },
  {
    id: 'courtyard-reflect',
    hub: 'courtyard',
    label: 'Quiet Prayer / Reflection',
    desc: 'Mosque or chapel grounds away from traffic.',
    cashCost: 0,
    energyDelta: 12,
    stressDelta: -20,
    dignityDelta: 6,
    preview: '+12 Energy · −20 Stress',
  },
  {
    id: 'courtyard-ceremony',
    hub: 'courtyard',
    label: 'Naming / Wedding Support',
    desc: 'Support neighbours for strong community ties.',
    cashCost: 800,
    trustDelta: 12,
    dignityDelta: 16,
    stressDelta: -4,
    preview: '−₦800 · +16 Dignity · +12 Trust',
  },
  // Side-Hustle / Repair Corner
  {
    id: 'corner-charge',
    hub: 'corner',
    label: 'Phone Charging & Errands',
    desc: 'Small cash off-shift without burning petrol.',
    cashCost: 0,
    cashEarn: 550,
    energyDelta: -10,
    stressDelta: 6,
    preview: '+₦550 · −10 Energy · +6 Stress',
  },
  {
    id: 'corner-mechanic',
    hub: 'corner',
    label: 'Help Neighbour Mechanic',
    desc: 'Learn repair basics & earn pocket fare.',
    cashCost: 0,
    cashEarn: 750,
    energyDelta: -14,
    dignityDelta: 6,
    stressDelta: 5,
    preview: '+₦750 · +6 Dignity · −14 Energy',
  },
  {
    id: 'corner-inventory',
    hub: 'corner',
    label: 'Count Spare Parts',
    desc: 'Calm shop check for small trusted pay.',
    cashCost: 0,
    cashEarn: 400,
    energyDelta: -6,
    trustDelta: 4,
    preview: '+₦400 · +4 Trust · −6 Energy',
  },
  {
    id: 'corner-buyout',
    hub: 'corner',
    label: 'Keke Buyout Payment',
    desc: 'Bargain with owner & chip down ownership balance.',
    cashCost: 2500,
    buyoutDelta: 2500,
    dignityDelta: 10,
    trustDelta: 8,
    preview: '−₦2,500 · +₦2,500 Ownership',
  },
];

export const OFF_DUTY_ARCS: OffDutyArcSpec[] = [
  {
    id: 'landlord-notice',
    title: 'Landlord Notice at the Gate',
    tag: 'Housing & Bills',
    promptByProfile: {
      MALE: 'The landlord reminded you before dusk that compound rent is due soon. Your pride wants to pay alone, though money is tight after petrol.',
      FEMALE_HIJAB: 'After a double shift of home chores and riding, the landlord asks firmly about rent. Neighbours are watching how you handle it.',
      FEMALE_NO_HIJAB: 'Rent notice arrived on the door today. Between fuel costs and family skepticism about driving Keke, you need a calm plan.',
    },
    choices: [
      {
        id: 'pay-from-reserve',
        label: 'Pay ₦2,000 From Reserve',
        hint: '−₦2,000 Reserve · +14 Trust · −12 Stress',
        reserveUse: 2000,
        trustDelta: 14,
        stressDelta: -12,
        dignityDelta: 10,
        outcomeNote: 'Landlord softens and notes your reliability.',
      },
      {
        id: 'request-extension',
        label: 'Ask Calmly for 3 Days',
        hint: 'No cost · +6 Stress · +4 Dignity',
        stressDelta: 6,
        dignityDelta: 4,
        outcomeNote: 'Extension granted — keep steady shifts this week.',
      },
    ],
  },
  {
    id: 'child-clinic',
    title: 'Night Fever & Clinic Run',
    tag: 'Family Care',
    promptByProfile: {
      MALE: 'Your youngest woke up warm with fever. Sending everything leaves zero petrol buffer, yet family trust comes first.',
      FEMALE_HIJAB: 'Evening chores stopped when fever struck at home. Balancing curfew, care, and next-day fares weighs heavily.',
      FEMALE_NO_HIJAB: 'A late clinic call tests both your emergency cash and tomorrow’s energy. Patience keeps everyone grounded.',
    },
    choices: [
      {
        id: 'clinic-full',
        label: 'Full Clinic Care (₦1,500)',
        hint: '−₦1,500 · +20 Trust · −14 Stress',
        cashCost: 1500,
        trustDelta: 20,
        stressDelta: -14,
        dignityDelta: 12,
        outcomeNote: 'Medicine sorted quickly — peace returns to the room.',
      },
      {
        id: 'clinic-pharmacy',
        label: 'Chemist First (₦600)',
        hint: '−₦600 · +6 Trust · +8 Stress',
        cashCost: 600,
        trustDelta: 6,
        stressDelta: 8,
        outcomeNote: 'Fever calmed for now; keep an eye overnight.',
      },
    ],
  },
  {
    id: 'wedding-contribution',
    title: 'Relative’s Wedding Envelope',
    tag: 'Community',
    promptByProfile: {
      MALE: 'Uncles expect a visible contribution from the family breadwinner. Staying silent risks gossip; overpaying risks debt.',
      FEMALE_HIJAB: 'Elders asked whether your household can contribute. Showing solidarity strengthens respect across the ward.',
      FEMALE_NO_HIJAB: 'Extended family invited you warmly—contributing cleanly earns quiet respect from former skeptics.',
    },
    choices: [
      {
        id: 'wedding-give',
        label: 'Contribute ₦1,000',
        hint: '−₦1,000 · +18 Dignity · +10 Trust',
        cashCost: 1000,
        dignityDelta: 18,
        trustDelta: 10,
        outcomeNote: 'Elders thanked you warmly in front of the whole courtyard.',
      },
      {
        id: 'wedding-help',
        label: 'Offer Time Instead',
        hint: '−16 Energy · +10 Dignity',
        energyDelta: -16,
        dignityDelta: 10,
        trustDelta: 6,
        outcomeNote: 'You helped carry chairs & welcome guests — zero debt.',
      },
    ],
  },
  {
    id: 'keke-buyout',
    title: 'Keke Ownership Milestone',
    tag: 'Long-Term Goal',
    promptByProfile: {
      MALE: 'The owner hinted he respects steady drivers and may freeze your buyout price if you keep clean deliveries.',
      FEMALE_HIJAB: 'Owning your own Adaidaita Sahu means choosing safe hours without owner pressure.',
      FEMALE_NO_HIJAB: 'Full ownership lets you build independent income and silence every critic on the corridor.',
    },
    choices: [
      {
        id: 'buyout-commit',
        label: 'Commit Next Reserve (₦1,500)',
        hint: '−₦1,500 Reserve · +14 Dignity',
        reserveUse: 1500,
        dignityDelta: 14,
        trustDelta: 8,
        outcomeNote: 'Owner stamped your buyout card — one step closer to full ownership.',
      },
      {
        id: 'buyout-pace',
        label: 'Hold Reserve for Safety',
        hint: '−8 Stress · Keeps emergency cushion',
        stressDelta: -8,
        outcomeNote: 'Wise cushion kept for unexpected repairs or home bills.',
      },
    ],
  },
];

const clamp = (n: number, min = 0, max = 100): number => Math.max(min, Math.min(max, Math.round(n)));

export function loadOffDutyLife(avatarId?: DriverAvatarId): LifeState {
  const fallback = createInitialLifeState(avatarId);
  try {
    const raw = localStorage.getItem(OFF_DUTY_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<LifeState>;
    const profileKind = deriveProfileKind(avatarId);
    const outfits = OUTFITS_BY_PROFILE[profileKind];
    return {
      ...fallback,
      ...parsed,
      profileKind,
      outfitLabel: outfits.includes(parsed.outfitLabel || '') ? (parsed.outfitLabel as string) : outfits[0],
      trust: clamp(parsed.trust ?? fallback.trust),
      stress: clamp(parsed.stress ?? fallback.stress),
      dignity: clamp(parsed.dignity ?? fallback.dignity),
      hunger: clamp(parsed.hunger ?? fallback.hunger),
      energy: clamp(parsed.energy ?? fallback.energy),
      savingsReserve: Math.max(0, Math.round(parsed.savingsReserve ?? fallback.savingsReserve)),
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 10) : [],
      completedArcIds: Array.isArray(parsed.completedArcIds) ? parsed.completedArcIds : [],
    };
  } catch {
    return fallback;
  }
}

export function saveOffDutyLife(state: LifeState): void {
  try {
    localStorage.setItem(OFF_DUTY_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}

function appendHistory(history: LifeHistoryEntry[], entry: LifeHistoryEntry): LifeHistoryEntry[] {
  return [entry, ...history].slice(0, 10);
}

export function applyHubAction(
  prev: LifeState,
  pocketCash: number,
  actionId: string,
): { ok: boolean; life: LifeState; cashDelta: number; energyDelta: number; moodDelta: number; respectDelta: number; note: string } {
  const action = OFF_DUTY_ACTIONS.find((a) => a.id === actionId);
  if (!action) {
    return { ok: false, life: prev, cashDelta: 0, energyDelta: 0, moodDelta: 0, respectDelta: 0, note: 'Action unavailable.' };
  }
  if (action.cashCost > 0 && pocketCash < action.cashCost) {
    return {
      ok: false,
      life: { ...prev, lastNote: `Need ₦${action.cashCost.toLocaleString()} pocket cash for ${action.label}.` },
      cashDelta: 0,
      energyDelta: 0,
      moodDelta: 0,
      respectDelta: 0,
      note: `Need ₦${action.cashCost.toLocaleString()} cash.`,
    };
  }

  let outfitLabel = prev.outfitLabel;
  if (action.cycleOutfit) {
    const list = OUTFITS_BY_PROFILE[prev.profileKind];
    const nextIdx = (list.indexOf(prev.outfitLabel) + 1) % list.length;
    outfitLabel = list[nextIdx];
  }

  const cashDelta = (action.cashEarn ?? 0) - action.cashCost;
  const note = action.cycleOutfit
    ? `Changed into ${outfitLabel}.`
    : `${action.label} complete (${action.preview}).`;

  const next: LifeState = {
    ...prev,
    outfitLabel,
    energy: clamp(prev.energy + (action.energyDelta ?? 0)),
    hunger: clamp(prev.hunger + (action.hungerDelta ?? 0)),
    trust: clamp(prev.trust + (action.trustDelta ?? 0)),
    stress: clamp(prev.stress + (action.stressDelta ?? 0)),
    dignity: clamp(prev.dignity + (action.dignityDelta ?? 0)),
    savingsReserve: Math.max(0, prev.savingsReserve + (action.reserveDelta ?? 0)),
    kekeBuyoutPaid: Math.min(prev.kekeBuyoutTarget, prev.kekeBuyoutPaid + (action.buyoutDelta ?? 0)),
    rentDueDay: action.payRent ? prev.rentDueDay + 3 : prev.rentDueDay,
    lastNote: note,
    history: appendHistory(prev.history, { day: prev.day, title: action.label, deltaText: action.preview }),
  };

  return {
    ok: true,
    life: next,
    cashDelta,
    energyDelta: action.energyDelta ?? 0,
    moodDelta: (action.stressDelta ?? 0) < 0 ? 8 : 3,
    respectDelta: Math.round((action.dignityDelta ?? 0) * 0.5),
    note,
  };
}

export function resolveLifeArcChoice(
  prev: LifeState,
  pocketCash: number,
  choiceId: string,
): { ok: boolean; life: LifeState; cashDelta: number; note: string } {
  const arc = OFF_DUTY_ARCS.find((a) => a.id === prev.activeArcId);
  const choice = arc?.choices.find((c) => c.id === choiceId);
  if (!arc || !choice) {
    return { ok: false, life: prev, cashDelta: 0, note: 'No active life event.' };
  }
  if (choice.cashCost && pocketCash < choice.cashCost) {
    return {
      ok: false,
      life: { ...prev, lastNote: `Need ₦${choice.cashCost.toLocaleString()} cash to pick "${choice.label}".` },
      cashDelta: 0,
      note: 'Insufficient cash.',
    };
  }
  if (choice.reserveUse && prev.savingsReserve < choice.reserveUse) {
    return {
      ok: false,
      life: { ...prev, lastNote: `Need ₦${choice.reserveUse.toLocaleString()} reserve savings.` },
      cashDelta: 0,
      note: 'Insufficient reserve.',
    };
  }

  const completed = prev.completedArcIds.includes(arc.id)
    ? prev.completedArcIds
    : [...prev.completedArcIds, arc.id];
  const nextArc = OFF_DUTY_ARCS.find((a) => !completed.includes(a.id)) ?? null;

  const next: LifeState = {
    ...prev,
    savingsReserve: Math.max(0, prev.savingsReserve - (choice.reserveUse ?? 0)),
    trust: clamp(prev.trust + (choice.trustDelta ?? 0)),
    stress: clamp(prev.stress + (choice.stressDelta ?? 0)),
    dignity: clamp(prev.dignity + (choice.dignityDelta ?? 0)),
    energy: clamp(prev.energy + (choice.energyDelta ?? 0)),
    kekeBuyoutPaid: arc.id === 'keke-buyout' && choice.reserveUse
      ? Math.min(prev.kekeBuyoutTarget, prev.kekeBuyoutPaid + choice.reserveUse)
      : prev.kekeBuyoutPaid,
    activeArcId: nextArc?.id ?? null,
    arcStage: prev.arcStage + 1,
    completedArcIds: completed,
    lastNote: choice.outcomeNote,
    history: appendHistory(prev.history, { day: prev.day, title: arc.title, deltaText: choice.label }),
  };

  return {
    ok: true,
    life: next,
    cashDelta: -(choice.cashCost ?? 0),
    note: choice.outcomeNote,
  };
}

export function applyShiftSettlementToLife(
  prev: LifeState,
  summary: { grossFares: number; netProfit: number; quotaMet: boolean; fines: number },
): LifeState {
  const stressShift = (summary.quotaMet ? -4 : 12) + (summary.fines > 0 ? 8 : 0);
  const trustShift = summary.quotaMet ? 6 : -5;
  const dignityShift = summary.netProfit >= 0 ? 5 : -4;
  return {
    ...prev,
    phase: 'POST_SHIFT',
    stress: clamp(prev.stress + stressShift),
    trust: clamp(prev.trust + trustShift),
    dignity: clamp(prev.dignity + dignityShift),
    lastNote: summary.quotaMet
      ? `Quota met! Net ${summary.netProfit >= 0 ? '+' : ''}₦${summary.netProfit.toLocaleString()} feeds home stability.`
      : `Owner quota short today. Rest wisely before tomorrow’s dawn rush.`,
  };
}

export function advanceToNextMorning(prev: LifeState, skippedSleep: boolean): LifeState {
  const streak = skippedSleep ? prev.skippedSleepStreak + 1 : 0;
  const stressDelta = skippedSleep ? 18 + streak * 4 : -26;
  const energyNext = skippedSleep ? Math.max(20, prev.energy - 16) : 92;
  const nextArcId =
    prev.activeArcId ??
    OFF_DUTY_ARCS.find((a) => !prev.completedArcIds.includes(a.id))?.id ??
    OFF_DUTY_ARCS[0].id;
  return {
    ...prev,
    day: prev.day + 1,
    phase: 'PRE_SHIFT',
    energy: clamp(energyNext),
    hunger: clamp(prev.hunger - 14),
    stress: clamp(prev.stress + stressDelta),
    skippedSleepStreak: streak,
    activeArcId: nextArcId,
    lastNote: skippedSleep
      ? 'Skipped sleep! Burnout risk & impatience climbed for today’s shift.'
      : 'Fresh dawn at 05:30 AM! Rested mind and calmer temper for Kano roads.',
    history: appendHistory(prev.history, {
      day: prev.day + 1,
      title: skippedSleep ? 'Skipped Sleep' : 'Rested Until Dawn',
      deltaText: skippedSleep ? '+Burnout Risk' : 'Energy 92% · Calm',
    }),
  };
}
