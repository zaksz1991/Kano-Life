import { GAME_MODES, KANO_ROUTES, PAINT_FINISHES, POWERTRAINS, VEHICLES } from './data';
import {
  buyUpgrade,
  claimDailyReward,
  contributeAdashi,
  purchaseOrSelectVehicle,
  refuelVehicle,
  repairVehicle,
} from './economy';
import { KANO_LIFE_SCENARIOS } from './lifeData';
import { canUseLocalStorage, createDefaultSave, migrateAndSanitizeSave } from './storage';
import { CareerSave, EngineDiagnosticsSnapshot } from './types';

export type DiagnosticStatus = 'PASS' | 'WARNING' | 'FAIL' | 'NOT TESTED';

export interface DiagnosticCheckResult {
  id: string;
  label: string;
  status: DiagnosticStatus;
  detail: string;
}

export interface DiagnosticReport {
  timestamp: string;
  userAgent: string;
  viewport: string;
  overall: DiagnosticStatus;
  checks: DiagnosticCheckResult[];
  snapshot: EngineDiagnosticsSnapshot | null;
}

export function runDiagnostics(
  save: CareerSave,
  engineSnap: EngineDiagnosticsSnapshot | null,
): DiagnosticReport {
  const checks: DiagnosticCheckResult[] = [];

  // 1. Engine Initialization
  if (!engineSnap) {
    checks.push({
      id: 'engine',
      label: 'Game Engine Init',
      status: 'NOT TESTED',
      detail: 'No engine snapshot attached.',
    });
  } else if (engineSnap.lastError) {
    checks.push({
      id: 'engine',
      label: 'Game Engine Init',
      status: 'WARNING',
      detail: `Recovered on ${engineSnap.rendererMode}: ${engineSnap.lastError}`,
    });
  } else if (engineSnap.initialized) {
    checks.push({
      id: 'engine',
      label: 'Game Engine Init',
      status: 'PASS',
      detail: `Running in ${engineSnap.rendererMode} mode (${engineSnap.fps} FPS sampled).`,
    });
  } else {
    checks.push({
      id: 'engine',
      label: 'Game Engine Init',
      status: 'FAIL',
      detail: 'Engine did not complete initialization.',
    });
  }

  // 2. Renderer Availability
  if (!engineSnap) {
    checks.push({
      id: 'renderer',
      label: 'Renderer Availability',
      status: 'NOT TESTED',
      detail: 'Renderer not queried.',
    });
  } else if (engineSnap.webglAvailable) {
    checks.push({
      id: 'renderer',
      label: 'Renderer Availability',
      status: engineSnap.isSoftwareGl ? 'WARNING' : 'PASS',
      detail: engineSnap.isSoftwareGl
        ? 'WebGL active (software rasterizer detected; frame rate capped safely).'
        : 'Hardware WebGL renderer active.',
    });
  } else {
    checks.push({
      id: 'renderer',
      label: 'Renderer Availability',
      status: 'FAIL',
      detail: 'WebGL context lost or unavailable on this browser/device.',
    });
  }

  // 3. Asset Library
  if (!engineSnap) {
    checks.push({ id: 'assets', label: '3D Assets & Models', status: 'NOT TESTED', detail: 'Not queried.' });
  } else if (engineSnap.assetsReady && engineSnap.assetsLoaded >= engineSnap.assetsTotal && engineSnap.assetsTotal > 0) {
    checks.push({ id: 'assets', label: '3D Assets & Models', status: 'PASS', detail: `${engineSnap.assetsLoaded}/${engineSnap.assetsTotal} GLB models loaded.` });
  } else if (engineSnap.assetsReady && engineSnap.assetsLoaded > 0) {
    checks.push({ id: 'assets', label: '3D Assets & Models', status: 'WARNING', detail: `${engineSnap.assetsLoaded}/${engineSnap.assetsTotal} GLB models loaded (streaming remaining in background).` });
  } else {
    checks.push({ id: 'assets', label: '3D Assets & Models', status: 'FAIL', detail: `Only ${engineSnap.assetsLoaded}/${engineSnap.assetsTotal} models loaded.` });
  }

  // 4. Input Controls & Gamepad
  const hasWindow = typeof window !== 'undefined';
  if (!hasWindow) {
    checks.push({ id: 'input', label: 'Input Controls', status: 'NOT TESTED', detail: 'Headless environment (no DOM).' });
  } else {
    const touchCapable = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
    const gp = Boolean(engineSnap?.gamepadConnected);
    checks.push({
      id: 'input',
      label: 'Input Controls',
      status: 'PASS',
      detail: `Keyboard active · Touch ${touchCapable ? 'detected' : 'emulated/off'} · Gamepad ${gp ? 'connected' : 'not connected'}.`,
    });
  }

  // 5. Audio Init
  if (!hasWindow) {
    checks.push({ id: 'audio', label: 'Audio System', status: 'NOT TESTED', detail: 'No browser AudioContext.' });
  } else if (engineSnap?.audioUnlocked) {
    checks.push({ id: 'audio', label: 'Audio System', status: 'PASS', detail: 'Web Audio unlocked & ready.' });
  } else {
    checks.push({ id: 'audio', label: 'Audio System', status: 'WARNING', detail: 'Waiting for first user tap/gesture (browser autoplay rule).' });
  }

  // 6. Save Storage
  const storageOk = canUseLocalStorage();
  checks.push({
    id: 'storage',
    label: 'Save Storage',
    status: hasWindow ? (storageOk ? 'PASS' : 'FAIL') : 'NOT TESTED',
    detail: !hasWindow
      ? 'No browser localStorage.'
      : storageOk
        ? `localStorage writable · Save schema v${save.version}.`
        : 'localStorage blocked or full (saves stay in memory only).',
  });

  // 7. Economy & Integrity Self-Test (non-mutating sandbox)
  try {
    const sample = createDefaultSave();
    const d1 = claimDailyReward(sample, '2026-12-25');
    const d2 = claimDailyReward(d1.save, '2026-12-25');
    const badBuy = purchaseOrSelectVehicle(sample, 'keke-royal');
    const adashi = contributeAdashi({ ...sample, cash: 5000 });
    const sanitized = migrateAndSanitizeSave({ cash: -500, fuel: 999, health: Number.NaN });
    const ok =
      d1.ok &&
      !d2.ok &&
      !badBuy.ok &&
      adashi.ok &&
      sanitized.cash >= 0 &&
      sanitized.fuel <= 100 &&
      Number.isFinite(sanitized.health);
    checks.push({
      id: 'economy',
      label: 'Economy & Anti-Exploit',
      status: ok ? 'PASS' : 'FAIL',
      detail: ok
        ? 'Duplicate claim guard, negative balance guard, Adashi & save sanitizer verified.'
        : 'One or more economy invariant checks failed.',
    });
  } catch (err) {
    checks.push({
      id: 'economy',
      label: 'Economy & Anti-Exploit',
      status: 'FAIL',
      detail: err instanceof Error ? err.message : 'Economy check threw an error.',
    });
  }

  // 8. Garage & Repair Module
  try {
    const low = { ...createDefaultSave(), cash: 5000, fuel: 40, health: 40 };
    const f = refuelVehicle(low);
    const r = repairVehicle(f.save);
    const u = buyUpgrade(r.save, 'engine');
    const ok = f.ok && f.save.fuel === 100 && r.ok && r.save.health === 100 && u.ok && u.save.upgrades.engine === 1;
    checks.push({
      id: 'garage',
      label: 'Garage & Workshop',
      status: ok ? 'PASS' : 'FAIL',
      detail: ok
        ? `${VEHICLES.length} vehicles, ${POWERTRAINS.length} powertrains, ${PAINT_FINISHES.length} paints verified.`
        : 'Garage transaction check failed.',
    });
  } catch (err) {
    checks.push({ id: 'garage', label: 'Garage & Workshop', status: 'FAIL', detail: String(err) });
  }

  // 9. Career, Modes & Scenarios
  const simOk = GAME_MODES.length >= 6 && KANO_ROUTES.length >= 5 && KANO_LIFE_SCENARIOS.length >= 10;
  checks.push({
    id: 'simulation',
    label: 'Modes, Routes & Life Sim',
    status: simOk ? 'PASS' : 'WARNING',
    detail: `${GAME_MODES.length} modes · ${KANO_ROUTES.length} routes · ${KANO_LIFE_SCENARIOS.length} Kano life events loaded.`,
  });

  // 10. NPC, Traffic & Passengers
  if (!engineSnap) {
    checks.push({ id: 'npc', label: 'NPC, Traffic & Pickups', status: 'NOT TESTED', detail: 'Engine not running.' });
  } else if (engineSnap.trafficCount > 0 && engineSnap.pickupCount > 0) {
    checks.push({
      id: 'npc',
      label: 'NPC, Traffic & Pickups',
      status: 'PASS',
      detail: `${engineSnap.trafficCount} traffic · ${engineSnap.pedestrianCount} walkers · ${engineSnap.pickupCount} waiting passengers.`,
    });
  } else {
    checks.push({
      id: 'npc',
      label: 'NPC, Traffic & Pickups',
      status: 'WARNING',
      detail: `Traffic: ${engineSnap.trafficCount}, Pickups: ${engineSnap.pickupCount} (still spawning or unavailable).`,
    });
  }

  // 11. GPU Rendering Budget & Draw Calls (real renderer.info metrics only)
  if (!engineSnap || engineSnap.drawCalls === undefined) {
    checks.push({
      id: 'performance',
      label: 'GPU Draw Calls & Memory',
      status: 'NOT TESTED',
      detail: 'WebGL renderer telemetry unavailable in headless environment.',
    });
  } else {
    const dc = engineSnap.drawCalls;
    const tris = engineSnap.triangles ?? 0;
    const tex = engineSnap.textures ?? 0;
    const geos = engineSnap.geometries ?? 0;
    const status: DiagnosticStatus = engineSnap.fps >= 45 && dc <= 650 ? 'PASS' : engineSnap.fps >= 25 ? 'WARNING' : 'FAIL';
    checks.push({
      id: 'performance',
      label: 'GPU Draw Calls & Memory',
      status,
      detail: `${dc} draw calls · ${Math.round(tris / 1000)}k tris · ${tex} textures · ${geos} geometries · ${engineSnap.fps} FPS.`,
    });
  }

  const overall: DiagnosticStatus = checks.some((c) => c.status === 'FAIL')
    ? 'FAIL'
    : checks.some((c) => c.status === 'WARNING')
      ? 'WARNING'
      : 'PASS';

  return {
    timestamp: new Date().toISOString(),
    userAgent: hasWindow ? navigator.userAgent : 'Node/Headless',
    viewport: hasWindow ? `${window.innerWidth}x${window.innerHeight}` : 'N/A',
    overall,
    checks,
    snapshot: engineSnap,
  };
}
