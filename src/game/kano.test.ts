import assert from 'node:assert/strict';
import test from 'node:test';
import { CORE_ASSET_KEYS, KANO_ASSET_SPECS } from './assets';
import {
  ACHIEVEMENTS,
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
  VEHICLES,
  WEEKLY_CHALLENGES,
} from './data';
import { runDiagnostics } from './diagnostics';
import {
  applyEnforcementCharge,
  applyScenarioOutcome,
  applyTripCompletion,
  ARREST_PENALTY_FINE,
  buyKarotaPermit,
  buyStreetFood,
  buyUpgrade,
  evaluateKarotaTicket,
  KAROTA_TICKET_LIMIT,
  settleKarotaArrest,
  claimAchievement,
  claimDailyReward,
  claimNaijaChallenge,
  claimWeeklyChallenge,
  contributeAdashi,
  getDailyRewardAmount,
  getRefuelCost,
  getRepairCost,
  payFamilyUpkeep,
  payOwnershipInstallment,
  purchaseOrSelectPaint,
  purchaseOrSelectPowertrain,
  purchaseOrSelectVehicle,
  refuelVehicle,
  repairVehicle,
  settleDay,
  towAndRecoverVehicle,
} from './economy';
import { formatPaxHoller, getTranslations, I18N } from './i18n';
import { DAILY_OBLIGATIONS, KANO_LIFE_SCENARIOS } from './lifeData';
import {
  backupAndResetCareerSave,
  canUseLocalStorage,
  createDefaultSave,
  loadCareerSave,
  migrateAndSanitizeSave,
  SAVE_VERSION,
  saveCareer,
  STORAGE_BACKUP_KEY,
  STORAGE_KEY,
  StorageLike,
} from './storage';
import {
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

test('all 6 modes, 3 powertrains, and 4 languages (en/ha/yo/ig) are complete', () => {
  assert.equal(GAME_MODES.length, 6);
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



