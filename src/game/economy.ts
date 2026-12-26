import {
  ACHIEVEMENTS,
  NAIJA_CHALLENGES,
  PAINT_FINISHES,
  POWERTRAINS,
  UPGRADE_COSTS,
  VEHICLES,
  WEEKLY_CHALLENGES,
  xpRequiredForLevel,
} from './data';
import { DAILY_OBLIGATIONS } from './lifeData';
import { emptyDailyExpenses, getTodayIso } from './storage';
import {
  CareerSave,
  DaySettlement,
  EnforcementTicket,
  PowertrainType,
  ScenarioChoice,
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
