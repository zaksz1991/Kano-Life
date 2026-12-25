import { useState } from 'react';
import { Activity, Check, Fuel, Lock, MapPin, Play, Radio, RotateCcw, Upload, Wrench, X, Zap } from 'lucide-react';
import {
  ACHIEVEMENTS,
  formatNaira,
  GAME_MODES,
  KANO_ROUTES,
  MONETIZATION_ROADMAP,
  NAIJA_CHALLENGES,
  PAINT_FINISHES,
  POWERTRAINS,
  RIVAL_DRIVERS,
  UPGRADE_COSTS,
  VEHICLES,
  WEEKLY_CHALLENGES,
} from '../game/data';
import {
  buyUpgrade,
  claimAchievement,
  claimDailyReward,
  claimNaijaChallenge,
  claimWeeklyChallenge,
  getChallengeMetricValue,
  getDailyRewardAmount,
  getRefuelCost,
  getRepairCost,
  purchaseOrSelectPaint,
  purchaseOrSelectPowertrain,
  purchaseOrSelectVehicle,
  refuelVehicle,
  repairVehicle,
} from '../game/economy';
import { getTranslations, LANGUAGE_LABELS } from '../game/i18n';
import {
  ActivePanel,
  CameraMode,
  CareerSave,
  GameModeId,
  GraphicsPreset,
  LanguageCode,
  NaijaCulture,
  TimeOfDayMode,
} from '../game/types';

interface GamePanelsProps {
  panel: ActivePanel;
  save: CareerSave;
  activeRouteId: string;
  activeModeId: GameModeId;
  onStartRoute: (routeId: string) => void;
  onStartMode: (modeId: GameModeId) => void;
  onOpenDiagnostics: () => void;
  onLoadAudioFiles?: () => void;
  onClose: () => void;
  onMutate: (mutator: (prev: CareerSave) => CareerSave) => void;
  onResetCareer: () => void;
}

export function GamePanels({
  panel,
  save,
  activeRouteId,
  activeModeId,
  onStartRoute,
  onStartMode,
  onOpenDiagnostics,
  onLoadAudioFiles,
  onClose,
  onMutate,
  onResetCareer,
}: GamePanelsProps) {
  const [confirmingReset, setConfirmingReset] = useState(false);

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
          {panel === 'MODES' && (
            <div className="space-y-4">
              <p className="text-xs text-[#f7f2e8]/75">
                Choose how you drive Kano today — full hustle career, timed runs, fuel mastery, combo drops, pothole gauntlet, or relaxed free roam.
              </p>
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
          )}

          {panel === 'ROUTES' && (
            <div className="space-y-4">
              <p className="text-xs text-[#f7f2e8]/75">
                Pick a district run or sponsored challenge. Higher-intensity routes pay stronger fare multipliers.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {KANO_ROUTES.map((route) => {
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
                            <div className="flex items-center gap-1.5 font-display text-xl font-bold text-[#f7f2e8]">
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
              {/* Daily Login Streak */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-xl bg-[#261a10] border border-[#f59e0b]/40">
                <div>
                  <h3 className="font-display text-xl font-bold text-[#fde68a]">
                    Daily Streak · Day {save.streakDays}
                  </h3>
                  <p className="text-xs text-[#f7f2e8]/75 mt-1">
                    Return daily for growing Naira bonuses and XP boosts.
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

              {/* Hausa, Yoruba & Igbo Naija Challenge Selector */}
              <div className="p-4 rounded-xl bg-[#1d140e] border border-[var(--border-hairline)] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="font-display text-xl font-bold text-[#fdf8ef]">
                      Naija Cultural Challenges
                    </h3>
                    <p className="text-[11px] text-[#f7f2e8]/70">
                      Pick a series to track live on your driving HUD.
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {(['Hausa', 'Yoruba', 'Igbo'] as NaijaCulture[]).map((cul) => {
                      const active = (save.activeNaijaCulture || 'Hausa') === cul;
                      const col = cul === 'Hausa' ? '#10b981' : cul === 'Yoruba' ? '#f59e0b' : '#38bdf8';
                      return (
                        <button
                          key={cul}
                          type="button"
                          onClick={() => onMutate((prev) => ({ ...prev, activeNaijaCulture: cul }))}
                          className="min-h-[34px] px-3 rounded-lg text-xs font-bold border transition-colors"
                          style={{
                            backgroundColor: active ? col : 'rgba(32, 22, 16, 0.9)',
                            borderColor: active ? col : 'rgba(247, 242, 232, 0.2)',
                            color: active ? '#120d0a' : '#fdf8ef',
                          }}
                        >
                          {cul}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="space-y-2.5">
                  {NAIJA_CHALLENGES.filter((c) => c.culture === (save.activeNaijaCulture || 'Hausa')).map((nc) => {
                    const val = getChallengeMetricValue(save, nc.metric);
                    const pct = Math.min(100, Math.round((val / nc.target) * 100));
                    const claimed = (save.completedNaijaChallenges || []).includes(nc.id);
                    const done = val >= nc.target;
                    return (
                      <div
                        key={nc.id}
                        className="p-3.5 rounded-xl bg-[#261a12] border flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        style={{ borderColor: claimed ? 'rgba(247,242,232,0.12)' : `${nc.accentHex}55` }}
                      >
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 text-xs">
                            <span className="font-bold" style={{ color: nc.accentHex }}>
                              {nc.greeting}
                            </span>
                            <span className="font-semibold text-[#fdf8ef] truncate">{nc.title}</span>
                          </div>
                          <p className="text-[11px] text-[#f7f2e8]/70 mt-0.5">{nc.subtitle}</p>
                          <div className="flex items-center gap-2.5 mt-2">
                            <div className="flex-1 h-1.5 rounded bg-[#f7f2e8]/12 overflow-hidden">
                              <div
                                className="h-full transition-all"
                                style={{ width: `${pct}%`, backgroundColor: nc.accentHex }}
                              />
                            </div>
                            <span className="text-[11px] font-mono-num text-[#f7f2e8]/80 shrink-0">
                              {val}/{nc.target}
                            </span>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {!done && !claimed && (
                            <button
                              type="button"
                              onClick={() => onStartRoute(nc.routeId)}
                              className="px-3 py-2 rounded-lg text-[11px] font-semibold border border-[#f7f2e8]/25 hover:border-[#f59e0b]"
                            >
                              Play Route
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={!done || claimed}
                            onClick={() => onMutate((prev) => claimNaijaChallenge(prev, nc.id).save)}
                            className="px-3.5 py-2 rounded-lg text-xs font-bold disabled:bg-[#f7f2e8]/10 disabled:text-[#f7f2e8]/45 text-[#120d0a] whitespace-nowrap"
                            style={{ backgroundColor: done && !claimed ? nc.accentHex : undefined }}
                          >
                            {claimed ? 'Done' : done ? `Claim ${formatNaira(nc.rewardCash)}` : formatNaira(nc.rewardCash)}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Weekly Challenges */}
              <div>
                <h3 className="text-sm font-semibold mb-3">Weekly Challenges</h3>
                <div className="space-y-3">
                  {WEEKLY_CHALLENGES.map((ch) => {
                    const val = getChallengeMetricValue(save, ch.metric);
                    const pct = Math.min(100, Math.round((val / ch.target) * 100));
                    const claimed = save.claimedChallenges.includes(ch.id);
                    const done = val >= ch.target;
                    return (
                      <div
                        key={ch.id}
                        className="p-4 rounded-xl bg-[#201610] border border-[var(--border-hairline)] flex items-center justify-between gap-4"
                      >
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-semibold">{ch.title}</div>
                          <p className="text-xs text-[#f7f2e8]/65 mt-0.5">{ch.description}</p>
                          <div className="flex items-center gap-3 mt-2">
                            <div className="flex-1 h-1.5 rounded bg-[#f7f2e8]/10 overflow-hidden">
                              <div className="h-full bg-[#f59e0b]" style={{ width: `${pct}%` }} />
                            </div>
                            <span className="text-xs font-mono-num text-[#f7f2e8]/75 shrink-0">
                              {val}/{ch.target}
                            </span>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!done || claimed}
                          onClick={() => onMutate((prev) => claimWeeklyChallenge(prev, ch.id).save)}
                          className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#f59e0b] text-[#120d0a] disabled:bg-[#f7f2e8]/10 disabled:text-[#f7f2e8]/50 whitespace-nowrap shrink-0"
                        >
                          {claimed ? 'Claimed' : formatNaira(ch.rewardCash)}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Achievements */}
              <div>
                <h3 className="text-sm font-semibold mb-3">Driver Achievements</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {ACHIEVEMENTS.map((ach) => {
                    const val = getChallengeMetricValue(save, ach.metric);
                    const claimed = save.claimedAchievements.includes(ach.id);
                    const done = val >= ach.target;
                    return (
                      <div
                        key={ach.id}
                        className="p-3.5 rounded-xl bg-[#201610] border border-[var(--border-hairline)] flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-semibold truncate">{ach.title}</div>
                          <div className="text-xs text-[#f7f2e8]/65">{ach.description}</div>
                          <div className="text-xs font-mono-num text-[#f59e0b] mt-1">
                            {val}/{ach.target} · {formatNaira(ach.rewardCash)}
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={!done || claimed}
                          onClick={() => onMutate((prev) => claimAchievement(prev, ach.id).save)}
                          className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-[#10b981] text-[#120d0a] disabled:bg-[#f7f2e8]/10 disabled:text-[#f7f2e8]/50 whitespace-nowrap shrink-0"
                        >
                          {claimed ? 'Done' : 'Claim'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Kano Operator Leaderboard */}
              <div className="pt-2 border-t border-[var(--border-hairline)]">
                <h3 className="text-sm font-semibold mb-3">Kano Leaderboard</h3>
                <div className="space-y-2">
                  {[
                    ...RIVAL_DRIVERS.map((r) => ({ ...r, isPlayer: false })),
                    {
                      name: 'You',
                      district: 'Active Driver',
                      earnings: save.totalEarnings,
                      trips: save.tripsCompleted,
                      rating: save.reputation,
                      isPlayer: true,
                    },
                  ]
                    .sort((a, b) => b.earnings - a.earnings)
                    .map((row, idx) => (
                      <div
                        key={row.isPlayer ? 'player-row' : row.name}
                        className={`flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border text-xs ${
                          row.isPlayer
                            ? 'border-[#f59e0b] bg-[#2a1c12]'
                            : 'border-[var(--border-hairline)] bg-[#201610]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-mono-num w-5 text-[#f7f2e8]/65 shrink-0">#{idx + 1}</span>
                          <div className="min-w-0">
                            <div className={`font-semibold truncate ${row.isPlayer ? 'text-[#fde68a]' : ''}`}>
                              {row.name}
                            </div>
                            <div className="text-[11px] text-[#f7f2e8]/60 truncate">
                              {row.district} · {row.trips} fares · {row.rating.toFixed(1)}★
                            </div>
                          </div>
                        </div>
                        <span className="font-mono-num font-bold text-[#f59e0b] shrink-0">
                          {formatNaira(row.earnings)}
                        </span>
                      </div>
                    ))}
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

              {/* Audio */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="block text-xs space-y-2 p-3.5 rounded-xl bg-[#201610] border border-[var(--border-hairline)]">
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
                        settings: { ...prev.settings, audioVolume: Number(e.target.value) },
                      }))
                    }
                    className="w-full accent-[#f59e0b]"
                  />
                </label>

                <label className="block text-xs space-y-2 p-3.5 rounded-xl bg-[#201610] border border-[var(--border-hairline)]">
                  <div className="flex justify-between">
                    <span>City Ambience</span>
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
              </div>

              {/* Radio Audio Files */}
              {onLoadAudioFiles && (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-xl bg-[#201610] border border-[#f59e0b]/35">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-semibold text-[#fde68a]">
                      <Radio className="w-4 h-4 text-[#f59e0b]" />
                      <span>Radio Audio Files</span>
                    </div>
                    <p className="text-[11px] text-[#f7f2e8]/70 mt-1 leading-snug">
                      Live built-in Kano FM beats play immediately when you drive. No external MP3 files are bundled in this build—load your own MP3, M4A, WAV, or OGG tracks anytime to replace the broadcast.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onLoadAudioFiles}
                    className="min-h-[42px] inline-flex items-center justify-center gap-2 px-4 rounded-lg text-xs font-bold bg-[#f59e0b] text-[#120d0a] hover:bg-[#fbbf24] whitespace-nowrap shrink-0"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>Load Audio Files</span>
                  </button>
                </div>
              )}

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
                <h3 className="font-semibold text-[#fde68a] mb-2">How to Earn Fast</h3>
                <ul className="space-y-1.5 text-xs text-[#f7f2e8]/78 list-disc pl-5">
                  <li>Follow amber beacons to passengers waving along Kano sidewalks and slow down inside the ring.</li>
                  <li>Pick up to 5 standard passengers (2 front beside you, 3 back) — or hustle up to 8 overloaded with lap riders (-25% fare to save transport cost).</li>
                  <li>Deliver each passenger to their own green drop-off beacon before time runs out for maximum tips.</li>
                  <li>Stop inside amber rings for Fuel and blue rings for Repairs when your gauges run low.</li>
                  <li>Keep your reputation above 4.8 for higher fare multipliers and unlock the Emirate Royal fleet.</li>
                </ul>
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
