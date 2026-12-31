import { useMemo, useState } from 'react';
import {
  Coffee,
  Heart,
  ShieldCheck,
  Stethoscope,
  Sunrise,
  Users,
  X,
} from 'lucide-react';
import { formatNaira } from '../game/data';
import {
  buyKarotaPermit,
  buyStreetFood,
  contributeAdashi,
  payFamilyUpkeep,
  payOwnershipInstallment,
  performEverydayInteraction,
  resolveSocialStoryChoice,
  saveTowardMarriage,
  settleDay,
  visitClinicOrHospital,
} from '../game/economy';
import {
  CAREER_TIERS_8,
  CLINIC_CARE_OPTIONS,
  DAILY_OBLIGATIONS,
  DRIVER_TRAITS,
  EVERYDAY_INTERACTIONS,
  getCareerTitle,
  KANO_VS_LAGOS_COMPARISON,
  OWNERSHIP_MODES,
  PROFILE_PREF_OPTIONS,
  SOCIAL_STORIES,
  STREET_FOOD_MENU,
} from '../game/lifeData';
import { getDefaultLifeProfile, getDefaultNpcs, getDefaultSocialMeters } from '../game/storage';
import {
  CareerSave,
  DaySettlement,
  DriverTraitId,
  LifeProfilePrefs,
  OwnershipMode,
  RelationshipStage,
  SocialMeters,
} from '../game/types';

interface LifePanelProps {
  save: CareerSave;
  onClose: () => void;
  onMutate: (mutator: (prev: CareerSave) => CareerSave) => void;
  onTriggerScenario: () => void;
  onNewMorning: () => void;
}

type LifeTab = 'NEEDS' | 'HUSTLE' | 'PEOPLE' | 'BILLS' | 'DAY_END';

const METER_CONFIG: Array<{ key: keyof SocialMeters; label: string; color: string }> = [
  { key: 'love', label: 'Love / affection', color: '#ec4899' },
  { key: 'trust', label: 'Trust', color: '#10b981' },
  { key: 'patience', label: 'Patience', color: '#38bdf8' },
  { key: 'compassion', label: 'Compassion', color: '#22c55e' },
  { key: 'respect', label: 'Respect', color: '#f59e0b' },
  { key: 'joy', label: 'Joy', color: '#eab308' },
  { key: 'anger', label: 'Anger', color: '#ef4444' },
  { key: 'resentment', label: 'Resentment', color: '#f97316' },
  { key: 'sadness', label: 'Sadness', color: '#6366f1' },
  { key: 'grief', label: 'Grief', color: '#94a3b8' },
  { key: 'stress', label: 'Stress', color: '#fb7185' },
  { key: 'neighbourTrust', label: 'Neighbour trust', color: '#14b8a6' },
];

export function LifePanel({
  save,
  onClose,
  onMutate,
  onTriggerScenario,
  onNewMorning,
}: LifePanelProps) {
  const [tab, setTab] = useState<LifeTab>('NEEDS');
  const [settlement, setSettlement] = useState<DaySettlement | null>(null);
  const [storyFeedback, setStoryFeedback] = useState<string | null>(null);
  const [profileSavedFlash, setProfileSavedFlash] = useState(false);

  const profileDefaults = save.lifeProfile || getDefaultLifeProfile();
  const [driverNameDraft, setDriverNameDraft] = useState(save.playerName || '');
  const [prefsDraft, setPrefsDraft] = useState<LifeProfilePrefs>({ ...profileDefaults });

  const meters = save.socialMeters || getDefaultSocialMeters();
  const npcs = save.npcs && save.npcs.length > 0 ? save.npcs : getDefaultNpcs(profileDefaults);
  const history = save.relationshipHistory || [];
  const relStage: RelationshipStage = save.relationshipStage || 'Single';
  const girlfriendsCount = save.girlfriendsCount ?? 0;
  const kidsCount = save.kidsCount ?? 0;
  const marriageSavings = save.marriageSavings ?? 0;
  const weddingTarget = save.weddingTarget ?? 50000;
  const marriagePct = Math.min(100, Math.round((marriageSavings / weddingTarget) * 100));
  const healthStatus = save.healthStatus || (save.energy <= 20 ? 'Tired' : 'Healthy');

  const activeStory = useMemo(() => {
    const resolved = save.resolvedStoryIds || [];
    const next = SOCIAL_STORIES.find((s) => !resolved.includes(s.id));
    return next || SOCIAL_STORIES[0];
  }, [save.resolvedStoryIds]);

  const rank = getCareerTitle(save.level);
  const exp = save.todayExpenses;
  const totalExpenses = exp.fuel + exp.repairs + exp.food + exp.family + exp.fines + exp.savings;
  const netProfit = save.dailyEarnings - totalExpenses;
  const ownershipPaid = Math.max(0, DAILY_OBLIGATIONS.starterKekeTotal - save.kekeOwnershipBalance);
  const ownershipPct = Math.round((ownershipPaid / DAILY_OBLIGATIONS.starterKekeTotal) * 100);

  const handleSaveProfile = () => {
    const cleanedName = driverNameDraft.trim().slice(0, 40);
    onMutate((prev) => {
      const updatedNpcs = (prev.npcs && prev.npcs.length > 0 ? prev.npcs : getDefaultNpcs(prefsDraft)).map((n) => {
        if (n.id === 'partner') return { ...n, name: prefsDraft.partnerName.trim() || 'Aisha' };
        if (n.id === 'neighbour') return { ...n, name: prefsDraft.neighbourName.trim() || 'Malam Musa' };
        if (n.id === 'friend') return { ...n, name: prefsDraft.friendName.trim() || 'Sani' };
        return n;
      });
      return {
        ...prev,
        playerName: cleanedName || prev.playerName,
        lifeProfile: { ...prefsDraft },
        npcs: updatedNpcs,
      };
    });
    setProfileSavedFlash(true);
    window.setTimeout(() => setProfileSavedFlash(false), 1800);
  };

  const handleEndDay = () => {
    const res = settleDay(save);
    setSettlement(res.report);
    onMutate((prev) => settleDay(prev, res.report.nextFuelPrice).save);
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="life-panel-title"
    >
      <div className="w-full sm:max-w-2xl max-h-[90dvh] sm:max-h-[86dvh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-[#160f0b] border border-[var(--border-hairline)] shadow-2xl overflow-hidden pb-[env(safe-area-inset-bottom)]">
        {/* Header */}
        <div className="flex items-center justify-between px-4 sm:px-5 py-3.5 border-b border-[var(--border-hairline)]">
          <div className="min-w-0">
            <h2 id="life-panel-title" className="font-display text-xl sm:text-2xl font-bold text-[#f7f2e8] leading-tight">
              My Life · Kano Run · Day {save.dayNumber}
            </h2>
            <p className="text-[11px] sm:text-xs text-[#f7f2e8]/68 truncate">
              {rank.title} · {relStage} · Health: {healthStatus} · Balance {formatNaira(save.cash)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Life panel"
            className="w-10 h-10 flex items-center justify-center rounded-xl border border-[var(--border-hairline)] hover:bg-[#f7f2e8]/10 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Segmented Tabs */}
        <div className="flex gap-1 px-4 sm:px-5 pt-2.5 pb-1 border-b border-[var(--border-hairline)] overflow-x-auto">
          {([
            ['NEEDS', 'Hustle & Health'],
            ['HUSTLE', 'Career & Cities'],
            ['PEOPLE', 'People & Love'],
            ['BILLS', 'Family & Goals'],
            ['DAY_END', 'End Day'],
          ] as [LifeTab, string][]).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setTab(key);
                if (key !== 'DAY_END') setSettlement(null);
              }}
              className={`flex-1 min-h-[38px] rounded-t-lg text-[11px] sm:text-xs font-semibold transition-colors whitespace-nowrap px-2.5 ${
                tab === key
                  ? 'bg-[#f59e0b] text-[#120d0a]'
                  : 'text-[#f7f2e8]/75 hover:bg-[#f7f2e8]/8'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Scrollable Content */}
        <div className="p-4 sm:p-5 overflow-y-auto panel-scroll space-y-5">
          {/* Core Vitals Strip */}
          <div className="grid grid-cols-4 gap-2 text-xs">
            <div className="p-2.5 rounded-xl bg-[#201610] border border-[var(--border-hairline)]">
              <div className="text-[10px] text-[#f7f2e8]/65">Energy</div>
              <div className="font-mono-num text-sm font-bold text-[#f59e0b]">{Math.round(save.energy)}%</div>
              <div className="h-1.5 rounded bg-[#f7f2e8]/10 mt-1 overflow-hidden">
                <div className="h-full bg-[#f59e0b]" style={{ width: `${Math.round(save.energy)}%` }} />
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#201610] border border-[var(--border-hairline)]">
              <div className="text-[10px] text-[#f7f2e8]/65">Mood</div>
              <div className="font-mono-num text-sm font-bold text-[#10b981]">{Math.round(save.mood)}%</div>
              <div className="h-1.5 rounded bg-[#f7f2e8]/10 mt-1 overflow-hidden">
                <div className="h-full bg-[#10b981]" style={{ width: `${Math.round(save.mood)}%` }} />
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#201610] border border-[var(--border-hairline)]">
              <div className="text-[10px] text-[#f7f2e8]/65">Respect</div>
              <div className="font-mono-num text-sm font-bold text-[#38bdf8]">{Math.round(save.communityRespect)}</div>
              <div className="h-1.5 rounded bg-[#f7f2e8]/10 mt-1 overflow-hidden">
                <div className="h-full bg-[#38bdf8]" style={{ width: `${Math.round(save.communityRespect)}%` }} />
              </div>
            </div>
            <div className="p-2.5 rounded-xl bg-[#201610] border border-[var(--border-hairline)]">
              <div className="text-[10px] text-[#f7f2e8]/65">Stress</div>
              <div className="font-mono-num text-sm font-bold text-[#fb7185]">{Math.round(meters.stress)}</div>
              <div className="h-1.5 rounded bg-[#f7f2e8]/10 mt-1 overflow-hidden">
                <div className="h-full bg-[#fb7185]" style={{ width: `${Math.round(meters.stress)}%` }} />
              </div>
            </div>
          </div>

          {/* Your People Quick Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
            <div className="p-2.5 rounded-lg bg-[#201610] border border-[var(--border-hairline)]">
              <div className="text-[#f7f2e8]/55">Girlfriend / Partner</div>
              <div className="font-semibold text-[#fdf8ef] truncate">
                {profileDefaults.partnerName} · {relStage}
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-[#201610] border border-[var(--border-hairline)]">
              <div className="text-[#f7f2e8]/55">Home &amp; Kids</div>
              <div className="font-semibold text-[#fdf8ef] truncate">
                {save.familyPaidToday ? 'Cefane Paid' : 'Needs Food'} · {kidsCount} kids
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-[#201610] border border-[var(--border-hairline)]">
              <div className="text-[#f7f2e8]/55">Relatives</div>
              <div className="font-semibold text-[#fdf8ef] truncate">
                Wedding {marriagePct}%
              </div>
            </div>
            <div className="p-2.5 rounded-lg bg-[#201610] border border-[var(--border-hairline)]">
              <div className="text-[#f7f2e8]/55">Friends &amp; Park</div>
              <div className="font-semibold text-[#fdf8ef] truncate">
                {profileDefaults.friendName} · Trust {meters.neighbourTrust}%
              </div>
            </div>
          </div>

          {tab === 'NEEDS' && (
            <>
              {/* Daily Survival Breakeven Tracker */}
              {(() => {
                const dailyTarget = 3500;
                const targetPct = Math.min(100, Math.round((save.dailyEarnings / dailyTarget) * 100));
                return (
                  <div className="p-3 rounded-xl bg-[#201610] border border-[var(--border-hairline)] space-y-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[#f7f2e8]/75 font-medium">Daily Survival Target ({formatNaira(dailyTarget)})</span>
                      <span className="font-mono-num font-bold text-[#fde68a]">
                        {formatNaira(save.dailyEarnings)} · {targetPct}%
                      </span>
                    </div>
                    <div className="h-2 rounded bg-[#f7f2e8]/10 overflow-hidden">
                      <div
                        className={`h-full transition-all ${targetPct >= 100 ? 'bg-[#10b981]' : 'bg-[#f59e0b]'}`}
                        style={{ width: `${targetPct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between font-mono-num text-[11px] text-[#f7f2e8]/65">
                      <span>Costs today: −{formatNaira(totalExpenses)}</span>
                      <span className={netProfit >= 0 ? 'text-[#10b981] font-semibold' : 'text-[#f87171] font-semibold'}>
                        Net: {netProfit >= 0 ? '+' : ''}{formatNaira(netProfit)}
                      </span>
                    </div>
                  </div>
                );
              })()}

              {/* Driver Personality & Hustler Trait Selector */}
              <div className="space-y-2">
                <div className="text-sm font-semibold text-[#fde68a]">Driver Character &amp; Lifestyle Trait</div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {DRIVER_TRAITS.map((tr) => {
                    const active = (save.driverTrait || 'trustworthy') === tr.id;
                    return (
                      <button
                        key={tr.id}
                        type="button"
                        onClick={() => onMutate((prev) => ({ ...prev, driverTrait: tr.id as DriverTraitId }))}
                        className="p-2.5 rounded-xl border text-left transition-colors"
                        style={{
                          backgroundColor: active ? `${tr.accentHex}24` : '#201610',
                          borderColor: active ? tr.accentHex : 'rgba(247,242,232,0.14)',
                        }}
                      >
                        <div className="text-xs font-bold text-[#fdf8ef] truncate">{tr.label}</div>
                        <div className="text-[10px] truncate" style={{ color: tr.accentHex }}>
                          {tr.hausa}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Health, Sickness, Clinic / Hospital & Pharmacy Medicine */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#6ee7b7]">
                    <Stethoscope className="w-4 h-4" />
                    <span>Health, Hospital &amp; Pharmacy Medicine</span>
                  </div>
                  <span className="text-[11px] font-mono-num text-[#fde68a]">
                    Status: {healthStatus}
                  </span>
                </div>
                <div className="space-y-2">
                  {CLINIC_CARE_OPTIONS.map((opt) => (
                    <div
                      key={opt.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#201610] border border-[var(--border-hairline)]"
                    >
                      <div className="min-w-0">
                        <div className="text-xs sm:text-sm font-semibold text-[#f7f2e8]">{opt.name}</div>
                        <div className="text-[11px] text-[#f7f2e8]/65">
                          {opt.place} · +{opt.energyGain} Energy · −{opt.stressCut} Stress
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={opt.cost > 0 && save.cash < opt.cost}
                        onClick={() => onMutate((prev) => visitClinicOrHospital(prev, opt.id).save)}
                        className="min-h-[38px] px-3.5 rounded-lg text-xs font-semibold bg-[#10b981] text-[#120d0a] disabled:opacity-40 whitespace-nowrap shrink-0"
                      >
                        {opt.cost === 0 ? 'Free' : formatNaira(opt.cost)}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Food & Rest Stops */}
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-sm font-semibold">
                  <Coffee className="w-4 h-4 text-[#f59e0b]" />
                  <span>Food &amp; Rest Stops</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onTriggerScenario();
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#f59e0b]/45 text-[#fde68a] hover:bg-[#f59e0b]/15 whitespace-nowrap"
                >
                  Street Event
                </button>
              </div>
              <div className="space-y-2">
                {STREET_FOOD_MENU.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#201610] border border-[var(--border-hairline)]"
                  >
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-semibold text-[#f7f2e8]">{item.name}</div>
                      <div className="text-[11px] text-[#f7f2e8]/65">
                        {item.place} · +{item.energyGain} Energy · +{item.moodGain} Mood
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={item.cost > 0 && save.cash < item.cost}
                      onClick={() => onMutate((prev) => buyStreetFood(prev, item.cost, item.energyGain, item.moodGain).save)}
                      className="min-h-[38px] px-3.5 rounded-lg text-xs font-semibold bg-[#f59e0b] text-[#120d0a] disabled:opacity-40 whitespace-nowrap shrink-0"
                    >
                      {item.cost === 0 ? 'Free' : formatNaira(item.cost)}
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === 'HUSTLE' && (
            <div className="space-y-4">
              {/* Human Needs Survival Strip */}
              <div className="p-3.5 rounded-xl bg-[#201610] border border-[var(--border-hairline)] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#fde68a]">Human Life Needs</span>
                  <span className="text-[10px] text-[#f7f2e8]/60">Visit Home, Shops or Mosque/Church</span>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[11px]">
                  {[
                    { label: 'Hunger', val: Math.round(save.hunger ?? 88), color: '#f59e0b' },
                    { label: 'Thirst', val: Math.round(save.thirst ?? 86), color: '#38bdf8' },
                    { label: 'Hygiene', val: Math.round(save.hygiene ?? 90), color: '#a855f7' },
                    { label: 'Stress', val: Math.round(save.stress ?? meters.stress ?? 18), color: '#fb7185' },
                    { label: 'Happiness', val: Math.round(save.happiness ?? save.mood ?? 80), color: '#10b981' },
                  ].map((need) => (
                    <div key={need.label} className="p-2 rounded-lg bg-[#160f0b] border border-[var(--border-hairline)]">
                      <div className="flex justify-between items-center text-[10px]">
                        <span className="text-[#f7f2e8]/75">{need.label}</span>
                        <span className="font-mono-num font-bold" style={{ color: need.color }}>
                          {need.val}%
                        </span>
                      </div>
                      <div className="h-1.5 rounded bg-[#f7f2e8]/10 mt-1 overflow-hidden">
                        <div className="h-full transition-all" style={{ width: `${Math.max(0, Math.min(100, need.val))}%`, backgroundColor: need.color }} />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Starting Ownership Mode Selector */}
              <div className="p-3.5 rounded-xl bg-[#201610] border border-[var(--border-hairline)] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#fde68a]">Keke Ownership Mode</span>
                  <span className="text-[10px] font-mono-num text-[#6ee7b7]">
                    Active: {(save.ownershipMode || 'HIRE_PURCHASE').replace('_', ' ')}
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {OWNERSHIP_MODES.map((m) => {
                    const active = (save.ownershipMode || 'HIRE_PURCHASE') === m.id;
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => onMutate((prev) => ({ ...prev, ownershipMode: m.id as OwnershipMode }))}
                        className="p-3 rounded-xl border text-left transition-colors space-y-1"
                        style={{
                          backgroundColor: active ? `${m.accentHex}24` : '#160f0b',
                          borderColor: active ? m.accentHex : 'rgba(247,242,232,0.14)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-bold text-[#fdf8ef]">{m.title}</span>
                          {active && (
                            <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded bg-black/35 text-[#fde68a]">
                              ON
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] font-mono-num" style={{ color: m.accentHex }}>
                          {m.dailyRemittance === 0 ? '₦0 remittance/day' : `${formatNaira(m.dailyRemittance)}/day remittance`}
                        </div>
                        <p className="text-[10px] text-[#f7f2e8]/62 leading-snug">{m.tip}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 8-Tier Hustler Career Roadmap */}
              <div className="p-3.5 rounded-xl bg-[#201610] border border-[var(--border-hairline)] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#fde68a]">8-Tier Hustler Career Roadmap</span>
                  <span className="text-[10px] font-mono-num text-[#f7f2e8]/70">
                    Lv {save.level} · {formatNaira(save.totalEarnings)} lifetime
                  </span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {CAREER_TIERS_8.map((ct) => {
                    const reached = save.level >= ct.minLevel && save.totalEarnings >= ct.targetWealth;
                    const isCurrent =
                      reached &&
                      CAREER_TIERS_8.every(
                        (other) =>
                          other.tier <= ct.tier ||
                          !(save.level >= other.minLevel && save.totalEarnings >= other.targetWealth),
                      );
                    return (
                      <div
                        key={ct.tier}
                        className="p-2.5 rounded-lg border text-xs space-y-0.5"
                        style={{
                          backgroundColor: isCurrent ? `${ct.accentHex}20` : reached ? '#160f0b' : '#120c09',
                          borderColor: isCurrent ? ct.accentHex : reached ? 'rgba(247,242,232,0.18)' : 'rgba(247,242,232,0.08)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-[#fdf8ef]">
                            {ct.tier}. {ct.title}
                          </span>
                          <span
                            className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded"
                            style={{
                              color: isCurrent ? '#120d0a' : reached ? '#6ee7b7' : 'rgba(247,242,232,0.45)',
                              backgroundColor: isCurrent ? ct.accentHex : 'rgba(255,255,255,0.06)',
                            }}
                          >
                            {isCurrent ? 'NOW' : reached ? 'DONE' : `Lv ${ct.minLevel}`}
                          </span>
                        </div>
                        <div className="text-[10px] text-[#f7f2e8]/65">{ct.perk}</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Kano vs Lagos Future Expansion Comparison */}
              <div className="p-3.5 rounded-xl bg-[#181422] border border-[#a855f7]/35 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-bold text-[#e9d5ff]">Kano vs Lagos · City Expansion</span>
                  <span className="text-[9px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#a855f7]/25 text-[#d8b4fe]">
                    Modular Ready
                  </span>
                </div>
                <p className="text-[10px] text-[#f7f2e8]/65">
                  Kano stays light and loaded on your phone now. Lagos is architected as a future modular city expansion — zero extra memory today.
                </p>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-[10.5px] border-collapse">
                    <thead>
                      <tr className="border-b border-white/10 text-[#fde68a]">
                        <th className="py-1.5 pr-2 font-bold">Area</th>
                        <th className="py-1.5 px-2 font-bold text-[#6ee7b7]">Kano (Live)</th>
                        <th className="py-1.5 pl-2 font-bold text-[#d8b4fe]">Lagos (Future)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {KANO_VS_LAGOS_COMPARISON.map((row) => (
                        <tr key={row.category} className="border-b border-white/6 last:border-0">
                          <td className="py-1.5 pr-2 font-semibold text-[#fdf8ef] whitespace-nowrap">{row.category}</td>
                          <td className="py-1.5 px-2 text-[#f7f2e8]/78">{row.kano}</td>
                          <td className="py-1.5 pl-2 text-[#f7f2e8]/65">{row.lagos}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {tab === 'PEOPLE' && (
            <div className="space-y-5">
              {/* Relationship Stage & Counts */}
              <div className="p-3.5 rounded-xl bg-[#201610] border border-[var(--border-hairline)] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-sm font-bold text-[#fde68a]">
                    <Users className="w-4 h-4 text-[#f59e0b]" />
                    <span>People &amp; Relationships</span>
                  </div>
                  <span className="text-[11px] text-[#f7f2e8]/65">People make the story.</span>
                </div>
                <div className="grid grid-cols-4 gap-1.5">
                  {(['Single', 'Dating', 'Engaged', 'Married'] as RelationshipStage[]).map((stage) => {
                    const active = relStage === stage;
                    return (
                      <button
                        key={stage}
                        type="button"
                        onClick={() => onMutate((prev) => ({ ...prev, relationshipStage: stage }))}
                        className={`min-h-[36px] rounded-lg text-[11px] font-bold border transition-colors ${
                          active
                            ? 'bg-[#ec4899] text-[#120d0a] border-[#ec4899]'
                            : 'bg-[#160f0b] text-[#f7f2e8]/80 border-[var(--border-hairline)]'
                        }`}
                      >
                        {stage}
                      </button>
                    );
                  })}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-1">
                  <div className="flex items-center gap-2">
                    <span className="text-[#f7f2e8]/70">Girlfriends:</span>
                    <button
                      type="button"
                      onClick={() => onMutate((prev) => ({ ...prev, girlfriendsCount: Math.max(0, (prev.girlfriendsCount ?? 0) - 1) }))}
                      className="w-7 h-7 rounded bg-[#160f0b] border border-[var(--border-hairline)]"
                    >
                      −
                    </button>
                    <span className="font-mono-num font-bold w-4 text-center">{girlfriendsCount}</span>
                    <button
                      type="button"
                      onClick={() => onMutate((prev) => ({ ...prev, girlfriendsCount: Math.min(4, (prev.girlfriendsCount ?? 0) + 1) }))}
                      className="w-7 h-7 rounded bg-[#160f0b] border border-[var(--border-hairline)]"
                    >
                      +
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="text-[#f7f2e8]/70">Kids:</span>
                    <button
                      type="button"
                      onClick={() => onMutate((prev) => ({ ...prev, kidsCount: Math.max(0, (prev.kidsCount ?? 0) - 1) }))}
                      className="w-7 h-7 rounded bg-[#160f0b] border border-[var(--border-hairline)]"
                    >
                      −
                    </button>
                    <span className="font-mono-num font-bold w-4 text-center">{kidsCount}</span>
                    <button
                      type="button"
                      onClick={() => onMutate((prev) => ({ ...prev, kidsCount: Math.min(8, (prev.kidsCount ?? 0) + 1) }))}
                      className="w-7 h-7 rounded bg-[#160f0b] border border-[var(--border-hairline)]"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>

              {/* Ongoing Social Story */}
              <div className="p-4 rounded-xl bg-[#241810] border border-[#f59e0b]/45 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#f59e0b]">
                    Ongoing Social Story · {activeStory.tag}
                  </span>
                  <span className="text-[10px] font-mono-num text-[#f7f2e8]/55">
                    {(save.resolvedStoryIds || []).length}/{SOCIAL_STORIES.length} played
                  </span>
                </div>
                <div className="font-display text-xl font-bold text-[#fdf8ef]">{activeStory.title}</div>
                <p className="text-xs text-[#f7f2e8]/80 leading-relaxed">{activeStory.description}</p>
                <div className="space-y-2">
                  {activeStory.choices.map((ch) => {
                    const locked = Boolean(ch.requiresCash && save.cash < ch.requiresCash);
                    return (
                      <button
                        key={ch.id}
                        type="button"
                        disabled={locked}
                        onClick={() => {
                          onMutate((prev) => resolveSocialStoryChoice(prev, activeStory, ch).save);
                          setStoryFeedback(ch.outcomeText);
                        }}
                        className="w-full p-3 rounded-xl bg-[#160f0b] border border-[var(--border-hairline)] hover:border-[#f59e0b] text-left transition-colors disabled:opacity-45"
                      >
                        <div className="text-xs font-bold text-[#fdf8ef]">{ch.label}</div>
                        <div className="text-[10px] text-[#fde68a] mt-0.5">{ch.hint}</div>
                      </button>
                    );
                  })}
                </div>
                {storyFeedback && (
                  <div className="p-2.5 rounded-lg bg-[#064e3b]/55 border border-[#10b981]/50 text-xs text-[#d1fae5]">
                    {storyFeedback}
                  </div>
                )}
              </div>

              {/* 12 Emotional & Relationship Meters */}
              <div className="p-4 rounded-xl bg-[#201610] border border-[var(--border-hairline)] space-y-3">
                <div className="text-sm font-bold text-[#fde68a]">Emotional &amp; Relationship Meters</div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-2.5">
                  {METER_CONFIG.map((m) => {
                    const val = meters[m.key];
                    return (
                      <div key={m.key} className="space-y-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="text-[#f7f2e8]/80 truncate">{m.label}</span>
                          <span className="font-mono-num font-bold text-[#fdf8ef]">{val}</span>
                        </div>
                        <div className="h-1.5 rounded bg-[#f7f2e8]/10 overflow-hidden">
                          <div className="h-full transition-all" style={{ width: `${val}%`, backgroundColor: m.color }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Everyday Interactions */}
              <div className="space-y-2">
                <div className="text-sm font-bold text-[#fde68a]">Everyday Interactions</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {EVERYDAY_INTERACTIONS.map((act) => (
                    <button
                      key={act.id}
                      type="button"
                      disabled={act.cost > 0 && save.cash < act.cost}
                      onClick={() => onMutate((prev) => performEverydayInteraction(prev, act.id).save)}
                      className="flex items-center justify-between gap-2 p-3 rounded-xl bg-[#201610] border border-[var(--border-hairline)] hover:border-[#f59e0b] text-left disabled:opacity-45"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-[#fdf8ef]">{act.title}</div>
                        <div className="text-[10px] text-[#f7f2e8]/62 line-clamp-1">{act.subtitle}</div>
                      </div>
                      <span className="text-[10px] font-mono-num font-bold text-[#fde68a] shrink-0">
                        {act.cost === 0 ? 'Free' : formatNaira(act.cost)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Profile & Preferences Form */}
              <div className="p-4 rounded-xl bg-[#201610] border border-[var(--border-hairline)] space-y-3">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#f59e0b]">
                    Profile &amp; Preferences
                  </div>
                  <div className="font-display text-lg font-bold text-[#fdf8ef]">Your people, your interests</div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                  <label className="space-y-1">
                    <span className="text-[#f7f2e8]/70">Driver name</span>
                    <input
                      type="text"
                      value={driverNameDraft}
                      onChange={(e) => setDriverNameDraft(e.target.value)}
                      placeholder="Aminu"
                      className="w-full px-3 py-2 rounded-lg bg-[#160f0b] border border-[var(--border-hairline)] text-[#fdf8ef]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[#f7f2e8]/70">Partner name</span>
                    <input
                      type="text"
                      value={prefsDraft.partnerName}
                      onChange={(e) => setPrefsDraft((p) => ({ ...p, partnerName: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg bg-[#160f0b] border border-[var(--border-hairline)] text-[#fdf8ef]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[#f7f2e8]/70">Neighbour name</span>
                    <input
                      type="text"
                      value={prefsDraft.neighbourName}
                      onChange={(e) => setPrefsDraft((p) => ({ ...p, neighbourName: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg bg-[#160f0b] border border-[var(--border-hairline)] text-[#fdf8ef]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[#f7f2e8]/70">Friend name</span>
                    <input
                      type="text"
                      value={prefsDraft.friendName}
                      onChange={(e) => setPrefsDraft((p) => ({ ...p, friendName: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg bg-[#160f0b] border border-[var(--border-hairline)] text-[#fdf8ef]"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[#f7f2e8]/70">Football team</span>
                    <select
                      value={prefsDraft.footballTeam}
                      onChange={(e) => setPrefsDraft((p) => ({ ...p, footballTeam: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg bg-[#160f0b] border border-[var(--border-hairline)] text-[#fdf8ef]"
                    >
                      {PROFILE_PREF_OPTIONS.footballTeams.map((v) => <option key={v} value={v}>{v}</option>)}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[#f7f2e8]/70">Music / radio taste</span>
                    <select
                      value={prefsDraft.musicTaste}
                      onChange={(e) => setPrefsDraft((p) => ({ ...p, musicTaste: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg bg-[#160f0b] border border-[var(--border-hairline)] text-[#fdf8ef]"
                    >
                      {PROFILE_PREF_OPTIONS.musicTastes.map((v) => <option key={v} value={v}>{v}</option>)}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[#f7f2e8]/70">Movie choice</span>
                    <select
                      value={prefsDraft.movieChoice}
                      onChange={(e) => setPrefsDraft((p) => ({ ...p, movieChoice: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg bg-[#160f0b] border border-[var(--border-hairline)] text-[#fdf8ef]"
                    >
                      {PROFILE_PREF_OPTIONS.movieChoices.map((v) => <option key={v} value={v}>{v}</option>)}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[#f7f2e8]/70">Religious topic</span>
                    <select
                      value={prefsDraft.religiousTopic}
                      onChange={(e) => setPrefsDraft((p) => ({ ...p, religiousTopic: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg bg-[#160f0b] border border-[var(--border-hairline)] text-[#fdf8ef]"
                    >
                      {PROFILE_PREF_OPTIONS.religiousTopics.map((v) => <option key={v} value={v}>{v}</option>)}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[#f7f2e8]/70">Lesson / gathering interest</span>
                    <select
                      value={prefsDraft.gatheringInterest}
                      onChange={(e) => setPrefsDraft((p) => ({ ...p, gatheringInterest: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg bg-[#160f0b] border border-[var(--border-hairline)] text-[#fdf8ef]"
                    >
                      {PROFILE_PREF_OPTIONS.gatheringInterests.map((v) => <option key={v} value={v}>{v}</option>)}
                    </select>
                  </label>
                  <label className="space-y-1">
                    <span className="text-[#f7f2e8]/70">Preacher / speaker interest</span>
                    <select
                      value={prefsDraft.speakerInterest}
                      onChange={(e) => setPrefsDraft((p) => ({ ...p, speakerInterest: e.target.value }))}
                      className="w-full px-3 py-2 rounded-lg bg-[#160f0b] border border-[var(--border-hairline)] text-[#fdf8ef]"
                    >
                      {PROFILE_PREF_OPTIONS.speakerInterests.map((v) => <option key={v} value={v}>{v}</option>)}
                    </select>
                  </label>
                </div>
                <button
                  type="button"
                  onClick={handleSaveProfile}
                  className="w-full min-h-[40px] rounded-xl bg-[#f59e0b] text-[#120d0a] font-bold text-xs hover:bg-[#fbbf24]"
                >
                  {profileSavedFlash ? 'Profile Saved!' : 'Save Profile'}
                </button>
                <p className="text-[10px] text-[#f7f2e8]/55 leading-relaxed">
                  Optional personal story preferences only. Kano Run treats communities, faith, and relationships respectfully—healthy boundaries and consent always come first.
                </p>
              </div>

              {/* Social Memory / Persistent NPCs */}
              <div className="space-y-2">
                <div className="text-sm font-bold text-[#fde68a]">Your Wider Circle (Social Memory)</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {npcs.map((npc) => (
                    <div key={npc.id} className="p-3 rounded-xl bg-[#201610] border border-[var(--border-hairline)] space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[#fdf8ef]">{npc.name}</span>
                        <span className="text-[10px] text-[#fde68a]">{npc.role}</span>
                      </div>
                      <div className="flex items-center gap-3 text-[10px] font-mono-num text-[#f7f2e8]/75">
                        <span>Trust {npc.trust}</span>
                        <span>Close {npc.closeness}</span>
                        <span>Tension {npc.tension}</span>
                      </div>
                      <div className="text-[10px] text-[#f7f2e8]/60 italic">{npc.lastNote}</div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Relationship History */}
              <div className="space-y-2">
                <div className="text-sm font-bold text-[#fde68a]">Relationship History · Recent Moments</div>
                <div className="space-y-1.5">
                  {history.slice(0, 8).map((m) => (
                    <div
                      key={m.id}
                      className="flex items-start justify-between gap-3 p-2.5 rounded-lg bg-[#201610] border border-[var(--border-hairline)] text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-semibold text-[#fdf8ef]">{m.title}</div>
                        <div className="text-[10px] text-[#f7f2e8]/60">{m.impactText}</div>
                      </div>
                      <span className="text-[10px] font-mono-num text-[#fde68a] shrink-0">Day {m.day}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {tab === 'BILLS' && (
            <div className="space-y-3.5">
              {/* Marriage & Wedding Savings Goal */}
              <div className="p-4 rounded-xl bg-[#261620] border border-[#ec4899]/40 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-1.5 text-sm font-bold text-[#f9a8d4]">
                      <Heart className="w-4 h-4 text-[#ec4899]" />
                      <span>Marriage &amp; Wedding Savings Goal</span>
                    </div>
                    <div className="text-xs text-[#f7f2e8]/75 font-mono-num mt-0.5">
                      {formatNaira(marriageSavings)} / {formatNaira(weddingTarget)} ({marriagePct}%) · Stage: {relStage}
                    </div>
                  </div>
                </div>
                <div className="h-2 rounded bg-[#f7f2e8]/10 overflow-hidden">
                  <div className="h-full bg-[#ec4899]" style={{ width: `${marriagePct}%` }} />
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  {[500, 1000, 2500].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      disabled={save.cash < amt}
                      onClick={() => onMutate((prev) => saveTowardMarriage(prev, amt).save)}
                      className="min-h-[36px] px-3.5 rounded-lg text-xs font-bold bg-[#ec4899] text-[#120d0a] disabled:opacity-40"
                    >
                      Save {formatNaira(amt)}
                    </button>
                  ))}
                </div>
              </div>

              {/* Family Cefane */}
              <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-[#201610] border border-[var(--border-hairline)]">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-sm font-semibold">
                    <Heart className="w-4 h-4 text-[#f43f5e]" />
                    <span>Daily Family Upkeep (Cefane)</span>
                  </div>
                  <p className="text-xs text-[#f7f2e8]/68 mt-0.5">
                    Keep the house fed and happy for mood &amp; respect.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={save.familyPaidToday || save.cash < DAILY_OBLIGATIONS.familyCefane}
                  onClick={() => onMutate((prev) => payFamilyUpkeep(prev).save)}
                  className="min-h-[42px] px-4 rounded-lg text-xs font-semibold bg-[#f43f5e] text-white disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  {save.familyPaidToday ? 'Paid' : formatNaira(DAILY_OBLIGATIONS.familyCefane)}
                </button>
              </div>

              {/* Hire-Purchase Ownership */}
              <div className="p-4 rounded-xl bg-[#201610] border border-[var(--border-hairline)] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold">
                      {save.ownsStarterKeke ? 'Full Keke Owner!' : 'Hire-Purchase Ownership'}
                    </div>
                    <div className="text-xs text-[#f7f2e8]/68 font-mono-num">
                      {save.ownsStarterKeke
                        ? 'Zero owner remittance left—pure profit.'
                        : `${formatNaira(save.kekeOwnershipBalance)} remaining (${ownershipPct}% paid)`}
                    </div>
                  </div>
                  {!save.ownsStarterKeke && (
                    <button
                      type="button"
                      disabled={save.cash < Math.min(DAILY_OBLIGATIONS.hirePurchaseInstallment, save.kekeOwnershipBalance)}
                      onClick={() => onMutate((prev) => payOwnershipInstallment(prev).save)}
                      className="min-h-[42px] px-4 rounded-lg text-xs font-semibold bg-[#f59e0b] text-[#120d0a] disabled:opacity-40 whitespace-nowrap shrink-0"
                    >
                      Pay {formatNaira(Math.min(DAILY_OBLIGATIONS.hirePurchaseInstallment, save.kekeOwnershipBalance))}
                    </button>
                  )}
                </div>
                <div className="h-2 rounded bg-[#f7f2e8]/10 overflow-hidden">
                  <div className="h-full bg-[#f59e0b]" style={{ width: `${ownershipPct}%` }} />
                </div>
              </div>

              {/* Adashi Cooperative */}
              <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-[#201610] border border-[var(--border-hairline)]">
                <div className="min-w-0">
                  <div className="text-sm font-semibold">Adashi Savings Group</div>
                  <div className="text-xs text-[#f7f2e8]/68 font-mono-num mt-0.5">
                    Saved {formatNaira(save.adashiBalance)} · {save.adashiDaysPaid}/{DAILY_OBLIGATIONS.adashiTargetDays} days (+{formatNaira(DAILY_OBLIGATIONS.adashiBonus)} bonus)
                  </div>
                </div>
                <button
                  type="button"
                  disabled={save.cash < DAILY_OBLIGATIONS.adashiContribution}
                  onClick={() => onMutate((prev) => contributeAdashi(prev).save)}
                  className="min-h-[42px] px-4 rounded-lg text-xs font-semibold bg-[#10b981] text-[#120d0a] disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  Save {formatNaira(DAILY_OBLIGATIONS.adashiContribution)}
                </button>
              </div>

              {/* KAROTA Permit */}
              <div className="flex items-center justify-between gap-3 p-4 rounded-xl bg-[#201610] border border-[var(--border-hairline)]">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-sm font-semibold">
                    <ShieldCheck className="w-4 h-4 text-[#38bdf8]" />
                    <span>KAROTA Route Permit</span>
                  </div>
                  <p className="text-xs text-[#f7f2e8]/68 mt-0.5">
                    {save.hasPermit ? 'Active — breeze past checkpoints with zero fines.' : 'Avoid fines at Kano checkpoints.'}
                  </p>
                </div>
                <button
                  type="button"
                  disabled={save.hasPermit || save.cash < DAILY_OBLIGATIONS.karotaPermitCost}
                  onClick={() => onMutate((prev) => buyKarotaPermit(prev).save)}
                  className="min-h-[42px] px-4 rounded-lg text-xs font-semibold bg-[#38bdf8] text-[#120d0a] disabled:opacity-40 whitespace-nowrap shrink-0"
                >
                  {save.hasPermit ? 'Active' : formatNaira(DAILY_OBLIGATIONS.karotaPermitCost)}
                </button>
              </div>
            </div>
          )}

          {tab === 'DAY_END' && (
            <div className="space-y-4">
              {!settlement ? (
                <>
                  <div className="rounded-xl bg-[#201610] border border-[var(--border-hairline)] p-4 space-y-2 text-xs font-mono-num">
                    <div className="flex justify-between text-sm font-semibold text-[#10b981]">
                      <span>Gross Fares Earned</span>
                      <span>+{formatNaira(save.dailyEarnings)}</span>
                    </div>
                    <div className="flex justify-between text-[#f7f2e8]/75">
                      <span>Fuel</span>
                      <span>−{formatNaira(exp.fuel)}</span>
                    </div>
                    <div className="flex justify-between text-[#f7f2e8]/75">
                      <span>Repairs</span>
                      <span>−{formatNaira(exp.repairs)}</span>
                    </div>
                    <div className="flex justify-between text-[#f7f2e8]/75">
                      <span>Food / Health / Clinic</span>
                      <span>−{formatNaira(exp.food)}</span>
                    </div>
                    <div className="flex justify-between text-[#f7f2e8]/75">
                      <span>Family, Partner &amp; Kids</span>
                      <span>−{formatNaira(exp.family)}</span>
                    </div>
                    <div className="flex justify-between text-[#f7f2e8]/75">
                      <span>Fines &amp; Permits</span>
                      <span>−{formatNaira(exp.fines)}</span>
                    </div>
                    <div className="flex justify-between text-[#f7f2e8]/75">
                      <span>Adashi / Wedding / Ownership</span>
                      <span>−{formatNaira(exp.savings)}</span>
                    </div>
                    <div className="border-t border-[var(--border-hairline)] pt-2 flex justify-between text-sm font-bold">
                      <span>Net Take-Home</span>
                      <span className={netProfit >= 0 ? 'text-[#f59e0b]' : 'text-[#ef4444]'}>
                        {netProfit >= 0 ? '+' : ''}{formatNaira(netProfit)}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleEndDay}
                    className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#f59e0b] text-[#120d0a] font-semibold text-sm hover:bg-[#fbbf24]"
                  >
                    <Sunrise className="w-4 h-4" /> Close Day {save.dayNumber} (Lissafin Yini)
                  </button>
                </>
              ) : (
                <div className="rounded-xl bg-[#241911] border border-[#f59e0b]/45 p-5 text-center space-y-3">
                  <div className="font-display text-3xl font-bold text-[#fde68a]">
                    Day {settlement.day} Closed!
                  </div>
                  <p className="text-sm text-[#f7f2e8]/85">{settlement.headline}</p>
                  <div className="font-mono-num text-sm text-[#f7f2e8]/80">
                    Net Profit {settlement.netProfit >= 0 ? '+' : ''}{formatNaira(settlement.netProfit)} · Day {settlement.day + 1} Fuel: {formatNaira(settlement.nextFuelPrice)}/%
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSettlement(null);
                      onNewMorning();
                      onClose();
                    }}
                    className="w-full min-h-[48px] rounded-xl bg-[#f59e0b] text-[#120d0a] font-semibold text-sm hover:bg-[#fbbf24]"
                  >
                    Start Day {settlement.day + 1} Morning Rush
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
