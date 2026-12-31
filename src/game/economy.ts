import {
  ACHIEVEMENTS,
  DAILY_MISSIONS,
  NAIJA_CHALLENGES,
  PAINT_FINISHES,
  POWERTRAINS,
  UPGRADE_COSTS,
  VEHICLES,
  WEEKLY_ALL_THREE_BONUS,
  WEEKLY_CHALLENGES,
  xpRequiredForLevel,
} from './data';
import { CLINIC_CARE_OPTIONS, DAILY_OBLIGATIONS, EVERYDAY_INTERACTIONS } from './lifeData';
import { emptyDailyExpenses, getDefaultNpcs, getDefaultSocialMeters, getTodayIso } from './storage';
import {
  CareerSave,
  DaySettlement,
  EnforcementTicket,
  PowertrainType,
  RelationshipMoment,
  RelationshipStage,
  ScenarioChoice,
  SocialMeters,
  SocialStory,
  SocialStoryChoice,
  UpgradeLevels,
} from './types';

export interface TxResult {
  ok: boolean;
  reason?: string;
  save: CareerSave;
  amount?: number;
}

export function applyXpGain(prev: CareerSave, gain: number): { xp: number; level: number } {
  let newXp = Math.max(0, prev.xp + Math.max(0, gain));
  let newLevel = Math.max(1, prev.level);
  while (newXp >= xpRequiredForLevel(newLevel)) {
    newXp -= xpRequiredForLevel(newLevel);
    newLevel++;
  }
  return { xp: newXp, level: newLevel };
}

export function getDailyRewardAmount(streakDays: number): number {
  return 400 + Math.min(Math.max(1, streakDays), 7) * 150;
}

export function getRefuelCost(save: CareerSave): number {
  const missing = Math.max(0, 100 - save.fuel);
  if (missing < 2) return 0;
  const pt = POWERTRAINS.find((p) => p.id === save.activePowertrain) || POWERTRAINS[0];
  const rate = Math.max(4, save.fuelPricePerPct || 6);
  return Math.max(50, Math.round(missing * rate * pt.refillCostMultiplier));
}

export function getRepairCost(save: CareerSave): number {
  const missing = Math.max(0, 100 - save.health);
  if (missing < 2) return 0;
  return Math.max(80, Math.round(missing * 9));
}

export function getChallengeMetricValue(save: CareerSave, metric: string): number {
  switch (metric) {
    case 'trips':
      return save.tripsCompleted;
    case 'earnings':
      return save.totalEarnings;
    case 'smoothTrips':
      return save.smoothTrips;
    case 'nightTrips':
      return save.nightTrips;
    case 'distanceKm':
      return Number(save.distanceKm.toFixed(2));
    case 'driftMeters':
      return Math.round(save.driftMeters);
    case 'level':
      return save.level;
    case 'reputation':
      return save.reputation;
    case 'vehicles':
      return save.unlockedVehicles.length;
    case 'streak':
      return save.streakDays;
    case 'paints':
      return (save.unlockedPaints || []).length;
    case 'respect':
      return Math.round(save.communityRespect);
    case 'days':
      return save.dayNumber;
    case 'marriageSavings':
      return Math.round(save.marriageSavings ?? 0);
    default:
      return 0;
  }
}

/**
 * Atomic idempotent Daily Reward claim (strict date guard prevents duplicate payouts).
 */
export function claimDailyReward(prev: CareerSave, todayIso = getTodayIso()): TxResult {
  if (prev.dailyClaimedDate === todayIso) {
    return { ok: false, reason: 'ALREADY_CLAIMED', save: prev };
  }
  const amount = getDailyRewardAmount(prev.streakDays);
  const { xp, level } = applyXpGain(prev, 75);
  return {
    ok: true,
    amount,
    save: {
      ...prev,
      cash: prev.cash + amount,
      totalRewardsEarned: prev.totalRewardsEarned + amount,
      dailyClaimedDate: todayIso,
      xp,
      level,
    },
  };
}

/**
 * Atomic idempotent Weekly Challenge claim.
 */
export function claimWeeklyChallenge(prev: CareerSave, challengeId: string): TxResult {
  if (prev.claimedChallenges.includes(challengeId)) {
    return { ok: false, reason: 'ALREADY_CLAIMED', save: prev };
  }
  const ch = WEEKLY_CHALLENGES.find((c) => c.id === challengeId);
  if (!ch) return { ok: false, reason: 'NOT_FOUND', save: prev };
  if (getChallengeMetricValue(prev, ch.metric) < ch.target) {
    return { ok: false, reason: 'INCOMPLETE', save: prev };
  }
  const { xp, level } = applyXpGain(prev, ch.rewardXp);
  return {
    ok: true,
    amount: ch.rewardCash,
    save: {
      ...prev,
      cash: prev.cash + ch.rewardCash,
      totalRewardsEarned: prev.totalRewardsEarned + ch.rewardCash,
      scorePoints: prev.scorePoints + ch.rewardXp * 2,
      xp,
      level,
      claimedChallenges: [...prev.claimedChallenges, ch.id],
    },
  };
}

/**
 * Atomic idempotent Achievement claim.
 */
export function claimAchievement(prev: CareerSave, achievementId: string): TxResult {
  if (prev.claimedAchievements.includes(achievementId)) {
    return { ok: false, reason: 'ALREADY_CLAIMED', save: prev };
  }
  const ach = ACHIEVEMENTS.find((a) => a.id === achievementId);
  if (!ach) return { ok: false, reason: 'NOT_FOUND', save: prev };
  if (getChallengeMetricValue(prev, ach.metric) < ach.target) {
    return { ok: false, reason: 'INCOMPLETE', save: prev };
  }
  const { xp, level } = applyXpGain(prev, ach.rewardXp);
  return {
    ok: true,
    amount: ach.rewardCash,
    save: {
      ...prev,
      cash: prev.cash + ach.rewardCash,
      totalRewardsEarned: prev.totalRewardsEarned + ach.rewardCash,
      scorePoints: prev.scorePoints + ach.rewardXp * 2,
      xp,
      level,
      claimedAchievements: [...prev.claimedAchievements, ach.id],
    },
  };
}

/**
 * Atomic idempotent Naija Cultural Challenge claim.
 */
export function claimNaijaChallenge(prev: CareerSave, challengeId: string): TxResult {
  if (prev.completedNaijaChallenges.includes(challengeId)) {
    return { ok: false, reason: 'ALREADY_CLAIMED', save: prev };
  }
  const nc = NAIJA_CHALLENGES.find((c) => c.id === challengeId);
  if (!nc) return { ok: false, reason: 'NOT_FOUND', save: prev };
  if (getChallengeMetricValue(prev, nc.metric) < nc.target) {
    return { ok: false, reason: 'INCOMPLETE', save: prev };
  }
  const { xp, level } = applyXpGain(prev, nc.rewardXp);
  return {
    ok: true,
    amount: nc.rewardCash,
    save: {
      ...prev,
      cash: prev.cash + nc.rewardCash,
      totalRewardsEarned: prev.totalRewardsEarned + nc.rewardCash,
      scorePoints: prev.scorePoints + nc.rewardXp * 3,
      xp,
      level,
      completedNaijaChallenges: [...prev.completedNaijaChallenges, nc.id],
    },
  };
}

export function refuelVehicle(prev: CareerSave): TxResult {
  const cost = getRefuelCost(prev);
  if (cost <= 0) return { ok: false, reason: 'ALREADY_FULL', save: prev };
  if (prev.cash < cost) return { ok: false, reason: 'INSUFFICIENT_CASH', save: prev };
  return {
    ok: true,
    amount: cost,
    save: {
      ...prev,
      cash: prev.cash - cost,
      fuel: 100,
      todayExpenses: { ...prev.todayExpenses, fuel: prev.todayExpenses.fuel + cost },
    },
  };
}

export function repairVehicle(prev: CareerSave): TxResult {
  const cost = getRepairCost(prev);
  if (cost <= 0) return { ok: false, reason: 'ALREADY_FULL', save: prev };
  if (prev.cash < cost) return { ok: false, reason: 'INSUFFICIENT_CASH', save: prev };
  return {
    ok: true,
    amount: cost,
    save: {
      ...prev,
      cash: prev.cash - cost,
      health: 100,
      todayExpenses: { ...prev.todayExpenses, repairs: prev.todayExpenses.repairs + cost },
    },
  };
}

/**
 * Tow & emergency recovery when player runs completely out of fuel or wrecks the Keke.
 * Never leaves the player soft-locked (charges up to ₦350 if available, otherwise free community tow).
 */
export function towAndRecoverVehicle(prev: CareerSave): TxResult {
  const fee = Math.min(prev.cash, 350);
  return {
    ok: true,
    amount: fee,
    save: {
      ...prev,
      cash: Math.max(0, prev.cash - fee),
      fuel: Math.max(prev.fuel, 45),
      health: Math.max(prev.health, 60),
      energy: Math.max(prev.energy, 35),
      todayExpenses: { ...prev.todayExpenses, repairs: prev.todayExpenses.repairs + fee },
    },
  };
}

export function purchaseOrSelectVehicle(prev: CareerSave, vehicleId: string): TxResult {
  const veh = VEHICLES.find((v) => v.id === vehicleId);
  if (!veh) return { ok: false, reason: 'NOT_FOUND', save: prev };
  if (prev.unlockedVehicles.includes(veh.id)) {
    return { ok: true, save: { ...prev, activeVehicleId: veh.id } };
  }
  if (prev.level < veh.unlockLevel) {
    return { ok: false, reason: 'LEVEL_LOCKED', save: prev };
  }
  if (prev.cash < veh.price) {
    return { ok: false, reason: 'INSUFFICIENT_CASH', save: prev };
  }
  return {
    ok: true,
    amount: veh.price,
    save: {
      ...prev,
      cash: prev.cash - veh.price,
      unlockedVehicles: [...prev.unlockedVehicles, veh.id],
      activeVehicleId: veh.id,
    },
  };
}

export function purchaseOrSelectPowertrain(prev: CareerSave, id: PowertrainType): TxResult {
  const pt = POWERTRAINS.find((p) => p.id === id);
  if (!pt) return { ok: false, reason: 'NOT_FOUND', save: prev };
  if (prev.unlockedPowertrains.includes(id)) {
    return { ok: true, save: { ...prev, activePowertrain: id } };
  }
  if (prev.cash < pt.price) {
    return { ok: false, reason: 'INSUFFICIENT_CASH', save: prev };
  }
  return {
    ok: true,
    amount: pt.price,
    save: {
      ...prev,
      cash: prev.cash - pt.price,
      unlockedPowertrains: [...prev.unlockedPowertrains, id],
      activePowertrain: id,
    },
  };
}

export function purchaseOrSelectPaint(prev: CareerSave, paintId: string): TxResult {
  const paint = PAINT_FINISHES.find((p) => p.id === paintId);
  if (!paint) return { ok: false, reason: 'NOT_FOUND', save: prev };
  if (prev.unlockedPaints.includes(paintId)) {
    return { ok: true, save: { ...prev, activePaintId: paintId } };
  }
  if (prev.cash < paint.price) {
    return { ok: false, reason: 'INSUFFICIENT_CASH', save: prev };
  }
  return {
    ok: true,
    amount: paint.price,
    save: {
      ...prev,
      cash: prev.cash - paint.price,
      unlockedPaints: [...prev.unlockedPaints, paintId],
      activePaintId: paintId,
    },
  };
}

export function buyUpgrade(prev: CareerSave, key: keyof UpgradeLevels): TxResult {
  const lvl = prev.upgrades[key];
  if (lvl >= 3) return { ok: false, reason: 'MAXED', save: prev };
  const cost = UPGRADE_COSTS[lvl];
  if (prev.cash < cost) return { ok: false, reason: 'INSUFFICIENT_CASH', save: prev };
  return {
    ok: true,
    amount: cost,
    save: {
      ...prev,
      cash: prev.cash - cost,
      upgrades: { ...prev.upgrades, [key]: lvl + 1 },
    },
  };
}

export function buyStreetFood(prev: CareerSave, cost: number, energyGain: number, moodGain: number): TxResult {
  const safeCost = Math.max(0, Math.round(cost));
  if (prev.cash < safeCost) return { ok: false, reason: 'INSUFFICIENT_CASH', save: prev };
  return {
    ok: true,
    amount: safeCost,
    save: {
      ...prev,
      cash: prev.cash - safeCost,
      energy: Math.min(100, prev.energy + energyGain),
      mood: Math.min(100, prev.mood + moodGain),
      todayExpenses: { ...prev.todayExpenses, food: prev.todayExpenses.food + safeCost },
    },
  };
}

export function payFamilyUpkeep(prev: CareerSave): TxResult {
  if (prev.familyPaidToday) return { ok: false, reason: 'ALREADY_PAID', save: prev };
  const amt = DAILY_OBLIGATIONS.familyCefane;
  if (prev.cash < amt) return { ok: false, reason: 'INSUFFICIENT_CASH', save: prev };
  return {
    ok: true,
    amount: amt,
    save: {
      ...prev,
      cash: prev.cash - amt,
      familyPaidToday: true,
      mood: Math.min(100, prev.mood + 18),
      communityRespect: Math.min(100, prev.communityRespect + 12),
      todayExpenses: { ...prev.todayExpenses, family: prev.todayExpenses.family + amt },
    },
  };
}

export function contributeAdashi(prev: CareerSave): TxResult {
  const amt = DAILY_OBLIGATIONS.adashiContribution;
  if (prev.cash < amt) return { ok: false, reason: 'INSUFFICIENT_CASH', save: prev };
  let cash = prev.cash - amt;
  let bal = prev.adashiBalance + amt;
  let days = prev.adashiDaysPaid + 1;
  let mood = Math.min(100, prev.mood + 8);
  let payout = 0;
  if (days >= DAILY_OBLIGATIONS.adashiTargetDays) {
    payout = bal + DAILY_OBLIGATIONS.adashiBonus;
    cash += payout;
    bal = 0;
    days = 0;
    mood = Math.min(100, mood + 18);
  }
  return {
    ok: true,
    amount: payout > 0 ? payout : amt,
    save: {
      ...prev,
      cash,
      adashiBalance: bal,
      adashiDaysPaid: days,
      mood,
      todayExpenses: { ...prev.todayExpenses, savings: prev.todayExpenses.savings + amt },
    },
  };
}

export function payOwnershipInstallment(prev: CareerSave): TxResult {
  const pay = Math.min(DAILY_OBLIGATIONS.hirePurchaseInstallment, prev.kekeOwnershipBalance);
  if (pay <= 0) return { ok: false, reason: 'ALREADY_OWNED', save: prev };
  if (prev.cash < pay) return { ok: false, reason: 'INSUFFICIENT_CASH', save: prev };
  const nextBal = Math.max(0, prev.kekeOwnershipBalance - pay);
  const { xp, level } = applyXpGain(prev, 60);
  return {
    ok: true,
    amount: pay,
    save: {
      ...prev,
      cash: prev.cash - pay,
      kekeOwnershipBalance: nextBal,
      ownsStarterKeke: nextBal === 0,
      mood: Math.min(100, prev.mood + (nextBal === 0 ? 35 : 10)),
      communityRespect: Math.min(100, prev.communityRespect + (nextBal === 0 ? 20 : 4)),
      xp,
      level,
      todayExpenses: { ...prev.todayExpenses, savings: prev.todayExpenses.savings + pay },
    },
  };
}

export function buyKarotaPermit(prev: CareerSave): TxResult {
  if (prev.hasPermit) return { ok: false, reason: 'ALREADY_OWNED', save: prev };
  const cost = DAILY_OBLIGATIONS.karotaPermitCost;
  if (prev.cash < cost) return { ok: false, reason: 'INSUFFICIENT_CASH', save: prev };
  return {
    ok: true,
    amount: cost,
    save: {
      ...prev,
      cash: prev.cash - cost,
      hasPermit: true,
      communityRespect: Math.min(100, prev.communityRespect + 10),
      todayExpenses: { ...prev.todayExpenses, fines: prev.todayExpenses.fines + cost },
    },
  };
}

/**
 * Safely deducts a traffic fine (overload / wrong parking) or market loading/entrance ticket.
 * Never drives wallet balance negative and records every charge under todayExpenses.fines.
 */
export function applyEnforcementCharge(
  prev: CareerSave,
  amount: number,
): { save: CareerSave; charged: number } {
  const safeAmt = Math.max(0, Math.round(amount));
  const charged = Math.min(prev.cash, safeAmt);
  if (charged <= 0) return { save: prev, charged: 0 };
  return {
    charged,
    save: {
      ...prev,
      cash: prev.cash - charged,
      todayExpenses: {
        ...prev.todayExpenses,
        fines: prev.todayExpenses.fines + charged,
      },
    },
  };
}

export const KAROTA_TICKET_LIMIT = 3;
export const ARREST_PENALTY_FINE = 2500;

/**
 * Records a new KAROTA violation ticket and triggers a Police / KAROTA capture & arrest
 * whenever active tickets exceed the 3-ticket limit (ticket #4+).
 */
export function evaluateKarotaTicket(
  existingTickets: EnforcementTicket[],
  newTicket: EnforcementTicket,
  limit = KAROTA_TICKET_LIMIT,
  arrestPenalty = ARREST_PENALTY_FINE,
): {
  nextTickets: EnforcementTicket[];
  triggeredArrest: boolean;
  ticketCount: number;
  totalTicketFines: number;
  arrestPenalty: number;
  totalOwed: number;
} {
  const nextTickets = [...existingTickets, newTicket];
  const totalTicketFines = nextTickets.reduce((sum, t) => sum + Math.max(0, Math.round(t.fine)), 0);
  const triggeredArrest = nextTickets.length > limit;
  return {
    nextTickets,
    triggeredArrest,
    ticketCount: nextTickets.length,
    totalTicketFines,
    arrestPenalty: triggeredArrest ? arrestPenalty : 0,
    totalOwed: totalTicketFines + (triggeredArrest ? arrestPenalty : 0),
  };
}

/**
 * Settles a KAROTA capture / police arrest impound penalty safely without ever driving
 * wallet cash negative or soft-locking a broke driver.
 */
export function settleKarotaArrest(
  prev: CareerSave,
  penaltyFine: number,
): { save: CareerSave; charged: number; settledByService: boolean } {
  const safePenalty = Math.max(0, Math.round(penaltyFine));
  const res = applyEnforcementCharge(prev, safePenalty);
  return {
    save: res.save,
    charged: res.charged,
    settledByService: res.charged < safePenalty,
  };
}

export function settleDay(prev: CareerSave, nextFuelPrice?: number): { save: CareerSave; report: DaySettlement } {
  const exp = prev.todayExpenses;
  const totalExpenses = exp.fuel + exp.repairs + exp.food + exp.family + exp.fines + exp.savings;
  const netProfit = prev.dailyEarnings - totalExpenses;
  const prices = [6, 6, 7, 8, 9, 11];
  const fuelPrice = nextFuelPrice ?? prices[Math.floor(Math.random() * prices.length)];

  const report: DaySettlement = {
    day: prev.dayNumber,
    grossFares: prev.dailyEarnings,
    expenses: { ...exp },
    totalExpenses,
    netProfit,
    nextFuelPrice: fuelPrice,
    adashiPayout: 0,
    headline:
      netProfit >= 2500
        ? 'Solid Kano Hustle! Family is proud.'
        : netProfit >= 0
          ? 'Steady day. Tomorrow brings rush hour.'
          : 'Tough shift. Watch fuel & repairs tomorrow.',
  };

  return {
    report,
    save: {
      ...prev,
      dayNumber: prev.dayNumber + 1,
      dailyEarnings: 0,
      familyPaidToday: false,
      energy: Math.min(100, Math.max(prev.energy, 78)),
      mood: Math.min(100, Math.max(30, prev.mood + (prev.familyPaidToday ? 10 : -8))),
      fuelPricePerPct: fuelPrice,
      todayExpenses: emptyDailyExpenses(),
    },
  };
}

export function applyTripCompletion(
  prev: CareerSave,
  params: {
    fare: number;
    tip: number;
    rating: number;
    xpGain: number;
    scoreGain: number;
    isSmooth: boolean;
    isNight: boolean;
  },
): CareerSave {
  const totalCash = Math.max(0, Math.round(params.fare) + Math.round(params.tip));
  const { xp, level } = applyXpGain(prev, params.xpGain);
  const totalRatings = prev.totalRatings + 1;
  const ratingSum = prev.ratingSum + params.rating;
  return {
    ...prev,
    cash: prev.cash + totalCash,
    totalEarnings: prev.totalEarnings + totalCash,
    dailyEarnings: prev.dailyEarnings + totalCash,
    scorePoints: prev.scorePoints + Math.max(0, Math.round(params.scoreGain)),
    xp,
    level,
    totalRatings,
    ratingSum,
    reputation: Number(Math.max(1.0, Math.min(5.0, ratingSum / totalRatings)).toFixed(2)),
    tripsCompleted: prev.tripsCompleted + 1,
    smoothTrips: prev.smoothTrips + (params.isSmooth ? 1 : 0),
    nightTrips: prev.nightTrips + (params.isNight ? 1 : 0),
  };
}

export function applyScenarioOutcome(prev: CareerSave, choice: ScenarioChoice): TxResult {
  if (choice.requiresPermit && !prev.hasPermit) {
    return { ok: false, reason: 'NO_PERMIT', save: prev };
  }
  if (choice.requiresCash && prev.cash < choice.requiresCash) {
    return { ok: false, reason: 'INSUFFICIENT_CASH', save: prev };
  }
  const ef = choice.effect;
  let cash = prev.cash + (ef.cash ?? 0);
  if (cash < 0) cash = 0;

  const { xp, level } = applyXpGain(prev, ef.xp ?? 0);
  const nextExpenses = { ...prev.todayExpenses };
  if (ef.expenseKey && ef.cash && ef.cash < 0) {
    nextExpenses[ef.expenseKey] += Math.abs(ef.cash);
  }

  let adashiBalance = prev.adashiBalance;
  let adashiDaysPaid = prev.adashiDaysPaid;
  if (ef.payAdashi) {
    adashiBalance += DAILY_OBLIGATIONS.adashiContribution;
    adashiDaysPaid += 1;
    if (adashiDaysPaid >= DAILY_OBLIGATIONS.adashiTargetDays) {
      cash += adashiBalance + DAILY_OBLIGATIONS.adashiBonus;
      adashiBalance = 0;
      adashiDaysPaid = 0;
    }
  }

  const positiveCash = (ef.cash ?? 0) > 0 ? (ef.cash ?? 0) : 0;

  return {
    ok: true,
    amount: ef.cash ?? 0,
    save: {
      ...prev,
      cash,
      totalRewardsEarned: prev.totalRewardsEarned + positiveCash,
      dailyEarnings: prev.dailyEarnings + positiveCash,
      energy: Math.max(0, Math.min(100, prev.energy + (ef.energy ?? 0))),
      mood: Math.max(0, Math.min(100, prev.mood + (ef.mood ?? 0))),
      communityRespect: Math.max(0, Math.min(100, prev.communityRespect + (ef.respect ?? 0))),
      fuel: Math.max(0, Math.min(100, prev.fuel + (ef.fuel ?? 0))),
      health: Math.max(0, Math.min(100, prev.health + (ef.health ?? 0))),
      xp,
      level,
      hasPermit: ef.grantPermit ? true : prev.hasPermit,
      adashiBalance,
      adashiDaysPaid,
      todayExpenses: nextExpenses,
    },
  };
}

function clamp0100(n: number): number {
  return Math.max(0, Math.min(100, Math.round(n)));
}

export function applySocialMeterDelta(base: SocialMeters | undefined, delta: Partial<SocialMeters>): SocialMeters {
  const cur = base ? { ...base } : getDefaultSocialMeters();
  (Object.keys(delta) as Array<keyof SocialMeters>).forEach((k) => {
    const val = delta[k];
    if (typeof val === 'number' && Number.isFinite(val)) {
      cur[k] = clamp0100(cur[k] + val);
    }
  });
  return cur;
}

function pushRelationshipHistory(
  prev: CareerSave,
  title: string,
  impactText: string,
  tone: RelationshipMoment['tone'],
): RelationshipMoment[] {
  const next: RelationshipMoment = {
    id: `m-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    day: prev.dayNumber,
    title: title.slice(0, 80),
    impactText: impactText.slice(0, 140),
    tone,
  };
  return [next, ...(prev.relationshipHistory || [])].slice(0, 20);
}

function updateNpcById(
  prev: CareerSave,
  npcId: string | undefined,
  delta: { trust?: number; closeness?: number; respect?: number; tension?: number; note?: string },
) {
  const list = prev.npcs && prev.npcs.length > 0 ? prev.npcs : getDefaultNpcs(prev.lifeProfile);
  if (!npcId) return list;
  return list.map((npc) => {
    if (npc.id !== npcId) return npc;
    return {
      ...npc,
      trust: clamp0100(npc.trust + (delta.trust ?? 0)),
      closeness: clamp0100(npc.closeness + (delta.closeness ?? 0)),
      respect: clamp0100(npc.respect + (delta.respect ?? 0)),
      tension: clamp0100(npc.tension + (delta.tension ?? 0)),
      lastNote: delta.note ? delta.note.slice(0, 120) : npc.lastNote,
    };
  });
}

export function performEverydayInteraction(prev: CareerSave, interactionId: string): TxResult {
  const act = EVERYDAY_INTERACTIONS.find((a) => a.id === interactionId);
  if (!act) return { ok: false, reason: 'NOT_FOUND', save: prev };
  if (prev.cash < act.cost) return { ok: false, reason: 'INSUFFICIENT_CASH', save: prev };
  const nextMeters = applySocialMeterDelta(prev.socialMeters, act.meters);
  const nextNpcs = updateNpcById(prev, act.npcId, {
    trust: act.meters.trust ? Math.sign(act.meters.trust) * 4 : 2,
    closeness: act.meters.love || act.meters.joy ? 4 : 1,
    respect: act.meters.respect ? 3 : 0,
    tension: act.meters.anger && act.meters.anger < 0 ? -4 : 0,
    note: act.npcNote,
  });
  return {
    ok: true,
    amount: act.cost,
    save: {
      ...prev,
      cash: prev.cash - act.cost,
      energy: clamp0100(prev.energy + (act.energyDelta ?? 0)),
      mood: clamp0100(prev.mood + (act.moodDelta ?? 0)),
      communityRespect: clamp0100(prev.communityRespect + (act.respectDelta ?? 0)),
      marriageSavings: (prev.marriageSavings ?? 0) + (act.marriageSavingsDelta ?? 0),
      socialMeters: nextMeters,
      npcs: nextNpcs,
      relationshipHistory: pushRelationshipHistory(prev, act.title, act.subtitle, 'positive'),
      todayExpenses:
        act.cost > 0
          ? { ...prev.todayExpenses, family: prev.todayExpenses.family + act.cost }
          : prev.todayExpenses,
    },
  };
}

export function visitClinicOrHospital(prev: CareerSave, optionId: string): TxResult {
  const opt = CLINIC_CARE_OPTIONS.find((o) => o.id === optionId);
  if (!opt) return { ok: false, reason: 'NOT_FOUND', save: prev };
  if (prev.cash < opt.cost) return { ok: false, reason: 'INSUFFICIENT_CASH', save: prev };
  const nextMeters = applySocialMeterDelta(prev.socialMeters, {
    stress: -opt.stressCut,
    joy: opt.moodGain > 15 ? 8 : 4,
    anger: -8,
  });
  return {
    ok: true,
    amount: opt.cost,
    save: {
      ...prev,
      cash: prev.cash - opt.cost,
      energy: clamp0100(prev.energy + opt.energyGain),
      mood: clamp0100(prev.mood + opt.moodGain),
      healthStatus: opt.healsTo,
      sicknessLabel: opt.healsTo === 'Healthy' ? '' : prev.sicknessLabel,
      socialMeters: nextMeters,
      relationshipHistory: pushRelationshipHistory(prev, opt.name, opt.place, 'positive'),
      todayExpenses:
        opt.cost > 0
          ? { ...prev.todayExpenses, food: prev.todayExpenses.food + opt.cost }
          : prev.todayExpenses,
    },
  };
}

export function saveTowardMarriage(prev: CareerSave, amount: number): TxResult {
  const safeAmt = Math.max(0, Math.round(amount));
  if (safeAmt <= 0 || prev.cash < safeAmt) return { ok: false, reason: 'INSUFFICIENT_CASH', save: prev };
  const target = prev.weddingTarget ?? 50000;
  const nextSavings = (prev.marriageSavings ?? 0) + safeAmt;
  let stage: RelationshipStage = prev.relationshipStage ?? 'Single';
  if (nextSavings >= target && stage !== 'Married') stage = 'Married';
  else if (nextSavings >= target * 0.5 && stage === 'Dating') stage = 'Engaged';
  else if (nextSavings >= target * 0.1 && stage === 'Single') stage = 'Dating';
  return {
    ok: true,
    amount: safeAmt,
    save: {
      ...prev,
      cash: prev.cash - safeAmt,
      marriageSavings: nextSavings,
      relationshipStage: stage,
      mood: clamp0100(prev.mood + 10),
      communityRespect: clamp0100(prev.communityRespect + 6),
      socialMeters: applySocialMeterDelta(prev.socialMeters, { love: 6, trust: 8, joy: 6, stress: -4 }),
      relationshipHistory: pushRelationshipHistory(
        prev,
        `Saved ₦${safeAmt.toLocaleString()} for Wedding`,
        `Goal progress: ₦${nextSavings.toLocaleString()} / ₦${target.toLocaleString()}`,
        'positive',
      ),
      todayExpenses: { ...prev.todayExpenses, savings: prev.todayExpenses.savings + safeAmt },
    },
  };
}

export function resolveSocialStoryChoice(
  prev: CareerSave,
  story: SocialStory,
  choice: SocialStoryChoice,
): TxResult {
  if (choice.requiresCash && prev.cash < choice.requiresCash) {
    return { ok: false, reason: 'INSUFFICIENT_CASH', save: prev };
  }
  const cashDelta = choice.cashDelta ?? 0;
  const nextCash = Math.max(0, prev.cash + cashDelta);
  const nextMeters = choice.meters ? applySocialMeterDelta(prev.socialMeters, choice.meters) : prev.socialMeters;
  const nextNpcs = choice.npcDelta ? updateNpcById(prev, choice.npcId, choice.npcDelta) : prev.npcs;
  const resolved = Array.from(new Set([...(prev.resolvedStoryIds || []), story.id]));
  const tone: RelationshipMoment['tone'] =
    (choice.meters?.anger ?? 0) > 8 || (choice.meters?.trust ?? 0) < -4 ? 'negative' : 'positive';
  return {
    ok: true,
    amount: cashDelta,
    save: {
      ...prev,
      cash: nextCash,
      energy: clamp0100(prev.energy + (choice.energyDelta ?? 0)),
      mood: clamp0100(prev.mood + (choice.moodDelta ?? 0)),
      communityRespect: clamp0100(prev.communityRespect + (choice.respectDelta ?? 0)),
      marriageSavings: (prev.marriageSavings ?? 0) + (choice.marriageSavingsDelta ?? 0),
      socialMeters: nextMeters,
      npcs: nextNpcs,
      resolvedStoryIds: resolved,
      relationshipHistory: pushRelationshipHistory(prev, story.title, choice.label, tone),
      todayExpenses:
        cashDelta < 0
          ? { ...prev.todayExpenses, family: prev.todayExpenses.family + Math.abs(cashDelta) }
          : prev.todayExpenses,
    },
  };
}

export function claimDailyTask(prev: CareerSave, taskId: string): TxResult {
  const claimed = prev.claimedDailyTasks || [];
  if (claimed.includes(taskId)) return { ok: false, reason: 'ALREADY_CLAIMED', save: prev };
  const task = DAILY_MISSIONS.find((m) => m.id === taskId);
  if (!task) return { ok: false, reason: 'NOT_FOUND', save: prev };
  if (getChallengeMetricValue(prev, task.metric) < task.target) {
    return { ok: false, reason: 'INCOMPLETE', save: prev };
  }
  const { xp, level } = applyXpGain(prev, task.rewardXp);
  return {
    ok: true,
    amount: task.rewardCash,
    save: {
      ...prev,
      cash: prev.cash + task.rewardCash,
      totalRewardsEarned: prev.totalRewardsEarned + task.rewardCash,
      scorePoints: prev.scorePoints + task.rewardXp * 2,
      xp,
      level,
      claimedDailyTasks: [...claimed, task.id],
    },
  };
}

export function claimWeeklyAllThreeBonus(prev: CareerSave): TxResult {
  if (prev.weeklyBonusClaimed) return { ok: false, reason: 'ALREADY_CLAIMED', save: prev };
  const doneCount = WEEKLY_CHALLENGES.filter((ch) => getChallengeMetricValue(prev, ch.metric) >= ch.target).length;
  if (doneCount < WEEKLY_ALL_THREE_BONUS.requiredCount) {
    return { ok: false, reason: 'INCOMPLETE', save: prev };
  }
  const { xp, level } = applyXpGain(prev, WEEKLY_ALL_THREE_BONUS.rewardXp);
  return {
    ok: true,
    amount: WEEKLY_ALL_THREE_BONUS.rewardCash,
    save: {
      ...prev,
      cash: prev.cash + WEEKLY_ALL_THREE_BONUS.rewardCash,
      totalRewardsEarned: prev.totalRewardsEarned + WEEKLY_ALL_THREE_BONUS.rewardCash,
      scorePoints: prev.scorePoints + WEEKLY_ALL_THREE_BONUS.rewardXp * 2,
      streakSavers: Math.min(2, (prev.streakSavers ?? 2) + WEEKLY_ALL_THREE_BONUS.streakSavers),
      xp,
      level,
      weeklyBonusClaimed: true,
    },
  };
}

/**
 * Human-readable formatting for mission progress and remaining counts.
 */
export function formatMissionValue(metric: string, value: number): string {
  const safe = Math.max(0, value);
  switch (metric) {
    case 'distanceKm':
      return `${Number(safe.toFixed(1))} km`;
    case 'driftMeters':
      return `${Math.round(safe)} m`;
    case 'earnings':
    case 'marriageSavings':
      return `₦${Math.round(safe).toLocaleString('en-NG')}`;
    case 'reputation':
      return `${Number(safe.toFixed(1))}★`;
    default:
      return `${Math.round(safe)}`;
  }
}

/**
 * Summarizes all unclaimed completed cash rewards across Daily, Naija, Weekly, and Achievements.
 */
export function getReadyRewardsSummary(save: CareerSave, todayIso = getTodayIso()): {
  count: number;
  totalCash: number;
} {
  let count = 0;
  let totalCash = 0;

  if (save.dailyClaimedDate !== todayIso) {
    count += 1;
    totalCash += getDailyRewardAmount(save.streakDays);
  }

  const claimedDaily = save.claimedDailyTasks || [];
  for (const dm of DAILY_MISSIONS) {
    if (!claimedDaily.includes(dm.id) && getChallengeMetricValue(save, dm.metric) >= dm.target) {
      count += 1;
      totalCash += dm.rewardCash;
    }
  }

  const claimedNaija = save.completedNaijaChallenges || [];
  for (const nc of NAIJA_CHALLENGES) {
    if (!claimedNaija.includes(nc.id) && getChallengeMetricValue(save, nc.metric) >= nc.target) {
      count += 1;
      totalCash += nc.rewardCash;
    }
  }

  for (const ch of WEEKLY_CHALLENGES) {
    if (!save.claimedChallenges.includes(ch.id) && getChallengeMetricValue(save, ch.metric) >= ch.target) {
      count += 1;
      totalCash += ch.rewardCash;
    }
  }

  const doneWeekly = WEEKLY_CHALLENGES.filter((ch) => getChallengeMetricValue(save, ch.metric) >= ch.target).length;
  if (!save.weeklyBonusClaimed && doneWeekly >= WEEKLY_ALL_THREE_BONUS.requiredCount) {
    count += 1;
    totalCash += WEEKLY_ALL_THREE_BONUS.rewardCash;
  }

  for (const ach of ACHIEVEMENTS) {
    if (!save.claimedAchievements.includes(ach.id) && getChallengeMetricValue(save, ach.metric) >= ach.target) {
      count += 1;
      totalCash += ach.rewardCash;
    }
  }

  return { count, totalCash };
}

/**
 * Atomically claims every completed cash reward across Daily, Naija, Weekly, and Achievements.
 */
export function claimAllReadyRewards(
  prev: CareerSave,
  todayIso = getTodayIso(),
): { ok: boolean; count: number; totalCash: number; save: CareerSave } {
  let save = prev;
  let count = 0;
  let totalCash = 0;

  if (save.dailyClaimedDate !== todayIso) {
    const res = claimDailyReward(save, todayIso);
    if (res.ok) {
      save = res.save;
      count += 1;
      totalCash += res.amount ?? 0;
    }
  }

  for (const dm of DAILY_MISSIONS) {
    const res = claimDailyTask(save, dm.id);
    if (res.ok) {
      save = res.save;
      count += 1;
      totalCash += res.amount ?? 0;
    }
  }

  for (const nc of NAIJA_CHALLENGES) {
    const res = claimNaijaChallenge(save, nc.id);
    if (res.ok) {
      save = res.save;
      count += 1;
      totalCash += res.amount ?? 0;
    }
  }

  for (const ch of WEEKLY_CHALLENGES) {
    const res = claimWeeklyChallenge(save, ch.id);
    if (res.ok) {
      save = res.save;
      count += 1;
      totalCash += res.amount ?? 0;
    }
  }

  const bonus = claimWeeklyAllThreeBonus(save);
  if (bonus.ok) {
    save = bonus.save;
    count += 1;
    totalCash += bonus.amount ?? 0;
  }

  for (const ach of ACHIEVEMENTS) {
    const res = claimAchievement(save, ach.id);
    if (res.ok) {
      save = res.save;
      count += 1;
      totalCash += res.amount ?? 0;
    }
  }

  return { ok: count > 0, count, totalCash, save };
}

