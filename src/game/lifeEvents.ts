import type { DriverRigKind, LifeStateRecord } from './lifeState';

export type LifeArcId = 'owner_buyout' | 'family_emergency' | 'female_home_hustle';

export interface LifeEventChoice {
  id: string;
  label: string;
  hint: string;
  cashDelta?: number;
  savingsDelta?: number;
  debtDelta?: number;
  buyoutDelta?: number;
  energyDelta?: number;
  stressDelta?: number;
  familyTrustDelta?: number;
  reputationDelta?: number;
  breakdownRiskDelta?: number;
  outcome: string;
}

export interface LifeEventCard {
  id: string;
  arcId: LifeArcId;
  arcLabel: string;
  beat: 1 | 2 | 3;
  title: string;
  body: string;
  conditions?: {
    femaleOnly?: boolean;
    minDebt?: number;
    requiresRain?: boolean;
    requiresLowFuel?: boolean;
  };
  choices: LifeEventChoice[];
}

export const LIFE_EVENT_DECK: LifeEventCard[] = [
  // Arc A: Owner Buyout / Debt & Hire-Purchase Squeeze
  {
    id: 'arc-a-beat-1',
    arcId: 'owner_buyout',
    arcLabel: 'Owner Buyout & Debt',
    beat: 1,
    title: 'The Evening Delivery Check',
    body: 'After a slow shift with ₦1,260–₦1,380/L fuel prices, the owner/union rep calls for today’s remittance balance.',
    choices: [
      {
        id: 'pay-full',
        label: 'Pay Delivery in Full',
        hint: '−₦1,500 Cash · +4 Buyout% · −6 Stress',
        cashDelta: -1500,
        debtDelta: -1500,
        buyoutDelta: 4,
        stressDelta: -6,
        reputationDelta: 6,
        outcome: 'Delivery stamped clean! Your buyout standing improves.',
      },
      {
        id: 'partial-waiver',
        label: 'Negotiate Partial Waiver',
        hint: '−₦600 · −6 Trust · +8 Stress',
        cashDelta: -600,
        debtDelta: -600,
        familyTrustDelta: -6,
        stressDelta: 8,
        reputationDelta: -4,
        outcome: 'Rep grants short grace today but warns against repeat misses.',
      },
      {
        id: 'use-savings',
        label: 'Cover From Emergency Reserve',
        hint: '−₦1,500 Savings · +4 Buyout%',
        savingsDelta: -1500,
        debtDelta: -1500,
        buyoutDelta: 4,
        stressDelta: 4,
        outcome: 'Owner paid on time; emergency buffer feels thinner.',
      },
    ],
  },
  {
    id: 'arc-a-beat-2',
    arcId: 'owner_buyout',
    arcLabel: 'Owner Buyout & Debt',
    beat: 2,
    title: 'Bad-Road Repair Trap',
    body: 'A deep flooded pothole cracked a chain link and tyre right before settlement. Fix it cheap or do it properly?',
    choices: [
      {
        id: 'roadside-patch',
        label: 'Cheap Roadside Patch',
        hint: '−₦500 · +12% Breakdown Risk',
        cashDelta: -500,
        breakdownRiskDelta: 0.12,
        stressDelta: 6,
        outcome: 'Rolling for now, but tomorrow’s chain slip risk climbed.',
      },
      {
        id: 'workshop-fix',
        label: 'Proper Workshop Fix',
        hint: '−₦1,600 · −8% Breakdown Risk',
        cashDelta: -1600,
        breakdownRiskDelta: -0.08,
        reputationDelta: 6,
        stressDelta: -8,
        outcome: 'Solid repair! Safe for rush-hour bumps and wet asphalt.',
      },
      {
        id: 'defer-debt',
        label: 'Put Repair on Owner Tab',
        hint: '+₦1,800 Debt · +10 Stress',
        debtDelta: 1800,
        breakdownRiskDelta: -0.05,
        stressDelta: 10,
        outcome: 'Keke repaired cleanly; hire-purchase arrears rose.',
      },
    ],
  },
  {
    id: 'arc-a-beat-3',
    arcId: 'owner_buyout',
    arcLabel: 'Owner Buyout & Debt',
    beat: 3,
    title: 'GPS / Repo Warning',
    body: 'Missed installments triggered a stern guarantor call threatening tracker lock unless you show progress.',
    conditions: { minDebt: 0 },
    choices: [
      {
        id: 'weekend-hustle',
        label: 'Take Off-Shift Side Hustle',
        hint: '+₦1,200 · −16 Energy · −1,200 Debt',
        cashDelta: 0,
        debtDelta: -1200,
        energyDelta: -16,
        buyoutDelta: 5,
        stressDelta: 8,
        outcome: 'Tough evening errand cleared the warning and nudged buyout forward.',
      },
      {
        id: 'buyout-milestone',
        label: 'Push Reserve to Buyout',
        hint: '−₦2,000 Savings · +8 Buyout%',
        savingsDelta: -2000,
        debtDelta: -2000,
        buyoutDelta: 8,
        reputationDelta: 10,
        stressDelta: -10,
        outcome: 'Guarantor smiled — ownership paperwork moved up a notch!',
      },
    ],
  },

  // Arc B: Family Emergencies & Remittance Guilt
  {
    id: 'arc-b-beat-1',
    arcId: 'family_emergency',
    arcLabel: 'Family & Remittance',
    beat: 1,
    title: 'Midnight / Dawn Call',
    body: 'Before the meter even turns, home calls about a child’s fever and an elder’s urgent prescription.',
    choices: [
      {
        id: 'handle-now',
        label: 'Send ₦1,200 Right Away',
        hint: '−₦1,200 · +14 Family · −8 Stress',
        cashDelta: -1200,
        familyTrustDelta: 14,
        stressDelta: -8,
        reputationDelta: 6,
        outcome: 'Medicine bought before sunrise. Huge relief at home.',
      },
      {
        id: 'check-after-rush',
        label: 'Promise After Morning Rush',
        hint: 'No cost · −6 Family · +10 Stress',
        familyTrustDelta: -6,
        stressDelta: 10,
        outcome: 'You keep petrol cash for dawn shift, carrying quiet worry.',
      },
    ],
  },
  {
    id: 'arc-b-beat-2',
    arcId: 'family_emergency',
    arcLabel: 'Family & Remittance',
    beat: 2,
    title: 'The Split-Pot Choice',
    body: 'School fees and fuel/levies clash on the same morning. How do you split today’s pot?',
    choices: [
      {
        id: 'send-all-home',
        label: 'Send Full Pot Home',
        hint: '−₦1,500 · +18 Family · +12 Stress',
        cashDelta: -1500,
        familyTrustDelta: 18,
        stressDelta: 12,
        reputationDelta: 8,
        outcome: 'Home is secure; fuel margin is razor-thin today.',
      },
      {
        id: 'split-half',
        label: 'Split Half for Survival',
        hint: '−₦750 · +6 Family · +4 Stress',
        cashDelta: -750,
        familyTrustDelta: 6,
        stressDelta: 4,
        outcome: 'Balanced move — keeps the Keke rolling without breaking trust.',
      },
    ],
  },
  {
    id: 'arc-b-beat-3',
    arcId: 'family_emergency',
    arcLabel: 'Family & Remittance',
    beat: 3,
    title: 'Community Fallback',
    body: 'Cash is tight after emergencies. Do you lean on a cooperative loan or mosque/church/neighbour support?',
    choices: [
      {
        id: 'coop-loan',
        label: 'Cooperative Micro-Loan',
        hint: '+₦1,500 Cash · +₦1,800 Debt',
        cashDelta: 1500,
        debtDelta: 1800,
        stressDelta: 6,
        outcome: 'Quick cash buffer secured; repayment added to ledger.',
      },
      {
        id: 'community-help',
        label: 'Accept Community Support',
        hint: '+₦800 · +10 Reputation · −4 Stress',
        cashDelta: 800,
        reputationDelta: 10,
        familyTrustDelta: 8,
        stressDelta: -4,
        outcome: 'Kindness across Kano wards reminds you nobody hustles alone.',
      },
    ],
  },

  // Arc C: Female Driver — Home vs. Hustle
  {
    id: 'arc-c-beat-1',
    arcId: 'female_home_hustle',
    arcLabel: 'Home vs. Hustle',
    beat: 1,
    title: 'Pre-Shift Double Load',
    body: 'Morning chores, cooking, and school drop-off already pulled at your strength before starting the Keke.',
    conditions: { femaleOnly: true },
    choices: [
      {
        id: 'finish-chores',
        label: 'Finish Chores First',
        hint: '−14 Energy · +12 Family',
        energyDelta: -14,
        familyTrustDelta: 12,
        reputationDelta: 6,
        outcome: 'Home is calm and ready; you start slightly fatigued.',
      },
      {
        id: 'delegate-early',
        label: 'Ask Family Help & Leave Early',
        hint: '+6 Energy · −4 Family · +4 Stress',
        energyDelta: 6,
        familyTrustDelta: -4,
        stressDelta: 4,
        outcome: 'Caught peak morning fares with fresh strength.',
      },
    ],
  },
  {
    id: 'arc-c-beat-2',
    arcId: 'female_home_hustle',
    arcLabel: 'Home vs. Hustle',
    beat: 2,
    title: 'Dusk & Safety Boundary',
    body: 'Elders and family question late-night routes after Maghrib as surge fares climb along Zoo Road.',
    conditions: { femaleOnly: true },
    choices: [
      {
        id: 'early-park',
        label: 'Park Up Early Safely',
        hint: '+10 Family · −10 Stress · +8 Energy',
        familyTrustDelta: 10,
        stressDelta: -10,
        energyDelta: 8,
        outcome: 'Home before dark, peace of mind protected.',
      },
      {
        id: 'take-dusk-corridor',
        label: 'Run Lit Main Corridor',
        hint: '+₦1,100 Cash · +12 Stress',
        cashDelta: 1100,
        stressDelta: 12,
        reputationDelta: 6,
        outcome: 'High evening fares earned sticking strictly to busy lit roads.',
      },
    ],
  },
  {
    id: 'arc-c-beat-3',
    arcId: 'female_home_hustle',
    arcLabel: 'Home vs. Hustle',
    beat: 3,
    title: 'Respect vs. Skepticism',
    body: 'Stand banter tests your boundaries while passengers watch how you handle yourself.',
    conditions: { femaleOnly: true },
    choices: [
      {
        id: 'calm-boundaries',
        label: 'Calm De-Escalation',
        hint: '+14 Reputation · −6 Stress',
        reputationDelta: 14,
        stressDelta: -6,
        familyTrustDelta: 6,
        outcome: 'Firm grace won over the whole stand — referrals & tips rise!',
      },
      {
        id: 'union-solidarity',
        label: 'Stand With Union Sisters',
        hint: '+10 Reputation · +₦500 Tip Boost',
        cashDelta: 500,
        reputationDelta: 10,
        stressDelta: -8,
        outcome: 'Solidarity keeps the park respectful and steady.',
      },
    ],
  },
];

export function isFemaleRig(rig: DriverRigKind): boolean {
  return rig === 'female_hijab' || rig === 'female_standard';
}

export function pickNextLifeEvent(
  state: LifeStateRecord,
  ctx?: { rain?: boolean; lowFuel?: boolean },
): LifeEventCard | null {
  const eligible = LIFE_EVENT_DECK.filter((ev) => {
    if (ev.conditions?.femaleOnly && !isFemaleRig(state.driverRig)) return false;
    if (ev.conditions?.minDebt !== undefined && state.debt < ev.conditions.minDebt) return false;
    if (ev.conditions?.requiresRain && !ctx?.rain) return false;
    if (ev.conditions?.requiresLowFuel && !ctx?.lowFuel) return false;
    return true;
  });
  if (eligible.length === 0) return null;
  const unresolved = eligible.filter((e) => !state.resolvedEventIds.includes(e.id));
  const pool = unresolved.length > 0 ? unresolved : eligible;
  return pool[state.activeEventIndex % pool.length];
}

const clamp = (v: number, min: number, max: number): number => Math.max(min, Math.min(max, v));

export function applyLifeEventChoice(
  state: LifeStateRecord,
  eventId: string,
  choiceId: string,
): { ok: boolean; state: LifeStateRecord; cashDelta: number; note: string } {
  const card = LIFE_EVENT_DECK.find((e) => e.id === eventId);
  const choice = card?.choices.find((c) => c.id === choiceId);
  if (!card || !choice) {
    return { ok: false, state, cashDelta: 0, note: 'Event choice not found.' };
  }
  if (choice.savingsDelta && choice.savingsDelta < 0 && state.savings < Math.abs(choice.savingsDelta)) {
    return { ok: false, state, cashDelta: 0, note: 'Insufficient reserve savings for this option.' };
  }
  const cashDelta = choice.cashDelta ?? 0;
  const next: LifeStateRecord = {
    ...state,
    cash: Math.max(0, state.cash + cashDelta),
    savings: Math.max(0, state.savings + (choice.savingsDelta ?? 0)),
    debt: Math.max(0, state.debt + (choice.debtDelta ?? 0)),
    buyoutProgress: clamp(state.buyoutProgress + (choice.buyoutDelta ?? 0), 0, 100),
    energy: clamp(state.energy + (choice.energyDelta ?? 0), 0, 100),
    stress: clamp(state.stress + (choice.stressDelta ?? 0), 0, 100),
    familyTrust: clamp(state.familyTrust + (choice.familyTrustDelta ?? 0), 0, 100),
    reputation: clamp(state.reputation + (choice.reputationDelta ?? 0), 0, 100),
    breakdownRisk: clamp(Number((state.breakdownRisk + (choice.breakdownRiskDelta ?? 0)).toFixed(2)), 0, 0.45),
    activeEventIndex: state.activeEventIndex + 1,
    resolvedEventIds: state.resolvedEventIds.includes(card.id)
      ? state.resolvedEventIds
      : [...state.resolvedEventIds, card.id],
  };
  return { ok: true, state: next, cashDelta, note: choice.outcome };
}
