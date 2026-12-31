import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Heart,
  PhoneCall,
  PhoneOff,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import { CareerSave, LifeScenario, ScenarioChoice } from '../game/types';

interface ScenarioModalProps {
  scenario: LifeScenario;
  save: CareerSave;
  onChoose: (choice: ScenarioChoice) => void;
}

function isPhoneCallScenario(scenario: LifeScenario): boolean {
  const hay = `${scenario.id} ${scenario.title} ${scenario.description} ${scenario.hausaTag}`.toLowerCase();
  if (scenario.category === 'Family') return true;
  return /girlfriend|amarya|wife|mama|mother|home|call|phone|marriage|date|wedding|family/.test(hay);
}

function getCallerName(scenario: LifeScenario): { name: string; subtitle: string } {
  const hay = `${scenario.id} ${scenario.title} ${scenario.description}`.toLowerCase();
  if (/girlfriend|amarya|date|wedding|love|relationship/.test(hay)) {
    return { name: 'Amina · My Girlfriend', subtitle: 'Mobile Call · Kano' };
  }
  if (/mama|mother|mum/.test(hay)) {
    return { name: 'Mama (Home)', subtitle: 'Incoming Call · Priority' };
  }
  if (/wife|gidana/.test(hay)) {
    return { name: 'Uwargida (Home)', subtitle: 'Mobile Call · Kano' };
  }
  return { name: `${scenario.category} Call`, subtitle: `${scenario.hausaTag} · Incoming` };
}

export function ScenarioModal({ scenario, save, onChoose }: ScenarioModalProps) {
  const isCall = isPhoneCallScenario(scenario);
  const [answered, setAnswered] = useState(!isCall);
  const [expanded, setExpanded] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  // Instant 1/2/3 keyboard shortcuts so drivers can choose without lifting off the road
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isCall && !answered) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          setAnswered(true);
        }
        return;
      }
      const idx = e.key === '1' ? 0 : e.key === '2' ? 1 : e.key === '3' ? 2 : -1;
      if (idx < 0 || idx >= scenario.choices.length) return;
      const choice = scenario.choices[idx];
      const needsPermit = Boolean(choice.requiresPermit && !save.hasPermit);
      const needsCash = Boolean(choice.requiresCash && save.cash < choice.requiresCash);
      if (!needsPermit && !needsCash) {
        e.preventDefault();
        onChoose(choice);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [answered, isCall, onChoose, save.cash, save.hasPermit, scenario.choices]);

  const icon = (() => {
    switch (scenario.category) {
      case 'KAROTA':
        return <ShieldCheck className="w-4 h-4 text-[#f59e0b]" />;
      case 'Hisbah':
        return <ShieldCheck className="w-4 h-4 text-[#10b981]" />;
      case 'Taskforce':
        return <AlertTriangle className="w-4 h-4 text-[#38bdf8]" />;
      case 'Security':
        return <AlertTriangle className="w-4 h-4 text-[#ef4444]" />;
      case 'Family':
        return <Heart className="w-4 h-4 text-[#f43f5e]" />;
      case 'Economy':
        return <Wallet className="w-4 h-4 text-[#38bdf8]" />;
      case 'Community':
        return <Users className="w-4 h-4 text-[#10b981]" />;
      case 'Passenger':
        return <Sparkles className="w-4 h-4 text-[#fbbf24]" />;
      default:
        return <AlertTriangle className="w-4 h-4 text-[#f97316]" />;
    }
  })();

  const handleDecline = () => {
    const fallback =
      scenario.choices.find(
        (c) => (!c.requiresPermit || save.hasPermit) && (!c.requiresCash || save.cash >= c.requiresCash),
      ) || scenario.choices[scenario.choices.length - 1];
    if (fallback) onChoose(fallback);
  };

  if (isCall && !answered) {
    const caller = getCallerName(scenario);
    return (
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4"
        role="dialog"
        aria-modal="true"
        aria-label={`Incoming call from ${caller.name}`}
      >
        <div className="w-full max-w-xs rounded-3xl bg-gradient-to-b from-[#06281c] via-[#0c1411] to-[#120d0a] border border-[#34d399]/55 shadow-2xl overflow-hidden text-center px-6 py-7 flex flex-col items-center gap-5">
          <div className="text-[11px] font-semibold tracking-wider uppercase text-[#6ee7b7]">
            Incoming Call
          </div>

          <div className="relative flex items-center justify-center">
            <span
              className="call-ripple absolute inset-0 rounded-full border-2 border-[#34d399]/65 pointer-events-none"
              aria-hidden="true"
            />
            <div className="phone-ring relative w-24 h-24 rounded-full overflow-hidden border-2 border-[#34d399] shadow-xl bg-[#0f2920] flex items-center justify-center">
              {!avatarFailed ? (
                <img
                  src="/src/assets/images/girlfriend_caller_avatar_1798618162676.jpg"
                  alt={caller.name}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <Heart className="w-10 h-10 text-[#f472b6]" />
              )}
            </div>
          </div>

          <div className="space-y-1">
            <h2 className="font-display text-2xl font-extrabold text-white leading-none">
              {caller.name}
            </h2>
            <p className="text-xs text-[#a7f3d0]/85">{caller.subtitle}</p>
            <p className="text-xs text-white/75 pt-1 line-clamp-2">{scenario.title}</p>
          </div>

          <div className="flex items-center justify-center gap-8 pt-1 w-full">
            <button
              type="button"
              onClick={handleDecline}
              className="flex flex-col items-center gap-1.5 group"
            >
              <span className="w-14 h-14 rounded-full bg-[#dc2626] group-hover:bg-[#ef4444] text-white flex items-center justify-center shadow-lg transition-colors">
                <PhoneOff className="w-6 h-6" />
              </span>
              <span className="text-[11px] font-semibold text-[#fca5a5]">Later</span>
            </button>

            <button
              type="button"
              onClick={() => setAnswered(true)}
              className="flex flex-col items-center gap-1.5 group"
            >
              <span className="relative w-14 h-14 rounded-full bg-[#10b981] group-hover:bg-[#34d399] text-[#052e16] flex items-center justify-center shadow-lg transition-colors">
                <PhoneCall className="w-6 h-6 phone-ring" />
              </span>
              <span className="text-[11px] font-bold text-[#6ee7b7]">Answer</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Quick One-Tap Choice Pop-Up while driving (compact top-center card, zero backdrop-blur!)
  if (!isCall) {
    return (
      <div
        className="fixed inset-x-0 top-14 sm:top-16 z-50 flex justify-center px-3 pointer-events-none"
        role="dialog"
        aria-modal="true"
        aria-labelledby="scenario-title"
      >
        <div className="pointer-events-auto w-full max-w-lg rounded-2xl bg-[#160f0b]/96 border-2 border-[#f59e0b]/65 shadow-[0_16px_42px_rgba(0,0,0,0.7)] overflow-hidden">
          <div className="px-3.5 py-2.5 flex items-center justify-between gap-2.5 border-b border-[var(--border-hairline)]">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-[#261a11] flex items-center justify-center shrink-0">
                {icon}
              </div>
              <div className="min-w-0">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#fde68a] truncate">
                  {scenario.category} · {scenario.hausaTag}
                </div>
                <h2 id="scenario-title" className="font-display text-lg font-extrabold leading-tight text-[#f7f2e8] truncate">
                  {scenario.title}
                </h2>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setExpanded((v) => !v)}
              aria-label={expanded ? 'Hide details' : 'Show details'}
              className="shrink-0 inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[#241912] border border-[#f7f2e8]/15 text-[10px] font-semibold text-[#f7f2e8]/80 hover:text-white"
            >
              {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              <span>{expanded ? 'Less' : 'More'}</span>
            </button>
          </div>

          <div className="p-3 space-y-2">
            <p className={`text-xs text-[#f7f2e8]/80 leading-snug ${expanded ? '' : 'line-clamp-2'}`}>
              {scenario.description}
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {scenario.choices.map((choice, idx) => {
                const needsPermit = Boolean(choice.requiresPermit && !save.hasPermit);
                const needsCash = Boolean(choice.requiresCash && save.cash < choice.requiresCash);
                const disabled = needsPermit || needsCash;
                return (
                  <button
                    key={choice.id}
                    type="button"
                    disabled={disabled}
                    onClick={() => onChoose(choice)}
                    className="w-full min-h-[46px] text-left px-3 py-2 rounded-xl bg-[#231811] border border-[#f7f2e8]/15 hover:border-[#f59e0b] hover:bg-[#2e2016] disabled:opacity-40 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-white leading-tight">
                        <span className="inline-flex items-center justify-center w-4 h-4 rounded bg-[#f59e0b]/20 text-[10px] font-mono-num text-[#fde047] shrink-0">
                          {idx + 1}
                        </span>
                        {choice.label}
                      </span>
                      {disabled && (
                        <span className="text-[10px] text-[#fca5a5] shrink-0">
                          {needsPermit ? 'Permit' : 'Cash'}
                        </span>
                      )}
                    </div>
                    <div className="text-[10.5px] font-mono-num text-[#f59e0b] mt-0.5 pl-5.5 truncate">
                      {choice.hint}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/72 px-3 pt-3 sm:p-4"
      style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="scenario-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#18110c] border border-[#34d399]/50 shadow-2xl overflow-hidden max-h-[86dvh] flex flex-col">
        <div className="px-4 py-3.5 border-b border-[var(--border-hairline)] flex items-center gap-3">
          {!avatarFailed ? (
            <img
              src="/src/assets/images/girlfriend_caller_avatar_1798618162676.jpg"
              alt={getCallerName(scenario).name}
              referrerPolicy="no-referrer"
              onError={() => setAvatarFailed(true)}
              className="w-11 h-11 rounded-full object-cover border border-[#34d399] shrink-0"
            />
          ) : (
            <div className="w-10 h-10 rounded-xl bg-[#261a11] flex items-center justify-center shrink-0">
              {icon}
            </div>
          )}
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-[#6ee7b7]">
              On Call · {scenario.hausaTag}
            </div>
            <h2 id="scenario-title" className="font-display text-xl font-bold leading-tight text-[#f7f2e8] truncate">
              {scenario.title}
            </h2>
          </div>
        </div>

        <div className="p-4 space-y-3 overflow-y-auto panel-scroll">
          <p className="text-xs sm:text-sm leading-relaxed text-[#f7f2e8]/85">{scenario.description}</p>

          <div className="space-y-2">
            {scenario.choices.map((choice, idx) => {
              const needsPermit = Boolean(choice.requiresPermit && !save.hasPermit);
              const needsCash = Boolean(choice.requiresCash && save.cash < choice.requiresCash);
              const disabled = needsPermit || needsCash;
              return (
                <button
                  key={choice.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => onChoose(choice)}
                  className="w-full min-h-[48px] text-left px-3.5 py-2.5 rounded-xl bg-[#231811] border border-[var(--border-hairline)] hover:border-[#34d399] hover:bg-[#2c1e15] disabled:opacity-45 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#f7f2e8]">
                      <span className="inline-flex items-center justify-center w-4 h-4 rounded bg-[#10b981]/20 text-[10px] font-mono-num text-[#6ee7b7] shrink-0">
                        {idx + 1}
                      </span>
                      {choice.label}
                    </span>
                    {disabled && (
                      <span className="text-[11px] text-[#fca5a5] shrink-0">
                        {needsPermit ? 'No Permit' : 'Low Cash'}
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-mono-num text-[#fbbf24] mt-0.5 pl-6">{choice.hint}</div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
