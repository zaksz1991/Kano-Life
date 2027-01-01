import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { CORE_ASSET_KEYS, KANO_ASSET_SPECS } from './assets';
import {
  AMBIENT_AUDIO_MANIFEST,
  HAUSA_AUDIO_MANIFEST,
  isValidAudioPath,
  VOICE_PRIORITY,
} from './hausaAudioManifest';
import { computeSpatialGain, hausaVoiceEngine } from './hausaVoiceEngine';
import {
  ACHIEVEMENTS,
  BLOCK_SIZE,
  DRIVER_AVATARS,
  FUEL_STATIONS,
  GAME_MODES,
  getLocalAreaBumpY,
  isPointInLocalSandArea,
  KANO_ROUTES,
  KANO_SHOPS_AND_PLAZAS,
  KAROTA_TRAFFIC_POSTS,
  MARKET_CHECKPOINTS,
  MUHIYI_PATROL_ROUTES,
  NAIJA_CHALLENGES,
  NO_PARKING_ZONES,
  POWERTRAINS,
  STREET_STOPS,
  VEHICLES,
  WEEKLY_CHALLENGES,
} from './data';
import { runDiagnostics } from './diagnostics';
import { KANO_BUILDING_SIGNS } from './buildingSigns';
import { RUFFNECK_BILLBOARD_PLACEMENTS, RUFFNECK_CONTACT } from './ruffneckAds';
import {
  buildWhatsAppEnquiryUrl,
  resolveActiveCampaign,
  RUFFNECK_CAMPAIGNS,
  RUFFNECK_DIGITAL_PRODUCTS,
  RUFFNECK_FALLBACK_CAMPAIGN,
  RUFFNECK_HUB_SECTIONS,
  RUFFNECK_PLATFORMS,
  RUFFNECK_SERVICE_CATEGORIES,
  saveSponsorSubmission,
} from './ruffneckCatalog';
import { KANO_ROUNDABOUTS } from './world';
import {
  applyEnforcementCharge,
  applyScenarioOutcome,
  applyTripCompletion,
  ARREST_PENALTY_FINE,
  buyKarotaPermit,
  buyStreetFood,
  buyUpgrade,
  claimAchievement,
  claimDailyReward,
  claimDailyTask,
  claimNaijaChallenge,
  claimWeeklyAllThreeBonus,
  claimWeeklyChallenge,
  contributeAdashi,
  evaluateKarotaTicket,
  getDailyRewardAmount,
  getRefuelCost,
  getRepairCost,
  KAROTA_TICKET_LIMIT,
  payFamilyUpkeep,
  payOwnershipInstallment,
  performEverydayInteraction,
  purchaseOrSelectPaint,
  purchaseOrSelectPowertrain,
  purchaseOrSelectVehicle,
  refuelVehicle,
  repairVehicle,
  resolveSocialStoryChoice,
  saveTowardMarriage,
  settleDay,
  settleKarotaArrest,
  towAndRecoverVehicle,
  visitClinicOrHospital,
} from './economy';
import { formatPaxHoller, getTranslations, I18N } from './i18n';
import {
  CLINIC_CARE_OPTIONS,
  DAILY_OBLIGATIONS,
  DRIVER_TRAITS,
  EVERYDAY_INTERACTIONS,
  KANO_LIFE_SCENARIOS,
  SOCIAL_STORIES,
} from './lifeData';
import {
  backupAndResetCareerSave,
  canUseLocalStorage,
  createDefaultSave,
  getTopThreePlayers,
  loadCareerSave,
  migrateAndSanitizeSave,
  recordLocalLeaderboardEntry,
  registerLocalPlayerIncrement,
  SAVE_VERSION,
  saveCareer,
  STORAGE_BACKUP_KEY,
  STORAGE_KEY,
  StorageLike,
} from './storage';
import {
  FLYOVER_BOULEVARD_Z_MAX,
  FLYOVER_BOULEVARD_Z_MIN,
  FLYOVER_CORRIDOR_HALF_W,
  FLYOVER_MAX_Y,
  FLYOVER_SLAB_THICKNESS,
  FLYOVER_Z_END,
  FLYOVER_Z_START,
  getFlyoverDeckY,
  isFlyoverRampEntrance,
  isInServiceRoad,
  isPointOnRoad,
  resolveCircleColliderPush,
} from './world';
import type { CareerSave } from './types';

function makeMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

test('default save starts on schema v2 with valid non-negative state', () => {
  const s = createDefaultSave(new Date('2026-12-25T08:00:00Z'));
  assert.equal(s.version, SAVE_VERSION);
  assert.equal(s.cash, 1200);
  assert.equal(s.scorePoints, 0);
  assert.equal(s.totalEarnings, 0);
  assert.equal(s.totalRewardsEarned, 0);
  assert.equal(s.activePowertrain, 'PETROL');
  assert.deepEqual(s.unlockedPowertrains, ['PETROL']);
  assert.equal(s.settings.graphics, 'AUTO');
  assert.equal(s.settings.language, 'en');
});

test('migration v1 -> v2 creates backup and sanitizes NaN / negative / invalid fields', () => {
  const storage = makeMemoryStorage();
  const oldRaw = JSON.stringify({
    version: 1,
    cash: -999,
    fuel: 450,
    health: Number.NaN,
    level: 0,
    activeVehicleId: 'missing-keke',
    unlockedVehicles: ['keke-sport', 123, null],
    settings: { graphics: 'BOGUS', language: 'xx' },
    lastPlayDate: '2026-12-24',
    streakDays: 2,
  });
  storage.setItem(STORAGE_KEY, oldRaw);

  const loaded = loadCareerSave(storage, new Date('2026-12-25T10:00:00Z'));
  assert.equal(loaded.version, SAVE_VERSION);
  assert.equal(storage.getItem(STORAGE_BACKUP_KEY), oldRaw);
  assert.ok(loaded.cash >= 0);
  assert.equal(loaded.fuel, 100);
  assert.ok(Number.isFinite(loaded.health));
  assert.equal(loaded.level, 1);
  assert.equal(loaded.activeVehicleId, 'keke-classic');
  assert.ok(loaded.unlockedVehicles.includes('keke-classic'));
  assert.ok(loaded.unlockedVehicles.includes('keke-sport'));
  assert.equal(loaded.settings.graphics, 'AUTO');
  assert.equal(loaded.settings.language, 'en');
  assert.equal(loaded.streakDays, 3);
});

test('corrupted primary save recovers cleanly from backup snapshot', () => {
  const storage = makeMemoryStorage();
  const good = createDefaultSave(new Date('2026-12-25T00:00:00Z'));
  good.cash = 4321;
  good.tripsCompleted = 7;
  storage.setItem(STORAGE_BACKUP_KEY, JSON.stringify(good));
  storage.setItem(STORAGE_KEY, '{not-valid-json');

  const recovered = loadCareerSave(storage, new Date('2026-12-25T01:00:00Z'));
  assert.equal(recovered.cash, 4321);
  assert.equal(recovered.tripsCompleted, 7);
});

test('backupAndResetCareerSave backs up prior progress before resetting', () => {
  const storage = makeMemoryStorage();
  const s = createDefaultSave();
  s.cash = 9999;
  assert.equal(saveCareer(s, storage), true);
  assert.equal(canUseLocalStorage(storage), true);

  const fresh = backupAndResetCareerSave(storage);
  assert.equal(fresh.cash, 1200);
  const backup = JSON.parse(storage.getItem(STORAGE_BACKUP_KEY) || '{}');
  assert.equal(backup.cash, 9999);
});

test('daily reward is idempotent and separates reward payouts from fare earnings', () => {
  const base = createDefaultSave();
  const expected = getDailyRewardAmount(base.streakDays);
  const r1 = claimDailyReward(base, '2026-12-25');
  assert.equal(r1.ok, true);
  assert.equal(r1.amount, expected);
  assert.equal(r1.save.cash, base.cash + expected);
  assert.equal(r1.save.totalRewardsEarned, expected);
  assert.equal(r1.save.totalEarnings, 0);

  const r2 = claimDailyReward(r1.save, '2026-12-25');
  assert.equal(r2.ok, false);
  assert.equal(r2.reason, 'ALREADY_CLAIMED');
  assert.equal(r2.save.cash, r1.save.cash);
});

test('weekly, achievement, and Naija challenges prevent double-claims and enforce targets', () => {
  const base = createDefaultSave();
  const wc = WEEKLY_CHALLENGES[0];
  assert.equal(claimWeeklyChallenge(base, wc.id).ok, false);

  const qualified = {
    ...base,
    tripsCompleted: 100,
    totalEarnings: 100000,
    smoothTrips: 100,
    nightTrips: 100,
    distanceKm: 100,
    driftMeters: 1000,
    level: 20,
    reputation: 5,
    streakDays: 10,
  };

  const w1 = claimWeeklyChallenge(qualified, wc.id);
  const w2 = claimWeeklyChallenge(w1.save, wc.id);
  assert.equal(w1.ok, true);
  assert.equal(w2.ok, false);
  assert.equal(w1.save.totalRewardsEarned, wc.rewardCash);
  assert.equal(w1.save.totalEarnings, qualified.totalEarnings);

  const ach = ACHIEVEMENTS[0];
  const a1 = claimAchievement(w1.save, ach.id);
  const a2 = claimAchievement(a1.save, ach.id);
  assert.equal(a1.ok, true);
  assert.equal(a2.ok, false);

  const nc = NAIJA_CHALLENGES[0];
  const n1 = claimNaijaChallenge(a1.save, nc.id);
  const n2 = claimNaijaChallenge(n1.save, nc.id);
  assert.equal(n1.ok, true);
  assert.equal(n2.ok, false);
});

test('garage, powertrain, paint, and upgrade guards prevent negative balances', () => {
  const broke = { ...createDefaultSave(), cash: 100, fuel: 20, health: 20 };
  assert.equal(refuelVehicle(broke).ok, false);
  assert.equal(repairVehicle(broke).ok, false);
  assert.equal(purchaseOrSelectVehicle(broke, 'keke-royal').ok, false);
  assert.equal(purchaseOrSelectPowertrain(broke, 'ELECTRIC').ok, false);
  assert.equal(purchaseOrSelectPaint(broke, 'emirate-royal').ok, false);
  assert.equal(buyUpgrade(broke, 'engine').ok, false);

  const rich = { ...createDefaultSave(), cash: 50000, fuel: 50, health: 50, level: 10 };
  const petrolCost = getRefuelCost(rich);
  const cng = purchaseOrSelectPowertrain(rich, 'CNG');
  assert.equal(cng.ok, true);
  assert.equal(cng.save.activePowertrain, 'CNG');
  assert.ok(getRefuelCost(cng.save) < petrolCost, 'CNG refill should cost less than petrol');

  const elec = purchaseOrSelectPowertrain(cng.save, 'ELECTRIC');
  assert.equal(elec.ok, true);
  assert.ok(getRefuelCost(elec.save) < getRefuelCost(cng.save), 'Electric charging should cost less than CNG');

  const ref = refuelVehicle(elec.save);
  assert.equal(ref.ok, true);
  assert.equal(ref.save.fuel, 100);
  const rep = repairVehicle(ref.save);
  assert.equal(rep.ok, true);
  assert.equal(rep.save.health, 100);
  assert.ok(getRepairCost(rep.save) === 0);
});

test('life simulation economy: food, family upkeep, Adashi 5-day payout, ownership, permit, day settlement', () => {
  let s = { ...createDefaultSave(), cash: 25000, energy: 40, mood: 40 };

  const food = buyStreetFood(s, 200, 25, 10);
  assert.equal(food.ok, true);
  assert.equal(food.save.energy, 65);
  s = food.save;

  const fam1 = payFamilyUpkeep(s);
  const fam2 = payFamilyUpkeep(fam1.save);
  assert.equal(fam1.ok, true);
  assert.equal(fam2.ok, false);
  s = fam1.save;

  const permit = buyKarotaPermit(s);
  assert.equal(permit.ok, true);
  assert.equal(permit.save.hasPermit, true);
  assert.equal(buyKarotaPermit(permit.save).ok, false);
  s = permit.save;

  // Adashi payout on 5th contribution includes bonus
  const cashBeforeAdashi = s.cash;
  for (let i = 0; i < DAILY_OBLIGATIONS.adashiTargetDays; i++) {
    const res = contributeAdashi(s);
    assert.equal(res.ok, true);
    s = res.save;
  }
  assert.equal(s.adashiBalance, 0);
  assert.equal(s.adashiDaysPaid, 0);
  assert.equal(s.cash, cashBeforeAdashi + DAILY_OBLIGATIONS.adashiBonus);

  // Hire-purchase ownership tracks remaining balance down to full ownership
  const payRes = payOwnershipInstallment(s);
  assert.equal(payRes.ok, true);
  assert.ok(payRes.save.kekeOwnershipBalance < s.kekeOwnershipBalance);
  s = payRes.save;

  const settled = settleDay({ ...s, dailyEarnings: 5000 }, 7);
  assert.equal(settled.report.day, s.dayNumber);
  assert.equal(settled.save.dayNumber, s.dayNumber + 1);
  assert.equal(settled.save.dailyEarnings, 0);
  assert.equal(settled.save.familyPaidToday, false);
  assert.equal(settled.save.fuelPricePerPct, 7);
});

test('trip completion keeps score points distinct from wallet cash and fare earnings', () => {
  const s = createDefaultSave();
  const next = applyTripCompletion(s, {
    fare: 600,
    tip: 150,
    rating: 4.9,
    xpGain: 90,
    scoreGain: 400,
    isSmooth: true,
    isNight: true,
  });
  assert.equal(next.cash, s.cash + 750);
  assert.equal(next.totalEarnings, 750);
  assert.equal(next.scorePoints, 400);
  assert.equal(next.tripsCompleted, 1);
  assert.equal(next.smoothTrips, 1);
  assert.equal(next.nightTrips, 1);
});

test('towAndRecoverVehicle never soft-locks a broke driver', () => {
  const stranded = { ...createDefaultSave(), cash: 100, fuel: 0, health: 0, energy: 10 };
  const tow = towAndRecoverVehicle(stranded);
  assert.equal(tow.ok, true);
  assert.equal(tow.save.cash, 0);
  assert.ok(tow.save.fuel >= 45);
  assert.ok(tow.save.health >= 60);
  assert.ok(tow.save.energy >= 35);
});

test('scenario outcomes respect permit & cash preconditions', () => {
  const s = { ...createDefaultSave(), cash: 100, hasPermit: false };
  const permitChoice = KANO_LIFE_SCENARIOS.flatMap((sc) => sc.choices).find((c) => c.requiresPermit);
  if (permitChoice) {
    assert.equal(applyScenarioOutcome(s, permitChoice).ok, false);
    assert.equal(applyScenarioOutcome({ ...s, hasPermit: true }, permitChoice).ok, true);
  }
});

test('all 11 modes (incl. High Score, Traffic Dodge, Time Attack, Fuel Challenge, Speed Fast, Market Road & Keke Race), 3 powertrains, and 4 languages are complete', () => {
  assert.ok(GAME_MODES.length >= 11);
  const modeIds = GAME_MODES.map((m) => m.id);
  assert.ok(modeIds.includes('HIGH_SCORE'));
  assert.ok(modeIds.includes('TRAFFIC_DODGE'));
  assert.ok(modeIds.includes('TIME_ATTACK'));
  assert.ok(modeIds.includes('FUEL_CHALLENGE'));
  assert.ok(modeIds.includes('SPEED_FAST'));
  assert.ok(modeIds.includes('MARKET_ROAD_CHALLENGE'));
  assert.ok(modeIds.includes('KEKE_RACE'));
  assert.ok(modeIds.includes('FREE_ROAM'));
  assert.equal(POWERTRAINS.length, 3);

  const baseKeys = Object.keys(I18N.en).sort();
  for (const lang of ['ha', 'yo', 'ig'] as const) {
    const bundle = getTranslations(lang);
    assert.deepEqual(Object.keys(bundle).sort(), baseKeys);
    assert.ok(formatPaxHoller(lang, 'Kurmi Market', 1).includes('Kurmi Market'));
  }
});

test('diagnostics reports NOT TESTED honestly in headless mode without fabricating PASS', () => {
  const report = runDiagnostics(createDefaultSave(), null);
  const byId = Object.fromEntries(report.checks.map((c) => [c.id, c.status]));
  assert.equal(byId.engine, 'NOT TESTED');
  assert.equal(byId.renderer, 'NOT TESTED');
  assert.equal(byId.assets, 'NOT TESTED');
  assert.equal(byId.economy, 'PASS');
  assert.equal(byId.garage, 'PASS');
  assert.equal(byId.simulation, 'PASS');
});

test('CORE_ASSET_KEYS all exist inside KANO_ASSET_SPECS and keep Stage 1 boot lightweight', () => {
  assert.ok(CORE_ASSET_KEYS.length > 0 && CORE_ASSET_KEYS.length <= 16);
  for (const key of CORE_ASSET_KEYS) {
    assert.ok(Boolean(KANO_ASSET_SPECS[key]), `Missing KANO_ASSET_SPECS entry for core key: ${key}`);
  }
});

test('extended 200m flyover has full cross-road clearance, wide flanking service roads, and blocks side-road climbing', () => {
  assert.equal(FLYOVER_Z_END - FLYOVER_Z_START, 200);
  // Smooth ground touchdown at both ramp mouths
  assert.equal(getFlyoverDeckY(FLYOVER_Z_START), 0.02);
  assert.equal(getFlyoverDeckY(FLYOVER_Z_END), 0.02);
  // Full 5.25m clear headroom over all three cross-roads (Z=60, 120, 180)
  const clearance = FLYOVER_MAX_Y - FLYOVER_SLAB_THICKNESS;
  assert.ok(clearance >= 5.2, `Expected >=5.2m headroom, got ${clearance}m`);
  for (const cz of [60, 120, 180]) {
    assert.equal(getFlyoverDeckY(cz), FLYOVER_MAX_Y);
  }
  // Wide flanking service roads on both sides count as paved asphalt
  assert.equal(isInServiceRoad(-12.5, 120), true);
  assert.equal(isInServiceRoad(12.5, 120), true);
  assert.equal(isPointOnRoad(-17.0, 90), true);
  assert.equal(isPointOnRoad(17.0, 150), true);
  // Strict anti-side-climb rule: only true ramp mouths allow entering the flyover
  assert.equal(isFlyoverRampEntrance(0, FLYOVER_Z_START, 0), true);
  assert.equal(isFlyoverRampEntrance(0, FLYOVER_Z_END, Math.PI), true);
  assert.equal(isFlyoverRampEntrance(11.5, 35, 0), false);
  assert.equal(isFlyoverRampEntrance(-11.5, 120, 0), false);
  assert.equal(isFlyoverRampEntrance(0, 40, 0), false);
  assert.equal(isFlyoverRampEntrance(0, FLYOVER_Z_START, Math.PI / 2), false);
  // Bright sunlit DAY default on new saves
  assert.equal(createDefaultSave().settings.timeOfDayMode, 'DAY');
});

test('flyover pier headroom, inside-box escape, and angled ramp entry prevent hanging', () => {
  const pierBox = {
    minX: 2.9,
    maxX: 4.7,
    minZ: 75.1,
    maxZ: 76.9,
    maxY: FLYOVER_MAX_Y - FLYOVER_SLAB_THICKNESS,
  };

  // Driving ON TOP of the flyover deck clears viaduct piers cleanly
  assert.equal(resolveCircleColliderPush(3.2, 76.0, FLYOVER_MAX_Y, 1.05, pierBox), null);
  // Driving on the ground UNDER the flyover still collides with the solid pier
  assert.notEqual(resolveCircleColliderPush(3.2, 76.0, 0.02, 1.05, pierBox), null);

  // If center ever ends up strictly inside a collider (dist === 0), push cleanly outside nearest face
  const box = { minX: 10, maxX: 20, minZ: 10, maxZ: 20 };
  const esc = resolveCircleColliderPush(11.2, 15.0, 0.02, 1.05, box);
  assert.ok(esc !== null);
  assert.ok(esc.x < 10, `Expected escape left of minX=10, got ${esc.x}`);
  assert.equal(esc.nx, -1);

  // Slightly angled ramp mouth entry is forgiving, while side roads remain strictly blocked
  assert.equal(isFlyoverRampEntrance(4.6, FLYOVER_Z_START, 0.9), true);
  assert.equal(isFlyoverRampEntrance(6.2, FLYOVER_Z_START, 0), false);
  assert.equal(isFlyoverRampEntrance(-11.5, FLYOVER_Z_START + 10, 0), false);
});

test('enforcement economy & Kano posts: Muhiyi patrols, KAROTA stops, market tickets/overload (>5), and no-parking signs', () => {
  // Pure non-negative charge helper records fines properly under todayExpenses.fines
  const broke = { ...createDefaultSave(), cash: 200 };
  const c1 = applyEnforcementCharge(broke, 600);
  assert.equal(c1.charged, 200);
  assert.equal(c1.save.cash, 0);
  assert.equal(c1.save.todayExpenses.fines, 200);

  const rich = { ...createDefaultSave(), cash: 3000 };
  const c2 = applyEnforcementCharge(rich, 500);
  assert.equal(c2.charged, 500);
  assert.equal(c2.save.cash, 2500);
  assert.equal(c2.save.todayExpenses.fines, 500);

  // Market checkpoints enforce max 5 passengers, ticket fees, and valid durations
  assert.ok(MARKET_CHECKPOINTS.length >= 4);
  for (const mp of MARKET_CHECKPOINTS) {
    assert.equal(mp.maxAllowedPassengers, 5);
    assert.ok(mp.ticketFee > 0 && mp.ticketDurationSec >= 60);
    assert.ok(mp.overloadFine >= 500);
  }

  // No-parking zones, KAROTA traffic-stop officers, and Muhiyi patrol routes are all populated
  assert.ok(NO_PARKING_ZONES.length >= 6);
  for (const np of NO_PARKING_ZONES) {
    assert.ok(np.fine >= 500 && np.graceSec >= 2);
  }
  assert.ok(KAROTA_TRAFFIC_POSTS.length >= 10);
  assert.ok(MUHIYI_PATROL_ROUTES.length >= 3);
});

test('City Good Roads vs Local Sand & Bumps worlds and Kano shops/plazas/Rufaidah/tables', () => {
  const routeIds = KANO_ROUTES.map((r) => r.id);
  assert.ok(routeIds.includes('city-express'));
  assert.ok(routeIds.includes('local-village'));

  // Paved city roads have zero sand bumps; local sandy village area has gentle bumps
  assert.equal(isPointInLocalSandArea(0, 120), false);
  assert.equal(getLocalAreaBumpY(0, 120), 0);
  assert.equal(isPointInLocalSandArea(-240, 120), true);
  let sawBump = false;
  for (let x = -255; x <= -225; x += 3) {
    if (getLocalAreaBumpY(x, 120) > 0.02) sawBump = true;
  }
  assert.equal(sawBump, true);

  // Commerce spots include plazas, Rufaidah Yoghurt, provision stores, pepper, fruit/date, and meat tables
  const shopKinds = new Set(KANO_SHOPS_AND_PLAZAS.map((s) => s.kind));
  for (const required of ['plaza', 'rufaidah', 'provision', 'pepper-table', 'fruit-table', 'meat-table'] as const) {
    assert.ok(shopKinds.has(required), `Missing Kano commerce type: ${required}`);
  }
});

test('lightweight Stage 1 core GLB boot (<=8 GLBs with hijab/goat/karota) and boosted Keke speeds', () => {
  assert.ok(CORE_ASSET_KEYS.length <= 8, `Expected <=8 core GLBs for fast boot, got ${CORE_ASSET_KEYS.length}`);
  for (const reqKey of ['keke-4', 'hijab-woman', 'muslim-girl', 'goat', 'karota-officer']) {
    assert.ok(CORE_ASSET_KEYS.includes(reqKey), `Missing core GLB key: ${reqKey}`);
  }
  assert.ok(VEHICLES[0].maxSpeed >= 28, `Expected boosted starter Keke speed >=28, got ${VEHICLES[0].maxSpeed}`);
  assert.ok(VEHICLES[3].maxSpeed >= 40, `Expected boosted royal Keke speed >=40, got ${VEHICLES[3].maxSpeed}`);
});

test('KAROTA capture & police arrest triggers strictly after >3 tickets with cumulative fines and safe settlement', () => {
  assert.equal(KAROTA_TICKET_LIMIT, 3);
  let tickets: Array<{ id: string; reason: string; fine: number; issuedAt: string }> = [];
  for (let i = 1; i <= 3; i++) {
    const r = evaluateKarotaTicket(tickets, {
      id: `TKT-${i}`,
      reason: `Violation ${i}`,
      fine: 800,
      issuedAt: '09:00',
    });
    assert.equal(r.triggeredArrest, false);
    assert.equal(r.ticketCount, i);
    tickets = r.nextTickets;
  }

  // Ticket #4 (>3) must trigger KAROTA capture & police arrest with penalty fine
  const r4 = evaluateKarotaTicket(tickets, {
    id: 'TKT-4',
    reason: 'Overload (>5 pax)',
    fine: 1500,
    issuedAt: '09:05',
  });
  assert.equal(r4.triggeredArrest, true);
  assert.equal(r4.ticketCount, 4);
  assert.equal(r4.totalTicketFines, 3900);
  assert.equal(r4.arrestPenalty, ARREST_PENALTY_FINE);
  assert.equal(r4.totalOwed, 3900 + ARREST_PENALTY_FINE);

  // Rich driver pays full arrest penalty; broke driver settles safely at ₦0 with impound service
  const rich = { ...createDefaultSave(), cash: 10000 };
  const sRich = settleKarotaArrest(rich, ARREST_PENALTY_FINE);
  assert.equal(sRich.charged, ARREST_PENALTY_FINE);
  assert.equal(sRich.settledByService, false);
  assert.equal(sRich.save.cash, 10000 - ARREST_PENALTY_FINE);

  const broke = { ...createDefaultSave(), cash: 400 };
  const sBroke = settleKarotaArrest(broke, ARREST_PENALTY_FINE);
  assert.equal(sBroke.charged, 400);
  assert.equal(sBroke.settledByService, true);
  assert.equal(sBroke.save.cash, 0);
});

test('60 unique Kano & Naija routes exist with valid metadata', () => {
  assert.equal(KANO_ROUTES.length, 60);
  const uniqueIds = new Set(KANO_ROUTES.map((r) => r.id));
  assert.equal(uniqueIds.size, 60);
  for (const r of KANO_ROUTES) {
    assert.ok(r.name.length > 0);
    assert.ok(r.fareMultiplier > 0);
  }
});

test('driver profile, resume snapshot sanitization, incremental player counter, and Naija/tribe Top 3 leaderboards', () => {
  const migrated = migrateAndSanitizeSave({
    playerName: '  Musa Bello  ',
    playerLocation: '  Sabon Gari, Kano  ',
    profileSetupDone: true,
    activeNaijaCulture: 'Hausa',
    resumeSnapshot: {
      modeId: 'MARKET_ROAD_CHALLENGE',
      routeId: 'kurmi-market',
      px: 12.5,
      pz: 45,
      heading: 1.2,
      fuel: 80,
      health: 90,
      energy: 75,
      savedAt: '2026-12-26T12:00:00Z',
    },
  });
  assert.equal(migrated.playerName, 'Musa Bello');
  assert.equal(migrated.playerLocation, 'Sabon Gari, Kano');
  assert.equal(migrated.profileSetupDone, true);
  assert.equal(migrated.resumeSnapshot?.modeId, 'MARKET_ROAD_CHALLENGE');
  assert.equal(migrated.resumeSnapshot?.px, 12.5);
  assert.equal(migrated.resumeSnapshot?.pz, 45);
  assert.equal(migrated.resumeSnapshot?.fuel, 80);
  assert.equal(migrated.resumeSnapshot?.energy, 75);

  // Incremental player counter deduplicates repeat same driver+location while incrementing for new ones
  const storage = makeMemoryStorage();
  assert.equal(registerLocalPlayerIncrement('Musa Bello', 'Kano', storage), 1);
  assert.equal(registerLocalPlayerIncrement('musa bello', 'kano', storage), 1);
  assert.equal(registerLocalPlayerIncrement('Tunde A.', 'Lagos', storage), 2);
  assert.equal(registerLocalPlayerIncrement('Chidi O.', 'Enugu', storage), 3);

  // Record 4 players per tribe (12 total) and verify strictly Top 3 per tribe + overall Top 3 across all tribes
  const sampleDrivers = [
    { name: 'Hausa 1', loc: 'Kano', tribe: 'Hausa' as const, score: 4200 },
    { name: 'Hausa 2', loc: 'Kaduna', tribe: 'Hausa' as const, score: 3100 },
    { name: 'Hausa 3', loc: 'Katsina', tribe: 'Hausa' as const, score: 2500 },
    { name: 'Hausa 4', loc: 'Zaria', tribe: 'Hausa' as const, score: 900 },
    { name: 'Yoruba 1', loc: 'Lagos', tribe: 'Yoruba' as const, score: 5000 },
    { name: 'Yoruba 2', loc: 'Ibadan', tribe: 'Yoruba' as const, score: 3800 },
    { name: 'Yoruba 3', loc: 'Abeokuta', tribe: 'Yoruba' as const, score: 2100 },
    { name: 'Yoruba 4', loc: 'Akure', tribe: 'Yoruba' as const, score: 700 },
    { name: 'Igbo 1', loc: 'Enugu', tribe: 'Igbo' as const, score: 4600 },
    { name: 'Igbo 2', loc: 'Onitsha', tribe: 'Igbo' as const, score: 2900 },
    { name: 'Igbo 3', loc: 'Owerri', tribe: 'Igbo' as const, score: 1800 },
    { name: 'Igbo 4', loc: 'Aba', tribe: 'Igbo' as const, score: 500 },
  ];
  let board = recordLocalLeaderboardEntry(createDefaultSave(), storage);
  for (const d of sampleDrivers) {
    const s = createDefaultSave();
    s.playerName = d.name;
    s.playerLocation = d.loc;
    s.activeNaijaCulture = d.tribe;
    s.bestRunScore = d.score;
    s.scorePoints = d.score;
    board = recordLocalLeaderboardEntry(s, storage);
  }

  const topHausa = getTopThreePlayers(board, 'Hausa');
  const topYoruba = getTopThreePlayers(board, 'Yoruba');
  const topIgbo = getTopThreePlayers(board, 'Igbo');
  const topNaija = getTopThreePlayers(board);

  assert.deepEqual(topHausa.map((p) => p.playerName), ['Hausa 1', 'Hausa 2', 'Hausa 3']);
  assert.deepEqual(topYoruba.map((p) => p.playerName), ['Yoruba 1', 'Yoruba 2', 'Yoruba 3']);
  assert.deepEqual(topIgbo.map((p) => p.playerName), ['Igbo 1', 'Igbo 2', 'Igbo 3']);
  assert.deepEqual(topNaija.map((p) => p.playerName), ['Yoruba 1', 'Igbo 1', 'Hausa 1']);
});

test('30 achievements, daily tasks, weekly all-three bonus, and Kano building title signs', () => {
  assert.equal(ACHIEVEMENTS.length, 30);
  assert.equal(new Set(ACHIEVEMENTS.map((a) => a.id)).size, 30);

  assert.ok(KANO_BUILDING_SIGNS.length >= 25);
  assert.equal(new Set(KANO_BUILDING_SIGNS.map((s) => s.id)).size, KANO_BUILDING_SIGNS.length);

  const qualified = {
    ...createDefaultSave(),
    tripsCompleted: 10,
    smoothTrips: 5,
    distanceKm: 6,
    totalEarnings: 10000,
    streakSavers: 1,
  };
  const d1 = claimDailyTask(qualified, 'daily-board-5');
  const d2 = claimDailyTask(d1.save, 'daily-board-5');
  assert.equal(d1.ok, true);
  assert.equal(d2.ok, false);

  const b1 = claimWeeklyAllThreeBonus(d1.save);
  const b2 = claimWeeklyAllThreeBonus(b1.save);
  assert.equal(b1.ok, true);
  assert.equal(b2.ok, false);
  assert.equal(b1.save.streakSavers, 2);
});

test('real-life Northern hustler systems: traits, clinic/medicine, marriage savings, social stories & 12 meters', () => {
  assert.ok(DRIVER_TRAITS.length >= 8);
  assert.ok(CLINIC_CARE_OPTIONS.length >= 3);
  assert.ok(EVERYDAY_INTERACTIONS.length >= 10);
  assert.ok(SOCIAL_STORIES.length >= 6);

  let s: CareerSave = {
    ...createDefaultSave(),
    cash: 60000,
    energy: 30,
    mood: 40,
    healthStatus: 'Sick',
    sicknessLabel: 'Malaria fever',
    relationshipStage: 'Single',
    weddingTarget: 50000,
  };

  // Clinic visit clears sickness and lowers stress
  const clinic = visitClinicOrHospital(s, 'clinic-drip');
  assert.equal(clinic.ok, true);
  assert.equal(clinic.save.healthStatus, 'Healthy');
  assert.equal(clinic.save.sicknessLabel, '');
  assert.ok(clinic.save.energy > s.energy);
  s = clinic.save;

  // Marriage savings advances Single -> Dating -> Married
  const m1 = saveTowardMarriage(s, 6000);
  assert.equal(m1.ok, true);
  assert.equal(m1.save.relationshipStage, 'Dating');
  const m2 = saveTowardMarriage(m1.save, 45000);
  assert.equal(m2.ok, true);
  assert.equal(m2.save.relationshipStage, 'Married');
  s = m2.save;

  // Everyday interaction & social story update 12 meters (all 0..100), NPCs, and history
  const act = performEverydayInteraction(s, 'genuine-apology');
  assert.equal(act.ok, true);
  assert.ok((act.save.relationshipHistory || []).length >= 2);
  s = act.save;

  const story = SOCIAL_STORIES[0];
  const stRes = resolveSocialStoryChoice(s, story, story.choices[0]);
  assert.equal(stRes.ok, true);
  assert.ok((stRes.save.resolvedStoryIds || []).includes(story.id));
  const meters = stRes.save.socialMeters!;
  for (const val of Object.values(meters)) {
    assert.ok(val >= 0 && val <= 100, `Meter out of bounds: ${val}`);
  }

  // Older save without new life fields migrates safely with full defaults
  const old = migrateAndSanitizeSave({ cash: 500, socialMeters: { anger: 999, trust: -50 } });
  assert.equal(old.socialMeters?.anger, 100);
  assert.equal(old.socialMeters?.trust, 0);
  assert.equal(old.streakSavers, 2);
  assert.ok((old.npcs || []).length >= 4);
});

test('driver avatars are 70% male and every glbKey exists in KANO_ASSET_SPECS', () => {
  const maleCount = DRIVER_AVATARS.filter((a) => a.gender === 'Male').length;
  const femaleCount = DRIVER_AVATARS.filter((a) => a.gender === 'Female').length;
  assert.equal(maleCount, 7);
  assert.equal(femaleCount, 3);
  assert.equal(Math.round((maleCount / DRIVER_AVATARS.length) * 100), 70);
  for (const av of DRIVER_AVATARS) {
    assert.ok(KANO_ASSET_SPECS[av.glbKey], `Missing GLB spec for avatar ${av.id}: ${av.glbKey}`);
  }
});

test('commercial readiness: 20 unique RuffNeck billboards, contact details, flyover-safe signboards & endless 720m road loop', () => {
  assert.equal(RUFFNECK_BILLBOARD_PLACEMENTS.length, 20);
  const ids = new Set(RUFFNECK_BILLBOARD_PLACEMENTS.map((a) => a.id));
  assert.equal(ids.size, 20);
  assert.ok(RUFFNECK_CONTACT.website.startsWith('https://ruffneck-entertainment.vercel.app'));
  assert.ok(RUFFNECK_CONTACT.whatsapp.includes('+234 803 380 7856'));
  assert.ok(RUFFNECK_CONTACT.email.includes('ruffneckhassan@gmail.com'));

  // Every RuffNeck billboard & roadside Kano sign inside the flyover boulevard Z band must clear flanking service roads
  for (const ad of RUFFNECK_BILLBOARD_PLACEMENTS) {
    if (ad.z >= FLYOVER_BOULEVARD_Z_MIN && ad.z <= FLYOVER_BOULEVARD_Z_MAX) {
      assert.ok(
        Math.abs(ad.x) > FLYOVER_CORRIDOR_HALF_W,
        `Billboard ${ad.id} overlaps flyover/service corridor at (${ad.x}, ${ad.z})`,
      );
    }
  }
  for (const sign of KANO_BUILDING_SIGNS) {
    if (sign.z >= FLYOVER_BOULEVARD_Z_MIN && sign.z <= FLYOVER_BOULEVARD_Z_MAX) {
      assert.ok(
        Math.abs(sign.x) > FLYOVER_CORRIDOR_HALF_W,
        `Sign ${sign.id} overlaps flyover/service corridor at (${sign.x}, ${sign.z})`,
      );
    }
  }

  // Endless road loop span (720m) must remain an exact multiple of BLOCK_SIZE (60m)
  assert.equal(720 % BLOCK_SIZE, 0);
});

test('foundation readiness: PWA PNG icons, separate maskable purpose, SW shell assets, SEO OG image & GPU diagnostics', () => {
  const manifestRaw = fs.readFileSync(path.resolve('public/manifest.webmanifest'), 'utf8');
  const manifest = JSON.parse(manifestRaw) as {
    id?: string;
    start_url?: string;
    scope?: string;
    display?: string;
    icons: Array<{ src: string; sizes: string; type: string; purpose?: string }>;
  };
  assert.equal(manifest.id, '/');
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.scope, '/');
  assert.equal(manifest.display, 'standalone');
  assert.ok(manifest.icons.some((i) => i.sizes === '192x192' && i.type === 'image/png' && i.purpose === 'any'));
  assert.ok(manifest.icons.some((i) => i.sizes === '512x512' && i.type === 'image/png' && i.purpose === 'any'));
  assert.ok(manifest.icons.some((i) => i.sizes === '512x512' && i.type === 'image/png' && i.purpose === 'maskable'));
  for (const icon of manifest.icons) {
    assert.notEqual(icon.purpose, 'any maskable', 'Icons must keep any and maskable purposes separate');
    assert.ok(fs.existsSync(path.resolve('public', icon.src.replace(/^\//, ''))), `Missing icon file: ${icon.src}`);
  }

  assert.ok(fs.existsSync(path.resolve('public/apple-touch-icon.png')));
  assert.ok(fs.existsSync(path.resolve('public/og-kano-run.png')));
  const html = fs.readFileSync(path.resolve('index.html'), 'utf8');
  assert.ok(html.includes('/apple-touch-icon.png'));
  assert.ok(html.includes('/og-kano-run.png'));
  assert.ok(html.includes('application/ld+json'));

  const sw = fs.readFileSync(path.resolve('public/sw.js'), 'utf8');
  assert.ok(sw.includes('MAX_RUNTIME_ENTRIES'));
  assert.ok(sw.includes('Promise.allSettled'));

  const perfReport = runDiagnostics(createDefaultSave(), {
    initialized: true,
    rendererMode: 'WEBGL',
    webglAvailable: true,
    isSoftwareGl: false,
    assetsReady: true,
    assetsLoaded: 40,
    assetsTotal: 40,
    trafficCount: 44,
    pedestrianCount: 26,
    pickupCount: 20,
    fps: 60,
    drawCalls: 210,
    triangles: 145000,
    textures: 38,
    geometries: 92,
    audioUnlocked: true,
    gamepadConnected: false,
    lastError: null,
  });
  const perfCheck = perfReport.checks.find((c) => c.id === 'performance');
  assert.ok(perfCheck);
  assert.equal(perfCheck.status, 'PASS');
});

test('roundabouts, SW byte-range audio bypass, sharp billboards/signs, full GLB coverage & Camera View button', () => {
  // 3 iconic landscaped Kano roundabouts clear of flyover deck
  assert.equal(KANO_ROUNDABOUTS.length, 3);
  const rbCoords = KANO_ROUNDABOUTS.map((r) => `${r.x},${r.z}`);
  assert.ok(rbCoords.includes('-120,0'));
  assert.ok(rbCoords.includes('120,0'));
  assert.ok(rbCoords.includes('0,-120'));

  // Service worker must bypass byte-range audio requests so MP3 radio streams never clip
  const sw = fs.readFileSync(path.resolve('public/sw.js'), 'utf8');
  assert.ok(sw.includes("req.headers.has('range')"));

  // Persistent singleton RadioManager advances strictly inside the native `ended` event (no polling!)
  const rmSrc = fs.readFileSync(path.resolve('src/game/radioManager.ts'), 'utf8');
  assert.ok(rmSrc.includes("el.addEventListener('ended'"));
  assert.ok(rmSrc.includes("el.addEventListener('stalled'"));
  assert.ok(rmSrc.includes("el.addEventListener('waiting'"));
  assert.ok(rmSrc.includes('kano_run_radio_v1'));

  // Billboards and building signboards stay razor-sharp with trilinear mipmaps, anisotropy, and no ACES washout
  const adsSrc = fs.readFileSync(path.resolve('src/game/ruffneckAds.ts'), 'utf8');
  assert.ok(adsSrc.includes('generateMipmaps = true'));
  assert.ok(adsSrc.includes('LinearMipmapLinearFilter'));
  assert.ok(adsSrc.includes('toneMapped: false'));
  const signsSrc = fs.readFileSync(path.resolve('src/game/buildingSigns.ts'), 'utf8');
  assert.ok(signsSrc.includes('generateMipmaps = true'));
  assert.ok(signsSrc.includes('LinearMipmapLinearFilter'));
  assert.ok(signsSrc.includes('toneMapped: false'));

  // ALL 7 character GLB keys and ALL 12 vehicle/keke GLB keys exist in KANO_ASSET_SPECS
  const specKeys = new Set(Object.keys(KANO_ASSET_SPECS));
  for (const key of [
    'keke-female',
    'man-suit',
    'hausa-flagging',
    'muslim-girl',
    'hijab-woman-2',
    'hijab-woman',
    'karota-officer',
    'keke-3',
    'keke-4',
    'keke-5',
    'okada',
    'car-1190',
    'suv-1402',
    'bmw',
    'kia',
    'city_bus',
    'truck-box',
    'ambulance',
    'karota',
  ]) {
    assert.ok(specKeys.has(key), `Missing real GLB asset spec key: ${key}`);
  }

  // Ensure engine.ts no longer references broken GLB keys for waiting pickups
  const engineSrc = fs.readFileSync(path.resolve('src/game/engine.ts'), 'utf8');
  assert.equal(engineSrc.includes("'muslim-girl-lite'"), false);
  assert.equal(engineSrc.includes("'hausa-man-flagging'"), false);

  // TouchControls replaced Drift button with Camera View toggle
  const touchSrc = fs.readFileSync(path.resolve('src/components/TouchControls.tsx'), 'utf8');
  assert.ok(touchSrc.includes('onCycleCamera'));
  assert.ok(touchSrc.includes('Switch Camera View'));
  assert.equal(touchSrc.includes('Handbrake Drift'), false);
});

test('Market Road Challenge corridor, animated KAROTA officers, adaptive DPR & always-on objective HUD', () => {
  // Kurmi Market Challenge spawns straight down the paved avenue (-120, -16 facing South)
  const kurmi = KANO_ROUTES.find((r) => r.id === 'kurmi-rush');
  assert.ok(kurmi);
  assert.equal(kurmi.spawnX, -120);
  assert.equal(kurmi.spawnZ, -16);
  assert.equal(kurmi.spawnHeading, Math.PI);

  // KAROTA officers use real .glb models (karota-officer.glb / karota-lifestyle.glb)
  const engineSrc = fs.readFileSync(path.resolve('src/game/engine.ts'), 'utf8');
  assert.ok(
    engineSrc.includes("this.assets.clone('karota-officer')") ||
      engineSrc.includes("this.assets.clone('karota-lifestyle')"),
    'Expected spawnEnforcementUnits to use real GLB KAROTA officer models'
  );
  assert.ok(engineSrc.includes('buildMarketChallengeCorridor'));
  assert.ok(engineSrc.includes('KASUWAR KURMI MARKET'));
  assert.ok(engineSrc.includes('adaptiveDpr'));
  assert.ok(engineSrc.includes('ensureParkedKekeBeacon'));
  assert.ok(engineSrc.includes('pendingEtiquettePrompt'));
  assert.ok(engineSrc.includes('checkPrayerAndChurchAlerts'));

  // Repair kit GLB is prominently placed at repair garages
  const worldSrc = fs.readFileSync(path.resolve('src/game/world.ts'), 'utf8');
  assert.ok(worldSrc.includes("placeGlb('repair-kits'"));

  // Always-on GTA-style objective strip & heat triangles in HUD
  const appSrc = fs.readFileSync(path.resolve('src/App.tsx'), 'utf8');
  assert.ok(appSrc.includes('NEXT JOB'));
  assert.ok(appSrc.includes('MARKET RUN'));
  assert.ok(appSrc.includes('DROP OFF'));
  assert.ok(appSrc.includes('KAROTA Heat:'));
  assert.ok(appSrc.includes('hud.pendingEtiquettePrompt'));
});

test('RuffNeck services commerce integration: 9 categories, 12 hub sections, 20 WebP campaigns, WhatsApp attribution & sponsor lifecycle', () => {
  assert.equal(RUFFNECK_SERVICE_CATEGORIES.length, 9);
  assert.equal(RUFFNECK_HUB_SECTIONS.length, 12);
  assert.equal(RUFFNECK_CAMPAIGNS.length, 20);
  assert.ok(RUFFNECK_PLATFORMS.length >= 5);

  const publicDir = path.resolve('public');
  for (const camp of RUFFNECK_CAMPAIGNS) {
    assert.ok(camp.campaignId.startsWith('RN-'));
    assert.ok(camp.cta.length > 0);
    assert.ok(camp.deliverables.length > 0);
    assert.ok(camp.targetCustomers.length > 0);
    assert.ok(camp.destinationUrl.startsWith('https://'));
    assert.ok(camp.artwork.endsWith('.webp'));
    assert.ok(fs.existsSync(path.join(publicDir, camp.artwork.replace(/^\//, ''))), `Missing artwork: ${camp.artwork}`);
  }

  // WhatsApp link uses official +2348033807856 and identifies both service and Kano Run source
  const wa = buildWhatsAppEnquiryUrl('ATS-Optimised CV', 'RN-01-ATS-CV-RESUME');
  assert.ok(wa.startsWith('https://wa.me/2348033807856?text='));
  const decoded = decodeURIComponent(wa);
  assert.ok(decoded.includes('ATS-Optimised CV'));
  assert.ok(decoded.includes('Kano Run'));

  // Fallback resolves safely on unknown IDs
  assert.equal(resolveActiveCampaign('non-existent-ad-id').campaignId, RUFFNECK_FALLBACK_CAMPAIGN.campaignId);

  // Digital products use external Flutterwave checkout — never fake internal payment success
  for (const prod of RUFFNECK_DIGITAL_PRODUCTS) {
    assert.equal(prod.paymentProvider, 'Flutterwave');
    assert.equal(prod.checkoutStatus, 'external_checkout');
    assert.ok(prod.destinationUrl.startsWith('https://ruffneck-entertainment.vercel.app'));
  }

  // Third-party sponsor draft starts strictly unapproved & unpaid
  const draft = saveSponsorSubmission({
    companyName: 'Kano Test Traders',
    logoUrl: '',
    artworkUrl: '',
    campaignMessage: 'Quality textiles across Kantin Kwari',
    website: 'https://example.com',
    whatsapp: '+2348000000000',
    durationDays: 30,
    preferredZone: 'Market & Commercial Street',
    budgetNote: 'Request quote',
  });
  assert.equal(draft.approvalStatus, 'pending_review');
  assert.equal(draft.paymentStatus, 'unpaid');
  assert.ok(draft.id.startsWith('SP-'));
});

test('real-life street stops, 6 fuel stations, bankBalance & unlimited radio MP3 upload are valid', () => {
  assert.equal(FUEL_STATIONS.length, 6);
  for (const fsStop of FUEL_STATIONS) {
    if (fsStop.z >= 16 && fsStop.z <= 224) {
      assert.ok(Math.abs(fsStop.x) > 19.25, `Fuel station ${fsStop.name} overlaps flyover corridor`);
    }
  }

  assert.ok(STREET_STOPS.length >= 12);
  const kinds = new Set(STREET_STOPS.map((s) => s.kind));
  assert.ok(kinds.has('food'));
  assert.ok(kinds.has('shop'));
  assert.ok(kinds.has('pos'));
  assert.ok(kinds.has('atm'));
  for (const ss of STREET_STOPS) {
    if (ss.z >= 16 && ss.z <= 224) {
      assert.ok(Math.abs(ss.x) > 19.25, `Street stop ${ss.name} overlaps flyover corridor`);
    }
  }

  const def = createDefaultSave();
  assert.equal(def.bankBalance, 8000);

  const rmSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/game/radioManager.ts'), 'utf8');
  assert.ok(rmSrc.includes('URL.createObjectURL(file)'), 'Custom unlimited MP3 upload must be wired');
  assert.ok(rmSrc.includes("el.addEventListener('ended'"), 'Tracks must advance strictly inside ended event');
  assert.ok(rmSrc.includes("el.addEventListener('stalled'"), 'Must recover gracefully on stalled');
  assert.ok(rmSrc.includes("el.addEventListener('waiting'"), 'Must buffer gracefully on waiting');
  assert.ok(!rmSrc.includes('maxPlaySec') && !rmSrc.includes('radioTimeLimit'), 'Radio must have no play-time cap');

  const audioSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/game/audio.ts'), 'utf8');
  assert.ok(audioSrc.includes('playReverseBeep'), 'Keke reverse beep SFX must be present');
  assert.ok(audioSrc.includes('radioManager'), 'KanoAudioEngine must delegate radio to persistent singleton');

  const engineSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/game/engine.ts'), 'utf8');
  assert.ok(engineSrc.includes("e.code === 'KeyR'"), 'KeyR shortcut must cycle radio stations');
  assert.ok(engineSrc.includes('playReverseBeep()'), 'Reversing must trigger reverse beep SFX');
  assert.ok(engineSrc.includes("isDropCharter"), 'Along vs Drop charter trips must be differentiated');
  assert.ok(engineSrc.includes('camPad = 0.65'), 'Chase camera collision sweep must protect against wall clipping');

  const html = fs.readFileSync(path.resolve(process.cwd(), 'index.html'), 'utf8');
  assert.ok(html.includes('https://kano-run.vercel.app/'), 'Canonical URL must match production Vercel host');
  assert.ok(html.includes('<noscript>'), 'Semantic noscript content must be present for non-JS crawlers');
});

test('Phase 3 Hausa voice architecture: zero robotic TTS, valid manifest, distinct roles, spatial gain & settings sanitization', () => {
  // Primary audio & UI files must never invoke robotic browser SpeechSynthesis
  for (const rel of [
    'src/game/audio.ts',
    'src/game/hausaVoiceEngine.ts',
    'src/components/KanoArcadeBanner.tsx',
    'src/components/GamePanels.tsx',
  ]) {
    const src = fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');
    assert.equal(src.includes('SpeechSynthesisUtterance'), false, `${rel} must not use SpeechSynthesisUtterance`);
    assert.equal(src.includes('window.speechSynthesis'), false, `${rel} must not call window.speechSynthesis`);
  }

  // Manifest integrity: unique IDs, valid paths, all 6 distinct Kano character roles
  const ids = new Set<string>();
  const roles = new Set<string>();
  for (const entry of HAUSA_AUDIO_MANIFEST) {
    assert.ok(!ids.has(entry.id), `Duplicate dialogue ID: ${entry.id}`);
    ids.add(entry.id);
    roles.add(entry.role);
    assert.ok(isValidAudioPath(entry.audioPath), `Invalid audio path: ${entry.audioPath}`);
    assert.ok(entry.hausa.length > 0 && entry.english.length > 0);
    assert.ok(entry.durationSec > 0 && entry.durationSec < 15);
  }
  for (const r of ['DRIVER', 'PASSENGER', 'PEDESTRIAN', 'TRADER', 'MECHANIC', 'NARRATOR']) {
    assert.ok(roles.has(r), `Missing distinct voice role: ${r}`);
  }
  for (const amb of AMBIENT_AUDIO_MANIFEST) {
    assert.ok(isValidAudioPath(amb.audioPath), `Invalid ambient audio path: ${amb.audioPath}`);
  }

  // Spatial attenuation smoothly reduces gain with distance
  assert.equal(computeSpatialGain(0, 32), 1);
  assert.ok(computeSpatialGain(16, 32) > 0 && computeSpatialGain(16, 32) < 1);
  assert.equal(computeSpatialGain(40, 32), 0);

  // Missing audio files fail safely to subtitle-only (never throw) & priority guards lower clips
  hausaVoiceEngine.setSettings({ enabled: true, subtitlesEnabled: true, muted: false });
  const res = hausaVoiceEngine.playById('drv_neman_abinci', { priority: VOICE_PRIORITY.MISSION });
  assert.equal(res, 'subtitle-only');
  assert.equal(hausaVoiceEngine.playById('ped_yi_hankali', { priority: VOICE_PRIORITY.STREET }), 'skipped');
  hausaVoiceEngine.stop();

  // Save defaults carry backward-compatible Phase 3 audio settings
  const def = createDefaultSave();
  assert.equal(def.settings.subtitlesEnabled, true);
  assert.equal(def.settings.hausaDialogueEnabled, true);
  assert.equal(def.settings.muteAll, false);
  assert.ok((def.settings.voiceVolume ?? 0) > 0);
  assert.ok((def.settings.engineVolume ?? 0) > 0);
  assert.ok((def.settings.radioVolume ?? 0) > 0);
});

test('manual-only radio lock, loading startup sound, road artifacts, KAROTA fight, dodge & displayOrientation', () => {
  const rmSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/game/radioManager.ts'), 'utf8');
  assert.ok(rmSrc.includes('private autoAdvance = false;'), 'Radio must default to manual station lock');
  assert.ok(!rmSrc.includes('this.switchRandomStation()'), 'Radio must never switch stations automatically on ended or error');

  const bannerSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/KanoArcadeBanner.tsx'), 'utf8');
  assert.ok(bannerSrc.includes('playLoadingStartupSound()'), 'Loading screen must wire user-gesture startup chime');
  assert.ok(bannerSrc.includes('stopLoadingStartupSound()'), 'Loading screen must stop startup chime on mute/skip');

  const engineSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/game/engine.ts'), 'utf8');
  for (const token of ['SHIELD', 'TURBO', 'GEM', 'FUEL', 'ARMOR', 'ARTIFACT', 'punchKarota', 'startKarotaFight', 'nearMissCooldown']) {
    assert.ok(engineSrc.includes(token), `Engine must implement ${token}`);
  }
  assert.ok(engineSrc.includes('spec.maxSpeed * 0.84'), 'Default Keke speed multiplier should be optimized to 0.84');

  const rawPortrait = migrateAndSanitizeSave({ settings: { displayOrientation: 'PORTRAIT' } });
  assert.equal(rawPortrait.settings.displayOrientation, 'PORTRAIT');
  const rawBad = migrateAndSanitizeSave({ settings: { displayOrientation: 'SIDEWAYS' } });
  assert.equal(rawBad.settings.displayOrientation, 'AUTO');
});

test('Tribe & Party Keke races, streetlamp colliders, 10s traffic-light ticket exemption, PWA install link, avatar copy & guest player counter', () => {
  const dataSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/game/data.ts'), 'utf8');
  for (const label of ["label: 'Hausa'", "label: 'Yoruba'", "label: 'Igbo'", "label: 'NDC'", "label: 'APC'", "label: 'PDP'", "label: 'ADC'"]) {
    assert.ok(dataSrc.includes(label), `Missing race team ${label}`);
  }
  assert.equal(NO_PARKING_ZONES.every((z) => z.graceSec >= 10), true, 'All NO_PARKING_ZONES must grant >= 10s countdown');

  const worldSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/game/world.ts'), 'utf8');
  assert.ok(worldSrc.includes('lx - 0.34'), 'Streetlamp poles must have solid collision boxes');

  const profileSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/components/DriverProfileModal.tsx'), 'utf8');
  assert.equal(profileSrc.includes('70%'), false, '70% write-up must be removed from DriverProfileModal');
  assert.equal(profileSrc.includes('30%'), false, '30% write-up must be removed from DriverProfileModal');

  const appSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/App.tsx'), 'utf8');
  assert.ok(appSrc.includes('<PWAInstallButton />'), 'Start page must render PWAInstallButton');
  assert.ok(appSrc.includes('Keke NAPEP Race Cup'), 'App must include Tribe/Party Keke Race selector modal');
  assert.equal(appSrc.includes("e.code === 'KeyP'"), false, 'KeyP must not conflict with pausing the game');

  const engineSrc = fs.readFileSync(path.resolve(process.cwd(), 'src/game/engine.ts'), 'utf8');
  assert.ok(engineSrc.includes('waitingAtTrafficLight'), 'No-parking tickets must exempt drivers waiting at traffic lights');
  assert.ok(engineSrc.includes('Near Miss Bonus'), 'Near-miss dodge must grant bonus notifications and cash');

  assert.ok(fs.existsSync(path.resolve('public/favicon.ico')));
  assert.ok(fs.existsSync(path.resolve('favicon.ico')));
  const rulesSrc = fs.readFileSync(path.resolve('firestore.rules'), 'utf8');
  assert.ok(rulesSrc.includes('incoming().totalPlayers == existing().totalPlayers + 1'));
});



