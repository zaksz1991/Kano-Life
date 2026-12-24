import { useState } from 'react';
import { Coffee, Heart, ShieldCheck, Sunrise, X } from 'lucide-react';
import { formatNaira, xpRequiredForLevel } from '../game/data';
import {
  DAILY_OBLIGATIONS,
  getCareerTitle,
  STREET_FOOD_MENU,
} from '../game/lifeData';
import { emptyDailyExpenses } from '../game/storage';
import { CareerSave, DaySettlement } from '../game/types';

interface LifePanelProps {
  save: CareerSave;
  onClose: () => void;
  onMutate: (mutator: (prev: CareerSave) => CareerSave) => void;
  onTriggerScenario: () => void;
  onNewMorning: () => void;
}

type LifeTab = 'NEEDS' | 'BILLS' | 'DAY_END';

export function LifePanel({
  save,
  onClose,
  onMutate,
  onTriggerScenario,
  onNewMorning,
}: LifePanelProps) {
  const [tab, setTab] = useState<LifeTab>('NEEDS');
  const [settlement, setSettlement] = useState<DaySettlement | null>(null);

  const rank = getCareerTitle(save.level);
  const exp = save.todayExpenses;
  const totalExpenses = exp.fuel + exp.repairs + exp.food + exp.family + exp.fines + exp.savings;
  const netProfit = save.dailyEarnings - totalExpenses;
  const ownershipPaid = Math.max(0, DAILY_OBLIGATIONS.starterKekeTotal - save.kekeOwnershipBalance);
  const ownershipPct = Math.round((ownershipPaid / DAILY_OBLIGATIONS.starterKekeTotal) * 100);

  const handleFood = (cost: number, energyGain: number, moodGain: number) => {
    if (cost > 0 && save.cash < cost) return;
    onMutate((prev) => ({
      ...prev,
      cash: prev.cash - cost,
      energy: Math.min(100, prev.energy + energyGain),
      mood: Math.min(100, prev.mood + moodGain),
      todayExpenses: { ...prev.todayExpenses, food: prev.todayExpenses.food + cost },
    }));
  };

  const handlePayFamily = () => {
    const amt = DAILY_OBLIGATIONS.familyCefane;
    if (save.familyPaidToday || save.cash < amt) return;
    onMutate((prev) => ({
      ...prev,
      cash: prev.cash - amt,
      familyPaidToday: true,
      mood: Math.min(100, prev.mood + 18),
      communityRespect: Math.min(100, prev.communityRespect + 12),
      todayExpenses: { ...prev.todayExpenses, family: prev.todayExpenses.family + amt },
    }));
  };

  const handlePayAdashi = () => {
    const amt = DAILY_OBLIGATIONS.adashiContribution;
    if (save.cash < amt) return;
    onMutate((prev) => {
      let cash = prev.cash - amt;
      let bal = prev.adashiBalance + amt;
      let days = prev.adashiDaysPaid + 1;
      let mood = Math.min(100, prev.mood + 8);
      if (days >= DAILY_OBLIGATIONS.adashiTargetDays) {
        cash += bal + DAILY_OBLIGATIONS.adashiBonus;
        bal = 0;
        days = 0;
        mood = Math.min(100, mood + 18);
      }
      return {
        ...prev,
        cash,
        adashiBalance: bal,
        adashiDaysPaid: days,
        mood,
        todayExpenses: { ...prev.todayExpenses, savings: prev.todayExpenses.savings + amt },
      };
    });
  };

  const handlePayOwnership = () => {
    const pay = Math.min(DAILY_OBLIGATIONS.hirePurchaseInstallment, save.kekeOwnershipBalance);
    if (pay <= 0 || save.cash < pay) return;
    onMutate((prev) => {
      const nextBal = Math.max(0, prev.kekeOwnershipBalance - pay);
      let newXp = prev.xp + 60;
      let newLevel = prev.level;
      while (newXp >= xpRequiredForLevel(newLevel)) {
        newXp -= xpRequiredForLevel(newLevel);
        newLevel++;
      }
      return {
        ...prev,
        cash: prev.cash - pay,
        kekeOwnershipBalance: nextBal,
        ownsStarterKeke: nextBal === 0,
        mood: Math.min(100, prev.mood + (nextBal === 0 ? 35 : 10)),
        communityRespect: Math.min(100, prev.communityRespect + (nextBal === 0 ? 20 : 4)),
        xp: newXp,
        level: newLevel,
        todayExpenses: { ...prev.todayExpenses, savings: prev.todayExpenses.savings + pay },
      };
    });
  };

  const handleBuyPermit = () => {
    const cost = DAILY_OBLIGATIONS.karotaPermitCost;
    if (save.hasPermit || save.cash < cost) return;
    onMutate((prev) => ({
      ...prev,
      cash: prev.cash - cost,
      hasPermit: true,
      communityRespect: Math.min(100, prev.communityRespect + 10),
      todayExpenses: { ...prev.todayExpenses, fines: prev.todayExpenses.fines + cost },
    }));
  };

  const handleEndDay = () => {
    const nextFuelPrice = [6, 6, 7, 8, 9, 11][Math.floor(Math.random() * 6)];
    const report: DaySettlement = {
      day: save.dayNumber,
      grossFares: save.dailyEarnings,
      expenses: { ...save.todayExpenses },
      totalExpenses,
      netProfit,
      nextFuelPrice,
      adashiPayout: 0,
      headline:
        netProfit >= 2500
          ? 'Solid Kano Hustle! Family is proud.'
          : netProfit >= 0
            ? 'Steady day. Tomorrow brings rush hour.'
            : 'Tough shift. Watch fuel & repairs tomorrow.',
    };
    setSettlement(report);
    onMutate((prev) => ({
      ...prev,
      dayNumber: prev.dayNumber + 1,
      dailyEarnings: 0,
      familyPaidToday: false,
      energy: Math.min(100, Math.max(prev.energy, 78)),
      mood: Math.min(100, Math.max(30, prev.mood + (prev.familyPaidToday ? 10 : -8))),
      fuelPricePerPct: nextFuelPrice,
      todayExpenses: emptyDailyExpenses(),
    }));
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/75 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="life-panel-title"
    >
      <div className="w-full sm:max-w-2xl max-h-[88dvh] sm:max-h-[84dvh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-[#160f0b] border border-[var(--border-hairline)] shadow-2xl overflow-hidden pb-[env(safe-area-inset-bottom)]">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-[var(--border-hairline)]">
          <div className="min-w-0">
            <h2 id="life-panel-title" className="font-display text-2xl font-bold text-[#f7f2e8] leading-tight">
              Kano Run: Life Mode · Day {save.dayNumber}
            </h2>
            <p className="text-xs text-[#f7f2e8]/68 truncate">
              {rank.title} · Fuel {formatNaira(save.fuelPricePerPct)}/% · Balance {formatNaira(save.cash)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Life panel"
            className="w-11 h-11 flex items-center justify-center rounded-xl border border-[var(--border-hairline)] hover:bg-[#f7f2e8]/10 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Segmented Tabs */}
        <div className="flex gap-1.5 px-5 pt-3 pb-1 border-b border-[var(--border-hairline)]">
          {([
            ['NEEDS', 'Street & Food'],
            ['BILLS', 'Family & Ownership'],
            ['DAY_END', 'End Day'],
          ] as [LifeTab, string][]).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setTab(key);
                if (key !== 'DAY_END') setSettlement(null);
              }}
              className={`flex-1 min-h-[40px] rounded-t-lg text-xs font-semibold transition-colors whitespace-nowrap px-2 ${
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
        <div className="p-5 overflow-y-auto panel-scroll space-y-5">
          {/* Core Vitals Strip */}
          <div className="grid grid-cols-3 gap-2.5 text-xs">
            <div className="p-3 rounded-xl bg-[#201610] border border-[var(--border-hairline)]">
              <div className="text-[#f7f2e8]/65">Energy</div>
              <div className="font-mono-num text-base font-bold text-[#f59e0b] mt-0.5">{Math.round(save.energy)}%</div>
              <div className="h-1.5 rounded bg-[#f7f2e8]/10 mt-1.5 overflow-hidden">
                <div className="h-full bg-[#f59e0b]" style={{ width: `${Math.round(save.energy)}%` }} />
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#201610] border border-[var(--border-hairline)]">
              <div className="text-[#f7f2e8]/65">Mood</div>
              <div className="font-mono-num text-base font-bold text-[#10b981] mt-0.5">{Math.round(save.mood)}%</div>
              <div className="h-1.5 rounded bg-[#f7f2e8]/10 mt-1.5 overflow-hidden">
                <div className="h-full bg-[#10b981]" style={{ width: `${Math.round(save.mood)}%` }} />
              </div>
            </div>
            <div className="p-3 rounded-xl bg-[#201610] border border-[var(--border-hairline)]">
              <div className="text-[#f7f2e8]/65">Respect</div>
              <div className="font-mono-num text-base font-bold text-[#38bdf8] mt-0.5">{Math.round(save.communityRespect)}</div>
              <div className="h-1.5 rounded bg-[#f7f2e8]/10 mt-1.5 overflow-hidden">
                <div className="h-full bg-[#38bdf8]" style={{ width: `${Math.round(save.communityRespect)}%` }} />
              </div>
            </div>
          </div>

          {tab === 'NEEDS' && (
            <>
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
              <div className="space-y-2.5">
                {STREET_FOOD_MENU.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-[#201610] border border-[var(--border-hairline)]"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#f7f2e8]">{item.name}</div>
                      <div className="text-xs text-[#f7f2e8]/65">
                        {item.place} · +{item.energyGain} Energy · +{item.moodGain} Mood
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={item.cost > 0 && save.cash < item.cost}
                      onClick={() => handleFood(item.cost, item.energyGain, item.moodGain)}
                      className="min-h-[42px] px-4 rounded-lg text-xs font-semibold bg-[#f59e0b] text-[#120d0a] disabled:opacity-40 whitespace-nowrap shrink-0"
                    >
                      {item.cost === 0 ? 'Free' : formatNaira(item.cost)}
                    </button>
                  </div>
                ))}
              </div>
            </>
          )}

          {tab === 'BILLS' && (
            <div className="space-y-3.5">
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
                  onClick={handlePayFamily}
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
                      onClick={handlePayOwnership}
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
                  onClick={handlePayAdashi}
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
                  onClick={handleBuyPermit}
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
                      <span>Food (Mai Shayi / Meals)</span>
                      <span>−{formatNaira(exp.food)}</span>
                    </div>
                    <div className="flex justify-between text-[#f7f2e8]/75">
                      <span>Family Upkeep</span>
                      <span>−{formatNaira(exp.family)}</span>
                    </div>
                    <div className="flex justify-between text-[#f7f2e8]/75">
                      <span>Fines &amp; Permits</span>
                      <span>−{formatNaira(exp.fines)}</span>
                    </div>
                    <div className="flex justify-between text-[#f7f2e8]/75">
                      <span>Adashi / Ownership</span>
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
