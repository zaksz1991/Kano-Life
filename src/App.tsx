/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeftRight,
  Banknote,
  Camera,
  CloudLightning,
  CloudRain,
  Coffee,
  Crown,
  Eye,
  EyeOff,
  FolderOpen,
  Fuel,
  Gamepad2,
  Zap,
  HelpCircle,
  Landmark,
  ListMusic,
  MapPin,
  Menu,
  Mic,
  Navigation,
  Palette,
  Pause,
  Phone,
  Play,
  Radio,
  Repeat1,
  RotateCcw,
  Settings,
  ShieldAlert,
  ShoppingBag,
  Shuffle,
  SkipBack,
  SkipForward,
  Snowflake,
  Store,
  Sun,
  Thermometer,
  Trophy,
  Upload,
  User,
  Users,
  Utensils,
  Volume2,
  VolumeX,
  Wind,
  Wrench,
  X,
} from 'lucide-react';
import { DriverProfileModal } from './components/DriverProfileModal';
import { GamePanels, type LeaderboardDisplayRow } from './components/GamePanels';
import { KanoArcadeBanner } from './components/KanoArcadeBanner';
import { LifeInteractModal } from './components/LifeInteractModal';
import { LifePanel } from './components/LifePanel';
import { Minimap } from './components/Minimap';
import { PWAInstallButton } from './components/PWAInstallButton';
import { TouchControls } from './components/TouchControls';
import { VoiceStudioModal } from './components/VoiceStudioModal';
import { trackAdClick, trackEvent } from './game/analytics';
import { formatNaira, KANO_ROUTES, KEKE_RACE_TEAMS, xpRequiredForLevel } from './game/data';
import { resolveActiveCampaign, type RuffNeckHubSectionId } from './game/ruffneckCatalog';
import { claimNaijaChallenge, formatMissionValue } from './game/economy';
import { KanoRunEngine } from './game/engine';
import {
  ensureGuestPlayerCounted,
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
import { CAREER_CHAPTERS } from './game/progression';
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
  RaceBracket,
  RoadTrafficMode,
} from './game/types';

// Resilient dynamic import helper: retries transient dev-server/mobile network hiccups before failing
function lazyWithRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<{ default: T }>,
) {
  return lazy(async () => {
    let lastErr: unknown;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        return await factory();
      } catch (err) {
        lastErr = err;
        await new Promise((r) => window.setTimeout(r, 250 * (attempt + 1)));
      }
    }
    throw lastErr;
  });
}

// Tier 3 on-demand lazy chunks: keeps initial mobile startup fast with retry protection
const RuffNeckAdCard = lazyWithRetry(() =>
  import('./components/RuffNeckHubModal').then((m) => ({ default: m.RuffNeckAdCard })),
);
const RuffNeckBusinessHubModal = lazyWithRetry(() =>
  import('./components/RuffNeckHubModal').then((m) => ({ default: m.RuffNeckBusinessHubModal })),
);
const ScenarioModal = lazyWithRetry(() =>
  import('./components/ScenarioModal').then((m) => ({ default: m.ScenarioModal })),
);
const DiagnosticsModal = lazyWithRetry(() =>
  import('./components/DiagnosticsModal').then((m) => ({ default: m.DiagnosticsModal })),
);
const DriveModelsModal = lazyWithRetry(() =>
  import('./components/DriveModelsModal').then((m) => ({ default: m.DriveModelsModal })),
);
const KanoPhoneModal = lazyWithRetry(() =>
  import('./components/KanoPhoneModal').then((m) => ({ default: m.KanoPhoneModal })),
);
const GameOverModal = lazyWithRetry(() =>
  import('./components/GameOverModal').then((m) => ({ default: m.GameOverModal })),
);

export default function App() {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const engineRef = useRef<GameEngineHandle | null>(null);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [radioPickerOpen, setRadioPickerOpen] = useState(false);
  const [snackMenuOpen, setSnackMenuOpen] = useState(false);
  const [driveModelsOpen, setDriveModelsOpen] = useState(false);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [hudMenuOpen, setHudMenuOpen] = useState(false);
  const [voiceStudioOpen, setVoiceStudioOpen] = useState(false);
  const [lifeInteraction, setLifeInteraction] = useState<import('./game/lifePlaces').ActiveLifeInteraction | null>(null);
  const [onboardDismissed, setOnboardDismissed] = useState(() => {
    try {
      return localStorage.getItem('kano_run_onboard_v1') === '1';
    } catch {
      return false;
    }
  });
  const audioUploadRef = useRef<HTMLInputElement | null>(null);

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
    bankBalance: save.bankBalance ?? 8000,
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
    weather: 'CLEAR',
    weatherMode: save.settings.weatherMode || 'AUTO',
    weatherIntensity: 0,
    weatherLabel: 'Clear',
    weatherWetness: 0,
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
    activeStreetStop: null,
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
  const [raceModalOpen, setRaceModalOpen] = useState(false);
  const [selectedRaceBracket, setSelectedRaceBracket] = useState<RaceBracket>('TRIBE');
  const [selectedRaceTeamId, setSelectedRaceTeamId] = useState<string>('tribe-hausa');
  const pendingLaunchRef = useRef<null | (() => void)>(null);
  const [cloudUser, setCloudUser] = useState<{ uid: string; displayName: string; emailVerified: boolean } | null>(null);
  const [cloudBusy, setCloudBusy] = useState(false);
  const [localPlayerCount, setLocalPlayerCount] = useState<number>(() => getLocalPlayerCount());
  const [globalPlayerCount, setGlobalPlayerCount] = useState<number>(0);
  const [localRunsCount, setLocalRunsCount] = useState<number>(() => {
    try {
      const n = Number(localStorage.getItem('kano_run_total_runs_v1') || '0');
      return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
    } catch {
      return 0;
    }
  });
  const [globalRunsCount, setGlobalRunsCount] = useState<number>(0);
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
  const totalRuns = Math.max(localRunsCount, globalRunsCount);
  const combinedLeaderboard = [...cloudBoard, ...localBoard];
  const hasSavedGame = Boolean(save.resumeSnapshot || save.tripsCompleted > 0 || save.totalEarnings > 0);

  const recordRunPlayed = useCallback(() => {
    setLocalRunsCount((prev) => {
      const next = prev + 1;
      try {
        localStorage.setItem('kano_run_total_runs_v1', String(next));
      } catch {
        // ignore storage quota errors
      }
      return next;
    });
    void incrementGlobalRuns()
      .then(() => fetchGlobalStats())
      .then((stats) => {
        if (stats) {
          setGlobalPlayerCount(stats.totalPlayers);
          setGlobalRunsCount(stats.totalRuns);
        }
      })
      .catch(() => {});
  }, []);

  const refreshLeaderboards = useCallback(async () => {
    try {
      const [stats, hausa, yoruba, igbo, overall] = await Promise.all([
        fetchGlobalStats(),
        fetchTribeTopLeaderboard('Hausa'),
        fetchTribeTopLeaderboard('Yoruba'),
        fetchTribeTopLeaderboard('Igbo'),
        fetchTribeTopLeaderboard(),
      ]);
      if (stats) {
        setGlobalPlayerCount(stats.totalPlayers);
        setGlobalRunsCount(stats.totalRuns);
      }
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
        if (!cancelled && online) {
          void refreshLeaderboards();
          void ensureGuestPlayerCounted().then((stats) => {
            if (!cancelled && stats) {
              setGlobalPlayerCount(stats.totalPlayers);
              setGlobalRunsCount(stats.totalRuns);
            }
          });
        }
      });
    };
    const bootTimer = window.setTimeout(bootCloud, 1200);
    window.addEventListener('online', bootCloud);
    const unsub = subscribeAuth((user) => {
      if (user) {
        setCloudUser({
          uid: user.uid,
          displayName: user.displayName || 'Driver',
          emailVerified: user.emailVerified,
        });
        void registerPlayerOnce(user.uid)
          .then((registered) => (registered ? fetchGlobalStats() : null))
          .then((stats) => {
            if (stats) {
              setGlobalPlayerCount(stats.totalPlayers);
              setGlobalRunsCount(stats.totalRuns);
            }
          })
          .catch(() => {});
        if (user.emailVerified) {
          void (async () => {
            try {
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
      window.clearTimeout(bootTimer);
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
      if (e.code === 'Escape') {
        if (raceModalOpen) {
          setRaceModalOpen(false);
          return;
        }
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
  }, [panel, hud.screen, raceModalOpen]);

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
      recordRunPlayed();
      engineRef.current?.setScreen('PLAYING');
    });
  };

  const handleResumeSaved = () => {
    ensureProfileThenRun(() => {
      setPanel(null);
      wasPlayingRef.current = false;
      trackEvent('session_resume', { level: save.level, day: save.dayNumber });
      recordRunPlayed();
      engineRef.current?.resumeSavedGame();
    });
  };

  const handleStartRoute = (routeId: string) => {
    ensureProfileThenRun(() => {
      setPanel(null);
      wasPlayingRef.current = false;
      recordRunPlayed();
      engineRef.current?.startRoute(routeId);
    });
  };

  const handleStartMode = (modeId: GameModeId) => {
    if (modeId === 'KEKE_RACE') {
      setRaceModalOpen(true);
      return;
    }
    ensureProfileThenRun(() => {
      setPanel(null);
      wasPlayingRef.current = false;
      trackEvent('mode_start', { modeId });
      recordRunPlayed();
      engineRef.current?.startMode(modeId);
    });
  };

  const handleLaunchKekeRace = (bracket: RaceBracket, teamId: string) => {
    setRaceModalOpen(false);
    ensureProfileThenRun(() => {
      setPanel(null);
      wasPlayingRef.current = false;
      trackEvent('mode_start', { modeId: 'KEKE_RACE', bracket, teamId });
      recordRunPlayed();
      engineRef.current?.startMode('KEKE_RACE', { raceBracket: bracket, raceTeam: teamId });
    });
  };

  const handleStartChapter = (chapterId: string) => {
    const ch = CAREER_CHAPTERS.find((c) => c.id === chapterId);
    if (!ch) return;
    ensureProfileThenRun(() => {
      setPanel(null);
      wasPlayingRef.current = false;
      trackEvent('chapter_start', { chapterId: ch.id, modeId: ch.modeId, routeId: ch.routeId });
      recordRunPlayed();
      engineRef.current?.startMode(ch.modeId, { routeId: ch.routeId, chapterId: ch.id });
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

      {/* Full-Viewport Commercial Loading Splash (smooth crossfade handoff into live 3D Kano world) */}
      <KanoArcadeBanner loadPct={loadPct} assetsReady={assetsReady} />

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
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="leading-none">
                <span className="block font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-[#fffdf8] drop-shadow whitespace-nowrap">
                  Kano Run
                </span>
                <span className="block text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.22em] text-[#fbbf24] mt-0.5 whitespace-nowrap">
                  The Hustle of Life
                </span>
              </div>
              <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-medium text-[#fde68a]/90 whitespace-nowrap ml-1">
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
              <button
                type="button"
                onClick={() => setDriveModelsOpen(true)}
                className="hover:text-[#f59e0b] transition-colors whitespace-nowrap text-[#6ee7b7] inline-flex items-center gap-1"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                Models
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
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-2.5 md:gap-6 pointer-events-auto sm:px-4">
            <div className="max-w-lg block">
              <div className="inline-flex items-center gap-1.5 text-[10px] sm:text-xs font-semibold tracking-wider uppercase text-[#fde68a] mb-1">
                <span>
                  {save.activePowertrain === 'ELECTRIC'
                    ? 'Electric EV'
                    : save.activePowertrain === 'CNG'
                      ? 'CNG Gas'
                      : 'Petrol'}{' '}
                  · Kofar Nassarawa · 60+ Routes
                </span>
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

              {/* Challenge quick-launch row: Time Attack, Fuel Challenge & Speed Fast */}
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  disabled={!assetsReady}
                  onClick={() => handleStartMode('TIME_ATTACK')}
                  className="h-9 rounded-lg bg-[#1c120d]/92 border border-[#ef4444]/55 text-[11px] font-bold text-[#fecaca] hover:bg-[#ef4444] hover:text-[#120d0a] transition-colors disabled:opacity-50 truncate px-1.5"
                >
                  Time Attack
                </button>
                <button
                  type="button"
                  disabled={!assetsReady}
                  onClick={() => handleStartMode('FUEL_CHALLENGE')}
                  className="h-9 rounded-lg bg-[#1c120d]/92 border border-[#eab308]/55 text-[11px] font-bold text-[#fef08a] hover:bg-[#eab308] hover:text-[#120d0a] transition-colors disabled:opacity-50 truncate px-1.5"
                >
                  Fuel Challenge
                </button>
                <button
                  type="button"
                  disabled={!assetsReady}
                  onClick={() => handleStartMode('SPEED_FAST')}
                  className="h-9 rounded-lg bg-[#1c120d]/92 border border-[#ec4899]/55 text-[11px] font-bold text-[#fbcfe8] hover:bg-[#ec4899] hover:text-[#120d0a] transition-colors disabled:opacity-50 truncate px-1.5"
                >
                  Speed Fast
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

              {/* Quiet single footer line + crisp studio credit */}
              <div className="flex flex-col gap-0.5 pt-0.5 px-0.5">
                <div className="flex items-center justify-between gap-2 text-[10px] text-[#f7f2e8]/80 font-mono-num">
                  <button
                    type="button"
                    onClick={() => {
                      pendingLaunchRef.current = null;
                      setProfileModalEdit(true);
                      setProfileModalOpen(true);
                    }}
                    title="Saved players count — updates automatically as people play Kano Run"
                    className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-[#052e16]/85 border border-[#34d399]/50 text-[#a7f3d0] hover:border-[#fbbf24] hover:text-[#fde68a] transition-colors text-left"
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-[#34d399] animate-pulse shrink-0" />
                    <span className="font-bold">{totalPlayers.toLocaleString()} {totalPlayers === 1 ? 'Player' : 'Players'} Played</span>
                    <span className="text-[#fde68a]/80">· {totalRuns.toLocaleString()} {totalRuns === 1 ? 'Run' : 'Runs'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setRuffneckHubSection('all')}
                    className="text-[#fde68a] hover:text-[#f59e0b] shrink-0 font-semibold whitespace-nowrap"
                  >
                    RuffNeck Hub ↗
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2 text-[9.5px] text-[#f7f2e8]/62">
                  <span className="truncate">RuffNeck Entertainment · Hassan Zakariya</span>
                  <span className="shrink-0 whitespace-nowrap">Kano, Nigeria</span>
                </div>
                <div className="pt-1">
                  <PWAInstallButton />
                </div>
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
                ) : hud.fuel < 22 ? (
                  <div className="max-w-full sm:max-w-[540px] px-3.5 py-1 rounded-lg bg-[#451a03]/96 border-2 border-[#f97316] text-center shadow-lg truncate">
                    <span className="text-[10px] font-black uppercase text-[#fdba74] mr-1.5">
                      {save.activePowertrain === 'ELECTRIC'
                        ? 'LOW CHARGE'
                        : save.activePowertrain === 'CNG'
                          ? 'LOW CNG'
                          : 'LOW FUEL'}
                    </span>
                    <span className="text-[10px] font-semibold text-white">
                      {save.activePowertrain === 'ELECTRIC'
                        ? 'Head to a charging station to recharge battery'
                        : save.activePowertrain === 'CNG'
                          ? 'Head to a CNG gas station to refill'
                          : 'Head to the nearest fuel station to refill'}
                    </span>
                  </div>
                ) : hud.energy < 22 ? (
                  <div className="max-w-full sm:max-w-[540px] px-3.5 py-1 rounded-lg bg-[#4a1d24]/96 border-2 border-[#fb7185] text-center shadow-lg truncate">
                    <span className="text-[10px] font-black uppercase text-[#fecdd3] mr-1.5">HUNGRY</span>
                    <span className="text-[10px] font-semibold text-white">
                      Tap Top-up or pull over at a food stall to eat
                    </span>
                  </div>
                ) : hud.activeJob ? (
                  <div className="max-w-full sm:max-w-[540px] px-3.5 py-1 rounded-lg bg-[#052e16]/95 border-2 border-[#10b981] text-center shadow-lg truncate">
                    <span className="text-[10px] font-black uppercase text-[#6ee7b7] mr-1.5">AKWAI · DROP OFF</span>
                    <span className="text-[10px] font-bold text-white">
                      {hud.activeJob.destinationName}
                      {hud.distanceToTarget > 0 ? ` · ${hud.distanceToTarget}m` : ''}
                      <span className="text-[#a7f3d0] font-medium"> — slow down inside green ring</span>
                    </span>
                  </div>
                ) : hud.activeModeId === 'KEKE_RACE' ? (
                  <div className="max-w-full sm:max-w-[560px] px-3.5 py-1 rounded-lg bg-[#2e1065]/95 border-2 border-[#c084fc] text-center shadow-lg truncate">
                    <span className="text-[10px] font-black uppercase text-[#fde047] mr-1.5">
                      POS #{hud.racePosition ?? 4}/{hud.raceTotalRacers ?? 4}
                    </span>
                    <span className="text-[10px] font-semibold text-white">
                      Gate #{(hud.raceCheckpointsHit ?? 0) + 1}/10 · {hud.nextRaceGateDist ?? 0}m
                      {hud.raceRivalName ? ` · vs ${hud.raceRivalName} (${hud.raceRivalGapM ?? 0}m)` : ''}
                    </span>
                  </div>
                ) : hud.activeModeId === 'MARKET_ROAD_CHALLENGE' ? (
                  <div className="max-w-full sm:max-w-[560px] px-3.5 py-1 rounded-lg bg-[#431407]/95 border-2 border-[#fb923c] text-center shadow-lg truncate">
                    <span className="text-[10px] font-black uppercase text-[#fde047] mr-1.5">MARKET RUN</span>
                    <span className="text-[10px] font-semibold text-white">
                      {hud.runTrips} trips · {formatNaira(hud.runEarnings)} · Pick up across all 10 Kano markets
                    </span>
                  </div>
                ) : hud.activeMission && !hud.activeMission.done ? (
                  <div
                    className="max-w-full sm:max-w-[560px] px-3.5 py-1 rounded-lg bg-[#090d16]/96 border-2 text-center shadow-lg"
                    style={{ borderColor: hud.activeMission.accentHex }}
                  >
                    <div className="flex items-center justify-center gap-2 truncate text-[10px]">
                      <span className="font-black uppercase" style={{ color: hud.activeMission.accentHex }}>
                        {hud.activeMission.culture}
                      </span>
                      <span className="font-bold text-white truncate">{hud.activeMission.title}</span>
                      <span className="font-mono-num font-bold text-[#fde047] shrink-0">
                        {formatMissionValue(hud.activeMission.metric, hud.activeMission.progress)}/{formatMissionValue(hud.activeMission.metric, hud.activeMission.target)}
                      </span>
                      <span className="font-mono-num font-semibold text-[#fbbf24] shrink-0">
                        {formatMissionValue(hud.activeMission.metric, hud.activeMission.remaining)} left
                      </span>
                      <span className="font-mono-num text-[#34d399] font-bold shrink-0 hidden sm:inline">
                        +{formatNaira(hud.activeMission.rewardCash)}
                      </span>
                    </div>
                    <div className="h-[2px] w-full bg-white/15 rounded-full overflow-hidden mt-0.5">
                      <div
                        className="h-full transition-all duration-300"
                        style={{
                          width: `${Math.min(100, Math.round((hud.activeMission.progress / Math.max(1, hud.activeMission.target)) * 100))}%`,
                          backgroundColor: hud.activeMission.accentHex,
                        }}
                      />
                    </div>
                  </div>
                ) : (
                  <div className="max-w-full sm:max-w-[540px] px-3.5 py-1 rounded-lg bg-[#090d16]/94 border border-[#fbbf24]/90 text-center shadow-lg truncate">
                    <span className="text-[10px] font-black uppercase text-[#fde047] mr-1.5">NEXT JOB</span>
                    <span className="text-[10px] font-semibold text-white">
                      Follow amber road arrows{hud.distanceToTarget > 0 ? ` (${hud.distanceToTarget}m)` : ''} → board from side
                    </span>
                  </div>
                )}
              </div>
            )}

            {/* 3-2-1-GO! Live Race Countdown Overlay */}
            {hud.screen === 'PLAYING' && hud.activeModeId === 'KEKE_RACE' && (hud.raceCountdown ?? 0) > 0 && (
              <div className="fixed inset-0 z-30 pointer-events-none flex items-center justify-center">
                <div className="px-8 py-4 rounded-3xl bg-[#090d16]/90 border-2 border-[#fde047] shadow-[0_18px_48px_rgba(0,0,0,0.65)] text-center">
                  <div className="text-[11px] font-black uppercase tracking-[0.22em] text-[#c084fc]">
                    {hud.raceBracketLabel || 'Kano Street Grand Prix'} {hud.raceTeamLabel ? `· ${hud.raceTeamLabel}` : ''}
                  </div>
                  <div className="font-display text-6xl sm:text-7xl font-black text-[#fde047] leading-none mt-1">
                    {hud.raceCountdown}
                  </div>
                  <div className="text-xs font-semibold text-white/85 mt-1">
                    {Math.max(1, (hud.raceTotalRacers || 4) - 1)} rival Kekes ready on the line
                  </div>
                </div>
              </div>
            )}

            {/* First-Ride Quick Onboarding Strip (dismisses permanently once tapped) */}
            {hud.screen === 'PLAYING' && !onboardDismissed && hud.tripsCompleted === 0 && !hud.activeJob && hud.activeModeId === 'CAREER' && (
              <div className="fixed left-1/2 -translate-x-1/2 bottom-[22%] sm:bottom-[15%] z-20 pointer-events-auto max-w-[92vw] sm:max-w-[520px]">
                <div className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-[#0b0e14]/94 border border-[#fbbf24]/70 shadow-xl text-[10px] sm:text-[11px] text-[#f7f2e8]">
                  <div className="flex-1 leading-snug">
                    <strong className="text-[#fde047]">Quick Start:</strong> Follow amber arrows to waving passengers (board from the side) · Slow down inside green <strong>AKWAI</strong> drop rings · Hold <strong>Drift</strong> on turns for a boost!
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setOnboardDismissed(true);
                      try {
                        localStorage.setItem('kano_run_onboard_v1', '1');
                      } catch {
                        // ignore storage error
                      }
                    }}
                    className="shrink-0 px-2.5 py-1 rounded-lg bg-[#fbbf24] text-[#120d0a] font-extrabold text-[10px]"
                  >
                    Got it
                  </button>
                </div>
              </div>
            )}

            {/* Floating Naira Cash Money Burst VFX on Passenger Drop-Off */}
            {hud.screen === 'PLAYING' && hud.boardingEvent?.kind === 'DROPPING' && hud.boardingEvent.amount && (
              <div
                key={`money-${hud.boardingEvent.id}`}
                className="fixed left-1/2 -translate-x-1/2 top-[28%] z-30 pointer-events-none flex flex-col items-center money-float"
              >
                <div className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#052e16]/95 border-2 border-[#34d399] shadow-[0_10px_28px_rgba(16,185,129,0.45)]">
                  <Banknote className="w-5 h-5 text-[#34d399]" />
                  <span className="font-mono-num text-lg font-extrabold text-[#fef08a]">
                    +{formatNaira(hud.boardingEvent.amount)}
                  </span>
                  <span className="text-[10px] font-black uppercase tracking-wider text-[#6ee7b7]">
                    CASH
                  </span>
                </div>
                <span className="mt-0.5 text-[11px] font-extrabold text-[#a7f3d0] drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
                  Akwai! Money earned{hud.lastTripSummary?.xpGain ? ` · +${hud.lastTripSummary.xpGain} pts` : ''}
                </span>
              </div>
            )}

            {/* Live Roadside Passenger Callout Banner (only when top slot is free so two banners NEVER stack!) */}
            {hud.screen === 'PLAYING' && hud.streetChatter && !hud.boardingEvent && !hud.notification && !hud.lastTripSummary && (
              <div className="w-full flex justify-center pointer-events-none">
                <div
                  key={hud.streetChatter.id}
                  className="max-w-full sm:max-w-[520px] px-3 py-0.5 rounded-lg bg-[#090d16]/92 border text-center shadow-md truncate"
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
            <div className="flex flex-col gap-1 sm:gap-2 max-w-[132px] sm:max-w-[265px] min-w-0 pointer-events-auto">
              <div className="hud-card-gold px-2 py-1 sm:px-3.5 sm:py-2.5 rounded-lg sm:rounded-xl">
                <div className="flex items-baseline justify-between gap-1 sm:gap-2">
                  <span className="font-mono-num text-sm sm:text-xl font-bold text-[#f59e0b]">
                    {formatNaira(hud.cash)}
                  </span>
                  <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => engineRef.current?.cycleWeather()}
                      title={`Weather: ${hud.weatherLabel} (${hud.weatherMode}) — tap to switch`}
                      className="inline-flex items-center gap-1 px-1 py-0.5 sm:px-1.5 rounded bg-[#f7f2e8]/10 hover:bg-[#f7f2e8]/20 text-[9px] sm:text-[10px] font-semibold transition-colors cursor-pointer"
                      style={{
                        color:
                          hud.weather === 'HARMATTAN'
                            ? '#fbbf24'
                            : hud.weather === 'RAIN'
                              ? '#7dd3fc'
                              : hud.weather === 'STORM'
                                ? '#c4b5fd'
                                : '#fde68a',
                      }}
                    >
                      {hud.weather === 'HARMATTAN' ? (
                        <Wind className="w-2.5 h-2.5" aria-hidden="true" />
                      ) : hud.weather === 'RAIN' ? (
                        <CloudRain className="w-2.5 h-2.5" aria-hidden="true" />
                      ) : hud.weather === 'STORM' ? (
                        <CloudLightning className="w-2.5 h-2.5" aria-hidden="true" />
                      ) : (
                        <Sun className="w-2.5 h-2.5" aria-hidden="true" />
                      )}
                      <span className="hidden sm:inline">{hud.weatherLabel}</span>
                    </button>
                    <span className="text-[9px] sm:text-xs font-mono-num text-[#f7f2e8]/75 shrink-0">
                      {hud.clockLabel}
                    </span>
                  </div>
                </div>
                <div className="hidden sm:flex items-center justify-between gap-1.5 text-[10px] font-mono-num text-[#93c5fd]/90 mt-0.5">
                  <span className="truncate">Bank {formatNaira(hud.bankBalance ?? 8000)}</span>
                  <span
                    className={`shrink-0 ${
                      hud.dailyEarnings >= (hud.dailyBalanceTarget ?? 3500)
                        ? 'text-[#34d399]'
                        : 'text-[#fde68a]/85'
                    }`}
                  >
                    Bal {Math.min(100, Math.round((hud.dailyEarnings / (hud.dailyBalanceTarget ?? 3500)) * 100))}%
                  </span>
                </div>
                <div className="flex items-center gap-1 sm:gap-1.5 text-[8.5px] sm:text-[11px] text-[#f7f2e8]/78 mt-0.5 font-mono-num">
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
                <div className="h-0.5 sm:h-1 rounded bg-[#f7f2e8]/12 mt-1 sm:mt-1.5 overflow-hidden">
                  <div
                    className="h-full bg-[#f59e0b] transition-all"
                    style={{ width: `${Math.min(100, (hud.xp / Math.max(1, hud.xpToNext)) * 100)}%` }}
                  />
                </div>
              </div>

              {/* Live Naija Cultural Mission Pill (shows ready cash alerts immediately, even on mobile!) */}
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
                  className={`${hud.activeMission.done || hud.activeMission.readyCount > 0 ? 'block' : 'hidden sm:block'} hud-card text-left px-2.5 py-1.5 sm:px-3 sm:py-2 rounded-xl transition-colors hover:border-[#34d399]`}
                  style={{ borderColor: hud.activeMission.done ? '#34d399' : undefined }}
                >
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className="font-bold uppercase tracking-wide" style={{ color: hud.activeMission.done ? '#34d399' : hud.activeMission.accentHex }}>
                      {hud.activeMission.done ? 'CASH READY' : hud.activeMission.culture}
                    </span>
                    <span className="font-mono-num font-bold text-[#fde68a]">
                      {hud.activeMission.done
                        ? `+${formatNaira(hud.activeMission.rewardCash)}`
                        : `${formatMissionValue(hud.activeMission.metric, hud.activeMission.remaining)} left`}
                    </span>
                  </div>
                  <div className="text-[11px] font-semibold text-[#fdf8ef] truncate mt-0.5 flex items-center justify-between gap-1.5">
                    <span className="truncate">{hud.activeMission.title}</span>
                    {!hud.activeMission.done && hud.activeMission.readyCount > 0 && (
                      <span className="shrink-0 text-[9px] font-black text-[#34d399]">
                        {hud.activeMission.readyCount} ready
                      </span>
                    )}
                  </div>
                  <div className="h-1 rounded bg-[#f7f2e8]/12 mt-1 overflow-hidden">
                    <div
                      className="h-full transition-all"
                      style={{
                        width: `${Math.min(100, Math.round((hud.activeMission.progress / Math.max(1, hud.activeMission.target)) * 100))}%`,
                        backgroundColor: hud.activeMission.done ? '#34d399' : hud.activeMission.accentHex,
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
                  {hud.ghostActive && <span className="text-[#fde047] font-bold">GHOST</span>}
                  {hud.runCombo > 1 && <span className="text-[#34d399] font-bold">{hud.runCombo}x</span>}
                </div>
              )}

              {/* Single Merged Turn Signal & Distance Pill (compact on phones for open billboard view) */}
              {(hud.navHint || hud.distanceToTarget > 0) && (
                <div className="flex items-center gap-1.5 px-2 py-0.5 sm:px-3 sm:py-1.5 rounded-lg bg-[#140e0a]/90 border border-[#f59e0b]/65 text-[9.5px] sm:text-xs font-extrabold text-[#fef08a] shadow-md max-w-full">
                  <span
                    className={`text-[11px] sm:text-base leading-none shrink-0 ${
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
                <div className="px-1.5 py-0.5 rounded bg-[#78350f]/88 border border-[#fbbf24]/60 text-[9px] font-bold text-[#fef3c7] inline-block">
                  Sand Area · 1.55x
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
                <div className="hidden px-2.5 py-1 rounded-lg bg-[#064e3b]/94 border border-[#34d399] text-[10px] font-bold text-[#d1fae5]">
                  Queue Stop · {hud.activeQueueStop.waitingCount} → {hud.activeQueueStop.destinationName} (+₦{hud.activeQueueStop.bonus})
                </div>
              )}

              {hud.activeMarketTicket && (
                <div className="hidden sm:block px-2 py-0.5 rounded-lg bg-[#064e3b]/92 border border-[#facc15]/70 text-[10px] font-semibold text-[#fef08a]">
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
              <div className="relative flex items-center gap-1 sm:gap-1.5">
                <button
                  type="button"
                  title="Kano Hustler Phone — News, Calls & Wallet"
                  aria-label="Open Kano Phone"
                  onClick={() => {
                    setHudMenuOpen(false);
                    engineRef.current?.setScreen('PAUSED');
                    setPhoneOpen(true);
                  }}
                  className="w-7 h-7 sm:w-auto sm:h-9 sm:px-2.5 flex items-center justify-center gap-1.5 rounded-lg bg-[#140e0a]/94 border border-[#34d399]/65 text-[#a7f3d0] text-[11px] font-semibold hover:bg-[#10b981] hover:text-[#052e16] transition-colors whitespace-nowrap"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Phone</span>
                </button>
                <button
                  type="button"
                  title="Game Menu"
                  aria-label="Open Game Menu"
                  onClick={() => setHudMenuOpen((v) => !v)}
                  className="relative w-7 h-7 sm:w-auto sm:h-9 sm:px-2.5 flex items-center justify-center gap-1.5 rounded-lg bg-[#140e0a]/94 border border-[#f59e0b]/70 text-[#fde68a] text-[11px] font-semibold hover:bg-[#f59e0b] hover:text-[#120d0a] transition-colors whitespace-nowrap"
                >
                  <Menu className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  <span className="hidden sm:inline">Menu</span>
                  {!settingsSeen && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#f59e0b]" aria-hidden="true" />
                  )}
                </button>
                <button
                  type="button"
                  title={hud.screen === 'PAUSED' ? 'Resume' : 'Pause'}
                  aria-label={hud.screen === 'PAUSED' ? 'Resume Game' : 'Pause Game'}
                  onClick={() => {
                    setHudMenuOpen(false);
                    engineRef.current?.setScreen(hud.screen === 'PAUSED' ? 'PLAYING' : 'PAUSED');
                  }}
                  className="w-7 h-7 sm:w-9 sm:h-9 flex items-center justify-center rounded-lg bg-[#140e0a]/94 border border-[var(--border-hairline)] hover:border-[#f59e0b]"
                >
                  {hud.screen === 'PAUSED' ? <Play className="w-3 h-3 sm:w-4 sm:h-4" /> : <Pause className="w-3 h-3 sm:w-4 sm:h-4" />}
                </button>

                {/* Crisp grouped Menu popover drawer — faster 1-tap navigation, zero backdrop-blur */}
                {hudMenuOpen && (
                  <div className="absolute right-0 top-10 sm:top-11 z-40 w-52 rounded-xl bg-[#160f0b] border border-[#f59e0b]/55 shadow-2xl p-2 space-y-2 text-xs font-semibold text-[#f7f2e8]">
                    {[
                      {
                        title: 'Drive & Compete',
                        items: [
                          { label: 'Modes & Races', icon: <Trophy className="w-3.5 h-3.5 text-[#fbbf24]" />, action: () => openPanel('MODES') },
                          { label: 'Routes (60+)', icon: <MapPin className="w-3.5 h-3.5 text-[#38bdf8]" />, action: () => openPanel('ROUTES') },
                          { label: 'Rewards & Top 3', icon: <Crown className="w-3.5 h-3.5 text-[#fde047]" />, action: () => openPanel('CHALLENGES') },
                        ],
                      },
                      {
                        title: 'Garage & Life',
                        items: [
                          { label: 'Garage & Fleet', icon: <Wrench className="w-3.5 h-3.5 text-[#10b981]" />, action: () => openPanel('GARAGE') },
                          { label: 'Life & Hustle', icon: <Coffee className="w-3.5 h-3.5 text-[#f472b6]" />, action: () => openPanel('LIFE') },
                          { label: 'Paint Shop', icon: <Palette className="w-3.5 h-3.5 text-[#c084fc]" />, action: () => openPanel('SHOP') },
                        ],
                      },
                      {
                        title: 'Audio & Tools',
                        items: [
                          {
                            label: 'Voice Studio',
                            icon: <Mic className="w-3.5 h-3.5 text-[#fb923c]" />,
                            action: () => {
                              engineRef.current?.setScreen('PAUSED');
                              setVoiceStudioOpen(true);
                            },
                          },
                          { label: t.settings, icon: <Settings className="w-3.5 h-3.5 text-[#fde68a]" />, action: () => openPanel('SETTINGS') },
                        ],
                      },
                    ].map((group, gi) => (
                      <div key={group.title} className={gi > 0 ? 'pt-1.5 border-t border-white/10' : ''}>
                        <div className="px-2 pb-1 text-[9px] font-black uppercase tracking-wider text-[#fde68a]/60">
                          {group.title}
                        </div>
                        <div className="space-y-0.5">
                          {group.items.map((item) => (
                            <button
                              key={item.label}
                              type="button"
                              onClick={() => {
                                setHudMenuOpen(false);
                                item.action();
                              }}
                              className="w-full min-h-[34px] px-2 rounded-lg flex items-center gap-2.5 hover:bg-[#2a1d15] transition-colors text-left"
                            >
                              {item.icon}
                              <span>{item.label}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <Minimap hud={hud} colorblind={colorblind} />
              {/* Ultra-Slim Mobile Radio Chip tucked under Minimap — keeps road 100% open! */}
              <div
                className="flex sm:hidden items-center gap-1 px-1.5 py-0.5 rounded-lg bg-[#090d16]/94 border max-w-[104px]"
                style={{ borderColor: hud.radio.enabled ? `${hud.radio.accentHex}99` : '#334155' }}
              >
                <button
                  type="button"
                  aria-label={hud.radio.enabled ? 'Mute Radio' : 'Turn on Radio'}
                  onClick={() => engineRef.current?.toggleRadio()}
                  className="w-4 h-4 shrink-0 flex items-center justify-center rounded bg-[#201610]"
                  style={{ color: hud.radio.enabled ? hud.radio.accentHex : '#a8a29e' }}
                >
                  <Radio className="w-2.5 h-2.5" />
                </button>
                <button
                  type="button"
                  aria-label="Choose radio station"
                  onClick={() => setRadioPickerOpen((v) => !v)}
                  className="min-w-0 flex-1 leading-none text-left"
                >
                  <span
                    className="font-mono-num text-[8.5px] font-bold truncate block"
                    style={{ color: hud.radio.enabled ? hud.radio.accentHex : '#a8a29e' }}
                  >
                    {hud.radio.enabled ? hud.radio.frequency : 'Radio'}
                  </span>
                </button>
                <button
                  type="button"
                  aria-label="Next radio station"
                  onClick={() => engineRef.current?.nextRadioStation()}
                  className="w-4 h-4 shrink-0 flex items-center justify-center rounded bg-[#1e293b] text-white"
                >
                  <SkipForward className="w-2.5 h-2.5" />
                </button>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (hud.screen === 'PLAYING') engineRef.current?.setScreen('PAUSED');
                  setRuffneckHubSection('all');
                }}
                className="hidden sm:inline-flex pointer-events-auto self-end items-center gap-1 px-2 py-0.5 rounded-md bg-[#090d16]/90 border border-[#f59e0b]/55 text-[10px] font-bold text-[#fde68a] hover:bg-[#f59e0b] hover:text-[#120d0a] transition-colors shadow whitespace-nowrap"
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
                  className="hidden sm:inline-flex pointer-events-auto self-end items-center gap-1 px-2 py-0.5 rounded-md bg-[#10b981]/92 text-[#051a12] text-[9px] font-extrabold shadow hover:bg-[#34d399] transition-colors max-w-[130px] truncate"
                  title="Inspect nearby billboard service"
                >
                  <span className="truncate">Sign: {hud.nearbyAdLabel || 'View'}</span>
                </button>
              )}
            </div>
            </div>
          </div>

          {/* Center-bottom Interactive Drive-Up Stop (Fuel, Repair, Eat, Shop, POS & ATM) */}
          {hud.activeStreetStop && hud.screen === 'PLAYING' ? (
            <div
              className="fixed left-1/2 -translate-x-1/2 z-20 pointer-events-auto max-w-[94vw] sm:max-w-[520px]"
              style={{
                bottom: save.settings.touchControls
                  ? 'max(9.2rem, calc(env(safe-area-inset-bottom) + 8.3rem))'
                  : 'max(4.5rem, env(safe-area-inset-bottom))',
              }}
            >
              <div
                className="rounded-2xl bg-[#110c09]/95 border px-3 py-2 shadow-2xl"
                style={{ borderColor: `${hud.activeStreetStop.accentHex}99` }}
              >
                <div className="flex items-center gap-2 mb-1.5">
                  <span
                    className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0 text-[#120d0a]"
                    style={{ backgroundColor: hud.activeStreetStop.accentHex }}
                  >
                    {hud.activeStreetStop.kind === 'fuel' && <Fuel className="w-3.5 h-3.5" />}
                    {hud.activeStreetStop.kind === 'repair' && <Wrench className="w-3.5 h-3.5" />}
                    {hud.activeStreetStop.kind === 'food' && <Utensils className="w-3.5 h-3.5" />}
                    {hud.activeStreetStop.kind === 'shop' && <Store className="w-3.5 h-3.5" />}
                    {(hud.activeStreetStop.kind === 'pos' || hud.activeStreetStop.kind === 'atm') && (
                      <Landmark className="w-3.5 h-3.5" />
                    )}
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-[#f7f2e8] truncate leading-tight">
                      {hud.activeStreetStop.name}
                    </div>
                    <div className="text-[10px] text-[#f7f2e8]/70 truncate leading-tight">
                      {hud.activeStreetStop.subtitle}
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5 justify-center">
                  {hud.activeStreetStop.actions.map((act) => (
                    <button
                      key={act.id}
                      type="button"
                      onClick={() => engineRef.current?.performStreetStopAction(act.id)}
                      className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-[#120d0a] hover:brightness-110 active:scale-[0.98] transition leading-tight whitespace-nowrap"
                      style={{ backgroundColor: hud.activeStreetStop!.accentHex }}
                    >
                      <span>{act.label}</span>
                      {act.sublabel && (
                        <span className="ml-1 opacity-80 font-mono-num text-[10px]">{act.sublabel}</span>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : hud.nearStation && hud.screen === 'PLAYING' ? (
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
          ) : null}

          {/* Context Action Chips: tucked on far-left above compact speedometer on phones (NEVER over the Keke roof!) */}
          {hud.screen === 'PLAYING' && !hud.driverIntroActive && !lifeInteraction && (
            <div
              className="fixed left-2 sm:left-1/2 sm:-translate-x-1/2 z-20 flex flex-wrap items-center justify-start sm:justify-center gap-1 pointer-events-auto max-w-[58vw] sm:max-w-[92vw]"
              style={{
                bottom: save.settings.touchControls
                  ? 'max(6.85rem, calc(env(safe-area-inset-bottom) + 6.5rem))'
                  : 'max(5.5rem, env(safe-area-inset-bottom))',
              }}
            >
              {hud.onFoot && (
                <div className="flex items-center gap-1 px-2 py-0.5 sm:py-1 rounded-lg sm:rounded-xl bg-[#082f49]/95 border border-[#38bdf8]/60 text-[9px] sm:text-[10px] font-bold text-[#e0f2fe]">
                  <span className="truncate">KEKE {hud.kekeDistM ?? 0}m</span>
                  <button
                    type="button"
                    onClick={() =>
                      (hud.kekeDistM ?? 0) <= 8.5
                        ? engineRef.current?.toggleOnFoot()
                        : engineRef.current?.returnToKeke()
                    }
                    className="px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-md bg-[#38bdf8] text-[#082f49] font-black text-[9px] sm:text-[10px] whitespace-nowrap"
                  >
                    {(hud.kekeDistM ?? 0) <= 8.5 ? 'Enter' : 'Return'}
                  </button>
                </div>
              )}
              {!hud.onFoot && hud.speedKmh < 18 && !hud.activeStreetStop && !hud.nearStation && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.toggleOnFoot()}
                  className="px-2 py-1 sm:px-3 sm:py-1.5 rounded-lg sm:rounded-xl bg-[#0f172a]/90 border border-white/25 text-[#fde68a] font-bold text-[9.5px] sm:text-[11px] shadow-lg whitespace-nowrap hover:border-[#f59e0b]"
                >
                  Step Out
                </button>
              )}
              {hud.nearLifePlace && (
                <button
                  type="button"
                  onClick={() => {
                    const place = engineRef.current?.getNearLifePlace();
                    if (place) {
                      setLifeInteraction({ kind: place.kind, place });
                    }
                  }}
                  className="px-2.5 py-1 sm:px-3.5 sm:py-1.5 rounded-lg sm:rounded-xl text-[#090d16] font-extrabold text-[9.5px] sm:text-[11px] shadow-lg whitespace-nowrap"
                  style={{ backgroundColor: hud.nearLifePlace.accentHex }}
                >
                  {hud.nearLifePlace.kind === 'HOME'
                    ? 'Home'
                    : hud.nearLifePlace.kind === 'MOSQUE'
                      ? 'Mosque'
                      : hud.nearLifePlace.kind === 'CHURCH'
                        ? 'Church'
                        : hud.nearLifePlace.name.split(' ')[0]}
                </button>
              )}
              {hud.nearNpcTalk && (
                <button
                  type="button"
                  onClick={() => {
                    const topic = engineRef.current?.getNextOpinionTopic();
                    if (topic) {
                      setLifeInteraction({
                        kind: 'OPINION',
                        topic,
                        npcName: hud.nearNpcTalk?.name || topic.npcRole,
                      });
                    }
                  }}
                  className="px-2 py-1 sm:px-3 sm:py-1.5 rounded-lg sm:rounded-xl bg-[#1e293b]/95 border border-[#fbbf24]/50 text-[#fef08a] font-bold text-[9.5px] sm:text-[11px] shadow-lg whitespace-nowrap"
                >
                  Talk
                </button>
              )}
              {hud.canFightKarota && !hud.karotaFight && (
                <button
                  type="button"
                  onClick={() => engineRef.current?.startKarotaFight()}
                  className="px-2 py-1 sm:px-3 sm:py-1.5 rounded-lg sm:rounded-xl bg-[#dc2626] border border-[#fca5a5] text-white font-black text-[9.5px] sm:text-[11px] shadow-lg whitespace-nowrap"
                >
                  {hud.onFoot ? 'Punch KAROTA' : 'Fight KAROTA'}
                </button>
              )}
              {Boolean(hud.shieldSec || hud.turboSec || hud.gems || hud.nearMissCount) && (
                <div className="flex items-center gap-1 rounded-lg bg-[#090d16]/88 border border-white/15 px-1.5 py-0.5 text-[8.5px] sm:text-[10px] font-bold">
                  {Boolean(hud.shieldSec) && <span className="text-[#38bdf8]">SHD {hud.shieldSec}s</span>}
                  {Boolean(hud.turboSec) && <span className="text-[#fb7185]">TRB {hud.turboSec}s</span>}
                  {Boolean(hud.gems) && <span className="text-[#34d399]">GEM {hud.gems}</span>}
                  {Boolean(hud.nearMissCount) && <span className="text-[#fde047]">DODGE {hud.nearMissCount}</span>}
                </div>
              )}
            </div>
          )}

          {/* Bottom-Left Ultra-Compact Speedometer Strip on mobile (never covers Keke!) */}
          <div
            className="fixed z-20 pointer-events-none"
            style={{
              left: 'max(0.45rem, env(safe-area-inset-left))',
              bottom: save.settings.touchControls
                ? 'max(3.55rem, calc(env(safe-area-inset-bottom) + 3.4rem))'
                : 'max(0.85rem, env(safe-area-inset-bottom))',
            }}
          >
            <div className="px-1.5 py-1 sm:px-4 sm:py-3 rounded-lg sm:rounded-xl bg-[#090d16]/88 border border-[var(--border-hairline)] min-w-[104px] max-w-[150px] sm:max-w-none sm:min-w-[186px]">
              <div className="flex items-baseline justify-between gap-1 sm:gap-2">
                <div className="flex items-baseline gap-1">
                  <span className="font-display text-base sm:text-4xl font-extrabold font-mono-num leading-none text-[#f7f2e8]">
                    {hud.speedKmh}
                  </span>
                  <div className="text-[7.5px] sm:text-[11px] text-[#f7f2e8]/75 leading-tight flex sm:block items-center gap-0.5">
                    <span>km/h</span>
                    <span className="font-mono-num font-bold text-[#f59e0b]">G{hud.gear}</span>
                  </div>
                </div>
                <div className="flex sm:hidden items-center gap-1 text-[7.5px] font-mono-num text-[#f7f2e8]/80">
                  <span className={hud.fuel < 22 ? 'text-[#f87171]' : 'text-[#fde68a]'}>F{Math.round(hud.fuel)}</span>
                  <span className="text-[#6ee7b7]">B{Math.round(hud.health)}</span>
                  <span className={hud.energy < 25 ? 'text-[#f87171]' : 'text-[#fbbf24]'}>E{Math.round(hud.energy)}</span>
                </div>
              </div>
              {/* RPM Bar */}
              <div className="h-1 sm:h-1.5 rounded bg-[#f7f2e8]/12 mt-1 sm:mt-2 overflow-hidden">
                <div
                  className="h-full transition-all"
                  style={{
                    width: `${Math.round(hud.rpmRatio * 100)}%`,
                    backgroundColor: hud.rpmRatio > 0.85 ? '#ef4444' : '#f59e0b',
                  }}
                />
              </div>
              {/* Fuel, Body & Energy bars (sm+ full bars; mobile shows inline compact row above) */}
              <div className="hidden sm:grid grid-cols-3 gap-2 mt-2.5 text-[10px] font-mono-num text-[#f7f2e8]/75">
                <div>
                  <div className="flex justify-between mb-0.5">
                    <span className="inline-flex items-center gap-0.5">
                      {save.activePowertrain === 'ELECTRIC' && <Zap className="w-2.5 h-2.5 text-[#38bdf8]" />}
                      {save.activePowertrain === 'ELECTRIC'
                        ? 'BAT'
                        : save.activePowertrain === 'CNG'
                          ? 'CNG'
                          : 'F'}
                    </span>
                    <span>{Math.round(hud.fuel)}%</span>
                  </div>
                  <div className="h-1 rounded bg-[#f7f2e8]/12 overflow-hidden">
                    <div
                      className="h-full"
                      style={{
                        width: `${Math.round(hud.fuel)}%`,
                        backgroundColor:
                          hud.fuel < 22
                            ? '#ef4444'
                            : save.activePowertrain === 'ELECTRIC'
                              ? '#38bdf8'
                              : save.activePowertrain === 'CNG'
                                ? '#34d399'
                                : '#f59e0b',
                      }}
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
              <div className="flex items-center gap-1 mt-1 pt-1 sm:mt-1.5 sm:pt-1.5 border-t border-white/10 pointer-events-auto">
                <button
                  type="button"
                  title="Pull over to rest & cool Keke engine"
                  onClick={() => engineRef.current?.toggleRestAndCool()}
                  className={`flex-1 inline-flex items-center justify-center gap-0.5 sm:gap-1 px-1 py-0.5 sm:px-1.5 sm:py-1 rounded-md sm:rounded-lg border text-[8px] sm:text-[10px] font-bold font-mono-num transition-colors ${
                    hud.isResting
                      ? 'bg-[#065f46] border-[#34d399] text-[#d1fae5]'
                      : hud.engineOverheated || (hud.engineTemp ?? 38) >= 82
                        ? 'bg-[#7f1d1d] border-[#ef4444] text-[#fef08a] animate-pulse'
                        : 'bg-[#1a130e] border-white/15 text-[#fde68a] hover:border-[#f59e0b]'
                  }`}
                >
                  {hud.isResting ? (
                    <Snowflake className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#6ee7b7]" />
                  ) : (
                    <Thermometer className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                  )}
                  <span>
                    {hud.isResting
                      ? 'Cool'
                      : `${Math.round(hud.engineTemp ?? 38)}°`}
                  </span>
                </button>
                <button
                  type="button"
                  title="Roadside snacks: Pure water, sugarcane, groundnuts, roasted corn"
                  onClick={() => setSnackMenuOpen((v) => !v)}
                  className={`inline-flex items-center justify-center gap-0.5 sm:gap-1 px-1.5 py-0.5 sm:px-2 sm:py-1 rounded-md sm:rounded-lg border text-[8px] sm:text-[10px] font-bold transition-colors ${
                    snackMenuOpen
                      ? 'bg-[#f59e0b] border-[#f59e0b] text-[#120d0a]'
                      : 'bg-[#1a130e] border-white/15 text-[#fde68a] hover:border-[#f59e0b]'
                  }`}
                >
                  <ShoppingBag className="w-2.5 h-2.5 sm:w-3 sm:h-3" />
                  <span className="hidden sm:inline">Top-up</span>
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
                        ? `MANUAL FM · ${hud.radio.stationIndex + 1}/${KANO_RADIO_STATIONS.length}`
                        : 'Muted'}
                    </div>
                  </div>
                </button>
                <span
                  title="Manual station lock — stations never auto-switch"
                  className="w-7 h-7 shrink-0 flex items-center justify-center rounded-lg bg-[#1e293b] text-[#fbbf24]"
                >
                  <Repeat1 className="w-3.5 h-3.5" />
                </span>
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
                <div className="flex items-center justify-between gap-2 px-0.5 pt-0.5 border-t border-white/10">
                  <span className="text-[9px] text-[#f7f2e8]/65 truncate">
                    {hud.radio.customTrackName ? `Track: ${hud.radio.customTrackName}` : 'Full track playback'}
                  </span>
                  <span
                    className="text-[9px] font-mono-num font-bold uppercase tracking-wider shrink-0"
                    style={{ color: hud.radio.accentHex }}
                  >
                    LIVE · ∞
                  </span>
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
                      Unlimited playback · zero time limit{hud.radio.customTrackName ? ` · Playing: ${hud.radio.customTrackName}` : ''}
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
                  <div className="flex-1 min-h-[38px] rounded-lg px-3 text-xs font-semibold border border-[#f59e0b]/45 bg-[#241a13] text-[#fde68a] flex items-center justify-center gap-1.5">
                    <Repeat1 className="w-3.5 h-3.5" />
                    Manual Station Lock · Repeat Only
                  </div>
                  <button
                    type="button"
                    onClick={() => audioUploadRef.current?.click()}
                    title="Add your own full-length MP3 tracks"
                    className="h-[38px] px-2.5 rounded-lg bg-[#241a13] border border-[#f59e0b]/40 flex items-center justify-center gap-1 text-[11px] font-bold text-[#fde68a] hover:bg-[#f59e0b] hover:text-[#120d0a] transition-colors shrink-0"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span className="hidden sm:inline">Add MP3</span>
                  </button>
                  <input
                    ref={audioUploadRef}
                    type="file"
                    accept="audio/*,.mp3,.m4a,.ogg,.wav"
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      if (e.target.files && e.target.files.length > 0) {
                        engineRef.current?.loadUserAudioFiles(e.target.files);
                        e.target.value = '';
                      }
                    }}
                  />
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
                          <div className="inline-flex items-center gap-1.5 shrink-0">
                            <div className="flex items-end gap-[2px] h-2.5" aria-hidden="true">
                              <span className="w-[2px] h-full rounded-sm eq-bar" style={{ backgroundColor: st.accentHex }} />
                              <span className="w-[2px] h-full rounded-sm eq-bar eq-bar-2" style={{ backgroundColor: st.accentHex }} />
                              <span className="w-[2px] h-full rounded-sm eq-bar eq-bar-3" style={{ backgroundColor: st.accentHex }} />
                            </div>
                            <span
                              className="text-[10px] font-mono-num font-bold"
                              style={{ color: st.accentHex }}
                            >
                              LIVE · ∞
                            </span>
                          </div>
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
                aria-label="Switch Portrait or Landscape Display"
                onClick={() => {
                  const cur = save.settings.displayOrientation || 'AUTO';
                  const next = cur === 'AUTO' ? 'PORTRAIT' : cur === 'PORTRAIT' ? 'LANDSCAPE' : 'AUTO';
                  mutateSave((prev) => ({
                    ...prev,
                    settings: { ...prev.settings, displayOrientation: next },
                  }));
                  try {
                    const orient = screen.orientation as ScreenOrientation & {
                      lock?: (o: string) => Promise<void>;
                      unlock?: () => void;
                    };
                    if (next === 'PORTRAIT') void orient.lock?.('portrait').catch(() => {});
                    else if (next === 'LANDSCAPE') void orient.lock?.('landscape').catch(() => {});
                    else orient.unlock?.();
                  } catch {
                    // Browser orientation lock unavailable
                  }
                }}
                className="h-10 px-2.5 flex items-center gap-1 rounded-xl bg-[#140e0a]/88 border border-[var(--border-hairline)] text-[10px] font-bold hover:border-[#f59e0b]"
              >
                {save.settings.displayOrientation || 'AUTO'}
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
              onClick={() => setDriveModelsOpen(true)}
              className="w-full min-h-[40px] inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-[#201610] border border-[#34d399]/50 text-xs font-semibold text-[#6ee7b7] hover:border-[#34d399]"
            >
              <FolderOpen className="w-3.5 h-3.5" /> Google Drive Models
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
          totalRuns={totalRuns}
          leaderboardRows={combinedLeaderboard}
          cloudSignedIn={Boolean(cloudUser?.emailVerified)}
          onSignInGoogle={() => void handleSignInGoogle()}
          onStartRoute={handleStartRoute}
          onStartMode={handleStartMode}
          onStartChapter={handleStartChapter}
          onTestHorn={() => engineRef.current?.honk()}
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

        {driveModelsOpen && (
          <DriveModelsModal onClose={() => setDriveModelsOpen(false)} />
        )}
      </Suspense>

      {/* Prayer Time & Sunday Church Service Alert Banner */}
      {hud.prayerAlert && hud.screen === 'PLAYING' && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-40 w-[92vw] max-w-md pointer-events-auto">
          <div
            className="rounded-2xl border-2 px-4 py-3 shadow-2xl flex items-start justify-between gap-3"
            style={{
              backgroundColor: hud.prayerAlert.kind === 'ISLAMIC' ? '#052e16' : '#082f49',
              borderColor: hud.prayerAlert.kind === 'ISLAMIC' ? '#10b981' : '#38bdf8',
            }}
          >
            <div>
              <div className="text-[10px] font-black uppercase tracking-wider text-[#fef08a]">
                {hud.prayerAlert.kind === 'ISLAMIC' ? 'Daily Prayer Alert' : 'Sunday Service Alert'} · {hud.prayerAlert.timeLabel}
              </div>
              <div className="text-sm font-black text-white">{hud.prayerAlert.title}</div>
              <p className="text-[11px] text-white/85 mt-0.5 leading-snug">{hud.prayerAlert.message}</p>
            </div>
            <button
              type="button"
              onClick={() => engineRef.current?.dismissPrayerAlert()}
              className="shrink-0 px-2.5 py-1 rounded-lg bg-white/15 text-white text-[10px] font-bold"
            >
              OK
            </button>
          </div>
        </div>
      )}

      {/* Passenger Excuse Etiquette Prompt (when buying/stopping with onboard passengers) */}
      {hud.pendingEtiquettePrompt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 pointer-events-auto">
          <div className="w-full max-w-sm rounded-2xl bg-[#140e0a] border-2 border-[#f59e0b] p-5 space-y-3 shadow-2xl">
            <h3 className="font-display text-xl font-black text-[#fef08a]">
              Passengers Are Onboard!
            </h3>
            <p className="text-xs text-[#f7f2e8]/90 leading-relaxed">
              You have <strong>{hud.pendingEtiquettePrompt.passengerCount}</strong> passenger(s) onboard (
              <strong>{hud.pendingEtiquettePrompt.leadPassenger}</strong>) while trying to{' '}
              <strong>{hud.pendingEtiquettePrompt.actionLabel}</strong>. Ask politely first?
            </p>
            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={() => engineRef.current?.resolveEtiquetteChoice(true)}
                className="w-full py-2.5 rounded-xl bg-[#10b981] text-[#052e16] font-black text-xs"
              >
                Apologize &amp; Ask Politely (“Dan Allah ku yi hakuri…”)
              </button>
              <button
                type="button"
                onClick={() => engineRef.current?.resolveEtiquetteChoice(false)}
                className="w-full py-2.5 rounded-xl bg-[#7f1d1d] border border-[#f87171]/60 text-white font-bold text-xs"
              >
                Buy Without Asking (Passengers Will Complain)
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Keke NAPEP Race Selector Modal: Tribe Cup (Hausa/Yoruba/Igbo) vs Political Party Cup (NDC/APC/PDP/ADC) */}
      {raceModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Choose Keke NAPEP Race Cup"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#160f0b] border-2 border-[#a855f7]/70 p-5 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 className="font-display text-2xl font-extrabold text-[#f7f2e8]">
                  Keke NAPEP Race Cup
                </h2>
                <p className="text-xs text-[#f7f2e8]/72">
                  Pick your bracket and choose your Keke team colors!
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRaceModalOpen(false)}
                className="w-9 h-9 rounded-xl border border-white/15 flex items-center justify-center text-[#f7f2e8] hover:bg-white/10"
                aria-label="Close race selector"
              >
                ×
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setSelectedRaceBracket('TRIBE');
                  setSelectedRaceTeamId('tribe-hausa');
                }}
                className={`py-2.5 rounded-xl border font-bold text-xs transition-colors ${
                  selectedRaceBracket === 'TRIBE'
                    ? 'bg-[#f59e0b] text-[#120d0a] border-[#fde047]'
                    : 'bg-[#241811] text-[#f7f2e8] border-white/15 hover:border-[#f59e0b]/60'
                }`}
              >
                Tribe Cup (3 Racers)
                <div className="text-[10px] font-normal opacity-85">Hausa · Yoruba · Igbo</div>
              </button>
              <button
                type="button"
                onClick={() => {
                  setSelectedRaceBracket('PARTY');
                  setSelectedRaceTeamId('party-ndc');
                }}
                className={`py-2.5 rounded-xl border font-bold text-xs transition-colors ${
                  selectedRaceBracket === 'PARTY'
                    ? 'bg-[#a855f7] text-white border-[#e9d5ff]'
                    : 'bg-[#241811] text-[#f7f2e8] border-white/15 hover:border-[#a855f7]/60'
                }`}
              >
                Party Cup (4 Racers)
                <div className="text-[10px] font-normal opacity-85">NDC · APC · PDP · ADC</div>
              </button>
            </div>

            <div className={`grid gap-2 ${selectedRaceBracket === 'TRIBE' ? 'grid-cols-3' : 'grid-cols-2'}`}>
              {KEKE_RACE_TEAMS.filter((tm) => tm.bracket === selectedRaceBracket).map((tm) => {
                const active = selectedRaceTeamId === tm.id;
                return (
                  <button
                    key={tm.id}
                    type="button"
                    onClick={() => setSelectedRaceTeamId(tm.id)}
                    className="p-3 rounded-xl border-2 text-center transition-all"
                    style={{
                      backgroundColor: active ? `${tm.bodyHex}33` : '#241811',
                      borderColor: active ? tm.bodyHex : 'rgba(255,255,255,0.14)',
                    }}
                  >
                    <div className="mx-auto w-8 h-3 rounded-full mb-1.5 border border-white/50" style={{ background: `linear-gradient(90deg, ${tm.bodyHex} 60%, ${tm.canopyHex} 60%)` }} />
                    <div className="font-display text-base font-extrabold text-[#f7f2e8]">{tm.label}</div>
                    <div className="text-[10px] text-[#f7f2e8]/68">{tm.tagline}</div>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              disabled={!assetsReady}
              onClick={() => handleLaunchKekeRace(selectedRaceBracket, selectedRaceTeamId)}
              className="w-full min-h-[48px] rounded-xl bg-[#f59e0b] hover:bg-[#fbbf24] text-[#120d0a] font-display text-lg font-extrabold disabled:opacity-50"
            >
              START {selectedRaceBracket === 'TRIBE' ? 'TRIBE' : 'PARTY'} RACE
            </button>
          </div>
        </div>
      )}

      {/* KAROTA Tussle / Dragging Struggle & PUNCH Button */}
      {hud.karotaFight && (
        <div className="fixed inset-x-0 bottom-6 z-50 flex justify-center px-4 pointer-events-auto">
          <div className="w-full max-w-sm rounded-2xl bg-[#140808]/95 border-2 border-[#ef4444] p-4 shadow-2xl space-y-2.5">
            <div className="flex items-center justify-between text-xs font-black text-[#fef08a]">
              <span>{hud.karotaFight.officerName}</span>
              <span className="text-[#f87171]">TUSSLE!</span>
            </div>
            <div className="space-y-1.5 text-[10px] font-bold">
              <div>
                <div className="flex justify-between text-[#f8fafc] mb-0.5">
                  <span>Break-Free Grip</span>
                  <span>{hud.karotaFight.driverGrip}%</span>
                </div>
                <div className="h-2.5 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-[#ef4444] via-[#f59e0b] to-[#10b981] transition-all duration-100"
                    style={{ width: `${Math.max(0, Math.min(100, hud.karotaFight.driverGrip))}%` }}
                  />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-[#fca5a5] mb-0.5">
                  <span>Officer Balance</span>
                  <span>{hud.karotaFight.officerHp}%</span>
                </div>
                <div className="h-2 rounded-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full bg-[#ef4444] transition-all duration-100"
                    style={{ width: `${Math.max(0, Math.min(100, hud.karotaFight.officerHp))}%` }}
                  />
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => engineRef.current?.punchKarota()}
              className="w-full py-3 rounded-xl bg-[#f59e0b] active:scale-95 text-[#120d0a] font-black text-base tracking-wide shadow-lg border border-[#fef08a]"
            >
              PUNCH! (P)
            </button>
          </div>
        </div>
      )}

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
      {/* Interactive Mosque, Church, Shopping & NPC Opinion Debate Modal */}
      {lifeInteraction && (
        <Suspense fallback={null}>
          <LifeInteractModal
            interaction={lifeInteraction}
            cash={hud.cash}
            timeText={hud.clockLabel}
            needs={{
              energy: save.energy,
              hunger: save.hunger ?? 80,
              thirst: save.thirst ?? 80,
              hygiene: save.hygiene ?? 80,
              stress: save.stress ?? 15,
            }}
            onClose={() => setLifeInteraction(null)}
            onPrayer={(act) => engineRef.current?.performPrayerAction(act)}
            onBuyItem={(item) => engineRef.current?.buyShopItem(item)}
            onAnswerOpinion={(opt) => engineRef.current?.answerOpinion(opt)}
            onHomeAction={(act) => engineRef.current?.performHomeAction(act)}
          />
        </Suspense>
      )}
      {/* In-App Hausa Voice Recording & Upload Studio */}
      {voiceStudioOpen && (
        <VoiceStudioModal onClose={() => setVoiceStudioOpen(false)} />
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
      {/* Interactive Kano Driver Mini Smartphone (Calls, Muhiyi News & Wallet) */}
      {phoneOpen && (
        <Suspense fallback={null}>
          <KanoPhoneModal
            save={save}
            hud={hud}
            onClose={() => {
              setPhoneOpen(false);
              if (hud.screen === 'PAUSED' && !panel && !ruffneckHubSection && !activeAdId) {
                engineRef.current?.setScreen('PLAYING');
              }
            }}
            onTriggerCall={(category) => {
              engineRef.current?.setScreen('PLAYING');
              engineRef.current?.triggerRandomScenario(category);
            }}
            onOpenLife={() => openPanel('LIFE')}
          />
        </Suspense>
      )}
    </div>
  );
}
