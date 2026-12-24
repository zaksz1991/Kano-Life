/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Coffee,
  Eye,
  EyeOff,
  Fuel,
  HelpCircle,
  Navigation,
  Palette,
  Pause,
  Play,
  Settings,
  Trophy,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { GamePanels } from './components/GamePanels';
import { LifePanel } from './components/LifePanel';
import { Minimap } from './components/Minimap';
import { ScenarioModal } from './components/ScenarioModal';
import { TouchControls } from './components/TouchControls';
import { formatNaira, xpRequiredForLevel } from './game/data';
import { KanoRunEngine } from './game/engine';
import { loadCareerSave, resetCareerSave, saveCareer } from './game/storage';
import { ActivePanel, CareerSave, HudSnapshot } from './game/types';

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<KanoRunEngine | null>(null);

  const [save, setSave] = useState<CareerSave>(() => loadCareerSave());
  const [hud, setHud] = useState<HudSnapshot>({
    screen: 'TITLE',
    speedKmh: 0,
    rpmRatio: 0,
    gear: 1,
    fuel: save.fuel,
    health: save.health,
    cash: save.cash,
    dailyEarnings: save.dailyEarnings,
    xp: save.xp,
    xpToNext: xpRequiredForLevel(save.level),
    level: save.level,
    reputation: save.reputation,
    tripsCompleted: save.tripsCompleted,
    districtName: 'Kofar Nassarawa',
    clockLabel: '08:10',
    sunPhase: 'Day',
    isDrifting: false,
    onDirt: false,
    fps: 60,
    activeJob: null,
    availablePickups: 5,
    distanceToTarget: 0,
    targetBearingRad: 0,
    nearStation: null,
    playerX: 0,
    playerZ: 18,
    playerHeading: 0,
    worldRadius: 210,
    minimapEntities: [],
    lastTripSummary: null,
    notification: null,
    energy: save.energy,
    mood: save.mood,
    dayNumber: save.dayNumber,
    surgeMultiplier: 1.4,
    fuelPricePerPct: save.fuelPricePerPct,
    pendingScenario: null,
  });

  const [panel, setPanel] = useState<ActivePanel>(null);
  const [hudHidden, setHudHidden] = useState(false);
  const [loadPct, setLoadPct] = useState(0);
  const [assetsReady, setAssetsReady] = useState(false);

  const mutateSave = useCallback((mutator: (prev: CareerSave) => CareerSave) => {
    setSave((prev) => {
      const next = mutator(prev);
      saveCareer(next);
      engineRef.current?.syncSave(next);
      return next;
    });
  }, []);

  // Keep accessibility attributes synced on <html>
  useEffect(() => {
    const html = document.documentElement;
    html.setAttribute('data-colorblind', String(save.settings.accessibility.colorblindMode));
    html.setAttribute('data-contrast', String(save.settings.accessibility.highContrast));
    html.setAttribute('data-reduced-motion', String(save.settings.accessibility.reducedMotion));
  }, [save.settings.accessibility]);

  // Dynamic SEO metadata sync based on active view
  useEffect(() => {
    const baseTitle = 'Kano Run – 3D Adaidaita Sahu & Keke Driving Game';
    const panelTitles: Record<Exclude<ActivePanel, null>, string> = {
      LIFE: 'Life & Hustle | Kano Run',
      GARAGE: 'Garage & Fleet | Kano Run',
      CHALLENGES: 'Daily Rewards & Challenges | Kano Run',
      SHOP: 'Paint Shop & Expansion | Kano Run',
      SETTINGS: 'Settings & Accessibility | Kano Run',
      GUIDE: 'Driver Guide | Kano Run',
    };
    document.title = panel ? panelTitles[panel] : baseTitle;
    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical && typeof window !== 'undefined') {
      canonical.setAttribute('href', `${window.location.origin}${window.location.pathname}`);
    }
  }, [panel]);

  // Mount Three.js engine once
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const engine = new KanoRunEngine(el, save, {
      onHudUpdate: (snap) => setHud(snap),
      onSaveMutate: (mutator) => mutateSave(mutator),
      onLoadProgress: (pct, ready) => {
        setLoadPct(pct);
        if (ready) setAssetsReady(true);
      },
    });
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Global keyboard shortcuts for pause/panels
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (panel) {
          setPanel(null);
          if (hud.screen === 'PAUSED') engineRef.current?.setScreen('PLAYING');
          return;
        }
        if (hud.screen === 'PLAYING') {
          engineRef.current?.setScreen('PAUSED');
        } else if (hud.screen === 'PAUSED') {
          engineRef.current?.setScreen('PLAYING');
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [panel, hud.screen]);

  const startGame = () => {
    setPanel(null);
    engineRef.current?.setScreen('PLAYING');
  };

  const wasPlayingRef = useRef(false);

  const openPanel = (next: ActivePanel) => {
    wasPlayingRef.current = hud.screen === 'PLAYING';
    setPanel(next);
    if (hud.screen === 'PLAYING') {
      engineRef.current?.setScreen('PAUSED');
    }
  };

  const closePanel = () => {
    setPanel(null);
    if (wasPlayingRef.current) {
      wasPlayingRef.current = false;
      engineRef.current?.setScreen('PLAYING');
    }
  };

  const handleResetCareer = () => {
    const fresh = resetCareerSave();
    setSave(fresh);
    engineRef.current?.syncSave(fresh);
    setPanel(null);
  };

  const colorblind = save.settings.accessibility.colorblindMode;
  const activeColor = hud.activeJob
    ? colorblind
      ? '#38bdf8'
      : '#10b981'
    : '#f59e0b';

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#120d0a]">
      {/* Dedicated Full-Viewport WebGL Mount */}
      <div ref={mountRef} className="w-full h-full" />

      {/* TITLE SCREEN OVERLAY */}
      {hud.screen === 'TITLE' && !panel && (
        <div
          className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none"
          style={{
            paddingTop: 'max(1rem, env(safe-area-inset-top))',
            paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))',
            paddingLeft: 'max(1rem, env(safe-area-inset-left))',
            paddingRight: 'max(1rem, env(safe-area-inset-right))',
          }}
        >
          {/* Subtle top/bottom contrast scrims leaving the live 3D city bright in center */}
          <div className="fixed inset-x-0 top-0 h-36 sm:h-40 bg-gradient-to-b from-[#120d0a]/82 to-transparent pointer-events-none -z-10" />
          <div className="fixed inset-x-0 bottom-0 h-72 sm:h-60 bg-gradient-to-t from-[#120d0a]/90 via-[#120d0a]/58 to-transparent pointer-events-none -z-10" />

          {/* Clean top row — wraps neatly on narrow phones */}
          <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 pointer-events-auto sm:px-4 sm:pt-2">
            <span className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#f7f2e8] whitespace-nowrap">
              Kano Run
            </span>
            <nav className="flex items-center gap-3 sm:gap-5 text-xs sm:text-sm font-medium text-[#f7f2e8]/90 overflow-x-auto max-w-full">
              <button
                type="button"
                onClick={() => openPanel('LIFE')}
                className="min-h-[36px] hover:text-[#f59e0b] transition-colors whitespace-nowrap"
              >
                Life
              </button>
              <button
                type="button"
                onClick={() => openPanel('GARAGE')}
                className="min-h-[36px] hover:text-[#f59e0b] transition-colors whitespace-nowrap"
              >
                Garage
              </button>
              <button
                type="button"
                onClick={() => openPanel('CHALLENGES')}
                className="min-h-[36px] hover:text-[#f59e0b] transition-colors whitespace-nowrap"
              >
                Rewards
              </button>
              <button
                type="button"
                onClick={() => openPanel('SHOP')}
                className="hidden min-[400px]:inline-block min-h-[36px] hover:text-[#f59e0b] transition-colors whitespace-nowrap"
              >
                Paints
              </button>
              <button
                type="button"
                onClick={() => openPanel('SETTINGS')}
                className="min-h-[36px] hover:text-[#f59e0b] transition-colors whitespace-nowrap"
              >
                Settings
              </button>
            </nav>
          </header>

          {/* Hero Bottom Anchor leaving 3D Adaidaita Sahu unobstructed */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 sm:gap-6 pointer-events-auto sm:px-4 sm:pb-2">
            <div className="max-w-lg">
              <p className="text-[11px] sm:text-xs font-medium tracking-wide text-[#fde68a] mb-1.5 sm:mb-2">
                Kofar Nassarawa · Kurmi Market · Sabon Gari
              </p>
              <h1 className="font-display text-4xl sm:text-6xl font-extrabold leading-[0.96] text-[#f7f2e8]">
                Rule the streets in an Adaidaita Sahu.
              </h1>
              <p className="text-xs sm:text-sm text-[#f7f2e8]/80 mt-2 sm:mt-3 max-w-md">
                Hustle from Mai Shayi dawn to night rush, manage family upkeep, and own your Keke.
              </p>
            </div>

            <div className="flex flex-col sm:items-end gap-2.5 shrink-0">
              <button
                type="button"
                disabled={!assetsReady}
                onClick={startGame}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 py-3.5 sm:px-8 sm:py-4 rounded-xl bg-[#f59e0b] text-[#120d0a] font-display text-xl sm:text-2xl font-extrabold tracking-wide hover:bg-[#fbbf24] disabled:opacity-75 transition-colors shadow-xl whitespace-nowrap"
              >
                <Play className="w-5 h-5 sm:w-6 sm:h-6 fill-current" />
                {assetsReady ? 'Start Driving' : `Loading City ${loadPct}%`}
              </button>
              {!assetsReady && (
                <div className="w-full sm:w-48 h-1.5 rounded bg-[#f7f2e8]/18 overflow-hidden">
                  <div
                    className="h-full bg-[#f59e0b] transition-all duration-150"
                    style={{ width: `${loadPct}%` }}
                  />
                </div>
              )}
              <div className="text-[11px] sm:text-xs text-[#f7f2e8]/75 font-mono-num text-center sm:text-right">
                Day {save.dayNumber} · {formatNaira(save.cash)} · Lv {save.level} · {save.tripsCompleted} trips
              </div>
            </div>
          </div>
        </div>
      )}

      {/* IN-GAME HUD */}
      {(hud.screen === 'PLAYING' || hud.screen === 'PAUSED') && !hudHidden && (
        <>
          {/* Top Bar: Stats Left | Compass Center | Minimap & Icons Right */}
          <div
            className="fixed left-0 right-0 top-0 z-20 flex items-start justify-between gap-2 sm:gap-3 pointer-events-none"
            style={{
              paddingTop: 'max(0.65rem, env(safe-area-inset-top))',
              paddingLeft: 'max(0.65rem, env(safe-area-inset-left))',
              paddingRight: 'max(0.65rem, env(safe-area-inset-right))',
            }}
          >
            {/* Top-Left Wallet, Day, Surge & Active Fare */}
            <div className="flex flex-col gap-1.5 sm:gap-2 max-w-[185px] sm:max-w-[265px] pointer-events-auto">
              <div className="px-2.5 py-2 sm:px-3.5 sm:py-2.5 rounded-xl bg-[#140e0a]/90 border border-[var(--border-hairline)]">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="font-mono-num text-base sm:text-xl font-bold text-[#f59e0b]">
                    {formatNaira(hud.cash)}
                  </span>
                  <span className="text-[10px] sm:text-xs font-mono-num text-[#f7f2e8]/75 shrink-0">
                    {hud.clockLabel}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] text-[#f7f2e8]/78 mt-0.5 font-mono-num">
                  <span>D{hud.dayNumber}</span>
                  <span aria-hidden="true">·</span>
                  <span>Lv{hud.level}</span>
                  <span aria-hidden="true">·</span>
                  <span>{hud.reputation.toFixed(1)}★</span>
                  {hud.surgeMultiplier > 1 && (
                    <span className="text-[#fde047] font-semibold ml-auto">
                      {hud.surgeMultiplier.toFixed(1)}x
                    </span>
                  )}
                </div>
                <div className="h-1 rounded bg-[#f7f2e8]/12 mt-1.5 overflow-hidden">
                  <div
                    className="h-full bg-[#f59e0b] transition-all"
                    style={{ width: `${Math.min(100, (hud.xp / Math.max(1, hud.xpToNext)) * 100)}%` }}
                  />
                </div>
              </div>

              {/* Compact Mobile Directional Arrow (visible below sm) */}
              {hud.distanceToTarget > 0 && (
                <div className="flex sm:hidden items-center gap-2 px-2.5 py-1.5 rounded-xl bg-[#140e0a]/88 border border-[var(--border-hairline)]">
                  <span
                    className="inline-flex items-center justify-center w-4 h-4 shrink-0 transition-transform"
                    style={{
                      transform: `rotate(${-hud.targetBearingRad}rad)`,
                      color: activeColor,
                    }}
                  >
                    <Navigation className="w-4 h-4 fill-current" />
                  </span>
                  <span className="text-[10px] font-mono-num text-[#f7f2e8]/90 truncate">
                    {hud.activeJob ? 'Drop' : 'Hail'} · {hud.distanceToTarget}m
                  </span>
                </div>
              )}

              {/* Active Passenger Card */}
              {hud.activeJob && (
                <div
                  className="px-2.5 py-2 sm:px-3.5 sm:py-2.5 rounded-xl bg-[#140e0a]/92 border"
                  style={{ borderColor: activeColor }}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs">
                    <span className="font-semibold truncate">{hud.activeJob.passengerName}</span>
                    <span className="font-mono-num font-bold shrink-0" style={{ color: activeColor }}>
                      {Math.ceil(hud.activeJob.timeRemaining)}s
                    </span>
                  </div>
                  <div className="text-[10px] sm:text-[11px] text-[#f7f2e8]/80 mt-0.5 truncate">
                    {hud.activeJob.destinationName} · {hud.distanceToTarget}m
                  </div>
                  <div className="flex items-center justify-between text-[10px] sm:text-[11px] text-[#f7f2e8]/65 mt-1 font-mono-num">
                    <span>{formatNaira(hud.activeJob.baseFare)}</span>
                    <span>Ride {Math.round(hud.activeJob.rideQuality)}%</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.cancelJob()}
                    className="mt-1 text-[10px] text-[#fca5a5] hover:underline"
                  >
                    Cancel fare
                  </button>
                </div>
              )}
            </div>

            {/* Top-Center Directional Waypoint Compass (sm+) */}
            {hud.distanceToTarget > 0 && (
              <div className="hidden sm:flex items-center gap-2.5 px-4 py-2 rounded-xl bg-[#140e0a]/88 border border-[var(--border-hairline)]">
                <span
                  className="inline-flex items-center justify-center w-6 h-6 transition-transform"
                  style={{
                    transform: `rotate(${-hud.targetBearingRad}rad)`,
                    color: activeColor,
                  }}
                >
                  <Navigation className="w-5 h-5 fill-current" />
                </span>
                <div className="text-xs leading-tight">
                  <div className="font-semibold text-[#f7f2e8]">
                    {hud.activeJob ? 'Drop-off' : `${hud.availablePickups} Waiting`}
                  </div>
                  <div className="font-mono-num text-[#f7f2e8]/75">{hud.distanceToTarget} m</div>
                </div>
              </div>
            )}

            {/* Top-Right Compact Controls & Minimap */}
            <div className="flex flex-col items-end gap-1.5 sm:gap-2 pointer-events-auto">
              <div className="flex items-center gap-1 sm:gap-1.5">
                <button
                  type="button"
                  title="Life & Hustle"
                  aria-label="Open Life and Hustle"
                  onClick={() => openPanel('LIFE')}
                  className={`w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-lg bg-[#140e0a]/90 border hover:border-[#f59e0b] ${
                    hud.energy < 25 ? 'border-[#ef4444] text-[#fca5a5]' : 'border-[var(--border-hairline)]'
                  }`}
                >
                  <Coffee className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  title="Garage & Fleet"
                  aria-label="Open Garage"
                  onClick={() => openPanel('GARAGE')}
                  className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-lg bg-[#140e0a]/90 border border-[var(--border-hairline)] hover:border-[#f59e0b]"
                >
                  <Wrench className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  title="Challenges & Daily Streak"
                  aria-label="Open Rewards and Challenges"
                  onClick={() => openPanel('CHALLENGES')}
                  className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-lg bg-[#140e0a]/90 border border-[var(--border-hairline)] hover:border-[#f59e0b]"
                >
                  <Trophy className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  title="Paint Shop"
                  aria-label="Open Paint Shop"
                  onClick={() => openPanel('SHOP')}
                  className="hidden sm:flex w-9 h-9 items-center justify-center rounded-lg bg-[#140e0a]/90 border border-[var(--border-hairline)] hover:border-[#f59e0b]"
                >
                  <Palette className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  title="Settings & Accessibility"
                  aria-label="Open Settings"
                  onClick={() => openPanel('SETTINGS')}
                  className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-lg bg-[#140e0a]/90 border border-[var(--border-hairline)] hover:border-[#f59e0b]"
                >
                  <Settings className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  title={hud.screen === 'PAUSED' ? 'Resume' : 'Pause'}
                  aria-label={hud.screen === 'PAUSED' ? 'Resume Game' : 'Pause Game'}
                  onClick={() =>
                    engineRef.current?.setScreen(hud.screen === 'PAUSED' ? 'PLAYING' : 'PAUSED')
                  }
                  className="w-8 h-8 sm:w-9 sm:h-9 flex items-center justify-center rounded-lg bg-[#140e0a]/90 border border-[var(--border-hairline)] hover:border-[#f59e0b]"
                >
                  {hud.screen === 'PAUSED' ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                </button>
              </div>
              <Minimap hud={hud} colorblind={colorblind} />
            </div>
          </div>

          {/* Center-bottom Station Prompt */}
          {hud.nearStation && hud.screen === 'PLAYING' && (
            <div
              className="fixed left-1/2 -translate-x-1/2 z-20 pointer-events-auto"
              style={{
                bottom: save.settings.touchControls
                  ? 'max(9.5rem, calc(env(safe-area-inset-bottom) + 8.5rem))'
                  : 'max(5rem, env(safe-area-inset-bottom))',
              }}
            >
              <button
                type="button"
                onClick={() => engineRef.current?.interactStation()}
                className="inline-flex items-center gap-2 px-4 py-2.5 sm:px-5 rounded-xl bg-[#f59e0b] text-[#120d0a] font-semibold text-xs sm:text-sm shadow-lg hover:bg-[#fbbf24] whitespace-nowrap"
              >
                {hud.nearStation === 'FUEL' ? <Fuel className="w-4 h-4" /> : <Wrench className="w-4 h-4" />}
                <span>
                  {hud.nearStation === 'FUEL'
                    ? `Refuel (${formatNaira(hud.fuelPricePerPct)}/%)`
                    : 'Repair Keke'}
                </span>
              </button>
            </div>
          )}

          {/* Toast Notification */}
          {hud.notification && (
            <div
              key={hud.notification.id}
              className="fixed top-28 sm:top-20 left-1/2 -translate-x-1/2 z-20 max-w-[90vw] px-3.5 py-2 rounded-xl bg-[#140e0a]/92 border border-[var(--border-hairline)] text-center pointer-events-none"
            >
              <div className="text-xs font-semibold text-[#fde68a]">{hud.notification.title}</div>
              <div className="text-[11px] text-[#f7f2e8]/80">{hud.notification.detail}</div>
            </div>
          )}

          {/* Completed Trip Payout Toast */}
          {hud.lastTripSummary && (
            <div className="fixed top-28 sm:top-24 left-1/2 -translate-x-1/2 z-30 max-w-[90vw] px-5 py-3 rounded-xl bg-[#140e0a]/95 border border-[#10b981] text-center shadow-2xl pointer-events-none">
              <div className="font-display text-2xl font-bold text-[#10b981]">
                +{formatNaira(hud.lastTripSummary.fare + hud.lastTripSummary.tip)}
              </div>
              <div className="text-xs text-[#f7f2e8]/85 mt-0.5">
                {hud.lastTripSummary.passengerName} · {hud.lastTripSummary.rating.toFixed(1)}★ · +{hud.lastTripSummary.xpGain} XP
              </div>
              <div className="text-[11px] text-[#f7f2e8]/65 font-mono-num">
                Fare {formatNaira(hud.lastTripSummary.fare)} + Tip {formatNaira(hud.lastTripSummary.tip)}
              </div>
            </div>
          )}

          {/* Bottom-Left Speedometer & Vehicle/Driver Vitals (clears TouchControls cleanly on phones) */}
          <div
            className="fixed z-20 pointer-events-none"
            style={{
              left: 'max(0.75rem, env(safe-area-inset-left))',
              bottom: save.settings.touchControls
                ? 'max(5.5rem, calc(env(safe-area-inset-bottom) + 5rem))'
                : 'max(1rem, env(safe-area-inset-bottom))',
            }}
          >
            <div className="px-3 py-2 sm:px-4 sm:py-3 rounded-xl bg-[#140e0a]/90 border border-[var(--border-hairline)] min-w-[144px] sm:min-w-[186px]">
              <div className="flex items-baseline gap-1.5 sm:gap-2">
                <span className="font-display text-2xl sm:text-4xl font-extrabold font-mono-num leading-none text-[#f7f2e8]">
                  {hud.speedKmh}
                </span>
                <div className="text-[9px] sm:text-[11px] text-[#f7f2e8]/70 leading-tight">
                  <div>km/h</div>
                  <div className="font-mono-num text-[#f59e0b]">G{hud.gear}</div>
                </div>
              </div>
              {/* RPM Bar */}
              <div className="h-1 sm:h-1.5 rounded bg-[#f7f2e8]/12 mt-1.5 sm:mt-2 overflow-hidden">
                <div
                  className="h-full transition-all"
                  style={{
                    width: `${Math.round(hud.rpmRatio * 100)}%`,
                    backgroundColor: hud.rpmRatio > 0.85 ? '#ef4444' : '#f59e0b',
                  }}
                />
              </div>
              {/* Fuel, Body & Energy */}
              <div className="grid grid-cols-3 gap-1.5 sm:gap-2 mt-1.5 sm:mt-2.5 text-[9px] sm:text-[10px] font-mono-num text-[#f7f2e8]/75">
                <div>
                  <div className="flex justify-between mb-0.5">
                    <span>F</span>
                    <span>{Math.round(hud.fuel)}%</span>
                  </div>
                  <div className="h-1 rounded bg-[#f7f2e8]/12 overflow-hidden">
                    <div
                      className="h-full bg-[#f59e0b]"
                      style={{ width: `${Math.round(hud.fuel)}%` }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between mb-0.5">
                    <span>B</span>
                    <span>{Math.round(hud.health)}%</span>
                  </div>
                  <div className="h-1 rounded bg-[#f7f2e8]/12 overflow-hidden">
                    <div
                      className="h-full"
                      style={{
                        width: `${Math.round(hud.health)}%`,
                        backgroundColor: colorblind ? '#38bdf8' : '#10b981',
                      }}
                    />
                  </div>
                </div>
                <div>
                  <div className="flex justify-between mb-0.5">
                    <span>E</span>
                    <span>{Math.round(hud.energy)}%</span>
                  </div>
                  <div className="h-1 rounded bg-[#f7f2e8]/12 overflow-hidden">
                    <div
                      className="h-full"
                      style={{
                        width: `${Math.round(hud.energy)}%`,
                        backgroundColor: hud.energy < 25 ? '#ef4444' : '#fbbf24',
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom-Right Quick Desktop Controls */}
          {!save.settings.touchControls && (
            <div className="fixed bottom-4 right-4 z-20 flex items-center gap-2 pointer-events-auto">
              <button
                type="button"
                aria-label="Toggle audio"
                onClick={() =>
                  mutateSave((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, audioEnabled: !prev.settings.audioEnabled },
                  }))
                }
                className="w-10 h-10 flex items-center justify-center rounded-xl bg-[#140e0a]/88 border border-[var(--border-hairline)] hover:border-[#f59e0b]"
              >
                {save.settings.audioEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>
              <button
                type="button"
                aria-label="Cycle Camera"
                onClick={() => engineRef.current?.cycleCamera()}
                className="h-10 px-3 flex items-center gap-1.5 rounded-xl bg-[#140e0a]/88 border border-[var(--border-hairline)] text-xs font-medium hover:border-[#f59e0b]"
              >
                <Camera className="w-4 h-4" />
                <span>{save.settings.cameraMode}</span>
              </button>
              <button
                type="button"
                aria-label="Controls Guide"
                onClick={() => openPanel('GUIDE')}
                className="w-10 h-10 flex items-center justify-center rounded-xl bg-[#140e0a]/88 border border-[var(--border-hairline)] hover:border-[#f59e0b]"
              >
                <HelpCircle className="w-4 h-4" />
              </button>
              <button
                type="button"
                aria-label="Hide HUD"
                onClick={() => setHudHidden(true)}
                className="w-10 h-10 flex items-center justify-center rounded-xl bg-[#140e0a]/88 border border-[var(--border-hairline)] hover:border-[#f59e0b]"
              >
                <EyeOff className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Touch Controls on mobile or when enabled */}
          {save.settings.touchControls && hud.screen === 'PLAYING' && (
            <TouchControls
              large={save.settings.accessibility.largeTouchTargets}
              onInput={(partial) => engineRef.current?.setTouchInput(partial)}
              onHorn={() => engineRef.current?.honk()}
            />
          )}
        </>
      )}

      {/* Restore HUD button when in Cinema/Clean mode */}
      {hud.screen === 'PLAYING' && hudHidden && (
        <button
          type="button"
          onClick={() => setHudHidden(false)}
          aria-label="Show HUD"
          className="fixed bottom-4 right-4 z-20 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#140e0a]/85 border border-[var(--border-hairline)] text-xs font-medium"
        >
          <Eye className="w-4 h-4" /> Show HUD
        </button>
      )}

      {/* PAUSE OVERLAY (only when no modal panel is open) */}
      {hud.screen === 'PAUSED' && !panel && (
        <div
          className="fixed inset-0 z-30 flex items-center justify-center bg-black/62 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Game Paused"
        >
          <div className="w-full max-w-xs rounded-2xl bg-[#160f0b] border border-[var(--border-hairline)] p-6 text-center space-y-3 shadow-2xl">
            <h2 className="font-display text-3xl font-extrabold">Paused</h2>
            <p className="text-xs text-[#f7f2e8]/68 font-mono-num">
              {hud.districtName} · {formatNaira(hud.dailyEarnings)} today
            </p>
            <button
              type="button"
              onClick={() => engineRef.current?.setScreen('PLAYING')}
              className="w-full py-3 rounded-xl bg-[#f59e0b] text-[#120d0a] font-semibold text-sm hover:bg-[#fbbf24]"
            >
              Resume Driving
            </button>
            <button
              type="button"
              onClick={() => openPanel('LIFE')}
              className="w-full py-2.5 rounded-xl bg-[#201610] border border-[var(--border-hairline)] text-sm font-medium hover:bg-[#2a1d15]"
            >
              Life &amp; Hustle (Day {hud.dayNumber})
            </button>
            <button
              type="button"
              onClick={() => openPanel('GARAGE')}
              className="w-full py-2.5 rounded-xl bg-[#201610] border border-[var(--border-hairline)] text-sm font-medium hover:bg-[#2a1d15]"
            >
              Garage &amp; Fleet
            </button>
            <button
              type="button"
              onClick={() => openPanel('SHOP')}
              className="w-full py-2.5 rounded-xl bg-[#201610] border border-[var(--border-hairline)] text-sm font-medium hover:bg-[#2a1d15]"
            >
              Paint Shop
            </button>
            <button
              type="button"
              onClick={() => openPanel('SETTINGS')}
              className="w-full py-2.5 rounded-xl bg-[#201610] border border-[var(--border-hairline)] text-sm font-medium hover:bg-[#2a1d15]"
            >
              Settings &amp; Accessibility
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.setScreen('TITLE')}
              className="w-full py-2 text-xs text-[#f7f2e8]/65 hover:text-[#f7f2e8]"
            >
              Back to Title
            </button>
          </div>
        </div>
      )}

      {/* Modal Panels */}
      {panel === 'LIFE' && (
        <LifePanel
          save={save}
          onClose={closePanel}
          onMutate={mutateSave}
          onTriggerScenario={() => engineRef.current?.triggerRandomScenario()}
          onNewMorning={() => engineRef.current?.startNewMorning()}
        />
      )}

      <GamePanels
        panel={panel}
        save={save}
        onClose={closePanel}
        onMutate={mutateSave}
        onResetCareer={handleResetCareer}
      />

      {/* Random Kano Street Decision Scenario Modal */}
      {hud.pendingScenario && (
        <ScenarioModal
          scenario={hud.pendingScenario}
          save={save}
          onChoose={(choice) => engineRef.current?.resolveScenarioChoice(choice)}
        />
      )}
    </div>
  );
}
