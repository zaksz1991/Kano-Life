import { useState } from 'react';
import { BedDouble, Coffee, Heart, Home, ShieldCheck, Sparkles, Utensils, Wrench, X } from 'lucide-react';
import {
  OFF_DUTY_ACTIONS,
  OFF_DUTY_ARCS,
  OFF_DUTY_HUBS,
  type LifeState,
  type OffDutyHubId,
} from '../game/offDutyLife';

import type { LifeEventCard } from '../game/lifeEvents';

interface OffDutyHomeModalProps {
  life: LifeState;
  pocketCash: number;
  macroHeadline?: string;
  debt?: number;
  buyoutProgress?: number;
  lifeEvent?: LifeEventCard | null;
  shiftSummary?: {
    grossFares: number;
    netProfit: number;
    quotaMet: boolean;
  } | null;
  onLifeEventChoice?: (eventId: string, choiceId: string) => void;
  onSkipLifeEvent?: () => void;
  onAction: (actionId: string) => void;
  onArcChoice: (choiceId: string) => void;
  onSleepStartDay: (skippedSleep: boolean) => void;
  onClose: () => void;
}

const formatNaira = (n: number): string => `₦${Math.round(n).toLocaleString()}`;

const PROFILE_LABEL: Record<LifeState['profileKind'], string> = {
  MALE: 'Male Driver',
  FEMALE_HIJAB: 'Female Driver (Hijab)',
  FEMALE_NO_HIJAB: 'Female Driver (No Hijab)',
};

export function OffDutyHomeModal({
  life,
  pocketCash,
  macroHeadline,
  debt,
  buyoutProgress,
  lifeEvent,
  shiftSummary,
  onLifeEventChoice,
  onSkipLifeEvent,
  onAction,
  onArcChoice,
  onSleepStartDay,
  onClose,
}: OffDutyHomeModalProps) {
  const [hub, setHub] = useState<OffDutyHubId>('compound');
  const activeArc = OFF_DUTY_ARCS.find((a) => a.id === life.activeArcId) ?? null;
  const hubActions = OFF_DUTY_ACTIONS.filter((a) => a.hub === hub);
  const burnoutRisk = life.stress >= 75;
  const buyoutPct =
    typeof buyoutProgress === 'number'
      ? Math.min(100, Math.round(buyoutProgress))
      : Math.min(100, Math.round((life.kekeBuyoutPaid / Math.max(1, life.kekeBuyoutTarget)) * 100));

  const renderHubIcon = (id: OffDutyHubId) => {
    if (id === 'compound') return <Home className="w-3.5 h-3.5" />;
    if (id === 'kitchen') return <Utensils className="w-3.5 h-3.5" />;
    if (id === 'courtyard') return <Heart className="w-3.5 h-3.5" />;
    return <Wrench className="w-3.5 h-3.5" />;
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2 sm:p-4 pointer-events-auto"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[92vh] overflow-y-auto rounded-2xl bg-[#0b1324] border border-[#10b981]/60 shadow-2xl p-3.5 sm:p-4 space-y-3 text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header: Distinct HOME / OFF-DUTY Mode */}
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5">
              <span className="px-2 py-0.5 rounded-full bg-[#10b981]/20 border border-[#10b981]/60 text-[9px] font-black text-[#6ee7b7] uppercase tracking-wider">
                Home / Off-Duty
              </span>
              <span className="text-[10px] font-bold text-slate-300">
                Day {life.day} · {life.phase.replace('_', ' ')}
              </span>
            </div>
            <h2 className="text-base font-black text-white mt-1 leading-tight">
              {PROFILE_LABEL[life.profileKind]}
            </h2>
            <p className="text-[10px] font-semibold text-[#fde68a]">
              Outfit: {life.outfitLabel} · Pocket {formatNaira(pocketCash)}
            </p>
          </div>
          <button
            type="button"
            aria-label="Close Home Mode"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Daily Macro / 2027 Fuel Shock Ticker */}
        {macroHeadline && (
          <div className="rounded-lg bg-[#451a03]/80 border border-[#f59e0b]/50 px-2.5 py-1.5 text-[10px] font-bold text-[#fde68a]">
            {macroHeadline}
          </div>
        )}

        {/* 4 Core Personal Meters */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
          {[
            { label: 'Trust', val: `${life.trust}%`, color: '#10b981' },
            { label: burnoutRisk ? 'Stress (!)' : 'Stress', val: `${life.stress}%`, color: burnoutRisk ? '#ef4444' : '#f59e0b' },
            { label: 'Dignity', val: `${life.dignity}%`, color: '#38bdf8' },
            { label: 'Reserve', val: formatNaira(life.savingsReserve), color: '#fde047' },
          ].map((m) => (
            <div key={m.label} className="rounded-xl bg-black/35 border border-white/10 px-2.5 py-1.5">
              <div className="text-[9px] font-bold uppercase text-slate-400">{m.label}</div>
              <div className="text-xs font-black font-mono-num" style={{ color: m.color }}>
                {m.val}
              </div>
            </div>
          ))}
        </div>

        {/* Shift-to-Home Snapshot & Ownership Progress */}
        <div className="rounded-xl bg-white/5 border border-white/10 px-2.5 py-2 space-y-1 text-[10px]">
          {shiftSummary && (
            <div className="flex items-center justify-between gap-2 text-slate-200 font-semibold">
              <span>Last Shift Net</span>
              <span className={shiftSummary.netProfit >= 0 ? 'text-[#34d399] font-black font-mono-num' : 'text-[#f87171] font-black font-mono-num'}>
                {shiftSummary.netProfit >= 0 ? '+' : ''}
                {formatNaira(shiftSummary.netProfit)} {shiftSummary.quotaMet ? '(Quota Met)' : '(Short)'}
              </span>
            </div>
          )}
          {typeof debt === 'number' && (
            <div className="flex items-center justify-between gap-2 text-slate-300 font-semibold">
              <span>Owner / HP Debt</span>
              <span className="font-mono-num text-[#fca5a5]">{formatNaira(debt)}</span>
            </div>
          )}
          <div className="flex items-center justify-between gap-2 text-slate-300 font-semibold">
            <span>Rent Due Day {life.rentDueDay}</span>
            <span className="font-mono-num text-[#fca5a5]">{formatNaira(life.rentAmount)}</span>
          </div>
          <div className="flex items-center justify-between gap-2 text-slate-300 font-semibold">
            <span>Keke Buyout ({buyoutPct}%)</span>
            <span className="font-mono-num text-[#6ee7b7]">
              {formatNaira(life.kekeBuyoutPaid)} / {formatNaira(life.kekeBuyoutTarget)}
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div className="h-full bg-[#10b981]" style={{ width: `${buyoutPct}%` }} />
          </div>
        </div>

        {/* 3-Arc Off-Duty 2D Event Card (zero 3D load, skippable) */}
        {lifeEvent && onLifeEventChoice && (
          <div className="rounded-xl bg-[#0c4a6e]/45 border border-[#38bdf8]/65 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[9.5px] font-black uppercase tracking-wider text-[#7dd3fc]">
                {lifeEvent.arcLabel} · Beat {lifeEvent.beat}/3
              </span>
              {onSkipLifeEvent && (
                <button
                  type="button"
                  onClick={onSkipLifeEvent}
                  className="text-[9.5px] font-bold text-slate-300 hover:text-white underline"
                >
                  Skip / Next
                </button>
              )}
            </div>
            <div className="text-xs font-black text-white">{lifeEvent.title}</div>
            <p className="text-[10.5px] leading-snug text-slate-200">{lifeEvent.body}</p>
            <div className="grid grid-cols-1 gap-1.5">
              {lifeEvent.choices.map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => onLifeEventChoice(lifeEvent.id, ch.id)}
                  className="text-left px-2.5 py-1.5 rounded-lg bg-[#0ea5e9]/20 hover:bg-[#0ea5e9]/35 border border-[#38bdf8]/60 transition-colors active:scale-95"
                >
                  <div className="text-[10.5px] font-black text-white">{ch.label}</div>
                  <div className="text-[9px] font-semibold text-[#bae6fd]">{ch.hint}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Last Note Banner */}
        <div className="flex items-center gap-2 rounded-xl bg-[#052e16]/70 border border-[#10b981]/40 px-2.5 py-1.5 text-[10.5px] font-semibold text-[#d1fae5]">
          <Sparkles className="w-3.5 h-3.5 text-[#34d399] shrink-0" />
          <span>{life.lastNote}</span>
        </div>

        {/* Active Multi-Day Life Arc Card */}
        {activeArc && (
          <div className="rounded-xl bg-[#1e1b4b]/80 border border-[#a855f7]/60 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-[#d8b4fe]">
                {activeArc.tag}
              </span>
              <ShieldCheck className="w-3.5 h-3.5 text-[#c084fc]" />
            </div>
            <div className="text-xs font-black text-white">{activeArc.title}</div>
            <p className="text-[11px] leading-snug text-slate-200">
              {activeArc.promptByProfile[life.profileKind]}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {activeArc.choices.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => onArcChoice(c.id)}
                  className="text-left px-2.5 py-2 rounded-lg bg-[#a855f7]/20 hover:bg-[#a855f7]/35 border border-[#c084fc]/60 transition-colors active:scale-95"
                >
                  <div className="text-[10.5px] font-black text-white">{c.label}</div>
                  <div className="text-[9px] font-semibold text-[#e9d5ff]">{c.hint}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 4 Off-Duty Hub Tabs */}
        <div className="grid grid-cols-4 gap-1">
          {OFF_DUTY_HUBS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setHub(tab.id)}
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 px-1 rounded-lg border text-[10px] font-bold transition-colors ${
                hub === tab.id
                  ? 'bg-[#10b981] text-[#052e16] border-[#6ee7b7]'
                  : 'bg-white/5 text-slate-300 border-white/10 hover:border-white/30'
              }`}
            >
              {renderHubIcon(tab.id)}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Hub Actions */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
          {hubActions.map((act) => {
            const affordable = act.cashCost <= pocketCash;
            return (
              <button
                key={act.id}
                type="button"
                onClick={() => onAction(act.id)}
                className={`text-left px-2.5 py-2 rounded-xl border transition-colors active:scale-95 ${
                  affordable
                    ? 'bg-slate-900/90 hover:bg-slate-800 border-white/15 hover:border-[#10b981]/60'
                    : 'bg-slate-950/60 border-red-500/30 opacity-75'
                }`}
              >
                <div className="text-[11px] font-black text-white leading-tight">{act.label}</div>
                <div className="text-[9.5px] text-slate-300 leading-snug mt-0.5">{act.desc}</div>
                <div className="text-[9px] font-bold text-[#fde68a] mt-1">{act.preview}</div>
              </button>
            );
          })}
        </div>

        {/* Phase Loop Footer: Sleep & Start Fresh Day OR Skip Sleep */}
        <div className="grid grid-cols-2 gap-2 pt-1 border-t border-white/10">
          <button
            type="button"
            onClick={() => onSleepStartDay(true)}
            className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl bg-[#7f1d1d]/70 hover:bg-[#991b1b] border border-[#f87171]/50 text-[#fecaca] text-[10.5px] font-black active:scale-95"
          >
            <Coffee className="w-3.5 h-3.5" />
            <span>Skip Sleep</span>
          </button>
          <button
            type="button"
            onClick={() => onSleepStartDay(false)}
            className="flex items-center justify-center gap-1.5 py-2 px-2 rounded-xl bg-[#10b981] hover:bg-[#34d399] text-[#052e16] text-[10.5px] font-black active:scale-95"
          >
            <BedDouble className="w-3.5 h-3.5" />
            <span>Sleep &amp; Dawn</span>
          </button>
        </div>
      </div>
    </div>
  );
}
