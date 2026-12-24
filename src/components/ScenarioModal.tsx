import { AlertTriangle, Heart, ShieldCheck, Sparkles, Users, Wallet } from 'lucide-react';
import { CareerSave, LifeScenario, ScenarioChoice } from '../game/types';

interface ScenarioModalProps {
  scenario: LifeScenario;
  save: CareerSave;
  onChoose: (choice: ScenarioChoice) => void;
}

export function ScenarioModal({ scenario, save, onChoose }: ScenarioModalProps) {
  const icon = (() => {
    switch (scenario.category) {
      case 'KAROTA':
        return <ShieldCheck className="w-5 h-5 text-[#f59e0b]" />;
      case 'Hisbah':
        return <ShieldCheck className="w-5 h-5 text-[#10b981]" />;
      case 'Taskforce':
        return <AlertTriangle className="w-5 h-5 text-[#38bdf8]" />;
      case 'Security':
        return <AlertTriangle className="w-5 h-5 text-[#ef4444]" />;
      case 'Family':
        return <Heart className="w-5 h-5 text-[#f43f5e]" />;
      case 'Economy':
        return <Wallet className="w-5 h-5 text-[#38bdf8]" />;
      case 'Community':
        return <Users className="w-5 h-5 text-[#10b981]" />;
      case 'Passenger':
        return <Sparkles className="w-5 h-5 text-[#fbbf24]" />;
      default:
        return <AlertTriangle className="w-5 h-5 text-[#f97316]" />;
    }
  })();

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/78 px-3 pt-3 sm:p-4"
      style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="scenario-title"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#18110c] border border-[#f59e0b]/45 shadow-2xl overflow-hidden max-h-[88dvh] flex flex-col">
        <div className="px-5 py-4 border-b border-[var(--border-hairline)] flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#261a11] flex items-center justify-center shrink-0">
            {icon}
          </div>
          <div className="min-w-0">
            <div className="text-[11px] font-medium text-[#fde68a]">
              {scenario.category} · {scenario.hausaTag}
            </div>
            <h2 id="scenario-title" className="font-display text-2xl font-bold leading-tight text-[#f7f2e8] mt-0.5">
              {scenario.title}
            </h2>
          </div>
        </div>

        <div className="p-5 space-y-4 overflow-y-auto panel-scroll">
          <p className="text-sm leading-relaxed text-[#f7f2e8]/85">{scenario.description}</p>

          <div className="space-y-2.5">
            {scenario.choices.map((choice) => {
              const needsPermit = Boolean(choice.requiresPermit && !save.hasPermit);
              const needsCash = Boolean(choice.requiresCash && save.cash < choice.requiresCash);
              const disabled = needsPermit || needsCash;
              return (
                <button
                  key={choice.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => onChoose(choice)}
                  className="w-full min-h-[52px] text-left px-4 py-3 rounded-xl bg-[#231811] border border-[var(--border-hairline)] hover:border-[#f59e0b] hover:bg-[#2c1e15] disabled:opacity-45 disabled:hover:border-[var(--border-hairline)] transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#f7f2e8]">{choice.label}</span>
                    {disabled && (
                      <span className="text-[11px] text-[#fca5a5] shrink-0">
                        {needsPermit ? 'No Permit' : 'Low Cash'}
                      </span>
                    )}
                  </div>
                  <div className="text-xs font-mono-num text-[#f59e0b] mt-0.5">{choice.hint}</div>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
