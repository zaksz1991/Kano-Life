import { useMemo, useState } from 'react';
import { Activity, Banknote, Check, Cloud, Crown, Flame, Fuel, Lock, MapPin, Play, Radio, RotateCcw, Search, Star, Upload, Users, Volume2, Wrench, X, Zap } from 'lucide-react';
import {
  collectFleetCash,
  FLEET_SPECS,
  getAccruedFleetCash,
  getFleetLevelMultiplier,
  getFleetRatePerMin,
  getFleetUpgradeCost,
  getHornPack,
  hireFleetUnit,
  HORN_PACKS,
  HornPackId,
  loadFleetState,
  setHornPack,
  upgradeFleetUnit,
} from '../game/fleet';
import {
  CAREER_CHAPTERS,
  getTotalChapterStars,
  loadChapterStars,
  loadDailyStreak,
  loadTimeAttackGhost,
} from '../game/progression';
import {
  ACHIEVEMENTS,
  DAILY_MISSIONS,
  DRIVER_LEVEL_REWARDS,
  formatNaira,
  GAME_MODES,
  KANO_ROUTES,
  MONETIZATION_ROADMAP,
  NAIJA_CHALLENGES,
  PAINT_FINISHES,
  POWERTRAINS,
  UPGRADE_COSTS,
  VEHICLES,
  WEEKLY_ALL_THREE_BONUS,
  WEEKLY_CHALLENGES,
  xpRequiredForLevel,
} from '../game/data';
import { getTopThreePlayers } from '../game/storage';
import {
  buyUpgrade,
  claimAchievement,
  claimAllReadyRewards,
  claimDailyReward,
  claimDailyTask,
  claimNaijaChallenge,
  claimWeeklyAllThreeBonus,
  claimWeeklyChallenge,
  formatMissionValue,
  getChallengeMetricValue,
  getDailyRewardAmount,
  getReadyRewardsSummary,
  getRefuelCost,
  getRepairCost,
  purchaseOrSelectPaint,
  purchaseOrSelectPowertrain,
  purchaseOrSelectVehicle,
  refuelVehicle,
  repairVehicle,
} from '../game/economy';
import { getTranslations, LANGUAGE_LABELS } from '../game/i18n';
import { hausaVoiceEngine } from '../game/hausaVoiceEngine';
import {
  ActivePanel,
  CameraMode,
  CareerSave,
  DrivingPreset,
  GameModeId,
  GraphicsPreset,
  LanguageCode,
  NaijaCulture,
  RoadTrafficMode,
  TimeOfDayMode,
  WeatherMode,
} from '../game/types';

export interface LeaderboardDisplayRow {
  id: string;
  playerName: string;
  playerLocation: string;
  tribe: NaijaCulture;
  bestScore: number;
  totalEarnings: number;
  tripsCompleted: number;
  rating: number;
  achievementsCount: number;
}

interface GamePanelsProps {
  panel: ActivePanel;
  save: CareerSave;
  activeRouteId: string;
  activeModeId: GameModeId;
  totalPlayers: number;
  totalRuns?: number;
  leaderboardRows: LeaderboardDisplayRow[];
  cloudSignedIn: boolean;
  onSignInGoogle: () => void;
  onStartRoute: (routeId: string) => void;
  onStartMode: (modeId: GameModeId) => void;
  onStartChapter?: (chapterId: string) => void;
  onTestHorn?: () => void;
  onOpenDiagnostics: () => void;
  onLoadAudioFiles?: () => void;
  onClose: () => void;
  onMutate: (mutator: (prev: CareerSave) => CareerSave) => void;
  onSetRoadTrafficMode?: (mode: RoadTrafficMode) => void;
  onResetCareer: () => void;
}

export function GamePanels({
  panel,
  save,
  activeRouteId,
  activeModeId,
  totalPlayers,
  totalRuns = 0,
  leaderboardRows,
  cloudSignedIn,
  onSignInGoogle,
  onStartRoute,
  onStartMode,
  onStartChapter,
  onTestHorn,
  onOpenDiagnostics,
  onLoadAudioFiles,
  onClose,
  onMutate,
  onSetRoadTrafficMode,
  onResetCareer,
}: GamePanelsProps) {
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [routeSearch, setRouteSearch] = useState('');
  const [routeFilter, setRouteFilter] = useState<'ALL' | 'Hausa' | 'Yoruba' | 'Igbo' | 'MARKETS' | 'RACE' | 'EASY' | 'HARD'>('ALL');
  const [naijaTab, setNaijaTab] = useState<'ALL' | NaijaCulture>('ALL');
  const [fleetState, setFleetState] = useState(() => loadFleetState());
  const [hornId, setHornId] = useState<HornPackId>(() => getHornPack());

  const filteredRoutes = useMemo(() => {
    const q = routeSearch.trim().toLowerCase();
    return KANO_ROUTES.filter((r) => {
      if (routeFilter === 'Hausa' && r.cultureTag !== 'Hausa') return false;
      if (routeFilter === 'Yoruba' && r.cultureTag !== 'Yoruba') return false;
      if (routeFilter === 'Igbo' && r.cultureTag !== 'Igbo') return false;
      if (routeFilter === 'MARKETS' && !`${r.name} ${r.hausaSubtitle} ${r.sponsorBadge || ''}`.toLowerCase().includes('market') && !`${r.hausaSubtitle}`.toLowerCase().includes('kasuw')) return false;
      if (routeFilter === 'RACE' && !`${r.name} ${r.sponsorBadge || ''} ${r.description}`.toLowerCase().includes('race') && !`${r.name} ${r.sponsorBadge || ''}`.toLowerCase().includes('drift')) return false;
      if (routeFilter === 'EASY' && r.difficulty !== 'Easy') return false;
      if (routeFilter === 'HARD' && r.difficulty !== 'Hard') return false;
      if (!q) return true;
      return `${r.name} ${r.hausaSubtitle} ${r.description} ${r.sponsorBadge || ''} ${r.cultureTag || ''}`.toLowerCase().includes(q);
    });
  }, [routeSearch, routeFilter]);

  const topTribeRows = useMemo(
    () => getTopThreePlayers(leaderboardRows, naijaTab === 'ALL' ? undefined : naijaTab),
    [leaderboardRows, naijaTab],
  );

  if (!panel || panel === 'LIFE' || panel === 'DIAGNOSTICS') return null;

  const t = getTranslations(save.settings.language);
  const titles: Record<Exclude<ActivePanel, null>, string> = {
    ROUTES: t.selectRoute,
    MODES: t.gameModes,
    LIFE: t.lifeMode,
    GARAGE: t.garage,
    CHALLENGES: t.rewards,
    SHOP: t.shop,
    SETTINGS: t.settings,
    DIAGNOSTICS: t.diagnostics,
    GUIDE: t.guide,
  };

  const todayIso = new Date().toISOString().slice(0, 10);
  const dailyReady = save.dailyClaimedDate !== todayIso;
  const dailyReward = getDailyRewardAmount(save.streakDays);
  const refuelCost = getRefuelCost(save);
  const repairCost = getRepairCost(save);

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/72 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="panel-heading"
    >
      <div className="w-full max-w-3xl max-h-[88dvh] sm:max-h-[86dvh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-[#160f0b] border border-[var(--border-hairline)] shadow-2xl overflow-hidden pb-[env(safe-area-inset-bottom)]">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-[var(--border-hairline)]">
          <div className="min-w-0">
            <h2 id="panel-heading" className="font-display text-xl sm:text-2xl font-bold tracking-tight text-[#f7f2e8] truncate">
              {titles[panel]}
            </h2>
            <p className="text-[11px] sm:text-xs text-[#f7f2e8]/65 mt-0.5 font-mono-num truncate">
              Balance {formatNaira(save.cash)} · Level {save.level} · Rating {save.reputation.toFixed(1)}/5.0
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="w-11 h-11 sm:w-10 sm:h-10 flex items-center justify-center rounded-xl border border-[var(--border-hairline)] text-[#f7f2e8] hover:bg-[#f7f2e8]/10 transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 overflow-y-auto panel-scroll space-y-5 sm:space-y-6">
          {panel === 'MODES' && (() => {
            const chapterStars = loadChapterStars();
            const totalStars = getTotalChapterStars(chapterStars);
            const streak = loadDailyStreak();
            const ghost = loadTimeAttackGhost();
            return (
            <div className="space-y-5">
              {/* Daily Challenge Streak & Career Stars Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#241810] border border-[#f59e0b]/35">
                <div className="flex items-center gap-2 text-xs">
                  <Flame className="w-4 h-4 text-[#fb923c] shrink-0" />
                  <span className="font-bold text-[#f7f2e8]">
                    {streak.current > 0 ? `${streak.current}-Day Challenge Streak` : 'Start Your Streak Today'}
                  </span>
                  {streak.completedToday && (
                    <span className="text-[10px] font-bold text-[#34d399]">Done today</span>
                  )}
                </div>
                <div className="flex items-center gap-3 text-[11px] font-mono-num">
                  <span className="inline-flex items-center gap-1 text-[#fde047] font-bold">
                    <Star className="w-3.5 h-3.5 fill-[#facc15] text-[#facc15]" />
                    {totalStars.earned}/{totalStars.max}
                  </span>
                  {ghost && (
                    <span className="text-[#f7f2e8]/70">
                      Ghost PB {ghost.score.toLocaleString()}
                    </span>
                  )}
                </div>
              </div>

              {/* Multi-Route Career Chapters */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-lg font-bold text-[#f7f2e8]">
                    Career Chapters · 3-Star Goals
                  </h3>
                  <span className="text-[10px] font-mono-num text-[#f7f2e8]/60">
                    5 iconic Kano routes
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {CAREER_CHAPTERS.map((ch) => {
                    const earned = chapterStars[ch.id] ?? 0;
                    return (
                      <div
                        key={ch.id}
                        className="flex flex-col justify-between p-3.5 rounded-xl bg-[#201610] border border-[var(--border-hairline)]"
                        style={{ borderColor: earned === 3 ? ch.accentHex : 'var(--border-hairline)' }}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="text-[10px] font-bold uppercase tracking-wider" style={{ color: ch.accentHex }}>
                                Chapter {ch.order} · {ch.hausaTag}
                              </div>
                              <div className="font-display text-base font-bold text-[#f7f2e8] truncate">
                                {ch.title}
                              </div>
                            </div>
                            <div className="flex items-center gap-0.5 shrink-0" aria-label={`${earned} of 3 stars`}>
                              {[1, 2, 3].map((i) => (
                                <Star
                                  key={i}
                                  className={`w-3.5 h-3.5 ${i <= earned ? 'text-[#facc15] fill-[#facc15]' : 'text-[#f7f2e8]/20'}`}
                                />
                              ))}
                            </div>
                          </div>
                          <p className="text-[11px] text-[#f7f2e8]/70 mt-1.5 leading-snug">
                            {ch.summary}
                          </p>
                          <div className="text-[10px] font-mono-num text-[#f7f2e8]/55 mt-1.5">
                            Goals: {ch.starTargets[0].toLocaleString()} / {ch.starTargets[1].toLocaleString()} / {ch.starTargets[2].toLocaleString()} pts
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => (onStartChapter ? onStartChapter(ch.id) : onStartMode(ch.modeId))}
                          className="mt-3 w-full min-h-[38px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-bold text-[#120d0a] transition-opacity hover:opacity-90"
                          style={{ backgroundColor: ch.accentHex }}
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          Play Chapter {ch.order}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-2.5">
                <h3 className="font-display text-lg font-bold text-[#f7f2e8]">
                  Fast Arcade Score Runs
                </h3>
                <p className="text-xs text-[#f7f2e8]/75">
                  Choose how you drive Kano today — full hustle career, timed runs with your ghost replay, fuel mastery, combo drops, pothole gauntlet, or relaxed free roam.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {GAME_MODES.map((mode) => {
                  const isActive = activeModeId === mode.id;
                  return (
                    <div
                      key={mode.id}
                      className={`flex flex-col justify-between p-4 rounded-xl border ${
                        isActive ? 'bg-[#2a1c12]' : 'bg-[#201610]'
                      }`}
                      style={{ borderColor: isActive ? mode.accentHex : 'var(--border-hairline)' }}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-display text-xl font-bold text-[#f7f2e8] truncate">
                              {mode.name}
                            </div>
                            <div className="text-[11px] font-semibold mt-0.5" style={{ color: mode.accentHex }}>
                              {mode.hausaTag}
                            </div>
                          </div>
                          <span className="font-mono-num text-[11px] font-bold text-[#fde68a] shrink-0">
                            {mode.timeLimitSec ? `${mode.timeLimitSec}s` : 'Endless'}
                          </span>
                        </div>
                        <p className="text-xs text-[#f7f2e8]/72 mt-2 leading-relaxed">
                          {mode.description}
                        </p>
                        <div className="flex flex-wrap gap-2 mt-2.5 text-[10px] font-mono-num text-[#f7f2e8]/65">
                          <span>{mode.fareMultiplier.toFixed(2)}x fares</span>
                          <span>·</span>
                          <span>{mode.allowFuelDrain ? 'Fuel drain' : 'No fuel drain'}</span>
                          <span>·</span>
                          <span>{mode.allowDamage ? 'Damage on' : 'Safe mode'}</span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onStartMode(mode.id)}
                        className="mt-4 w-full min-h-[42px] inline-flex items-center justify-center gap-1.5 rounded-lg text-xs font-bold text-[#120d0a] transition-opacity hover:opacity-90"
                        style={{ backgroundColor: mode.accentHex }}
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        {isActive ? `Play ${mode.name}` : `Start ${mode.name}`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
            );
          })()}

          {panel === 'ROUTES' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <p className="text-xs text-[#f7f2e8]/75">
                  Explore all <span className="font-bold text-[#fde68a]">{KANO_ROUTES.length} Kano &amp; Naija routes</span> — markets, gates, landmarks, race strips &amp; cultural challenges.
                </p>
                <span className="text-[11px] font-mono-num text-[#fde68a] shrink-0">
                  Showing {filteredRoutes.length}/{KANO_ROUTES.length}
                </span>
              </div>

              <div className="relative">
                <Search className="w-4 h-4 text-[#f7f2e8]/45 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={routeSearch}
                  onChange={(e) => setRouteSearch(e.target.value)}
                  placeholder="Search market, gate, LGA, or tribe (e.g. Kurmi, Airport, Yoruba)..."
                  className="w-full min-h-[42px] pl-9 pr-3 rounded-xl bg-[#201610] border border-[var(--border-hairline)] text-xs text-[#f7f2e8] placeholder:text-[#f7f2e8]/40 focus:outline-none focus:border-[#f59e0b]"
                />
              </div>

              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {([
                  { id: 'ALL', label: `All (${KANO_ROUTES.length})` },
                  { id: 'Hausa', label: 'Hausa' },
                  { id: 'Yoruba', label: 'Yoruba' },
                  { id: 'Igbo', label: 'Igbo' },
                  { id: 'MARKETS', label: 'Markets' },
                  { id: 'RACE', label: 'Race & Drift' },
                  { id: 'EASY', label: 'Easy' },
                  { id: 'HARD', label: 'Hard' },
                ] as const).map((chip) => {
                  const active = routeFilter === chip.id;
                  return (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setRouteFilter(chip.id)}
                      className={`min-h-[34px] px-3 rounded-lg text-[11px] font-bold border whitespace-nowrap shrink-0 transition-colors ${
                        active
                          ? 'bg-[#f59e0b] text-[#120d0a] border-[#f59e0b]'
                          : 'bg-[#201610] text-[#f7f2e8]/85 border-[var(--border-hairline)] hover:border-[#f59e0b]/60'
                      }`}
                    >
                      {chip.label}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {filteredRoutes.map((route) => {
                  const isActive = activeRouteId === route.id;
                  return (
                    <div
                      key={route.id}
                      className={`flex flex-col justify-between p-4 rounded-xl border ${
                        isActive
                          ? 'border-[#f59e0b] bg-[#2a1c12]'
                          : 'border-[var(--border-hairline)] bg-[#201610]'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 font-display text-lg font-bold text-[#f7f2e8]">
                              <MapPin className="w-4 h-4 text-[#f59e0b] shrink-0" />
                              <span className="truncate">{route.name}</span>
                            </div>
                            <div className="text-[11px] text-[#fde68a]/85 mt-0.5 flex flex-wrap items-center gap-1.5">
                              <span>{route.hausaSubtitle}</span>
                              {route.cultureTag && (
                                <span
                                  className="px-1.5 py-0.5 rounded text-[10px] font-bold text-[#120d0a]"
                                  style={{
                                    backgroundColor:
                                      route.cultureTag === 'Hausa'
                                        ? '#10b981'
                                        : route.cultureTag === 'Yoruba'
                                          ? '#f59e0b'
                                          : '#38bdf8',
                                  }}
                                >
                                  {route.cultureTag}
                                </span>
                              )}
                              {route.sponsorBadge ? `· ${route.sponsorBadge}` : ''}
                            </div>
                          </div>
                          <span className="font-mono-num text-xs font-bold text-[#f59e0b] shrink-0">
                            {route.fareMultiplier.toFixed(2)}x
                          </span>
                        </div>
                        <p className="text-xs text-[#f7f2e8]/72 mt-2 leading-relaxed">
                          {route.description}
                        </p>
                      </div>
                      <div className="mt-4 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono-num text-[#f7f2e8]/65">
                          {route.difficulty} · {route.recommendedTime}
                        </span>
                        <button
                          type="button"
                          onClick={() => onStartRoute(route.id)}
                          className="min-h-[40px] inline-flex items-center gap-1.5 px-4 rounded-lg text-xs font-semibold bg-[#f59e0b] text-[#120d0a] hover:bg-[#fbbf24] whitespace-nowrap"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          {isActive ? 'Restart Route' : 'Drive Route'}
                        </button>
                      </div>
                    </div>
                  );
                })}
                {filteredRoutes.length === 0 && (
                  <div className="sm:col-span-2 p-6 text-center rounded-xl bg-[#201610] border border-[var(--border-hairline)] text-xs text-[#f7f2e8]/70">
                    No routes matched “{routeSearch}”. Try clearing the search or filter.
                  </div>
                )}
              </div>
            </div>
          )}

          {panel === 'GARAGE' && (
            <>
              {/* Quick Fuel & Repair strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="flex items-center justify-between gap-2 p-3.5 sm:p-4 rounded-xl bg-[#201610] border border-[var(--border-hairline)]">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <Fuel className="w-4 h-4 text-[#f59e0b]" />
                      <span>Fuel Tank</span>
                    </div>
                    <p className="text-xs text-[#f7f2e8]/65 mt-1 font-mono-num">
                      {Math.round(save.fuel)}% full · {formatNaira(save.fuelPricePerPct)}/%
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={refuelCost <= 0 || save.cash < refuelCost}
                    onClick={() => onMutate((prev) => refuelVehicle(prev).save)}
                    className="min-h-[42px] px-3.5 sm:px-4 rounded-lg text-xs font-semibold bg-[#f59e0b] text-[#120d0a] hover:bg-[#fbbf24] disabled:opacity-40 whitespace-nowrap shrink-0"
                  >
                    {refuelCost <= 0 ? 'Full' : `Fill (${formatNaira(refuelCost)})`}
                  </button>
                </div>

                <div className="flex items-center justify-between gap-2 p-3.5 sm:p-4 rounded-xl bg-[#201610] border border-[var(--border-hairline)]">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <Wrench className="w-4 h-4 text-[#38bdf8]" />
                      <span>Body &amp; Suspension</span>
                    </div>
                    <p className="text-xs text-[#f7f2e8]/65 mt-1 font-mono-num">
                      {Math.round(save.health)}% condition
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={repairCost <= 0 || save.cash < repairCost}
                    onClick={() => onMutate((prev) => repairVehicle(prev).save)}
                    className="min-h-[42px] px-3.5 sm:px-4 rounded-lg text-xs font-semibold bg-[#38bdf8] text-[#120d0a] hover:bg-[#7dd3fc] disabled:opacity-40 whitespace-nowrap shrink-0"
                  >
                    {repairCost <= 0 ? '100%' : `Repair (${formatNaira(repairCost)})`}
                  </button>
                </div>
              </div>

              {/* My Keke Fleet — Buy Extra Kekes & Hire Drivers for Passive Income */}
              {(() => {
                const ratePerMin = getFleetRatePerMin(fleetState);
                const accrued = getAccruedFleetCash(fleetState);
                return (
                  <div className="space-y-3 p-4 rounded-xl bg-[#1f1610] border border-[#10b981]/35">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 text-sm font-semibold text-[#f7f2e8]">
                          <Users className="w-4 h-4 text-[#10b981]" />
                          <span>My Keke Fleet (Passive Income)</span>
                        </div>
                        <p className="text-[11px] text-[#f7f2e8]/65 mt-0.5 font-mono-num">
                          {fleetState.units.length}/{FLEET_SPECS.length} Kekes active · {formatNaira(ratePerMin)}/min
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={accrued <= 0}
                        onClick={() => {
                          const res = collectFleetCash(fleetState);
                          if (res.amount > 0) {
                            setFleetState(res.next);
                            onMutate((prev) => ({
                              ...prev,
                              cash: prev.cash + res.amount,
                              totalRewardsEarned: prev.totalRewardsEarned + res.amount,
                            }));
                          }
                        }}
                        className="min-h-[40px] px-3.5 rounded-lg bg-[#10b981] hover:bg-[#34d399] disabled:opacity-40 text-[#052e16] text-xs font-extrabold whitespace-nowrap"
                      >
                        {accrued > 0 ? `Collect +${formatNaira(accrued)}` : 'Nothing to Collect'}
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {FLEET_SPECS.map((spec) => {
                        const owned = fleetState.units.find((u) => u.id === spec.id);
                        const upgCost = owned ? getFleetUpgradeCost(spec, owned.level) : 0;
                        const rate = owned
                          ? Math.round(spec.baseRatePerMin * getFleetLevelMultiplier(owned.level))
                          : spec.baseRatePerMin;
                        return (
                          <div
                            key={spec.id}
                            className="p-3 rounded-xl bg-[#160f0b] border border-[var(--border-hairline)] flex flex-col justify-between gap-2"
                            style={{ borderColor: owned ? `${spec.accentHex}80` : 'var(--border-hairline)' }}
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-xs font-bold text-white truncate">{spec.driverName}</span>
                                <span className="text-[10px] font-mono-num font-bold" style={{ color: spec.accentHex }}>
                                  {owned ? `Lv ${owned.level}/3` : 'For Hire'}
                                </span>
                              </div>
                              <div className="text-[10px] text-[#f7f2e8]/60 mt-0.5">{spec.routeLabel}</div>
                              <div className="text-[11px] font-mono-num text-[#fde68a] mt-1">
                                Earns {formatNaira(rate)}/min
                              </div>
                            </div>
                            {!owned ? (
                              <button
                                type="button"
                                disabled={save.cash < spec.buyCost}
                                onClick={() => {
                                  if (save.cash < spec.buyCost) return;
                                  onMutate((prev) => ({ ...prev, cash: Math.max(0, prev.cash - spec.buyCost) }));
                                  setFleetState((st) => hireFleetUnit(st, spec.id));
                                }}
                                className="w-full min-h-[36px] rounded-lg text-[11px] font-bold text-[#120d0a] disabled:opacity-40"
                                style={{ backgroundColor: spec.accentHex }}
                              >
                                Buy &amp; Hire ({formatNaira(spec.buyCost)})
                              </button>
                            ) : owned.level < 3 ? (
                              <button
                                type="button"
                                disabled={save.cash < upgCost}
                                onClick={() => {
                                  if (save.cash < upgCost) return;
                                  onMutate((prev) => ({ ...prev, cash: Math.max(0, prev.cash - upgCost) }));
                                  setFleetState((st) => upgradeFleetUnit(st, spec.id));
                                }}
                                className="w-full min-h-[36px] rounded-lg bg-[#2a1d15] hover:bg-[#38271c] border border-[#f59e0b]/45 text-[11px] font-bold text-[#fde68a] disabled:opacity-40"
                              >
                                Upgrade Lv {owned.level + 1} ({formatNaira(upgCost)})
                              </button>
                            ) : (
                              <div className="text-center text-[10px] font-bold text-[#34d399] py-1.5">
                                Max Fleet Level
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })()}

              {/* Custom Kano Horn Packs */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Volume2 className="w-4 h-4 text-[#fbbf24]" />
                    <h3 className="text-sm font-semibold text-[#f7f2e8]/90">Keke Horn Pack</h3>
                  </div>
                  {onTestHorn && (
                    <button
                      type="button"
                      onClick={onTestHorn}
                      className="px-2.5 py-1 rounded-lg bg-[#2a1d15] hover:bg-[#3a281d] border border-[#fbbf24]/45 text-[11px] font-bold text-[#fde68a]"
                    >
                      Test Horn
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {HORN_PACKS.map((hp) => {
                    const active = hornId === hp.id;
                    return (
                      <button
                        key={hp.id}
                        type="button"
                        onClick={() => {
                          setHornPack(hp.id);
                          setHornId(hp.id);
                          onTestHorn?.();
                        }}
                        className={`p-2.5 rounded-xl border text-left transition-colors ${
                          active ? 'bg-[#2a1c12] border-[#f59e0b]' : 'bg-[#201610] border-[var(--border-hairline)] hover:border-[#f59e0b]/50'
                        }`}
                      >
                        <div className="text-xs font-bold text-[#f7f2e8] truncate">{hp.name}</div>
                        <div className="text-[10px] text-[#fde68a]/70 truncate mt-0.5">{hp.tag}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Powertrain Selector: Petrol / CNG / Solar-Electric */}
              <div>
                <div className="flex items-center gap-2 mb-3">
                  <Zap className="w-4 h-4 text-[#f59e0b]" />
                  <h3 className="text-sm font-semibold text-[#f7f2e8]/90">Powertrain Conversion</h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {POWERTRAINS.map((pt) => {
                    const owned = save.unlockedPowertrains.includes(pt.id);
                    const active = save.activePowertrain === pt.id;
                    return (
                      <div
                        key={pt.id}
                        className={`p-3.5 rounded-xl border flex flex-col justify-between ${
                          active ? 'bg-[#2a1c12]' : 'bg-[#201610]'
                        }`}
                        style={{ borderColor: active ? pt.accentHex : 'var(--border-hairline)' }}
                      >
                        <div>
                          <div className="text-sm font-bold text-[#f7f2e8]">{pt.name}</div>
                          <p className="text-[11px] text-[#f7f2e8]/68 mt-1 leading-snug">{pt.description}</p>
                        </div>
                        <div className="mt-3">
                          {active ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold" style={{ color: pt.accentHex }}>
                              <Check className="w-3.5 h-3.5" /> Active
                            </span>
                          ) : owned ? (
                            <button
                              type="button"
                              onClick={() => onMutate((prev) => purchaseOrSelectPowertrain(prev, pt.id).save)}
                              className="w-full min-h-[38px] rounded-lg text-xs font-semibold border border-[#f7f2e8]/25 hover:bg-[#f7f2e8]/10"
                            >
                              Switch
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={save.cash < pt.price}
                              onClick={() => onMutate((prev) => purchaseOrSelectPowertrain(prev, pt.id).save)}
                              className="w-full min-h-[38px] rounded-lg text-xs font-bold text-[#120d0a] disabled:opacity-40"
                              style={{ backgroundColor: pt.accentHex }}
                            >
                              Unlock {formatNaira(pt.price)}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Vehicles */}
              <div>
                <h3 className="text-sm font-semibold text-[#f7f2e8]/90 mb-3">Adaidaita Sahu Fleet</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {VEHICLES.map((veh) => {
                    const owned = save.unlockedVehicles.includes(veh.id);
                    const active = save.activeVehicleId === veh.id;
                    const levelMet = save.level >= veh.unlockLevel;
                    const canBuy = !owned && levelMet && save.cash >= veh.price;
                    return (
                      <div
                        key={veh.id}
                        className={`p-4 rounded-xl border ${active ? 'border-[#f59e0b] bg-[#2a1c12]' : 'border-[var(--border-hairline)] bg-[#201610]'}`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-display text-xl font-bold">{veh.name}</div>
                            <p className="text-xs text-[#f7f2e8]/68 mt-0.5">{veh.subtitle}</p>
                          </div>
                          <span className="text-xs font-mono-num text-[#f7f2e8]/70 shrink-0">
                            Lv {veh.unlockLevel}
                          </span>
                        </div>
                        <div className="flex items-center gap-4 text-xs text-[#f7f2e8]/75 mt-3 font-mono-num">
                          <span>Speed {Math.round(veh.maxSpeed * 2.65)}</span>
                          <span>Handling {veh.handling.toFixed(1)}</span>
                          <span>Armor {veh.durability}</span>
                        </div>
                        <div className="mt-4">
                          {active ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#f59e0b]">
                              <Check className="w-4 h-4" /> Equipped
                            </span>
                          ) : owned ? (
                            <button
                              type="button"
                              onClick={() => onMutate((prev) => purchaseOrSelectVehicle(prev, veh.id).save)}
                              className="px-4 py-2 rounded-lg text-xs font-semibold border border-[#f7f2e8]/25 hover:bg-[#f7f2e8]/10 whitespace-nowrap"
                            >
                              Select Vehicle
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={!canBuy}
                              onClick={() => onMutate((prev) => purchaseOrSelectVehicle(prev, veh.id).save)}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-[#f59e0b] text-[#120d0a] disabled:opacity-40 whitespace-nowrap"
                            >
                              {!levelMet && <Lock className="w-3.5 h-3.5" />}
                              Buy {formatNaira(veh.price)}
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Performance Upgrades */}
              <div>
                <h3 className="text-sm font-semibold text-[#f7f2e8]/90 mb-3">Workshop Upgrades</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {([
                    { key: 'engine', label: 'Engine Tune', desc: '+9% top speed & stronger pull' },
                    { key: 'tires', label: 'Grip Tires', desc: '+8% cornering & shorter braking' },
                    { key: 'tank', label: 'Reserve Tank', desc: '-20% fuel consumption rate' },
                    { key: 'suspension', label: 'Heavy Springs', desc: 'Smoother ride & collision armor' },
                  ] as const).map((item) => {
                    const lvl = save.upgrades[item.key];
                    const maxed = lvl >= 3;
                    const cost = maxed ? 0 : UPGRADE_COSTS[lvl];
                    return (
                      <div
                        key={item.key}
                        className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#201610] border border-[var(--border-hairline)]"
                      >
                        <div>
                          <div className="text-sm font-semibold">{item.label}</div>
                          <div className="text-xs text-[#f7f2e8]/65">
                            Stage {lvl}/3 · {item.desc}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={maxed || save.cash < cost}
                          onClick={() => onMutate((prev) => buyUpgrade(prev, item.key).save)}
                          className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#f7f2e8]/12 hover:bg-[#f59e0b] hover:text-[#120d0a] disabled:opacity-40 whitespace-nowrap shrink-0"
                        >
                          {maxed ? 'Maxed' : formatNaira(cost)}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {panel === 'CHALLENGES' && (
            <>
              {/* One-Tap Collect All Ready Cash Banner */}
              {(() => {
                const ready = getReadyRewardsSummary(save, todayIso);
                if (ready.count <= 0) return null;
                return (
                  <div className="p-3.5 rounded-xl bg-[#052e16] border-2 border-[#34d399] flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Banknote className="w-6 h-6 text-[#34d399] shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-black uppercase tracking-wide text-[#6ee7b7]">
                          {ready.count} Mission Cash {ready.count === 1 ? 'Reward' : 'Rewards'} Ready!
                        </div>
                        <div className="text-sm font-extrabold font-mono-num text-[#fef08a]">
                          +{formatNaira(ready.totalCash)} Naira waiting to collect
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onMutate((prev) => claimAllReadyRewards(prev, todayIso).save)}
                      className="px-4 py-2 rounded-lg text-xs font-black bg-[#34d399] text-[#052e16] hover:bg-[#6ee7b7] whitespace-nowrap shrink-0"
                    >
                      Collect All Cash
                    </button>
                  </div>
                );
              })()}

              {/* TODAY: Daily Login Streak + Streak Savers + Next Day Preview */}
              <div className="p-4 rounded-xl bg-[#261a10] border border-[#f59e0b]/40 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#f59e0b]">TODAY</div>
                    <h3 className="font-display text-xl font-bold text-[#fde68a]">
                      {dailyReady ? `Daily Streak · Day ${save.streakDays}` : `Daily Login Claimed · ${save.streakDays}-Day Streak`}
                    </h3>
                    <p className="text-xs text-[#f7f2e8]/75 mt-0.5">
                      Come back tomorrow · Day {save.streakDays + 1} pays {formatNaira(getDailyRewardAmount(save.streakDays + 1))}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={!dailyReady}
                    onClick={() => onMutate((prev) => claimDailyReward(prev, todayIso).save)}
                    className="px-5 py-2.5 rounded-lg text-xs font-semibold bg-[#f59e0b] text-[#120d0a] hover:bg-[#fbbf24] disabled:opacity-45 whitespace-nowrap shrink-0"
                  >
                    {dailyReady ? `Claim ${formatNaira(dailyReward)}` : 'Claimed Today'}
                  </button>
                </div>
                <div className="space-y-1.5">
                  <div className="h-2 rounded bg-[#f7f2e8]/12 overflow-hidden">
                    <div
                      className="h-full bg-[#f59e0b] transition-all"
                      style={{ width: `${Math.min(100, ((save.streakDays % 7) || 7) * 14.28)}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] font-mono-num text-[#f7f2e8]/75">
                    <span>Streak savers: {save.streakSavers ?? 2} of 2</span>
                    <span>Cycle Day {((save.streakDays - 1) % 7) + 1} / 7</span>
                  </div>
                </div>
                {/* 3 Daily Tasks */}
                <div className="space-y-2 pt-2 border-t border-white/10">
                  {[...DAILY_MISSIONS]
                    .sort((a, b) => {
                      const rank = (m: (typeof DAILY_MISSIONS)[number]) => {
                        const cl = (save.claimedDailyTasks || []).includes(m.id);
                        const v = getChallengeMetricValue(save, m.metric);
                        if (cl) return -1;
                        if (v >= m.target) return 2;
                        return v / Math.max(1, m.target);
                      };
                      return rank(b) - rank(a);
                    })
                    .map((dm) => {
                    const val = getChallengeMetricValue(save, dm.metric);
                    const pct = Math.min(100, Math.round((val / dm.target) * 100));
                    const claimed = (save.claimedDailyTasks || []).includes(dm.id);
                    const done = val >= dm.target;
                    const rem = Math.max(0, dm.metric === 'distanceKm' ? Number((dm.target - val).toFixed(1)) : Math.ceil(dm.target - val));
                    return (
                      <div key={dm.id} className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#1d140e] border border-[var(--border-hairline)]">
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold text-[#fdf8ef]">{dm.title}</div>
                          <div className="text-[10px] text-[#f7f2e8]/62">{dm.description}</div>
                          <div className="flex items-center gap-2 mt-1.5">
                            <div className="flex-1 h-1.5 rounded bg-[#f7f2e8]/12 overflow-hidden">
                              <div className="h-full bg-[#10b981]" style={{ width: `${pct}%` }} />
                            </div>
                            <span className="text-[10px] font-mono-num text-[#f7f2e8]/80 shrink-0">
                              {formatMissionValue(dm.metric, Math.min(val, dm.target))}/{formatMissionValue(dm.metric, dm.target)}
                            </span>
                            {!claimed && (
                              <span className={`text-[10px] font-mono-num font-bold shrink-0 ${done ? 'text-[#34d399]' : 'text-[#fbbf24]'}`}>
                                {done ? 'READY' : `${formatMissionValue(dm.metric, rem)} left`}
                              </span>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!done || claimed}
                          onClick={() => onMutate((prev) => claimDailyTask(prev, dm.id).save)}
                          className="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-[#10b981] text-[#120d0a] disabled:bg-[#f7f2e8]/10 disabled:text-[#f7f2e8]/45 whitespace-nowrap shrink-0"
                        >
                          {claimed ? 'Paid' : `${formatNaira(dm.rewardCash)}`}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Naija Challenge Hub: Hausa, Yoruba & Igbo Challenge + Overall Top 3 Leaderboards */}
              <div className="p-4 rounded-xl bg-[#1d140e] border border-[#f59e0b]/40 space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#fde68a]">
                      <Crown className="w-3.5 h-3.5 text-[#f59e0b]" />
                      <span>Naija Challenge</span>
                    </div>
                    <h3 className="font-display text-xl sm:text-2xl font-extrabold text-[#fdf8ef] mt-0.5">
                      {naijaTab === 'ALL' ? 'Overall Top 3 Naija Champions' : `${naijaTab} Challenge & Top 3`}
                    </h3>
                    <p className="text-[11px] text-[#f7f2e8]/70">
                      Hausa, Yoruba &amp; Igbo challenges live under Naija Challenge. Each tribe ranks its top 3 players.
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1.5 shrink-0">
                    <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#052e16] border border-[#34d399]/50 text-[11px] font-mono-num font-bold text-[#a7f3d0]">
                      <Users className="w-3.5 h-3.5 text-[#34d399]" />
                      <span>{totalPlayers.toLocaleString()} Players Played</span>
                      {totalRuns > 0 && (
                        <span className="text-[#fde68a] font-semibold">· {totalRuns.toLocaleString()} Runs</span>
                      )}
                    </div>
                    {!cloudSignedIn && (
                      <button
                        type="button"
                        onClick={onSignInGoogle}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0f172a] border border-[#38bdf8]/50 text-[10px] font-semibold text-[#7dd3fc] hover:bg-[#1e293b]"
                      >
                        <Cloud className="w-3 h-3" />
                        Sync Global Board
                      </button>
                    )}
                  </div>
                </div>

                {/* 4-tab selector: Overall Naija | Hausa | Yoruba | Igbo */}
                <div className="grid grid-cols-4 gap-1.5">
                  {([
                    { id: 'ALL', label: 'Naija Top 3', color: '#f59e0b' },
                    { id: 'Hausa', label: 'Hausa', color: '#10b981' },
                    { id: 'Yoruba', label: 'Yoruba', color: '#fbbf24' },
                    { id: 'Igbo', label: 'Igbo', color: '#38bdf8' },
                  ] as const).map((tab) => {
                    const active = naijaTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          setNaijaTab(tab.id);
                          if (tab.id !== 'ALL') {
                            onMutate((prev) => ({ ...prev, activeNaijaCulture: tab.id }));
                          }
                        }}
                        className="min-h-[38px] px-2 rounded-lg text-[11px] font-bold border transition-colors"
                        style={{
                          backgroundColor: active ? tab.color : 'rgba(32, 22, 16, 0.9)',
                          borderColor: active ? tab.color : 'rgba(247, 242, 232, 0.2)',
                          color: active ? '#120d0a' : '#fdf8ef',
                        }}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                {/* Top 3 High Score Podium (per selected tribe or Overall Naija) */}
                <div className="space-y-2">
                  {(() => {
                    const myBest = save.bestRunScore || 0;
                    const thirdScore = topTribeRows[2]?.bestScore ?? 0;
                    const firstScore = topTribeRows[0]?.bestScore ?? 0;
                    const gapToTop3 = thirdScore > 0 ? Math.max(0, thirdScore - myBest + 1) : 0;
                    const gapToFirst = firstScore > 0 ? Math.max(0, firstScore - myBest + 1) : 0;
                    const isLeader = firstScore > 0 && myBest >= firstScore;
                    const isTop3 = topTribeRows.length < 3 || myBest >= thirdScore;
                    return (
                      <div className="px-3 py-2 rounded-xl bg-[#2a1b10] border border-[#fbbf24]/30 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="font-bold text-[#fde68a] shrink-0">Your Best:</span>
                          <span className="font-mono-num font-black text-white">
                            {myBest.toLocaleString()} pts
                          </span>
                        </div>
                        <span className="font-semibold text-[#a7f3d0] text-[10.5px]">
                          {firstScore === 0
                            ? 'Post a score to claim #1!'
                            : isLeader
                              ? 'You hold the #1 target score!'
                              : isTop3
                                ? `${gapToFirst.toLocaleString()} pts behind #1`
                                : `${gapToTop3.toLocaleString()} pts to crack Top 3`}
                        </span>
                      </div>
                    );
                  })()}
                  <div className="text-[11px] font-bold text-[#fde68a] uppercase tracking-wide">
                    {naijaTab === 'ALL'
                      ? 'Best 3 High Score Players — All Tribes'
                      : `Best 3 High Score Players — ${naijaTab} Tribe`}
                  </div>
                  {topTribeRows.length === 0 ? (
                    <div className="p-4 rounded-xl bg-[#261a12] border border-[var(--border-hairline)] text-center text-xs text-[#f7f2e8]/70">
                      No recorded {naijaTab === 'ALL' ? 'Naija' : naijaTab} scores yet. Drive a route to claim #1 on the podium!
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      {topTribeRows.map((row, idx) => {
                        const rankColors = ['#facc15', '#cbd5e1', '#d97706'];
                        const tribeColor = row.tribe === 'Hausa' ? '#10b981' : row.tribe === 'Yoruba' ? '#f59e0b' : '#38bdf8';
                        return (
                          <div
                            key={`${row.id}-${idx}`}
                            className="p-3 rounded-xl bg-[#261a12] border space-y-1"
                            style={{ borderColor: idx === 0 ? '#facc15' : 'rgba(247,242,232,0.16)' }}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className="font-mono-num text-xs font-black"
                                style={{ color: rankColors[idx] || '#fde68a' }}
                              >
                                #{idx + 1}
                              </span>
                              <span
                                className="px-1.5 py-0.5 rounded text-[9px] font-bold text-[#120d0a]"
                                style={{ backgroundColor: tribeColor }}
                              >
                                {row.tribe}
                              </span>
                            </div>
                            <div className="font-display text-base font-bold text-[#fdf8ef] truncate">
                              {row.playerName}
                            </div>
                            <div className="text-[10px] text-[#f7f2e8]/65 truncate">
                              {row.playerLocation}
                            </div>
                            <div className="pt-1 border-t border-white/10 flex items-baseline justify-between gap-1 font-mono-num">
                              <span className="text-sm font-extrabold text-[#fde047]">
                                {row.bestScore.toLocaleString()} pts
                              </span>
                              <span className="text-[10px] text-[#f7f2e8]/65">
                                {row.tripsCompleted} trips
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Tribe Challenge Missions */}
                <div className="space-y-2.5 pt-2 border-t border-white/10">
                  <div className="text-[11px] font-bold text-[#f7f2e8]/80 uppercase tracking-wide">
                    {naijaTab === 'ALL' ? 'All Naija Challenge Missions' : `${naijaTab} Challenge Missions`}
                  </div>
                  {NAIJA_CHALLENGES
                    .filter((c) => naijaTab === 'ALL' || c.culture === naijaTab)
                    .sort((a, b) => {
                      const rank = (c: (typeof NAIJA_CHALLENGES)[number]) => {
                        const cl = (save.completedNaijaChallenges || []).includes(c.id);
                        const v = getChallengeMetricValue(save, c.metric);
                        if (cl) return -1;
                        if (v >= c.target) return 2;
                        return v / Math.max(1, c.target);
                      };
                      return rank(b) - rank(a);
                    })
                    .map((nc) => {
                    const val = getChallengeMetricValue(save, nc.metric);
                    const pct = Math.min(100, Math.round((val / nc.target) * 100));
                    const claimed = (save.completedNaijaChallenges || []).includes(nc.id);
                    const done = val >= nc.target;
                    const rem = Math.max(0, nc.metric === 'distanceKm' ? Number((nc.target - val).toFixed(1)) : Math.ceil(nc.target - val));
                    return (
                      <div
                        key={nc.id}
                        className="p-3.5 rounded-xl bg-[#261a12] border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        style={{ borderColor: claimed ? 'rgba(247,242,232,0.12)' : done ? '#34d399' : `${nc.accentHex}55` }}
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 text-xs">
                            <span
                              className="px-1.5 py-0.5 rounded text-[9px] font-bold text-[#120d0a]"
                              style={{ backgroundColor: nc.accentHex }}
                            >
                              {nc.culture}
                            </span>
                            <span className="font-bold" style={{ color: nc.accentHex }}>
                              {nc.greeting}
                            </span>
                            <span className="font-semibold text-[#fdf8ef] truncate">{nc.title}</span>
                          </div>
                          <p className="text-[11px] text-[#f7f2e8]/70 mt-0.5">{nc.subtitle}</p>
                          <div className="flex items-center gap-2 mt-2">
                            <div className="flex-1 h-1.5 rounded bg-[#f7f2e8]/12 overflow-hidden">
                              <div
                                className="h-full transition-all"
                                style={{ width: `${pct}%`, backgroundColor: done ? '#34d399' : nc.accentHex }}
                              />
                            </div>
                            <span className="text-[11px] font-mono-num text-[#f7f2e8]/80 shrink-0">
                              {formatMissionValue(nc.metric, Math.min(val, nc.target))}/{formatMissionValue(nc.metric, nc.target)}
                            </span>
                            {!claimed && (
                              <span className={`text-[10px] font-mono-num font-bold shrink-0 ${done ? 'text-[#34d399]' : 'text-[#fbbf24]'}`}>
                                {done ? 'READY' : `${formatMissionValue(nc.metric, rem)} left`}
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {!done && !claimed && (
                            <button
                              type="button"
                              onClick={() => {
                                onMutate((prev) => ({ ...prev, activeNaijaCulture: nc.culture }));
                                onStartRoute(nc.routeId);
                              }}
                              className="px-3 py-2 rounded-lg text-[11px] font-semibold border border-[#f7f2e8]/25 hover:border-[#f59e0b]"
                            >
                              Play Route
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={!done || claimed}
                            onClick={() => onMutate((prev) => claimNaijaChallenge(prev, nc.id).save)}
                            className="px-3.5 py-2 rounded-lg text-xs font-bold disabled:bg-[#f7f2e8]/10 disabled:text-[#f7f2e8]/45 text-[#052e16] whitespace-nowrap"
                            style={{ backgroundColor: done && !claimed ? '#34d399' : undefined }}
                          >
                            {claimed ? 'Paid' : done ? `Collect ${formatNaira(nc.rewardCash)}` : `${formatNaira(nc.rewardCash)} cash`}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Weekly Challenges */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h3 className="text-sm font-semibold">THIS WEEK · Weekly Challenges</h3>
                  <span className="text-[11px] font-mono-num text-[#fde68a]">
                    {WEEKLY_CHALLENGES.filter((ch) => getChallengeMetricValue(save, ch.metric) >= ch.target).length}/{WEEKLY_CHALLENGES.length} Ready
                  </span>
                </div>
                <div className="space-y-3">
                  {[...WEEKLY_CHALLENGES]
                    .sort((a, b) => {
                      const rank = (c: (typeof WEEKLY_CHALLENGES)[number]) => {
                        const cl = save.claimedChallenges.includes(c.id);
                        const v = getChallengeMetricValue(save, c.metric);
                        if (cl) return -1;
                        if (v >= c.target) return 2;
                        return v / Math.max(1, c.target);
                      };
                      return rank(b) - rank(a);
                    })
                    .map((ch) => {
                    const val = getChallengeMetricValue(save, ch.metric);
                    const pct = Math.min(100, Math.round((val / ch.target) * 100));
                    const claimed = save.claimedChallenges.includes(ch.id);
                    const done = val >= ch.target;
                    const rem = Math.max(0, ch.metric === 'distanceKm' ? Number((ch.target - val).toFixed(1)) : Math.ceil(ch.target - val));
                    return (
                      <div
                        key={ch.id}
                        className="p-4 rounded-xl bg-[#201610] border border-[var(--border-hairline)] flex items-center justify-between gap-4"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-semibold">{ch.title}</div>
                          <p className="text-xs text-[#f7f2e8]/65 mt-0.5">{ch.description}</p>
                          <div className="flex items-center gap-2 mt-2">
                            <div className="flex-1 h-1.5 rounded bg-[#f7f2e8]/10 overflow-hidden">
                              <div className={`h-full ${done ? 'bg-[#34d399]' : 'bg-[#f59e0b]'}`} style={{ width: `${pct}%` }} />
                            </div>
                            <span className="text-xs font-mono-num text-[#f7f2e8]/75 shrink-0">
                              {formatMissionValue(ch.metric, Math.min(val, ch.target))}/{formatMissionValue(ch.metric, ch.target)}
                            </span>
                            {!claimed && (
                              <span className={`text-[10px] font-mono-num font-bold shrink-0 ${done ? 'text-[#34d399]' : 'text-[#fbbf24]'}`}>
                                {done ? 'READY' : `${formatMissionValue(ch.metric, rem)} left`}
                              </span>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!done || claimed}
                          onClick={() => onMutate((prev) => claimWeeklyChallenge(prev, ch.id).save)}
                          className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#34d399] text-[#052e16] disabled:bg-[#f7f2e8]/10 disabled:text-[#f7f2e8]/50 whitespace-nowrap shrink-0"
                        >
                          {claimed ? 'Paid' : done ? `Collect ${formatNaira(ch.rewardCash)}` : `${formatNaira(ch.rewardCash)}`}
                        </button>
                      </div>
                    );
                  })}

                  {/* Weekly All Three Done Bonus */}
                  {(() => {
                    const doneWeekly = WEEKLY_CHALLENGES.filter((ch) => getChallengeMetricValue(save, ch.metric) >= ch.target).length;
                    const canClaimBonus = doneWeekly >= WEEKLY_ALL_THREE_BONUS.requiredCount && !save.weeklyBonusClaimed;
                    return (
                      <div className="p-4 rounded-xl bg-[#10261d] border border-[#10b981]/50 flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-[#6ee7b7]">All three done · Weekly Bonus</div>
                          <p className="text-xs text-[#d1fae5]/80 mt-0.5">
                            {formatNaira(WEEKLY_ALL_THREE_BONUS.rewardCash)} · {WEEKLY_ALL_THREE_BONUS.rewardXp} XP · +1 streak saver
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={!canClaimBonus}
                          onClick={() => onMutate((prev) => claimWeeklyAllThreeBonus(prev).save)}
                          className="px-4 py-2 rounded-lg text-xs font-bold bg-[#10b981] text-[#120d0a] disabled:bg-[#f7f2e8]/10 disabled:text-[#f7f2e8]/50 whitespace-nowrap shrink-0"
                        >
                          {save.weeklyBonusClaimed ? 'Claimed' : `${Math.min(doneWeekly, 3)}/3`}
                        </button>
                      </div>
                    );
                  })()}
                </div>
              </div>

              {/* Driver Level Roadmap */}
              <div className="p-4 rounded-xl bg-[#201610] border border-[var(--border-hairline)] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[#f59e0b]">DRIVER LEVEL</div>
                    <h3 className="font-display text-xl font-bold text-[#fdf8ef]">Level {save.level}</h3>
                  </div>
                  <span className="text-xs font-mono-num text-[#fde68a]">
                    {Math.round(save.xp)} / {xpRequiredForLevel(save.level)} XP
                  </span>
                </div>
                <div className="h-2 rounded bg-[#f7f2e8]/12 overflow-hidden">
                  <div
                    className="h-full bg-[#38bdf8] transition-all"
                    style={{ width: `${Math.min(100, Math.round((save.xp / xpRequiredForLevel(save.level)) * 100))}%` }}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                  {DRIVER_LEVEL_REWARDS.map((r) => {
                    const unlocked = save.level >= r.level;
                    return (
                      <div
                        key={r.level}
                        className={`p-2.5 rounded-lg border ${
                          unlocked
                            ? 'bg-[#10261d]/70 border-[#10b981]/40 text-[#d1fae5]'
                            : 'bg-[#160f0b] border-[var(--border-hairline)] text-[#f7f2e8]/75'
                        }`}
                      >
                        <span className="font-mono-num font-bold text-[#fde68a]">Level {r.level}:</span> {r.label}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Achievements */}
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h3 className="text-sm font-semibold">ACHIEVEMENTS</h3>
                  <span className="text-xs font-mono-num text-[#fde68a]">
                    {save.claimedAchievements.length} OF {ACHIEVEMENTS.length}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[...ACHIEVEMENTS]
                    .sort((a, b) => {
                      const rank = (c: (typeof ACHIEVEMENTS)[number]) => {
                        const cl = save.claimedAchievements.includes(c.id);
                        const v = getChallengeMetricValue(save, c.metric);
                        if (cl) return -1;
                        if (v >= c.target) return 2;
                        return v / Math.max(1, c.target);
                      };
                      return rank(b) - rank(a);
                    })
                    .map((ach) => {
                    const val = getChallengeMetricValue(save, ach.metric);
                    const claimed = save.claimedAchievements.includes(ach.id);
                    const done = val >= ach.target;
                    const rem = Math.max(0, ach.metric === 'distanceKm' || ach.metric === 'reputation' ? Number((ach.target - val).toFixed(1)) : Math.ceil(ach.target - val));
                    return (
                      <div
                        key={ach.id}
                        className="p-3.5 rounded-xl bg-[#201610] border border-[var(--border-hairline)] flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold truncate">{ach.title}</div>
                          <div className="text-xs text-[#f7f2e8]/65">{ach.description}</div>
                          <div className="text-xs font-mono-num text-[#f59e0b] mt-1">
                            {formatMissionValue(ach.metric, Math.min(val, ach.target))}/{formatMissionValue(ach.metric, ach.target)}
                            {!claimed && !done ? ` · ${formatMissionValue(ach.metric, rem)} left` : ''}
                            {` · ${formatNaira(ach.rewardCash)}`}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!done || claimed}
                          onClick={() => onMutate((prev) => claimAchievement(prev, ach.id).save)}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#34d399] text-[#052e16] disabled:bg-[#f7f2e8]/10 disabled:text-[#f7f2e8]/50 whitespace-nowrap shrink-0"
                        >
                          {claimed ? 'Paid' : done ? 'Collect' : 'Locked'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {panel === 'SHOP' && (
            <>
              <p className="text-xs text-[#f7f2e8]/75 leading-relaxed">
                All paint finishes are strictly cosmetic with zero pay-to-win stats. Earn Naira on Kano streets to unlock every livery in-game.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {PAINT_FINISHES.map((paint) => {
                  const owned = save.unlockedPaints.includes(paint.id);
                  const active = save.activePaintId === paint.id;
                  return (
                    <div
                      key={paint.id}
                      className={`p-4 rounded-xl border ${active ? 'border-[#f59e0b] bg-[#2a1c12]' : 'border-[var(--border-hairline)] bg-[#201610]'}`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex rounded-lg overflow-hidden border border-white/20 shrink-0">
                          <span className="w-7 h-10" style={{ backgroundColor: paint.bodyHex }} />
                          <span className="w-5 h-10" style={{ backgroundColor: paint.canopyHex }} />
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-sm truncate">{paint.name}</div>
                          <div className="text-xs text-[#f7f2e8]/65">{paint.tier} · Cosmetic only</div>
                        </div>
                      </div>
                      <p className="text-xs text-[#f7f2e8]/70 mt-2.5">{paint.description}</p>
                      <div className="mt-3">
                        {active ? (
                          <span className="text-xs font-semibold text-[#f59e0b]">Applied</span>
                        ) : owned ? (
                          <button
                            type="button"
                            onClick={() => onMutate((prev) => purchaseOrSelectPaint(prev, paint.id).save)}
                            className="px-4 py-1.5 rounded-lg text-xs font-semibold border border-[#f7f2e8]/25 hover:bg-[#f7f2e8]/10 whitespace-nowrap"
                          >
                            Apply Paint
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={save.cash < paint.price}
                            onClick={() => onMutate((prev) => purchaseOrSelectPaint(prev, paint.id).save)}
                            className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-[#f59e0b] text-[#120d0a] disabled:opacity-40 whitespace-nowrap"
                          >
                            Unlock {formatNaira(paint.price)}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pt-4 border-t border-[var(--border-hairline)]">
                <h3 className="text-sm font-semibold mb-3">Fair Revenue &amp; Expansion Roadmap</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {MONETIZATION_ROADMAP.map((row) => (
                    <div key={row.tier} className="p-3.5 rounded-xl bg-[#201610] border border-[var(--border-hairline)]">
                      <div className="text-sm font-semibold text-[#fde68a]">{row.tier}</div>
                      <div className="text-xs font-mono-num text-[#f7f2e8]/80 mt-0.5">{row.price}</div>
                      <p className="text-xs text-[#f7f2e8]/65 mt-2">{row.items}</p>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}

          {panel === 'SETTINGS' && (
            <div className="space-y-6">
              <div>
                <h3 className="text-sm font-semibold mb-2">{t.language}</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(['en', 'ha', 'yo', 'ig'] as LanguageCode[]).map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() =>
                        onMutate((prev) => ({ ...prev, settings: { ...prev.settings, language: lang } }))
                      }
                      className={`min-h-[42px] py-2 rounded-lg text-xs font-semibold border transition-colors ${
                        (save.settings.language || 'en') === lang
                          ? 'bg-[#f59e0b] text-[#120d0a] border-[#f59e0b]'
                          : 'bg-[#201610] border-[var(--border-hairline)] hover:bg-[#2a1d15]'
                      }`}
                    >
                      {LANGUAGE_LABELS[lang]}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="text-sm font-semibold mb-2">{t.graphics}</h3>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                  {(['AUTO', 'LOW', 'MEDIUM', 'HIGH', 'ULTRA'] as GraphicsPreset[]).map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() =>
                        onMutate((prev) => ({ ...prev, settings: { ...prev.settings, graphics: g } }))
                      }
                      className={`min-h-[42px] py-2 rounded-lg text-xs font-semibold border transition-colors ${
                        save.settings.graphics === g
                          ? 'bg-[#f59e0b] text-[#120d0a] border-[#f59e0b]'
                          : 'bg-[#201610] border-[var(--border-hairline)] hover:bg-[#2a1d15]'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="text-sm font-semibold mb-2">Time of Day</h3>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                  {(['CYCLE', 'DAWN', 'DAY', 'SUNSET', 'NIGHT'] as TimeOfDayMode[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() =>
                        onMutate((prev) => ({ ...prev, settings: { ...prev.settings, timeOfDayMode: m } }))
                      }
                      className={`min-h-[42px] py-2 rounded-lg text-xs font-semibold border transition-colors ${
                        save.settings.timeOfDayMode === m
                          ? 'bg-[#f59e0b] text-[#120d0a] border-[#f59e0b]'
                          : 'bg-[#201610] border-[var(--border-hairline)] hover:bg-[#2a1d15]'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="text-sm font-semibold mb-1">Weather</h3>
                <p className="text-[11px] text-[#f7f2e8]/60 mb-2">
                  Auto cycles between sunny skies, Sahara Harmattan dust haze, tropical rain, and thunderstorms.
                </p>
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                  {(['AUTO', 'CLEAR', 'HARMATTAN', 'RAIN', 'STORM'] as WeatherMode[]).map((w) => {
                    const active = (save.settings.weatherMode || 'AUTO') === w;
                    return (
                      <button
                        key={w}
                        type="button"
                        onClick={() =>
                          onMutate((prev) => ({ ...prev, settings: { ...prev.settings, weatherMode: w } }))
                        }
                        className={`min-h-[42px] py-2 rounded-lg text-[11px] font-semibold border transition-colors ${
                          active
                            ? w === 'HARMATTAN'
                              ? 'bg-[#d97706] text-[#120d0a] border-[#f59e0b]'
                              : w === 'RAIN' || w === 'STORM'
                                ? 'bg-[#38bdf8] text-[#09121e] border-[#7dd3fc]'
                                : 'bg-[#f59e0b] text-[#120d0a] border-[#f59e0b]'
                            : 'bg-[#201610] border-[var(--border-hairline)] hover:bg-[#2a1d15]'
                        }`}
                      >
                        {w}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="text-sm font-semibold mb-2">Camera View</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(['CHASE', 'CLOSE', 'HIGH', 'COCKPIT'] as CameraMode[]).map((cam) => (
                    <button
                      key={cam}
                      type="button"
                      onClick={() =>
                        onMutate((prev) => ({ ...prev, settings: { ...prev.settings, cameraMode: cam } }))
                      }
                      className={`min-h-[42px] py-2 rounded-lg text-xs font-semibold border transition-colors ${
                        save.settings.cameraMode === cam
                          ? 'bg-[#f59e0b] text-[#120d0a] border-[#f59e0b]'
                          : 'bg-[#201610] border-[var(--border-hairline)] hover:bg-[#2a1d15]'
                      }`}
                    >
                      {cam}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="text-sm font-semibold mb-2">Driving Physics (3-Wheel Keke)</h3>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    { id: 'CASUAL', label: 'Casual', desc: 'Extra grip & easy turns' },
                    { id: 'BALANCED', label: 'Balanced', desc: 'Authentic Kano feel' },
                    { id: 'SIMULATION', label: 'Simulation', desc: 'Livelier drift & weight' },
                  ] as Array<{ id: DrivingPreset; label: string; desc: string }>).map((opt) => {
                    const active = (save.drivingPreset || 'BALANCED') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onMutate((prev) => ({ ...prev, drivingPreset: opt.id }))}
                        className={`min-h-[48px] px-2.5 py-2 rounded-xl border text-left transition-colors ${
                          active
                            ? 'bg-[#f59e0b] text-[#120d0a] border-[#f59e0b]'
                            : 'bg-[#201610] text-[#f7f2e8] border-[var(--border-hairline)] hover:bg-[#2a1d15]'
                        }`}
                      >
                        <div className="text-xs font-bold">{opt.label}</div>
                        <div className={`text-[10px] leading-tight ${active ? 'text-[#120d0a]/80' : 'text-[#f7f2e8]/60'}`}>
                          {opt.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="text-sm font-semibold mb-2">Road Traffic Flow</h3>
                <div className="grid grid-cols-2 gap-2">
                  {([
                    { id: 'TWO_WAY', label: 'Two-Way Road', desc: 'Oncoming & same-side lanes' },
                    { id: 'ONE_WAY', label: 'One-Way Road', desc: 'All lanes flow forward' },
                  ] as const).map((opt) => {
                    const active = (save.settings.roadTrafficMode || 'TWO_WAY') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          onSetRoadTrafficMode?.(opt.id);
                          onMutate((prev) => ({
                            ...prev,
                            settings: { ...prev.settings, roadTrafficMode: opt.id },
                          }));
                        }}
                        className={`min-h-[48px] px-3 py-2 rounded-xl border text-left transition-colors ${
                          active
                            ? 'bg-[#f59e0b] text-[#120d0a] border-[#f59e0b]'
                            : 'bg-[#201610] text-[#f7f2e8] border-[var(--border-hairline)] hover:bg-[#2a1d15]'
                        }`}
                      >
                        <div className="text-xs font-bold">{opt.label}</div>
                        <div className={`text-[10px] ${active ? 'text-[#120d0a]/80' : 'text-[#f7f2e8]/60'}`}>
                          {opt.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <h3 className="text-sm font-semibold mb-2">Phone Display Orientation</h3>
                <div className="grid grid-cols-3 gap-2">
                  {([
                    { id: 'AUTO', label: 'Auto', desc: 'Follow phone' },
                    { id: 'PORTRAIT', label: 'Portrait', desc: 'Vertical view' },
                    { id: 'LANDSCAPE', label: 'Landscape', desc: 'Wide driving' },
                  ] as const).map((opt) => {
                    const active = (save.settings.displayOrientation || 'AUTO') === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => {
                          onMutate((prev) => ({
                            ...prev,
                            settings: { ...prev.settings, displayOrientation: opt.id },
                          }));
                          try {
                            const orient = screen.orientation as ScreenOrientation & {
                              lock?: (o: string) => Promise<void>;
                              unlock?: () => void;
                            };
                            if (opt.id === 'PORTRAIT') void orient.lock?.('portrait').catch(() => {});
                            else if (opt.id === 'LANDSCAPE') void orient.lock?.('landscape').catch(() => {});
                            else orient.unlock?.();
                          } catch {
                            // Browser orientation lock unavailable
                          }
                        }}
                        className={`min-h-[48px] px-2 py-2 rounded-xl border text-center transition-colors ${
                          active
                            ? 'bg-[#f59e0b] text-[#120d0a] border-[#f59e0b]'
                            : 'bg-[#201610] text-[#f7f2e8] border-[var(--border-hairline)] hover:bg-[#2a1d15]'
                        }`}
                      >
                        <div className="text-xs font-bold">{opt.label}</div>
                        <div className={`text-[10px] ${active ? 'text-[#120d0a]/80' : 'text-[#f7f2e8]/60'}`}>
                          {opt.desc}
                        </div>
                      </button>
                    );
                  })}
                </div>
                <p className="text-[10px] text-[#f7f2e8]/55 mt-1.5">
                  Uses device orientation lock when supported (best in fullscreen/PWA). Some mobile browsers require rotating your phone manually.
                </p>
              </div>

              {/* Audio */}
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block text-xs space-y-1.5 p-3 rounded-xl bg-[#201610] border border-[var(--border-hairline)]">
                    <div className="flex justify-between">
                      <span>Master Volume</span>
                      <span className="font-mono-num">{Math.round(save.settings.audioVolume * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={save.settings.audioVolume}
                      onChange={(e) =>
                        onMutate((prev) => ({
                          ...prev,
                          settings: { ...prev.settings, audioVolume: Number(e.target.value), muteAll: false },
                        }))
                      }
                      className="w-full accent-[#f59e0b]"
                    />
                  </label>

                  <label className="block text-xs space-y-1.5 p-3 rounded-xl bg-[#201610] border border-[var(--border-hairline)]">
                    <div className="flex justify-between">
                      <span>Voice Volume (Hausa)</span>
                      <span className="font-mono-num">{Math.round((save.settings.voiceVolume ?? 0.9) * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={save.settings.voiceVolume ?? 0.9}
                      onChange={(e) =>
                        onMutate((prev) => ({
                          ...prev,
                          settings: { ...prev.settings, voiceVolume: Number(e.target.value) },
                        }))
                      }
                      className="w-full accent-[#10b981]"
                    />
                  </label>

                  <label className="block text-xs space-y-1.5 p-3 rounded-xl bg-[#201610] border border-[var(--border-hairline)]">
                    <div className="flex justify-between">
                      <span>Engine Volume</span>
                      <span className="font-mono-num">{Math.round((save.settings.engineVolume ?? 0.75) * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={save.settings.engineVolume ?? 0.75}
                      onChange={(e) =>
                        onMutate((prev) => ({
                          ...prev,
                          settings: { ...prev.settings, engineVolume: Number(e.target.value) },
                        }))
                      }
                      className="w-full accent-[#f59e0b]"
                    />
                  </label>

                  <label className="block text-xs space-y-1.5 p-3 rounded-xl bg-[#201610] border border-[var(--border-hairline)]">
                    <div className="flex justify-between">
                      <span>Environment / Ambience</span>
                      <span className="font-mono-num">{Math.round(save.settings.ambientVolume * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={save.settings.ambientVolume}
                      onChange={(e) =>
                        onMutate((prev) => ({
                          ...prev,
                          settings: { ...prev.settings, ambientVolume: Number(e.target.value) },
                        }))
                      }
                      className="w-full accent-[#f59e0b]"
                    />
                  </label>

                  <label className="block text-xs space-y-1.5 p-3 rounded-xl bg-[#201610] border border-[var(--border-hairline)] sm:col-span-2">
                    <div className="flex justify-between">
                      <span>Radio Volume</span>
                      <span className="font-mono-num">{Math.round((save.settings.radioVolume ?? 0.7) * 100)}%</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={1}
                      step={0.05}
                      value={save.settings.radioVolume ?? 0.7}
                      onChange={(e) =>
                        onMutate((prev) => ({
                          ...prev,
                          settings: { ...prev.settings, radioVolume: Number(e.target.value) },
                        }))
                      }
                      className="w-full accent-[#38bdf8]"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-[#201610] border border-[var(--border-hairline)]">
                  <div className="text-xs min-w-0">
                    <div className="font-semibold text-[#fdf8ef]">Hausa Voice Acting &amp; Subtitles</div>
                    <div className="text-[10px] text-[#f7f2e8]/62">
                      Prerecorded audio only (robotic TTS disabled). Missing clips play as subtitles.
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        onMutate((prev) => ({
                          ...prev,
                          settings: {
                            ...prev.settings,
                            subtitlesEnabled: !(prev.settings.subtitlesEnabled ?? true),
                          },
                        }))
                      }
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border ${
                        (save.settings.subtitlesEnabled ?? true)
                          ? 'bg-[#38bdf8]/20 text-[#bae6fd] border-[#38bdf8]/50'
                          : 'border-[var(--border-hairline)] text-[#f7f2e8]/60'
                      }`}
                    >
                      Subtitles {(save.settings.subtitlesEnabled ?? true) ? 'On' : 'Off'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onMutate((prev) => ({
                          ...prev,
                          settings: {
                            ...prev.settings,
                            hausaDialogueEnabled: !(prev.settings.hausaDialogueEnabled ?? true),
                          },
                        }))
                      }
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border ${
                        (save.settings.hausaDialogueEnabled ?? true)
                          ? 'bg-[#10b981]/20 text-[#a7f3d0] border-[#10b981]/50'
                          : 'border-[var(--border-hairline)] text-[#f7f2e8]/60'
                      }`}
                    >
                      Dialogue {(save.settings.hausaDialogueEnabled ?? true) ? 'On' : 'Off'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        hausaVoiceEngine.unlock();
                        hausaVoiceEngine.playById('drv_sannu_ina_za_ka');
                      }}
                      className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-[#10b981] text-[#052e16] hover:bg-[#34d399]"
                    >
                      Test Clip
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onMutate((prev) => ({
                          ...prev,
                          settings: {
                            ...prev.settings,
                            muteAll: !(prev.settings.muteAll ?? false),
                          },
                        }))
                      }
                      className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold border border-[var(--border-hairline)] text-[#fde68a] hover:bg-white/10"
                    >
                      {(save.settings.muteAll ?? false) ? 'Unmute' : 'Mute All'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Accessibility Toggles */}
              <div>
                <h3 className="text-sm font-semibold mb-2">Accessibility &amp; Input</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {([
                    {
                      label: 'Colorblind Palette',
                      val: save.settings.accessibility.colorblindMode,
                      toggle: () =>
                        onMutate((prev) => ({
                          ...prev,
                          settings: {
                            ...prev.settings,
                            accessibility: {
                              ...prev.settings.accessibility,
                              colorblindMode: !prev.settings.accessibility.colorblindMode,
                            },
                          },
                        })),
                    },
                    {
                      label: 'High Contrast UI',
                      val: save.settings.accessibility.highContrast,
                      toggle: () =>
                        onMutate((prev) => ({
                          ...prev,
                          settings: {
                            ...prev.settings,
                            accessibility: {
                              ...prev.settings.accessibility,
                              highContrast: !prev.settings.accessibility.highContrast,
                            },
                          },
                        })),
                    },
                    {
                      label: 'On-Screen Touch Controls',
                      val: save.settings.touchControls,
                      toggle: () =>
                        onMutate((prev) => ({
                          ...prev,
                          settings: { ...prev.settings, touchControls: !prev.settings.touchControls },
                        })),
                    },
                    {
                      label: 'Large Touch Targets',
                      val: save.settings.accessibility.largeTouchTargets,
                      toggle: () =>
                        onMutate((prev) => ({
                          ...prev,
                          settings: {
                            ...prev.settings,
                            accessibility: {
                              ...prev.settings.accessibility,
                              largeTouchTargets: !prev.settings.accessibility.largeTouchTargets,
                            },
                          },
                        })),
                    },
                    {
                      label: 'Reduced Motion',
                      val: save.settings.accessibility.reducedMotion,
                      toggle: () =>
                        onMutate((prev) => ({
                          ...prev,
                          settings: {
                            ...prev.settings,
                            accessibility: {
                              ...prev.settings.accessibility,
                              reducedMotion: !prev.settings.accessibility.reducedMotion,
                            },
                          },
                        })),
                    },
                    {
                      label: 'Audio Effects',
                      val: save.settings.audioEnabled,
                      toggle: () =>
                        onMutate((prev) => ({
                          ...prev,
                          settings: { ...prev.settings, audioEnabled: !prev.settings.audioEnabled },
                        })),
                    },
                  ] as const).map((opt) => (
                    <button
                      key={opt.label}
                      type="button"
                      onClick={opt.toggle}
                      className="flex items-center justify-between px-4 py-3 rounded-xl bg-[#201610] border border-[var(--border-hairline)] text-xs font-medium hover:bg-[#2a1d15]"
                      role="switch"
                      aria-checked={opt.val}
                    >
                      <span>{opt.label}</span>
                      <span className={opt.val ? 'text-[#f59e0b] font-semibold' : 'text-[#f7f2e8]/45'}>
                        {opt.val ? 'On' : 'Off'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-[var(--border-hairline)] flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={onOpenDiagnostics}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg text-xs font-semibold border border-[var(--border-hairline)] bg-[#201610] text-[#fde68a] hover:border-[#f59e0b]"
                >
                  <Activity className="w-3.5 h-3.5" /> {t.diagnostics}
                </button>
                <div className="flex items-center gap-2">
                  {!confirmingReset ? (
                    <button
                      type="button"
                      onClick={() => setConfirmingReset(true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg text-xs font-semibold border border-[#ef4444]/40 text-[#fca5a5] hover:bg-[#ef4444]/15"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> {t.resetCareer}
                    </button>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => setConfirmingReset(false)}
                        className="px-3 py-2 rounded-lg text-xs font-semibold border border-[var(--border-hairline)] text-[#f7f2e8]/80 hover:bg-[#f7f2e8]/10"
                      >
                        {t.cancel}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmingReset(false);
                          onResetCareer();
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold bg-[#ef4444] text-white hover:bg-[#dc2626]"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> {t.confirmReset}
                      </button>
                    </>
                  )}
                </div>
              </div>
              <div className="p-4 rounded-xl bg-[#201610] border border-[#f59e0b]/35 space-y-1.5 text-xs">
                <div className="font-bold text-[#fde68a]">
                  Developed by Hassan Zakariya · RuffNeck Entertainment
                </div>
                <p className="text-[11px] text-[#f7f2e8]/75 leading-relaxed">
                  ATS-Certified CV / Resume Writing · Microsoft Excel Templates for Office Work · Graphics Design · AI Training &amp; Automation · Digital Marketing · IT Support · RuffNeck Learn &amp; RuffNeck Exchange.
                </p>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#38bdf8] font-mono-num">
                  <a
                    href="https://ruffneck-entertainment.vercel.app"
                    target="_blank"
                    rel="noreferrer"
                    className="underline hover:text-[#f59e0b]"
                  >
                    ruffneck-entertainment.vercel.app
                  </a>
                  <span className="text-[#f7f2e8]/75">Call / WhatsApp: +234 803 380 7856</span>
                  <span className="text-[#f7f2e8]/75">ruffneckhassan@gmail.com</span>
                </div>
              </div>
              <p className="text-[11px] text-[#f7f2e8]/50">
                Save schema v{save.version} · Backup saved automatically before migration or reset.
              </p>
            </div>
          )}

          {panel === 'GUIDE' && (
            <div className="space-y-5 text-sm text-[#f7f2e8]/85">
              <div>
                <h3 className="font-semibold text-[#fde68a] mb-2">Driving Controls</h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                  {[
                    ['W / ↑', 'Accelerate'],
                    ['S / ↓', 'Brake / Reverse'],
                    ['A D / ← →', 'Steer'],
                    ['Space', 'Handbrake Drift'],
                    ['H', 'Keke Horn'],
                    ['C', 'Cycle Camera'],
                    ['E', 'Refuel / Repair'],
                    ['P / Esc', 'Pause Game'],
                  ].map(([k, v]) => (
                    <div key={k} className="p-2.5 rounded-lg bg-[#201610] border border-[var(--border-hairline)]">
                      <div className="font-mono-num text-[#f59e0b] font-semibold">{k}</div>
                      <div className="text-[#f7f2e8]/75 mt-0.5">{v}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="font-semibold text-[#fde68a] mb-2">How It Works · Kano Run Guide</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  {[
                    { title: 'Passengers', desc: 'Follow amber beacons to riders waving by Kano curbs and slow down inside the ring to board up to 5 standard (or 8 overloaded).' },
                    { title: 'Where is the passenger?', desc: 'Watch the minimap arrows and roadside PICKUP signs — riders call out their exact destination name when flagging you.' },
                    { title: 'Drop-off & pay (cash / transfer)', desc: 'Reach each passenger’s green drop-off beacon quickly and smoothly for higher fares, tips, and 5-star ratings.' },
                    { title: 'Unlock a new Keke or driver', desc: 'Earn Naira and Driver XP to unlock faster Kekes, CNG/Electric kits, paint liveries, and Male/Female driver avatars.' },
                    { title: 'Flyover & tight alleys', desc: 'Enter Zoo Road Flyover strictly via the straight north/south ramps — or weave through tight old-city alleys for shortcuts.' },
                    { title: 'Pedestrians, KAROTA & fines', desc: 'Avoid hitting pedestrians, students, or poles. Do not park on red curbs or carry over 5 pax past market checkpoints.' },
                    { title: 'Real life & health', desc: 'Open My Life to manage energy, food, sickness, Aminu Kano / Murtala Hospital visits, pharmacy medicine, and road rage stress.' },
                    { title: 'Your people & marriage goal', desc: 'Build trust with your partner, home, kids, neighbours, and friends. Save steadily toward marriage while balancing daily Cefane.' },
                  ].map((card) => (
                    <div key={card.title} className="p-3 rounded-xl bg-[#201610] border border-[var(--border-hairline)]">
                      <div className="font-bold text-[#fde68a]">{card.title}</div>
                      <div className="text-[#f7f2e8]/75 mt-1 leading-relaxed">{card.desc}</div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-[#201610] border border-[var(--border-hairline)] text-xs text-[#f7f2e8]/80 space-y-1">
                <div className="font-semibold text-[#fde68a]">Developer: Hassan Zakariya · RuffNeck Entertainment</div>
                <div className="text-[11px] text-[#f7f2e8]/70">
                  Services: ATS-Certified CV/Resume, Microsoft Excel Templates, Graphics Design, AI Training &amp; Automation. Call/WhatsApp +234 803 380 7856 · ruffneckhassan@gmail.com
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
