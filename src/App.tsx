/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeftRight,
  Camera,
  Coffee,
  Crown,
  Eye,
  EyeOff,
  Fuel,
  Gamepad2,
  HelpCircle,
  ListMusic,
  Lock,
  MapPin,
  Navigation,
  Palette,
  Pause,
  Play,
  Radio,
  RotateCcw,
  Settings,
  ShieldAlert,
  ShoppingBag,
  SkipBack,
  SkipForward,
  Snowflake,
  Thermometer,
  Trophy,
  Unlock,
  User,
  Users,
  Volume2,
  VolumeX,
  Wrench,
  X,
} from 'lucide-react';
import { DriverProfileModal } from './components/DriverProfileModal';
import type { LeaderboardDisplayRow } from './components/GamePanels';
import { Minimap } from './components/Minimap';
import { TouchControls } from './components/TouchControls';
import { trackAdClick, trackEvent } from './game/analytics';
import { formatNaira, KANO_ROUTES, xpRequiredForLevel } from './game/data';
import { resolveActiveCampaign, type RuffNeckHubSectionId } from './game/ruffneckCatalog';
import { claimNaijaChallenge } from './game/economy';
import { KanoRunEngine } from './game/engine';
import {
  fetchGlobalStats,
  fetchTribeTopLeaderboard,
  incrementGlobalRuns,
  loadCloudCareerSave,
  registerPlayerOnce,
  signInWithGooglePlayer,
  signOutPlayer,
  submitCloudLeaderboardScore,
  subscribeAuth,
  syncCloudCareerSave,
  testConnection,
} from './game/firebase';
import { getTranslations } from './game/i18n';
import { DRIVE_SNACKS, KANO_RADIO_STATIONS } from './game/lifeData';
import {
  backupAndResetCareerSave,
  getLocalPlayerCount,
  loadCareerSave,
  loadLocalLeaderboard,
  recordLocalLeaderboardEntry,
  registerLocalPlayerIncrement,
  saveCareer,
} from './game/storage';
import {
  ActivePanel,
  CareerSave,
  DriverAvatarId,
  GameEngineHandle,
  GameModeId,
  HudSnapshot,
  NaijaCulture,
  RoadTrafficMode,
} from './game/types';

// Tier 3 on-demand lazy chunks: keeps initial mobile startup fast
const GamePanels = lazy(() =>
  import('./components/GamePanels').then((m) => ({ default: m.GamePanels })),
);
const LifePanel = lazy(() =>
  import('./components/LifePanel').then((m) => ({ default: m.LifePanel })),
);
const RuffNeckAdCard = lazy(() =>
  import('./components/RuffNeckHubModal').then((m) => ({ default: m.RuffNeckAdCard })),
);
const RuffNeckBusinessHubModal = lazy(() =>
  import('./components/RuffNeckHubModal').then((m) => ({ default: m.RuffNeckBusinessHubModal })),
);
const ScenarioModal = lazy(() =>
  import('./components/ScenarioModal').then((m) => ({ default: m.ScenarioModal })),
);
const DiagnosticsModal = lazy(() =>
  import('./components/DiagnosticsModal').then((m) => ({ default: m.DiagnosticsModal })),
);
const GameOverModal = lazy(() =>
  import('./components/GameOverModal').then((m) => ({ default: m.GameOverModal })),
);

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngineHandle | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [radioPickerOpen, setRadioPickerOpen] = useState(false);
  const [snackMenuOpen, setSnackMenuOpen] = useState(false);

  const [save, setSave] = useState<CareerSave>(() => loadCareerSave());
  const t = getTranslations(save.settings.language);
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
    activeRouteId: 'free-drive',
    routeLabel: 'Free Drive Kano',
    clockLabel: '08:10',
    sunPhase: 'Day',
    isDrifting: false,
    onDirt: false,
    fps: 60,
    activeJob: null,
    onboardJobs: [],
    passengerCapacity: 5,
    availablePickups: 28,
    distanceToTarget: 0,
    targetBearingRad: 0,
    navHint: '',
    trafficSignal: null,
    nearStation: null,
    playerX: 0,
    playerZ: 18,
    playerHeading: 0,
    worldRadius: 420,
    minimapEntities: [],
    ticketCount: 0,
    activeTickets: [],
    arrestState: null,
    lastTripSummary: null,
    notification: null,
    energy: save.energy,
    mood: save.mood,
    dayNumber: save.dayNumber,
    surgeMultiplier: 1.4,
    fuelPricePerPct: save.fuelPricePerPct,
    pendingScenario: null,
    activeMission: null,
    radio: {
      enabled: true,
      stationIndex: 0,
      stationName: KANO_RADIO_STATIONS[0].name,
      frequency: KANO_RADIO_STATIONS[0].frequency,
      tagline: KANO_RADIO_STATIONS[0].tagline,
      ticker: '',
      accentHex: KANO_RADIO_STATIONS[0].accentHex,
      customTrackName: null,
      customTrackCount: 0,
    },
    streetChatter: null,
    inMarketNoise: false,
    activeModeId: 'CAREER',
    rendererMode: 'WEBGL',
    modeTimeRemaining: null,
    runScorePoints: 0,
    runEarnings: 0,
    runTrips: 0,
    runCombo: 0,
    potholesHit: 0,
    gameOver: null,
  });

  const [panel, setPanel] = useState<ActivePanel>(null);
  const [hudHidden, setHudHidden] = useState(false);
  const [paxExpanded, setPaxExpanded] = useState(false);
  const [loadPct, setLoadPct] = useState(0);
  const [assetsReady, setAssetsReady] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileModalEdit, setProfileModalEdit] = useState(false);
  const [activeAdId, setActiveAdId] = useState<string | null>(null);
  const [ruffneckHubSection, setRuffneckHubSection] = useState<RuffNeckHubSectionId | null>(null);
  const pendingLaunchRef = useRef<null | (() => void)>(null);
  const [cloudUser, setCloudUser] = useState<{ uid: string; displayName: string; emailVerified: boolean } | null>(null);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [localPlayerCount, setLocalPlayerCount] = useState<number>(() => getLocalPlayerCount());
  const [globalPlayerCount, setGlobalPlayerCount] = useState<number>(0);
  const [localBoard, setLocalBoard] = useState<LeaderboardDisplayRow[]>(() =>
    loadLocalLeaderboard().map((e) => ({ ...e })),
  );
  const [cloudBoard, setCloudBoard] = useState<LeaderboardDisplayRow[]>([]);
  const cloudSyncTimerRef = useRef<number | null>(null);

  const [settingsSeen, setSettingsSeen] = useState<boolean>(() => {
    try {
      return localStorage.getItem('kano-run-settings-seen') === '1';
    } catch {
      return false;
    }
  });

  const totalPlayers = Math.max(localPlayerCount, globalPlayerCount);
  const combinedLeaderboard = [...cloudBoard, ...localBoard];
  const hasSavedGame = Boolean(save.resumeSnapshot || save.tripsCompleted > 0 || save.totalEarnings > 0);

  const refreshLeaderboards = useCallback(async () => {
    try {
      const [stats, hausa, yoruba, igbo, overall] = await Promise.all([
        fetchGlobalStats(),
        fetchTribeTopLeaderboard('Hausa'),
        fetchTribeTopLeaderboard('Yoruba'),
        fetchTribeTopLeaderboard('Igbo'),
        fetchTribeTopLeaderboard(),
      ]);
      if (stats) setGlobalPlayerCount(stats.totalPlayers);
      const map = new Map<string, LeaderboardDisplayRow>();
      for (const row of [...overall, ...hausa, ...yoruba, ...igbo]) {
        map.set(row.uid, {
          id: row.uid,
          playerName: row.playerName,
          playerLocation: row.playerLocation,
          tribe: row.tribe,
          bestScore: row.bestScore,
          totalEarnings: row.totalEarnings,
          tripsCompleted: row.tripsCompleted,
          rating: row.rating,
          achievementsCount: row.achievementsCount,
        });
      }
      setCloudBoard(Array.from(map.values()));
    } catch {
      // Offline / unconfigured fallback keeps local leaderboard active
    }
  }, []);

  // Boot Firebase connection check, auth listener, and one-time leaderboard read
  useEffect(() => {
    let cancelled = false;
    const bootCloud = () => {
      void testConnection().then((online) => {
        if (!cancelled && online) void refreshLeaderboards();
      });
    };
    bootCloud();
    window.addEventListener('online', bootCloud);
    const unsub = subscribeAuth((user) => {
      if (user) {
        setCloudUser({
          uid: user.uid,
          displayName: user.displayName || 'Driver',
          emailVerified: user.emailVerified,
        });
        if (user.emailVerified) {
          void (async () => {
            try {
              const registered = await registerPlayerOnce(user.uid);
              if (registered) {
                const stats = await fetchGlobalStats();
                if (stats) setGlobalPlayerCount(stats.totalPlayers);
              }
              const cloud = await loadCloudCareerSave();
              if (cloud) {
                setSave((prev) => {
                  const merged: CareerSave = {
                    ...prev,
                    playerName: prev.playerName || cloud.playerName || user.displayName || '',
                    playerLocation: prev.playerLocation || cloud.playerLocation || '',
                    profileSetupDone:
                      prev.profileSetupDone ||
                      Boolean((prev.playerName || cloud.playerName) && (prev.playerLocation || cloud.playerLocation)),
                    cash: Math.max(prev.cash, cloud.cash ?? 0),
                    scorePoints: Math.max(prev.scorePoints, cloud.scorePoints ?? 0),
                    bestRunScore: Math.max(prev.bestRunScore, cloud.bestRunScore ?? 0),
                    totalEarnings: Math.max(prev.totalEarnings, cloud.totalEarnings ?? 0),
                    tripsCompleted: Math.max(prev.tripsCompleted, cloud.tripsCompleted ?? 0),
                    level: Math.max(prev.level, cloud.level ?? 1),
                    dayNumber: Math.max(prev.dayNumber, cloud.dayNumber ?? 1),
                    claimedAchievements: Array.from(
                      new Set([...(prev.claimedAchievements || []), ...(cloud.claimedAchievements || [])]),
                    ),
                    completedNaijaChallenges: Array.from(
                      new Set([...(prev.completedNaijaChallenges || []), ...(cloud.completedNaijaChallenges || [])]),
                    ),
                    claimedChallenges: Array.from(
                      new Set([...(prev.claimedChallenges || []), ...(cloud.claimedChallenges || [])]),
                    ),
                    resumeSnapshot: prev.resumeSnapshot || cloud.resumeSnapshot || null,
                  };
                  saveCareer(merged);
                  engineRef.current?.syncSave(merged);
                  return merged;
                });
              }
              void refreshLeaderboards();
            } catch {
              // Keep local session alive cleanly on transient network issues
            }
          })();
        }
      } else {
        setCloudUser(null);
      }
    });
    return () => {
      cancelled = true;
      window.removeEventListener('online', bootCloud);
      unsub();
      if (cloudSyncTimerRef.current) window.clearTimeout(cloudSyncTimerRef.current);
    };
  }, [refreshLeaderboards]);

  const scheduleCloudSync = useCallback(
    (next: CareerSave) => {
      if (next.playerName) {
        const updatedLocal = recordLocalLeaderboardEntry(next);
        setLocalBoard(updatedLocal.map((e) => ({ ...e })));
      }
      if (!cloudUser?.emailVerified) return;
      if (cloudSyncTimerRef.current) window.clearTimeout(cloudSyncTimerRef.current);
      cloudSyncTimerRef.current = window.setTimeout(() => {
        void Promise.all([syncCloudCareerSave(next), submitCloudLeaderboardScore(next)])
          .then(() => refreshLeaderboards())
          .catch(() => {
            // Silently preserve local save on network failure
          });
      }, 2200);
    },
    [cloudUser, refreshLeaderboards],
  );

  const mutateSave = useCallback(
    (mutator: (prev: CareerSave) => CareerSave) => {
      setSave((prev) => {
        const next = mutator(prev);
        saveCareer(next);
        engineRef.current?.syncSave(next);
        if (
          next.tripsCompleted !== prev.tripsCompleted ||
          next.scorePoints !== prev.scorePoints ||
          next.bestRunScore !== prev.bestRunScore ||
          next.claimedAchievements.length !== prev.claimedAchievements.length ||
          next.completedNaijaChallenges.length !== prev.completedNaijaChallenges.length ||
          next.activeNaijaCulture !== prev.activeNaijaCulture ||
          next.playerName !== prev.playerName ||
          next.playerLocation !== prev.playerLocation
        ) {
          scheduleCloudSync(next);
        }
        return next;
      });
    },
    [scheduleCloudSync],
  );

  const handleSignInGoogle = useCallback(async () => {
    setCloudBusy(true);
    try {
      const user = await signInWithGooglePlayer();
      if (user && user.emailVerified) {
        await registerPlayerOnce(user.uid);
        await syncCloudCareerSave(save);
        await submitCloudLeaderboardScore(save);
        await refreshLeaderboards();
      }
    } catch {
      // User closed popup or browser blocked popup
    } finally {
      setCloudBusy(false);
    }
  }, [refreshLeaderboards, save]);

  const handleSignOutGoogle = useCallback(async () => {
    try {
      await signOutPlayer();
    } catch {
      // Ignore sign-out errors
    }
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
      ROUTES: 'Select Route | Kano Run',
      MODES: 'Game Modes | Kano Run',
      LIFE: 'Life Mode | Kano Run',
      GARAGE: 'Garage & Fleet | Kano Run',
      CHALLENGES: 'Rewards & Leaderboard | Kano Run',
      SHOP: 'Paint Shop & Packs | Kano Run',
      SETTINGS: 'Settings & Accessibility | Kano Run',
      DIAGNOSTICS: 'Diagnostics | Kano Run',
      GUIDE: 'Driver Guide | Kano Run',
    };
    document.title = panel ? panelTitles[panel] : baseTitle;
    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical && typeof window !== 'undefined') {
      canonical.setAttribute('href', `${window.location.origin}${window.location.pathname}`);
    }
  }, [panel]);

  // Mount Three.js WebGL 3D engine once (no 2D fallback)
  useEffect(() => {
    const el = mountRef.current;
    if (!el) return;
    const callbacks = {
      onHudUpdate: (snap: HudSnapshot) => setHud(snap),
      onSaveMutate: (mutator: (prev: CareerSave) => CareerSave) => mutateSave(mutator),
      onLoadProgress: (pct: number, ready: boolean) => {
        setLoadPct(pct);
        if (ready) setAssetsReady(true);
      },
      onAdTap: (adId: string) => {
        engineRef.current?.setScreen('PAUSED');
        setActiveAdId(adId);
      },
    };
    let engine: KanoRunEngine | null = null;
    try {
      engine = new KanoRunEngine(el, save, callbacks);
      engineRef.current = engine;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'WebGL initialization failed on this device.';
      setWebglError(msg);
    }
    return () => {
      engine?.dispose();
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

  const wasPlayingRef = useRef(false);

  const ensureProfileThenRun = (action: () => void) => {
    if (!save.profileSetupDone || !save.playerName.trim() || !save.playerLocation.trim()) {
      pendingLaunchRef.current = action;
      setProfileModalEdit(false);
      setProfileModalOpen(true);
      return;
    }
    action();
  };

  const handleProfileSaved = (profile: {
    name: string;
    location: string;
    tribe: NaijaCulture;
    avatar: DriverAvatarId;
  }) => {
    const count = registerLocalPlayerIncrement(profile.name, profile.location);
    setLocalPlayerCount(count);
    mutateSave((prev) => ({
      ...prev,
      playerName: profile.name,
      playerLocation: profile.location,
      activeNaijaCulture: profile.tribe,
      playerAvatar: profile.avatar,
      profileSetupDone: true,
    }));
    setProfileModalOpen(false);
    const pending = pendingLaunchRef.current;
    pendingLaunchRef.current = null;
    if (pending) {
      pending();
    }
  };

  const startGame = () => {
    ensureProfileThenRun(() => {
      setPanel(null);
      wasPlayingRef.current = false;
      trackEvent('session_start', { level: save.level, day: save.dayNumber });
      if (cloudUser?.emailVerified) void incrementGlobalRuns().catch(() => {});
      engineRef.current?.setScreen('PLAYING');
    });
  };

  const handleResumeSaved = () => {
    ensureProfileThenRun(() => {
      setPanel(null);
      wasPlayingRef.current = false;
      trackEvent('session_resume', { level: save.level, day: save.dayNumber });
      engineRef.current?.resumeSavedGame();
    });
  };

  const handleStartRoute = (routeId: string) => {
    ensureProfileThenRun(() => {
      setPanel(null);
      wasPlayingRef.current = false;
      engineRef.current?.startRoute(routeId);
    });
  };

  const handleStartMode = (modeId: GameModeId) => {
    ensureProfileThenRun(() => {
      setPanel(null);
      wasPlayingRef.current = false;
      trackEvent('mode_start', { modeId });
      if (cloudUser?.emailVerified) void incrementGlobalRuns().catch(() => {});
      engineRef.current?.startMode(modeId);
    });
  };

  const openPanel = (next: ActivePanel) => {
    wasPlayingRef.current = hud.screen === 'PLAYING';
    setPanel(next);
    if (next === 'SETTINGS' && !settingsSeen) {
      setSettingsSeen(true);
      try {
        localStorage.setItem('kano-run-settings-seen', '1');
      } catch {
        // ignore storage errors
      }
    }
    if (next) trackEvent('panel_opened', { panel: next });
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
    const fresh = backupAndResetCareerSave();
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

      {/* WebGL Hardware Acceleration Notice (No 2D fallback) */}
      {webglError && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#120d0a] p-6 text-center">
          <div className="max-w-sm rounded-2xl hud-card-gold p-6 space-y-3">
            <h2 className="font-display text-2xl font-extrabold text-[#f59e0b]">3D Graphics Required</h2>
            <p className="text-xs text-[#f7f2e8]/80 leading-relaxed">
              Kano Run requires WebGL 3D hardware acceleration. Please enable WebGL / hardware acceleration in your browser or update Android System WebView, then reload.
            </p>
            <p className="text-[10px] font-mono-num text-[#f7f2e8]/55">{webglError}</p>
          </div>
        </div>
      )}

      {/* TITLE SCREEN OVERLAY — clean, high-contrast, unobstructed 3D showcase */}
      {hud.screen === 'TITLE' && !panel && (
        <div
          className="fixed inset-0 z-20 flex flex-col justify-between pointer-events-none"
          style={{
            paddingTop: 'max(0.75rem, env(safe-area-inset-top))',
            paddingBottom: 'max(0.9rem, env(safe-area-inset-bottom))',
            paddingLeft: 'max(0.9rem, env(safe-area-inset-left))',
            paddingRight: 'max(0.9rem, env(safe-area-inset-right))',
          }}
        >
          {/* Strong editorial scrims keep typography razor-sharp while leaving the live Keke bright in the middle */}
          <div className="fixed inset-x-0 top-0 h-24 bg-gradient-to-b from-[#0b0704]/90 via-[#0b0704]/50 to-transparent pointer-events-none -z-10" />
          <div className="fixed inset-x-0 bottom-0 h-[56vh] max-h-[430px] bg-gradient-to-t from-[#0b0704]/96 via-[#0b0704]/78 to-transparent pointer-events-none -z-10" />

          {/* Clean single-row Top Header — zero overflow or clipping on narrow phones */}
          <header className="flex items-center justify-between gap-2 pointer-events-auto sm:px-4 sm:pt-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#fffdf8] drop-shadow whitespace-nowrap">
                Kano Run
              </span>
              <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-medium text-[#fde68a]/90 whitespace-nowrap">
                <span className="w-1.5 h-1.5 rounded-full bg-[#10b981]" aria-hidden="true" />
                Kano 3D
              </span>
            </div>

            {/* Desktop full nav links */}
            <nav className="hidden md:flex items-center gap-5 text-sm font-medium text-[#f7f2e8]/90">
              <button type="button" onClick={() => openPanel('MODES')} className="hover:text-[#f59e0b] transition-colors whitespace-nowrap">
                {t.gameModes}
              </button>
              <button type="button" onClick={() => openPanel('ROUTES')} className="hover:text-[#f59e0b] transition-colors whitespace-nowrap">
                {t.routes}
              </button>
              <button type="button" onClick={() => openPanel('GARAGE')} className="hover:text-[#f59e0b] transition-colors whitespace-nowrap">
                {t.garage}
              </button>
              <button type="button" onClick={() => openPanel('LIFE')} className="hover:text-[#f59e0b] transition-colors whitespace-nowrap text-[#f9a8d4]">
                My Life
              </button>
              <button type="button" onClick={() => openPanel('CHALLENGES')} className="hover:text-[#f59e0b] transition-colors whitespace-nowrap">
                Missions
              </button>
            </nav>

            {/* Right compact controls — always fits comfortably inside mobile width */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => {
                  pendingLaunchRef.current = null;
                  setProfileModalEdit(true);
                  setProfileModalOpen(true);
                }}
                className="h-9 px-2.5 rounded-lg bg-[#140e0a]/90 border border-[#f59e0b]/45 text-[11px] font-semibold text-[#fdf8ef] inline-flex items-center gap-1.5 hover:border-[#f59e0b] transition-colors max-w-[140px]"
              >
                <User className="w-3.5 h-3.5 text-[#f59e0b] shrink-0" />
                <span className="truncate">{save.playerName || 'Driver'}</span>
              </button>
              <button
                type="button"
                aria-label={t.settings}
                onClick={() => openPanel('SETTINGS')}
                className="relative h-9 w-9 inline-flex items-center justify-center rounded-lg bg-[#140e0a]/90 border border-[#f59e0b]/55 text-[#fde68a] hover:bg-[#f59e0b] hover:text-[#120d0a] transition-colors shrink-0"
              >
                <Settings className="w-4 h-4" />
                {!settingsSeen && (
                  <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#f59e0b]" aria-hidden="true" />
                )}
              </button>
            </div>
          </header>

          {/* Compact Bottom Hero Launch Dock — leaves the entire center 3D Keke showcase clear */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-3 md:gap-6 pointer-events-auto sm:px-4">
            <div className="max-w-lg">
              <div className="inline-flex items-center gap-1.5 text-[10px] sm:text-xs font-semibold tracking-wider uppercase text-[#fde68a] mb-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[#10b981] animate-pulse" aria-hidden="true" />
                <span>Kofar Nassarawa · Kurmi · Sabon Gari</span>
              </div>
              <h1 className="font-display text-[1.95rem] sm:text-5xl font-extrabold leading-[1.02] text-[#fffdf8] drop-shadow-[0_3px_14px_rgba(0,0,0,0.85)]">
                {t.tagline}
              </h1>
              <p className="hidden sm:block text-sm text-[#f7f2e8]/85 mt-2 max-w-md drop-shadow">
                {t.subtitle}
              </p>
            </div>

            <div className="flex flex-col gap-2 w-full md:w-[390px] shrink-0">
              {/* Primary CTA row */}
              <div className="flex items-stretch gap-2">
                {hasSavedGame && (
                  <button
                    type="button"
                    disabled={!assetsReady}
                    onClick={handleResumeSaved}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl bg-[#10b981] text-[#09150f] font-extrabold text-sm hover:bg-[#34d399] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 shadow-lg"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    Resume
                  </button>
                )}
                <button
                  type="button"
                  disabled={!assetsReady}
                  onClick={startGame}
                  className="btn-cta flex-1 inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl font-display text-lg sm:text-xl font-extrabold tracking-wide disabled:opacity-80 whitespace-nowrap shadow-xl"
                >
                  <Play className="w-5 h-5 fill-current" />
                  {assetsReady ? t.startDriving : `${t.loadingCity} ${loadPct}%`}
                </button>
              </div>

              {!assetsReady && (
                <div className="w-full h-1 rounded-full bg-[#f7f2e8]/20 overflow-hidden">
                  <div
                    className="h-full bg-[#f59e0b] transition-all duration-150"
                    style={{ width: `${loadPct}%` }}
                  />
                </div>
              )}

              {/* Single clean 3-item quick-play row */}
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  disabled={!assetsReady}
                  onClick={() => handleStartMode('MARKET_ROAD_CHALLENGE')}
                  className="h-9 rounded-lg bg-[#1c120d]/92 border border-[#f97316]/55 text-[11px] font-bold text-[#fed7aa] hover:bg-[#ea580c] hover:text-[#120d0a] transition-colors disabled:opacity-50 truncate px-1.5"
                >
                  Market Run
                </button>
                <button
                  type="button"
                  disabled={!assetsReady}
                  onClick={() => handleStartMode('KEKE_RACE')}
                  className="h-9 rounded-lg bg-[#1c120d]/92 border border-[#a855f7]/55 text-[11px] font-bold text-[#e9d5ff] hover:bg-[#a855f7] hover:text-[#120d0a] transition-colors disabled:opacity-50 truncate px-1.5"
                >
                  Keke Race
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next: RoadTrafficMode = (save.settings.roadTrafficMode || 'TWO_WAY') === 'TWO_WAY' ? 'ONE_WAY' : 'TWO_WAY';
                    engineRef.current?.setRoadTrafficMode(next);
                    mutateSave((prev) => ({ ...prev, settings: { ...prev.settings, roadTrafficMode: next } }));
                  }}
                  className="h-9 rounded-lg bg-[#1c120d]/92 border border-[#f59e0b]/45 text-[11px] font-bold text-[#fde68a] hover:bg-[#f59e0b] hover:text-[#120d0a] transition-colors inline-flex items-center justify-center gap-1 truncate px-1.5"
                >
                  <ArrowLeftRight className="w-3 h-3 shrink-0" />
                  <span>{(save.settings.roadTrafficMode || 'TWO_WAY') === 'ONE_WAY' ? '1-Way' : '2-Way'}</span>
                </button>
              </div>

              {/* Clean 5-column secondary hub row */}
              <div className="grid grid-cols-5 gap-1.5">
                <button
                  type="button"
                  disabled={!assetsReady}
                  onClick={() => openPanel('MODES')}
                  className="h-11 sm:h-10 rounded-lg bg-[#140e0a]/88 border border-[#f7f2e8]/18 text-[10px] font-semibold text-[#f7f2e8]/92 hover:border-[#f59e0b] transition-colors flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 disabled:opacity-50 px-1"
                >
                  <Gamepad2 className="w-3.5 h-3.5 text-[#f59e0b] shrink-0" />
                  <span>Modes</span>
                </button>
                <button
                  type="button"
                  disabled={!assetsReady}
                  onClick={() => openPanel('ROUTES')}
                  className="h-11 sm:h-10 rounded-lg bg-[#140e0a]/88 border border-[#f7f2e8]/18 text-[10px] font-semibold text-[#f7f2e8]/92 hover:border-[#f59e0b] transition-colors flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 disabled:opacity-50 px-1"
                >
                  <MapPin className="w-3.5 h-3.5 text-[#f59e0b] shrink-0" />
                  <span>Routes</span>
                </button>
                <button
                  type="button"
                  onClick={() => openPanel('GARAGE')}
                  className="h-11 sm:h-10 rounded-lg bg-[#140e0a]/88 border border-[#f7f2e8]/18 text-[10px] font-semibold text-[#f7f2e8]/92 hover:border-[#f59e0b] transition-colors flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 px-1"
                >
                  <Wrench className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />
                  <span>Garage</span>
                </button>
                <button
                  type="button"
                  onClick={() => openPanel('LIFE')}
                  className="h-11 sm:h-10 rounded-lg bg-[#140e0a]/88 border border-[#f7f2e8]/18 text-[10px] font-semibold text-[#f7f2e8]/92 hover:border-[#f472b6] transition-colors flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 px-1"
                >
                  <Coffee className="w-3.5 h-3.5 text-[#f9a8d4] shrink-0" />
                  <span>Life</span>
                </button>
                <button
                  type="button"
                  onClick={() => openPanel('CHALLENGES')}
                  className="h-11 sm:h-10 rounded-lg bg-[#140e0a]/88 border border-[#f7f2e8]/18 text-[10px] font-semibold text-[#f7f2e8]/92 hover:border-[#f59e0b] transition-colors flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 px-1"
                >
                  <Crown className="w-3.5 h-3.5 text-[#10b981] shrink-0" />
                  <span>Boards</span>
                </button>
              </div>

              {/* Quiet single footer line */}
              <div className="flex items-center justify-between gap-2 text-[10px] text-[#f7f2e8]/75 font-mono-num px-0.5">
                <button
                  type="button"
                  onClick={() => {
                    pendingLaunchRef.current = null;
                    setProfileModalEdit(true);
                    setProfileModalOpen(true);
                  }}
                  title="Global cloud counter tracks Google-signed-in drivers — tap to sign in or edit profile"
                  className="truncate hover:text-[#fde68a] transition-colors text-left"
                >
                  {totalPlayers.toLocaleString()} {totalPlayers === 1 ? 'Driver' : 'Drivers'} · D{save.dayNumber} · {formatNaira(save.cash)}
                </button>
                <button
                  type="button"
                  onClick={() => setRuffneckHubSection('all')}
                  className="text-[#fde68a]/85 hover:text-[#f59e0b] shrink-0 font-semibold"
                >
                  RuffNeck Hub ↗
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* IN-GAME HUD */}
      {(hud.screen === 'PLAYING' || hud.screen === 'PAUSED') && !hudHidden && (
        <>
          {/* Top HUD Container: dedicated slim ticker row + non-overlapping Stats | Compass | Minimap row */}
          <div
            className="fixed left-0 right-0 top-0 z-20 flex flex-col gap-1 pointer-events-none"
            style={{
              paddingTop: 'max(0.4rem, env(safe-area-inset-top))',
              paddingLeft: 'max(0.5rem, env(safe-area-inset-left))',
              paddingRight: 'max(0.5rem, env(safe-area-inset-right))',
            }}
          >
            {/* Dedicated Slim Top Objective & Live Event Strip (GTA-style instant clarity!) */}
            {hud.screen === 'PLAYING' && (
              <div className="w-full flex justify-center pointer-events-none">
                {hud.boardingEvent ? (
                  <div
                    key={hud.boardingEvent.id}
                    className="max-w-full sm:max-w-[540px] px-3.5 py-1 rounded-lg bg-[#090d16]/96 border-2 text-center shadow-lg truncate"
                    style={{
                      borderColor: hud.boardingEvent.kind === 'ENTERING' ? '#f59e0b' : '#10b981',
                    }}
                  >
                    <span
                      className="text-[10px] font-black uppercase mr-1.5"
                      style={{
                        color: hud.boardingEvent.kind === 'ENTERING' ? '#fbbf24' : '#34d399',
                      }}
                    >
                      {hud.boardingEvent.kind === 'ENTERING' ? 'BOARDED' : 'DROPPED OFF'}
                    </span>
                    <span className="text-[10px] font-semibold text-white">
                      {hud.boardingEvent.passengerName} → {hud.boardingEvent.destinationName}
                      {hud.boardingEvent.amount ? ` · +${formatNaira(hud.boardingEvent.amount)}` : ''}
                    </span>
                  </div>
                ) : hud.notification ? (
                  <div
                    key={hud.notification.id}
                    className="max-w-full sm:max-w-[540px] px-3 py-1 rounded-lg bg-[#090d16]/96 border border-[#fbbf24] text-center shadow-lg truncate"
                  >
                    <span className="text-[11px] font-extrabold text-[#fde047] mr-1.5">
                      {hud.notification.title}
                    </span>
                    <span className="text-[10px] font-medium text-white">
                      {hud.notification.detail}
                    </span>
                  </div>
                ) : hud.lastTripSummary ? (
                  <div className="max-w-full sm:max-w-[540px] px-3.5 py-1 rounded-lg bg-[#090d16]/96 border border-[#34d399] text-center shadow-lg truncate">
                    <span className="font-mono-num text-[11px] font-extrabold text-[#34d399] mr-1.5">
                      +{formatNaira(hud.lastTripSummary.fare + hud.lastTripSummary.tip)}
                    </span>
                    <span className="text-[10px] font-semibold text-white">
                      Trip done! ({hud.lastTripSummary.rating.toFixed(1)}★) · Pick up next waving passenger
                    </span>
                  </div>
                ) : hud.engineOverheated ? (
                  <div className="max-w-full sm:max-w-[540px] px-3.5 py-1 rounded-lg bg-[#450a0a]/96 border-2 border-[#ef4444] text-center shadow-lg truncate">
                    <span className="text-[10px] font-black uppercase text-[#fca5a5] mr-1.5">ENGINE HOT</span>
                    <span className="text-[10px] font-semibold text-white">
                      Pull over to the curb &amp; tap Rest/Cool
                    </span>
                  </div>
                ) : hud.fuel < 20 ? (
                  <div className="max-w-full sm:max-w-[540px] px-3.5 py-1 rounded-lg bg-[#451a03]/96 border-2 border-[#f97316] text-center shadow-lg truncate">
                    <span className="text-[10px] font-black uppercase text-[#fdba74] mr-1.5">LOW FUEL</span>
                    <span className="text-[10px] font-semibold text-white">
                      Head to the nearest fuel station to refill
                    </span>
                  </div>
                ) : hud.activeJob ? (
                  <div className="max-w-full sm:max-w-[540px] px-3.5 py-1 rounded-lg bg-[#052e16]/95 border-2 border-[#10b981] text-center shadow-lg truncate">
                    <span className="text-[10px] font-black uppercase text-[#6ee7b7] mr-1.5">DROP OFF</span>
                    <span className="text-[10px] font-bold text-white">
                      {hud.activeJob.destinationName}
                      {hud.distanceToTarget > 0 ? ` · ${hud.distanceToTarget}m` : ''}
                      <span className="text-[#a7f3d0] font-medium"> — slow down inside green ring</span>
                    </span>
                  </div>
                ) : hud.activeModeId === 'KEKE_RACE' ? (
                  <div className="max-w-full sm:max-w-[540px] px-3.5 py-1 rounded-lg bg-[#2e1065]/95 border-2 border-[#c084fc] text-center shadow-lg truncate">
                    <span className="text-[10px] font-black uppercase text-[#fde047] mr-1.5">
                      POS #{hud.racePosition ?? 4}
                    </span>
                    <span className="text-[10px] font-semibold text-white">
                      Drive through Gate #{(hud.raceCheckpointsHit ?? 0) + 1} · {hud.nextRaceGateDist ?? 0}m ahead
                    </span>
                  </div>
                ) : hud.activeModeId === 'MARKET_ROAD_CHALLENGE' ? (
                  <div className="max-w-full sm:max-w-[560px] px-3.5 py-1 rounded-lg bg-[#431407]/95 border-2 border-[#fb923c] text-center shadow-lg truncate">
                    <span className="text-[10px] font-black uppercase text-[#fde047] mr-1.5">MARKET RUN</span>
                    <span className="text-[10px] font-semibold text-white">
                      Pick up market fares · Dodge potholes · Max 5 pax at KAROTA
                    </span>
                  </div>
                ) : (
                  <div className="max-w-full sm:max-w-[540px] px-3.5 py-1 rounded-lg bg-[#090d16]/94 border border-[#fbbf24]/90 text-center shadow-lg truncate">
                    <span className="text-[10px] font-black uppercase text-[#fde047] mr-1.5">NEXT JOB</span>
                    <span className="text-[10px] font-semibold text-white">
                      Follow amber road arrows{hud.distanceToTarget > 0 ? ` (${hud.distanceToTarget}m)` : ''} → slow near waving passenger
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* Live Roadside Passenger Callout Banner (pickup hailing & drop-off stop shouts) */}
            {hud.screen === 'PLAYING' && hud.streetChatter && (
              <div className="w-full flex justify-center pointer-events-none">
                <div
                  key={hud.streetChatter.id}
                  className="max-w-full sm:max-w-[520px] px-3.5 py-1 rounded-lg bg-[#090d16]/96 border-2 text-center shadow-lg truncate"
                  style={{
                    borderColor: hud.streetChatter.kind === 'NEWS' ? '#10b981' : '#f59e0b',
                  }}
                >
                  <span
                    className="text-[10px] font-black uppercase mr-1.5"
                    style={{
                      color: hud.streetChatter.kind === 'NEWS' ? '#34d399' : '#fbbf24',
                    }}
                  >
                    {hud.streetChatter.kind === 'NEWS' ? 'DROP-OFF CALL' : 'PASSENGER'}
                  </span>
                  <span className="text-[11px] font-bold text-white">
                    {hud.streetChatter.speaker}: &ldquo;{hud.streetChatter.line}&rdquo;
                  </span>
                </div>
              </div>
            )}

            <div className="flex items-start justify-between gap-2 sm:gap-3 w-full">
            {/* Top-Left Wallet, Day, Surge & Active Fare */}
            <div className="flex flex-col gap-1 sm:gap-2 max-w-[152px] sm:max-w-[265px] min-w-0 pointer-events-auto">
              <div className="hud-card-gold px-2 py-1.5 sm:px-3.5 sm:py-2.5 rounded-xl">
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
                  {hud.ticketCount > 0 && (
                    <span
                      title={`KAROTA Heat: ${hud.ticketCount}/3 tickets`}
                      className={`ml-auto font-black tracking-tight ${
                        hud.ticketCount >= 3 ? 'text-[#f87171] animate-pulse' : 'text-[#fb923c]'
                      }`}
                    >
                      {'▲'.repeat(Math.min(3, hud.ticketCount))}
                    </span>
                  )}
                  {hud.ticketCount === 0 && hud.surgeMultiplier > 1 && (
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

              {/* Live Naija Cultural Mission Pill */}
              {hud.activeMission && !hud.activeJob && (
                <button
                  type="button"
                  onClick={() => {
                    if (hud.activeMission?.done) {
                      const id = hud.activeMission.id;
                      mutateSave((prev) => claimNaijaChallenge(prev, id).save);
                    } else {
                      openPanel('CHALLENGES');
                    }
                  }}
                  className="hud-card text-left px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-xl transition-colors hover:border-[#f59e0b]"
                  style={{ borderColor: hud.activeMission.done ? hud.activeMission.accentHex : undefined }}
                >
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="font-bold uppercase tracking-wide" style={{ color: hud.activeMission.accentHex }}>
                      {hud.activeMission.culture}
                    </span>
                    <span className="font-mono-num text-[#fde68a]">
                      {hud.activeMission.done ? 'CLAIM!' : `${hud.activeMission.progress}/${hud.activeMission.target}`}
                    </span>
                  </div>
                  <div className="text-[11px] font-semibold text-[#fdf8ef] truncate mt-0.5">
                    {hud.activeMission.title}
                  </div>
                  <div className="h-1 rounded bg-[#f7f2e8]/12 mt-1 overflow-hidden">
                    <div
                      className="h-full transition-all"
                      style={{
                        width: `${Math.min(100, Math.round((hud.activeMission.progress / Math.max(1, hud.activeMission.target)) * 100))}%`,
                        backgroundColor: hud.activeMission.accentHex,
                      }}
                    />
                  </div>
                </button>
              )}

              {/* Keke NAPEP Race Live Checkpoint Pill */}
              {hud.activeModeId === 'KEKE_RACE' && hud.racePosition !== undefined && (
                <div className="px-2.5 py-1 rounded-xl bg-[#3b0764]/95 border border-[#c084fc] text-[10px] font-mono-num flex items-center justify-between gap-2 text-[#f3e8ff]">
                  <span className="font-black text-[#fde047]">POS #{hud.racePosition}</span>
                  <span>Gate {hud.raceCheckpointsHit ?? 0}</span>
                  <span>{hud.nextRaceGateDist ?? 0}m</span>
                </div>
              )}

              {/* Active Mode Timer / Score / Combo Strip */}
              {(hud.modeTimeRemaining !== null || hud.runCombo > 1) && (
                <div className="hud-card flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl text-[10px] font-mono-num">
                  {hud.modeTimeRemaining !== null && (
                    <span className={hud.modeTimeRemaining < 20 ? 'text-[#f87171] font-bold' : 'text-[#fde68a] font-bold'}>
                      {Math.ceil(hud.modeTimeRemaining)}s
                    </span>
                  )}
                  <span className="text-[#f7f2e8]/85">{hud.runScorePoints} pts</span>
                  {hud.runCombo > 1 && <span className="text-[#34d399] font-bold">{hud.runCombo}x</span>}
                </div>
              )}

              {/* Single Merged Turn Signal & Distance Pill (no duplicate arrows!) */}
              {(hud.navHint || hud.distanceToTarget > 0) && (
                <div className="flex items-center gap-1.5 px-2 py-1 sm:px-3 sm:py-1.5 rounded-lg bg-[#140e0a]/92 border border-[#f59e0b]/70 text-[10px] sm:text-xs font-extrabold text-[#fef08a] shadow-md max-w-full">
                  <span
                    className={`text-xs sm:text-base leading-none shrink-0 ${
                      hud.turnSignal === 'LEFT' || hud.turnSignal === 'RIGHT' ? 'animate-pulse text-[#facc15]' : 'text-[#22c55e]'
                    }`}
                  >
                    {hud.turnSignal === 'LEFT' ? '⬅' : hud.turnSignal === 'RIGHT' ? '➡' : '⬆'}
                  </span>
                  <span className="truncate">
                    {hud.navHint || `${hud.activeJob ? 'Drop' : 'Hail'} · ${hud.distanceToTarget}m`}
                  </span>
                </div>
              )}

              {hud.inLocalSandArea && (
                <div className="px-2 py-0.5 rounded bg-[#78350f]/92 border border-[#fbbf24]/70 text-[10px] font-bold text-[#fef3c7]">
                  Local Sand &amp; Bumps · 1.55x Fare
                </div>
              )}

              {hud.trafficSignal && (
                <div
                  className="inline-flex sm:hidden items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#140e0a]/92 border text-[10px] font-bold"
                  style={{
                    borderColor:
                      hud.trafficSignal.color === 'RED'
                        ? '#ef4444'
                        : hud.trafficSignal.color === 'AMBER'
                          ? '#facc15'
                          : '#22c55e',
                    color:
                      hud.trafficSignal.color === 'RED'
                        ? '#fca5a5'
                        : hud.trafficSignal.color === 'AMBER'
                          ? '#fde68a'
                          : '#86efac',
                  }}
                >
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{
                      backgroundColor:
                        hud.trafficSignal.color === 'RED'
                          ? '#ef4444'
                          : hud.trafficSignal.color === 'AMBER'
                            ? '#facc15'
                            : '#22c55e',
                    }}
                  />
                  <span>
                    {hud.trafficSignal.color === 'RED'
                      ? `STOP ${hud.trafficSignal.distanceM}m`
                      : `${hud.trafficSignal.color} ${hud.trafficSignal.distanceM}m`}
                  </span>
                </div>
              )}

              {hud.noParkingAlert && (
                <div className="sm:hidden px-2.5 py-1 rounded-lg bg-[#7f1d1d]/95 border border-[#ef4444] text-[10px] font-bold text-[#fef08a] animate-pulse">
                  NO PARKING · {hud.noParkingAlert.secondsLeft}s (-₦{hud.noParkingAlert.fine})
                </div>
              )}

              {hud.roadParkedAlert && (
                <div className="sm:hidden px-2.5 py-1 rounded-lg bg-[#7f1d1d]/95 border border-[#fb923c] text-[10px] font-bold text-[#fef08a] animate-pulse">
                  PARK AT KERB · {hud.roadParkedAlert.secondsLeft}s (Fine ₦{hud.roadParkedAlert.fine})
                </div>
              )}

              {hud.activeQueueStop && (
                <div className="sm:hidden px-2.5 py-1 rounded-lg bg-[#064e3b]/94 border border-[#34d399] text-[10px] font-bold text-[#d1fae5]">
                  Queue Stop · {hud.activeQueueStop.waitingCount} → {hud.activeQueueStop.destinationName} (+₦{hud.activeQueueStop.bonus})
                </div>
              )}

              {hud.activeMarketTicket && (
                <div className="sm:hidden px-2 py-0.5 rounded-lg bg-[#064e3b]/92 border border-[#facc15]/70 text-[10px] font-semibold text-[#fef08a]">
                  Ticket · {Math.floor(hud.activeMarketTicket.secondsLeft / 60)}:
                  {String(hud.activeMarketTicket.secondsLeft % 60).padStart(2, '0')}
                </div>
              )}

              {hud.ticketCount > 0 && (
                <div
                  className={`flex items-center justify-between gap-2 px-2.5 py-1 rounded-lg border-2 text-[11px] font-extrabold font-mono-num ${
                    hud.ticketCount >= 3
                      ? 'bg-[#7f1d1d] border-[#f87171] text-[#fef08a] animate-pulse'
                      : 'bg-[#451a03] border-[#fbbf24] text-[#fef08a]'
                  }`}
                >
                  <span className="inline-flex items-center gap-1">
                    <ShieldAlert className="w-3.5 h-3.5" />
                    KAROTA TICKETS
                  </span>
                  <span>{hud.ticketCount}/3</span>
                </div>
              )}

              {/* Compact Onboard Passenger Manifest — Collapsible chip on mobile so the road stays 100% clear! */}
              {hud.onboardJobs.length > 0 && (
                <div
                  className="rounded-xl bg-[#090d16]/94 border shadow-lg overflow-hidden"
                  style={{
                    borderColor: hud.onboardJobs.length > 5 ? '#fb923c' : activeColor,
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setPaxExpanded((v) => !v)}
                    className="w-full flex items-center justify-between gap-1.5 px-2 py-1 text-[10px] sm:text-[11px] font-bold text-left sm:cursor-default"
                  >
                    <span
                      className="truncate"
                      style={{
                        color: hud.onboardJobs.length > 5 ? '#fb923c' : '#fde68a',
                      }}
                    >
                      {hud.onboardJobs.length > 5
                        ? `OVERLOAD ${hud.onboardJobs.length}/8`
                        : `${hud.onboardJobs.length}/5 Onboard`}
                    </span>
                    <span className="font-mono-num text-[#34d399] shrink-0">
                      {formatNaira(hud.onboardJobs.reduce((acc, j) => acc + j.baseFare, 0))}
                    </span>
                    <span className="sm:hidden text-[#fde68a] shrink-0">{paxExpanded ? '▴' : '▾'}</span>
                  </button>
                  <div
                    className={`${
                      paxExpanded ? 'block' : 'hidden sm:block'
                    } px-2 pb-1.5 space-y-1 max-h-[26vh] overflow-y-auto`}
                  >
                    {hud.onboardJobs.map((job) => {
                      const d = Math.round(Math.hypot(job.destX - hud.playerX, job.destZ - hud.playerZ));
                      return (
                        <div
                          key={job.id}
                          className="rounded-lg bg-[#111827] border border-slate-500/70 px-2 py-1 text-[10px]"
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="font-bold text-white truncate">
                              {job.passengerName}
                            </span>
                            <span
                              className="px-1 py-0.5 rounded text-[9px] font-black shrink-0"
                              style={{
                                backgroundColor: job.isLapping ? '#38bdf8' : '#fbbf24',
                                color: '#090d16',
                              }}
                            >
                              {job.seatLabel || 'Seat'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-1 text-[#fde047] font-semibold mt-0.5 font-mono-num text-[9px]">
                            <span className="truncate">→ {job.destinationName}</span>
                            <span className="shrink-0 text-white">
                              {d}m · {Math.ceil(job.timeRemaining)}s
                            </span>
                          </div>
                          <div className="flex items-center justify-between text-[9px] mt-0.5">
                            <span className="font-mono-num font-bold text-[#34d399]">
                              {formatNaira(job.baseFare)}{job.isLapping ? ' (-25%)' : ''}
                            </span>
                            <button
                              type="button"
                              onClick={() => engineRef.current?.cancelJob(job.id)}
                              className="text-[#fca5a5] hover:underline"
                            >
                              Drop
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Top-Center Seamless Navigation Guide & Live Traffic Signal Pill (sm+) */}
            <div className="hidden sm:flex flex-col items-center gap-1.5">
              {hud.distanceToTarget > 0 && (
                <div className="flex items-center gap-2.5 px-4 py-2 rounded-xl bg-[#140e0a]/88 border border-[var(--border-hairline)]">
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
                    <div className="font-mono-num text-[#fde68a]">
                      {hud.navHint || `${hud.distanceToTarget} m`}
                    </div>
                  </div>
                </div>
              )}
              {hud.trafficSignal && (
                <div
                  className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#140e0a]/92 border text-[11px] font-bold tracking-wide"
                  style={{
                    borderColor:
                      hud.trafficSignal.color === 'RED'
                        ? '#ef4444'
                        : hud.trafficSignal.color === 'AMBER'
                          ? '#facc15'
                          : '#22c55e',
                    color:
                      hud.trafficSignal.color === 'RED'
                        ? '#fca5a5'
                        : hud.trafficSignal.color === 'AMBER'
                          ? '#fde68a'
                          : '#86efac',
                  }}
                >
                  <span
                    className="w-2.5 h-2.5 rounded-full"
                    style={{
                      backgroundColor:
                        hud.trafficSignal.color === 'RED'
                          ? '#ef4444'
                          : hud.trafficSignal.color === 'AMBER'
                            ? '#facc15'
                            : '#22c55e',
                    }}
                  />
                  <span>
                    {hud.trafficSignal.color === 'RED'
                      ? `RED · STOP (${hud.trafficSignal.distanceM}m)`
                      : hud.trafficSignal.color === 'AMBER'
                        ? `AMBER · SLOW (${hud.trafficSignal.distanceM}m)`
                        : `GREEN · GO (${hud.trafficSignal.distanceM}m)`}
                  </span>
                </div>
              )}

              {hud.noParkingAlert && (
                <div className="px-3 py-1.5 rounded-lg bg-[#7f1d1d]/95 border border-[#ef4444] text-[11px] font-bold text-[#fef08a] tracking-wide shadow-lg animate-pulse">
                  NO PARKING · Move in {hud.noParkingAlert.secondsLeft}s (Fine ₦{hud.noParkingAlert.fine})
                </div>
              )}

              {hud.roadParkedAlert && (
                <div className="px-3 py-1.5 rounded-lg bg-[#7f1d1d]/95 border border-[#fb923c] text-[11px] font-bold text-[#fef08a] tracking-wide shadow-lg animate-pulse">
                  ON ROAD · Park at the kerb! Fine ₦{hud.roadParkedAlert.fine} in {hud.roadParkedAlert.secondsLeft}s
                </div>
              )}

              {hud.activeQueueStop && (
                <div className="px-3 py-1.5 rounded-lg bg-[#064e3b]/94 border border-[#34d399] text-[11px] font-bold text-[#d1fae5] shadow-lg">
                  {hud.activeQueueStop.name}: {hud.activeQueueStop.waitingCount} queuing → {hud.activeQueueStop.destinationName} (+₦{hud.activeQueueStop.bonus} Full Bonus)
                </div>
              )}

              {hud.activeMarketTicket && (
                <div className="px-2.5 py-1 rounded-lg bg-[#064e3b]/92 border border-[#facc15]/70 text-[10px] font-semibold text-[#fef08a]">
                  {hud.activeMarketTicket.marketName} Ticket · {Math.floor(hud.activeMarketTicket.secondsLeft / 60)}:
                  {String(hud.activeMarketTicket.secondsLeft % 60).padStart(2, '0')}
                </div>
              )}
            </div>

            {/* Top-Right Compact Controls & Minimap */}
            <div className="flex flex-col items-end gap-1 sm:gap-2 shrink-0 pointer-events-auto">
              <div className="flex items-center gap-1 sm:gap-1.5">
                <button
                  type="button"
                  title="Life & Hustle"
                  aria-label="Open Life and Hustle"
                  onClick={() => openPanel('LIFE')}
                  className={`w-7 h-7 sm:w-9 sm:h-9 flex items-center justify-center rounded-lg bg-[#140e0a]/90 border hover:border-[#f59e0b] ${
                    hud.energy < 25 ? 'border-[#ef4444] text-[#fca5a5]' : 'border-[var(--border-hairline)]'
                  }`}
                >
                  <Coffee className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>
                <button
                  type="button"
                  title="Garage & Fleet"
                  aria-label="Open Garage"
                  onClick={() => openPanel('GARAGE')}
                  className="w-7 h-7 sm:w-9 sm:h-9 flex items-center justify-center rounded-lg bg-[#140e0a]/90 border border-[var(--border-hairline)] hover:border-[#f59e0b]"
                >
                  <Wrench className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>
                <button
                  type="button"
                  title="Challenges & Daily Streak"
                  aria-label="Open Rewards and Challenges"
                  onClick={() => openPanel('CHALLENGES')}
                  className="w-7 h-7 sm:w-9 sm:h-9 flex items-center justify-center rounded-lg bg-[#140e0a]/90 border border-[var(--border-hairline)] hover:border-[#f59e0b]"
                >
                  <Trophy className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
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
                  className="relative w-7 h-7 sm:w-auto sm:h-9 sm:px-2.5 flex items-center justify-center gap-1.5 rounded-lg bg-[#140e0a]/92 border border-[#f59e0b]/75 text-[#fde68a] text-[11px] font-semibold hover:bg-[#f59e0b] hover:text-[#120d0a] transition-colors whitespace-nowrap"
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{t.settings}</span>
                  {!settingsSeen && (
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-[#f59e0b] animate-pulse"
                      aria-hidden="true"
                    />
                  )}
                </button>
                <button
                  type="button"
                  title={hud.screen === 'PAUSED' ? 'Resume' : 'Pause'}
                  aria-label={hud.screen === 'PAUSED' ? 'Resume Game' : 'Pause Game'}
                  onClick={() =>
                    engineRef.current?.setScreen(hud.screen === 'PAUSED' ? 'PLAYING' : 'PAUSED')
                  }
                  className="w-7 h-7 sm:w-9 sm:h-9 flex items-center justify-center rounded-lg bg-[#140e0a]/90 border border-[var(--border-hairline)] hover:border-[#f59e0b]"
                >
                  {hud.screen === 'PAUSED' ? <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Pause className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
                </button>
              </div>
              <Minimap hud={hud} colorblind={colorblind} />
              {/* Compact Mobile Radio Pill tucked under Minimap — tap frequency to pick any of 21 stations! */}
              <div
                className="flex sm:hidden flex-col gap-0.5 px-1.5 py-1 rounded-lg bg-[#090d16]/94 border max-w-[134px]"
                style={{ borderColor: hud.radio.enabled ? `${hud.radio.accentHex}99` : '#334155' }}
              >
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label={hud.radio.enabled ? 'Mute Radio' : 'Turn on Radio'}
                    onClick={() => engineRef.current?.toggleRadio()}
                    className="w-5 h-5 shrink-0 flex items-center justify-center rounded bg-[#201610]"
                    style={{ color: hud.radio.enabled ? hud.radio.accentHex : '#a8a29e' }}
                  >
                    <Radio className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    aria-label="Choose radio station"
                    onClick={() => setRadioPickerOpen((v) => !v)}
                    className="min-w-0 flex-1 leading-tight text-left"
                  >
                    <div
                      className="font-mono-num text-[9px] font-bold truncate"
                      style={{ color: hud.radio.enabled ? hud.radio.accentHex : '#a8a29e' }}
                    >
                      {hud.radio.frequency}
                    </div>
                    <div className="text-[8px] text-white/85 truncate">
                      {hud.radio.enabled ? hud.radio.stationName : 'Off'}
                    </div>
                  </button>
                  <button
                    type="button"
                    aria-label="Next radio station"
                    onClick={() => engineRef.current?.nextRadioStation()}
                    className="w-5 h-5 shrink-0 flex items-center justify-center rounded bg-[#1e293b] text-white"
                  >
                    <SkipForward className="w-2.5 h-2.5" />
                  </button>
                </div>
                {hud.radio.enabled && (
                  <div className="h-[2px] w-full rounded bg-white/15 overflow-hidden">
                    <div
                      className="h-full transition-all duration-300"
                      style={{
                        width: `${Math.round((hud.radio.progress ?? 0) * 100)}%`,
                        backgroundColor: hud.radio.accentHex,
                      }}
                    />
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  if (hud.screen === 'PLAYING') engineRef.current?.setScreen('PAUSED');
                  setRuffneckHubSection('all');
                }}
                className="pointer-events-auto self-end inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#090d16]/90 border border-[#f59e0b]/55 text-[9px] sm:text-[10px] font-bold text-[#fde68a] hover:bg-[#f59e0b] hover:text-[#120d0a] transition-colors shadow whitespace-nowrap"
                title="Open RuffNeck Entertainment Business Hub"
              >
                <span>RuffNeck Ent.</span>
                <span aria-hidden="true">↗</span>
              </button>
              {hud.nearbyAdId && hud.screen === 'PLAYING' && (
                <button
                  type="button"
                  onClick={() => {
                    const id = hud.nearbyAdId!;
                    const camp = resolveActiveCampaign(id);
                    trackAdClick(camp.campaignId, camp.categoryLabel, 'nearby_chip');
                    engineRef.current?.setScreen('PAUSED');
                    setActiveAdId(id);
                  }}
                  className="pointer-events-auto self-end inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#10b981]/92 text-[#051a12] text-[9px] font-extrabold shadow hover:bg-[#34d399] transition-colors max-w-[130px] truncate"
                  title="Inspect nearby billboard service"
                >
                  <span className="truncate">Sign: {hud.nearbyAdLabel || 'View'}</span>
                </button>
              )}
            </div>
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

          {/* Bottom-Left Compact Speedometer & Vehicle/Driver Vitals (never covers Keke!) */}
          <div
            className="fixed z-20 pointer-events-none"
            style={{
              left: 'max(0.5rem, env(safe-area-inset-left))',
              bottom: save.settings.touchControls
                ? 'max(4.65rem, calc(env(safe-area-inset-bottom) + 4.45rem))'
                : 'max(1rem, env(safe-area-inset-bottom))',
            }}
          >
            <div className="px-2 py-1.5 sm:px-4 sm:py-3 rounded-xl bg-[#090d16]/90 border border-[var(--border-hairline)] min-w-[116px] sm:min-w-[186px]">
              <div className="flex items-baseline gap-1.5 sm:gap-2">
                <span className="font-display text-xl sm:text-4xl font-extrabold font-mono-num leading-none text-[#f7f2e8]">
                  {hud.speedKmh}
                </span>
                <div className="text-[8px] sm:text-[11px] text-[#f7f2e8]/75 leading-tight flex sm:block items-center gap-1">
                  <span>km/h</span>
                  <span className="font-mono-num font-bold text-[#f59e0b]">G{hud.gear}</span>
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

              {/* Compact Engine Cooling, Rest, Quick Snacks & One-Way/Two-Way Strip */}
              <div className="flex items-center gap-1 mt-1.5 pt-1.5 border-t border-white/10 pointer-events-auto">
                <button
                  type="button"
                  title="Pull over to rest & cool Keke engine"
                  onClick={() => engineRef.current?.toggleRestAndCool()}
                  className={`flex-1 inline-flex items-center justify-center gap-1 px-1.5 py-1 rounded-lg border text-[9px] sm:text-[10px] font-bold font-mono-num transition-colors ${
                    hud.isResting
                      ? 'bg-[#065f46] border-[#34d399] text-[#d1fae5]'
                      : hud.engineOverheated || (hud.engineTemp ?? 38) >= 82
                        ? 'bg-[#7f1d1d] border-[#ef4444] text-[#fef08a] animate-pulse'
                        : 'bg-[#1a130e] border-white/15 text-[#fde68a] hover:border-[#f59e0b]'
                  }`}
                >
                  {hud.isResting ? (
                    <Snowflake className="w-3 h-3 text-[#6ee7b7]" />
                  ) : (
                    <Thermometer className="w-3 h-3" />
                  )}
                  <span>
                    {hud.isResting
                      ? 'Cooling'
                      : `${Math.round(hud.engineTemp ?? 38)}°`}
                  </span>
                </button>
                <button
                  type="button"
                  title="Roadside snacks: Pure water, sugarcane, groundnuts, roasted corn"
                  onClick={() => setSnackMenuOpen((v) => !v)}
                  className={`inline-flex items-center justify-center gap-1 px-2 py-1 rounded-lg border text-[9px] sm:text-[10px] font-bold transition-colors ${
                    snackMenuOpen
                      ? 'bg-[#f59e0b] border-[#f59e0b] text-[#120d0a]'
                      : 'bg-[#1a130e] border-white/15 text-[#fde68a] hover:border-[#f59e0b]'
                  }`}
                >
                  <ShoppingBag className="w-3 h-3" />
                  <span>Top-up</span>
                </button>
                <button
                  type="button"
                  title="Toggle One-Way / Two-Way traffic"
                  onClick={() => {
                    const next: RoadTrafficMode =
                      (save.settings.roadTrafficMode || 'TWO_WAY') === 'TWO_WAY' ? 'ONE_WAY' : 'TWO_WAY';
                    engineRef.current?.setRoadTrafficMode(next);
                    mutateSave((prev) => ({
                      ...prev,
                      settings: { ...prev.settings, roadTrafficMode: next },
                    }));
                  }}
                  className="inline-flex items-center justify-center gap-0.5 px-1.5 py-1 rounded-lg border border-white/15 bg-[#1a130e] text-[9px] font-bold text-[#7dd3fc] hover:border-[#38bdf8]"
                >
                  <ArrowLeftRight className="w-2.5 h-2.5" />
                  <span>{(save.settings.roadTrafficMode || 'TWO_WAY') === 'ONE_WAY' ? '1W' : '2W'}</span>
                </button>
              </div>

              {snackMenuOpen && hud.screen === 'PLAYING' && (
                <div className="mt-1.5 grid grid-cols-2 gap-1 pointer-events-auto">
                  {DRIVE_SNACKS.map((sn) => {
                    const affordable = hud.cash >= sn.cost;
                    return (
                      <button
                        key={sn.id}
                        type="button"
                        disabled={!affordable}
                        onClick={() => {
                          engineRef.current?.consumeSnack(sn.id);
                          setSnackMenuOpen(false);
                        }}
                        className="px-1.5 py-1 rounded-lg bg-[#1a130e] border border-white/15 hover:border-[#f59e0b] disabled:opacity-40 text-left"
                      >
                        <div className="text-[9px] font-bold text-[#fdf8ef] truncate">{sn.name}</div>
                        <div className="text-[8px] font-mono-num text-[#fde047]">
                          ₦{sn.cost} · +{sn.energyGain}E
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Desktop Bottom-Center Kano FM Audio Player (full manual control + live track completion bar) */}
          <div className="hidden sm:block fixed z-20 pointer-events-auto left-1/2 -translate-x-1/2 bottom-4">
            <div
              className="hud-card flex flex-col gap-1 px-3 py-1.5 rounded-xl border min-w-[330px] max-w-[400px]"
              style={{ borderColor: hud.radio.enabled ? `${hud.radio.accentHex}88` : undefined }}
            >
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label={hud.radio.enabled ? 'Mute Kano FM Radio' : 'Turn on Kano FM Radio'}
                  onClick={() => engineRef.current?.toggleRadio()}
                  className="w-7 h-7 shrink-0 flex items-center justify-center rounded-lg bg-[#201610] hover:bg-[#2a1d15] transition-colors"
                  style={{ color: hud.radio.enabled ? hud.radio.accentHex : '#a8a29e' }}
                >
                  <Radio className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Previous Kano FM station"
                  onClick={() => engineRef.current?.prevRadioStation()}
                  className="w-7 h-7 shrink-0 flex items-center justify-center rounded-lg bg-[#1e293b] text-white hover:text-[#fbbf24] hover:bg-[#334155] transition-colors"
                >
                  <SkipBack className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setRadioPickerOpen((v) => !v)}
                  className="min-w-0 flex-1 flex items-center gap-2 text-left hover:opacity-90"
                  title="Choose from 21 Kano FM stations"
                >
                  {hud.radio.enabled && (
                    <div className="flex items-end gap-[2px] h-3 shrink-0" aria-hidden="true">
                      <span className="w-[2.5px] h-full rounded-sm eq-bar" style={{ backgroundColor: hud.radio.accentHex }} />
                      <span className="w-[2.5px] h-full rounded-sm eq-bar eq-bar-2" style={{ backgroundColor: hud.radio.accentHex }} />
                      <span className="w-[2.5px] h-full rounded-sm eq-bar eq-bar-3" style={{ backgroundColor: hud.radio.accentHex }} />
                    </div>
                  )}
                  <div className="min-w-0 leading-tight flex-1">
                    <div
                      className="font-mono-num text-[10px] font-bold truncate"
                      style={{ color: hud.radio.enabled ? hud.radio.accentHex : '#a8a29e' }}
                    >
                      {hud.radio.frequency} · {hud.radio.stationName}
                    </div>
                    <div className="text-[9px] text-[#f7f2e8]/75 truncate">
                      {hud.radio.enabled
                        ? `${hud.radio.autoAdvance === false ? 'LOCKED' : 'FULL TRACK'} · ${hud.radio.stationIndex + 1}/${KANO_RADIO_STATIONS.length} FM`
                        : 'Muted'}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  aria-label={hud.radio.autoAdvance === false ? 'Enable auto next after track ends' : 'Lock current station'}
                  title={hud.radio.autoAdvance === false ? 'Station locked (tap to auto-switch after track ends)' : 'Auto-switch after full track ends (tap to lock)'}
                  onClick={() => engineRef.current?.toggleRadioAutoAdvance()}
                  className="w-7 h-7 shrink-0 flex items-center justify-center rounded-lg bg-[#1e293b] text-white/90 hover:text-[#fbbf24] hover:bg-[#334155] transition-colors"
                >
                  {hud.radio.autoAdvance === false ? <Lock className="w-3.5 h-3.5 text-[#fbbf24]" /> : <Unlock className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  aria-label="Open radio station list"
                  onClick={() => setRadioPickerOpen((v) => !v)}
                  className="w-7 h-7 shrink-0 flex items-center justify-center rounded-lg bg-[#1e293b] text-white/90 hover:text-[#fbbf24] hover:bg-[#334155] transition-colors"
                >
                  <ListMusic className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Next Kano FM station"
                  onClick={() => engineRef.current?.nextRadioStation()}
                  className="w-7 h-7 shrink-0 flex items-center justify-center rounded-lg bg-[#1e293b] text-white hover:text-[#fbbf24] hover:bg-[#334155] transition-colors"
                >
                  <SkipForward className="w-3.5 h-3.5" />
                </button>
              </div>
              {hud.radio.enabled && (
                <div className="h-[3px] w-full rounded-full bg-white/12 overflow-hidden">
                  <div
                    className="h-full transition-all duration-300"
                    style={{
                      width: `${Math.round((hud.radio.progress ?? 0) * 100)}%`,
                      backgroundColor: hud.radio.accentHex,
                    }}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Manual 21-Station Kano FM Picker Modal (touch-friendly for phones & desktop) */}
          {radioPickerOpen && (
            <div
              className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 p-2 sm:p-4 pointer-events-auto"
              role="dialog"
              aria-modal="true"
              aria-label="Select Kano FM radio station"
              onClick={() => setRadioPickerOpen(false)}
            >
              <div
                className="w-full sm:max-w-md max-h-[78dvh] flex flex-col rounded-2xl bg-[#110c09] border border-[var(--border-hairline)] shadow-2xl overflow-hidden"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border-hairline)]">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#f7f2e8]">
                      Kano FM Radio ({KANO_RADIO_STATIONS.length} Stations)
                    </h3>
                    <p className="text-[11px] text-[#f7f2e8]/65">
                      Every audio file plays completely before switching
                    </p>
                  </div>
                  <button
                    type="button"
                    aria-label="Close radio list"
                    onClick={() => setRadioPickerOpen(false)}
                    className="w-9 h-9 flex items-center justify-center rounded-lg border border-[var(--border-hairline)] text-[#f7f2e8]"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2 px-4 py-2 border-b border-[var(--border-hairline)] bg-[#19120d]">
                  <button
                    type="button"
                    onClick={() => engineRef.current?.toggleRadioAutoAdvance()}
                    className="flex-1 min-h-[38px] rounded-lg px-3 text-xs font-semibold border border-[var(--border-hairline)] flex items-center justify-center gap-1.5"
                    style={{
                      backgroundColor: hud.radio.autoAdvance === false ? '#f59e0b' : '#241a13',
                      color: hud.radio.autoAdvance === false ? '#120d0a' : '#f7f2e8',
                    }}
                  >
                    {hud.radio.autoAdvance === false ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                    {hud.radio.autoAdvance === false ? 'Station Locked (Repeat)' : 'Auto After Full Track'}
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.prevRadioStation()}
                    className="w-10 h-[38px] rounded-lg bg-[#241a13] border border-[var(--border-hairline)] flex items-center justify-center text-[#f7f2e8]"
                    aria-label="Previous station"
                  >
                    <SkipBack className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => engineRef.current?.nextRadioStation()}
                    className="w-10 h-[38px] rounded-lg bg-[#241a13] border border-[var(--border-hairline)] flex items-center justify-center text-[#f7f2e8]"
                    aria-label="Next station"
                  >
                    <SkipForward className="w-4 h-4" />
                  </button>
                </div>
                <div className="overflow-y-auto p-2.5 space-y-1.5">
                  {KANO_RADIO_STATIONS.map((st, idx) => {
                    const active = hud.radio.stationIndex === idx && hud.radio.enabled;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          engineRef.current?.selectRadioStation(idx);
                          setRadioPickerOpen(false);
                        }}
                        className="w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-left transition-colors"
                        style={{
                          backgroundColor: active ? `${st.accentHex}22` : '#1a130e',
                          borderColor: active ? st.accentHex : 'rgba(247,242,232,0.1)',
                        }}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[#f7f2e8] truncate">
                            {st.frequency} · {st.name}
                          </div>
                          <div className="text-[10px] text-[#f7f2e8]/62 truncate">{st.tagline}</div>
                        </div>
                        {active && (
                          <span
                            className="text-[10px] font-mono-num font-bold shrink-0"
                            style={{ color: st.accentHex }}
                          >
                            {Math.round((hud.radio.progress ?? 0) * 100)}%
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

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
              onCycleCamera={() => engineRef.current?.cycleCamera()}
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
            <h2 className="font-display text-3xl font-extrabold">{t.paused}</h2>
            <p className="text-xs text-[#f7f2e8]/68 font-mono-num">
              {hud.districtName} · {formatNaira(hud.dailyEarnings)} today
            </p>
            <button
              type="button"
              onClick={() => engineRef.current?.setScreen('PLAYING')}
              className="w-full min-h-[44px] py-3 rounded-xl bg-[#f59e0b] text-[#120d0a] font-semibold text-sm hover:bg-[#fbbf24]"
            >
              {t.resume}
            </button>
            <button
              type="button"
              onClick={() => {
                setPanel(null);
                engineRef.current?.restartRun();
              }}
              className="w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#201610] border border-[var(--border-hairline)] text-sm font-medium hover:bg-[#2a1d15]"
            >
              <RotateCcw className="w-3.5 h-3.5" /> {t.restart}
            </button>
            <button
              type="button"
              onClick={() => openPanel('MODES')}
              className="w-full min-h-[42px] py-2.5 rounded-xl bg-[#201610] border border-[var(--border-hairline)] text-sm font-medium hover:bg-[#2a1d15]"
            >
              {t.gameModes}
            </button>
            <button
              type="button"
              onClick={() => openPanel('ROUTES')}
              className="w-full min-h-[42px] py-2.5 rounded-xl bg-[#201610] border border-[var(--border-hairline)] text-sm font-medium hover:bg-[#2a1d15]"
            >
              {t.routes} &amp; {t.rewards}
            </button>
            <button
              type="button"
              onClick={() => openPanel('LIFE')}
              className="w-full min-h-[42px] py-2.5 rounded-xl bg-[#201610] border border-[var(--border-hairline)] text-sm font-medium hover:bg-[#2a1d15]"
            >
              {t.lifeMode} ({t.day} {hud.dayNumber})
            </button>
            <button
              type="button"
              onClick={() => openPanel('GARAGE')}
              className="w-full min-h-[42px] py-2.5 rounded-xl bg-[#201610] border border-[var(--border-hairline)] text-sm font-medium hover:bg-[#2a1d15]"
            >
              {t.garage}
            </button>
            <button
              type="button"
              onClick={() => openPanel('SETTINGS')}
              className="w-full min-h-[42px] py-2.5 rounded-xl bg-[#201610] border border-[var(--border-hairline)] text-sm font-medium hover:bg-[#2a1d15]"
            >
              {t.settings}
            </button>
            <button
              type="button"
              onClick={() => openPanel('DIAGNOSTICS')}
              className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#201610] border border-[var(--border-hairline)] text-xs font-medium text-[#fde68a] hover:border-[#f59e0b]"
            >
              <Activity className="w-3.5 h-3.5" /> {t.diagnostics}
            </button>
            <button
              type="button"
              onClick={() => engineRef.current?.setScreen('TITLE')}
              className="w-full py-2 text-xs text-[#f7f2e8]/65 hover:text-[#f7f2e8]"
            >
              {t.backToTitle}
            </button>
          </div>
        </div>
      )}

      {/* Tier 3 On-Demand Lazy Modal Chunks */}
      <Suspense fallback={null}>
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
          activeRouteId={hud.activeRouteId}
          activeModeId={hud.activeModeId}
          totalPlayers={totalPlayers}
          leaderboardRows={combinedLeaderboard}
          cloudSignedIn={Boolean(cloudUser?.emailVerified)}
          onSignInGoogle={() => void handleSignInGoogle()}
          onStartRoute={handleStartRoute}
          onStartMode={handleStartMode}
          onOpenDiagnostics={() => setPanel('DIAGNOSTICS')}
          onClose={closePanel}
          onMutate={mutateSave}
          onSetRoadTrafficMode={(mode) => engineRef.current?.setRoadTrafficMode(mode)}
          onResetCareer={handleResetCareer}
        />

        {panel === 'DIAGNOSTICS' && (
          <DiagnosticsModal
            save={save}
            getEngineSnapshot={() => engineRef.current?.getDiagnosticsSnapshot() ?? null}
            onClose={closePanel}
          />
        )}

        {hud.screen === 'GAME_OVER' && hud.gameOver && !panel && (
          <GameOverModal
            summary={hud.gameOver}
            save={save}
            onRestart={() => engineRef.current?.restartRun()}
            onRecover={() => engineRef.current?.recoverAndResume()}
            onTitle={() => engineRef.current?.setScreen('TITLE')}
          />
        )}

        {hud.pendingScenario && (
          <ScenarioModal
            scenario={hud.pendingScenario}
            save={save}
            onChoose={(choice) => engineRef.current?.resolveScenarioChoice(choice)}
          />
        )}
      </Suspense>

      {/* KAROTA Capture & Police Arrest Modal (triggered when tickets exceed 3) */}
      {hud.arrestState && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-2xl bg-[#090d16] border-2 border-[#ef4444] p-5 space-y-4 shadow-2xl">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-[#7f1d1d] border border-[#f87171] flex items-center justify-center shrink-0">
                <ShieldAlert className="w-6 h-6 text-[#fef08a]" />
              </div>
              <div>
                <h2 className="font-display text-2xl font-black text-[#f87171] leading-none">
                  KAROTA CAPTURE &amp; ARREST
                </h2>
                <p className="text-xs font-semibold text-[#fef08a] mt-1">
                  {hud.arrestState.officerTitle} · Exceeded 3 Tickets!
                </p>
              </div>
            </div>

            <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
              {hud.arrestState.tickets.map((tk, i) => (
                <div
                  key={tk.id}
                  className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#111827] border border-slate-600 text-xs"
                >
                  <span className="text-white font-semibold truncate">
                    #{i + 1} · {tk.reason}
                  </span>
                  <span className="font-mono-num font-bold text-[#fbbf24] shrink-0">
                    -{formatNaira(tk.fine)}
                  </span>
                </div>
              ))}
            </div>

            <div className="rounded-xl bg-[#450a0a] border border-[#f87171] px-3.5 py-2.5 space-y-1 text-xs">
              <div className="flex justify-between text-white">
                <span>Arrest &amp; Impound Penalty Fine</span>
                <span className="font-mono-num font-black text-[#fef08a]">
                  {formatNaira(hud.arrestState.penaltyFine)}
                </span>
              </div>
              <div className="flex justify-between text-slate-200 text-[11px]">
                <span>Total Tickets + Penalty Record</span>
                <span className="font-mono-num font-bold">
                  {formatNaira(hud.arrestState.totalOwed)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => engineRef.current?.settleArrest()}
              className="w-full min-h-[46px] rounded-xl bg-[#fbbf24] hover:bg-[#fde047] text-[#090d16] font-black text-sm tracking-wide shadow-lg"
            >
              {hud.cash >= hud.arrestState.penaltyFine
                ? `Pay ${formatNaira(hud.arrestState.penaltyFine)} Penalty & Release Keke`
                : `Pay ${formatNaira(hud.cash)} + Impound Service & Release`}
            </button>
          </div>
        </div>
      )}
      {/* Driver Name, Location, Tribe & Avatar Setup / Edit Modal */}
      {profileModalOpen && (
        <DriverProfileModal
          initialName={save.playerName}
          initialLocation={save.playerLocation}
          initialTribe={save.activeNaijaCulture || 'Hausa'}
          initialAvatar={save.playerAvatar || 'hausa-man'}
          isEditMode={profileModalEdit}
          cloudUserName={cloudUser ? cloudUser.displayName : null}
          cloudBusy={cloudBusy}
          onSignInGoogle={() => void handleSignInGoogle()}
          onSignOutGoogle={() => void handleSignOutGoogle()}
          onSubmit={handleProfileSaved}
          onClose={() => {
            pendingLaunchRef.current = null;
            setProfileModalOpen(false);
          }}
        />
      )}
      {/* Interactive RuffNeck Billboard Service Card */}
      {activeAdId && (
        <Suspense fallback={null}>
          <RuffNeckAdCard
            adId={activeAdId}
            onClose={() => {
              setActiveAdId(null);
              if (hud.screen === 'PAUSED' && !panel && !ruffneckHubSection) {
                engineRef.current?.setScreen('PLAYING');
              }
            }}
            onOpenHub={(sec) => {
              setActiveAdId(null);
              setRuffneckHubSection(sec);
            }}
          />
        </Suspense>
      )}
      {/* 12-Section RuffNeck Entertainment Business Hub */}
      {ruffneckHubSection && (
        <Suspense fallback={null}>
          <RuffNeckBusinessHubModal
            initialSection={ruffneckHubSection}
            onClose={() => {
              setRuffneckHubSection(null);
              if (hud.screen === 'PAUSED' && !panel) {
                engineRef.current?.setScreen('PLAYING');
              }
            }}
          />
        </Suspense>
      )}
    </div>
  );
}
