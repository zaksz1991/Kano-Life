import { Flame, Fuel, Ghost, Home, RotateCcw, Star, Trophy, Wrench } from 'lucide-react';
import { formatNaira, GAME_MODES } from '../game/data';
import { getTranslations } from '../game/i18n';
import { CareerSave, GameOverSummary } from '../game/types';

interface GameOverModalProps {
  summary: GameOverSummary;
  save: CareerSave;
  onRestart: () => void;
  onRecover: () => void;
  onTitle: () => void;
}

export function GameOverModal({ summary, save, onRestart, onRecover, onTitle }: GameOverModalProps) {
  const t = getTranslations(save.settings.language);
  const mode = GAME_MODES.find((m) => m.id === summary.modeId);
  const needsTow = summary.reason === 'OUT_OF_FUEL' || summary.reason === 'WRECKED';
  const towCost = Math.min(save.cash, 350);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-black/78 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gameover-heading"
    >
      <div className="w-full max-w-md rounded-2xl bg-[#160f0b] border border-[#f59e0b]/45 p-6 space-y-5 shadow-2xl">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#fde68a]">
            {summary.reason === 'OUT_OF_FUEL' ? (
              <Fuel className="w-4 h-4 text-[#f59e0b]" />
            ) : summary.reason === 'WRECKED' ? (
              <Wrench className="w-4 h-4 text-[#ef4444]" />
            ) : (
              <Trophy className="w-4 h-4 text-[#f59e0b]" />
            )}
            <span>{summary.chapterTitle || mode?.name || summary.modeId}</span>
          </div>
          {typeof summary.podiumRank === 'number' && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#3b0764] border border-[#c084fc] text-[11px] font-black uppercase tracking-wide text-[#fde047] mx-auto">
              <Trophy className="w-3.5 h-3.5" />
              <span>
                {summary.podiumRank === 1
                  ? 'Gold Trophy · 1st / 4'
                  : summary.podiumRank === 2
                    ? 'Silver Podium · 2nd / 4'
                    : summary.podiumRank === 3
                      ? 'Bronze Podium · 3rd / 4'
                      : `Finished #${summary.podiumRank} / 4`}
              </span>
            </div>
          )}
          <h2 id="gameover-heading" className="font-display text-4xl font-extrabold text-[#f7f2e8]">
            {summary.title}
          </h2>
          <p className="text-xs text-[#f7f2e8]/70">{summary.detail}</p>
          {typeof summary.starsEarned === 'number' && (
            <div className="flex items-center justify-center gap-1.5 pt-1" aria-label={`${summary.starsEarned} of 3 stars`}>
              {[1, 2, 3].map((idx) => {
                const filled = idx <= (summary.starsEarned ?? 0);
                return (
                  <Star
                    key={idx}
                    className={`w-6 h-6 ${filled ? 'text-[#facc15] fill-[#facc15]' : 'text-[#f7f2e8]/25'}`}
                  />
                );
              })}
            </div>
          )}
          {(summary.beatGhost || (summary.streakDays && summary.streakDays > 0)) && (
            <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
              {summary.beatGhost && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#422006] border border-[#facc15]/60 text-[10px] font-bold text-[#fde047]">
                  <Ghost className="w-3 h-3" />
                  New Ghost Record!
                </span>
              )}
              {summary.streakDays !== undefined && summary.streakDays > 0 && (
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#431407] border border-[#fb923c]/60 text-[10px] font-bold text-[#fdba74]">
                  <Flame className="w-3 h-3" />
                  Day {summary.streakDays} Streak
                </span>
              )}
            </div>
          )}
        </div>

        {/* Separated Score vs Earnings vs Wallet */}
        <div className="grid grid-cols-2 gap-2.5 text-xs">
          <div className="p-3 rounded-xl bg-[#201610] border border-[var(--border-hairline)]">
            <div className="text-[#f7f2e8]/60">{t.score}</div>
            <div className="font-mono-num text-xl font-bold text-[#fde68a] mt-0.5">
              {summary.scorePoints.toLocaleString()}
            </div>
            <div className="text-[10px] text-[#f7f2e8]/55 font-mono-num">
              Best {summary.bestScore.toLocaleString()}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#201610] border border-[var(--border-hairline)]">
            <div className="text-[#f7f2e8]/60">{t.runEarned}</div>
            <div className="font-mono-num text-xl font-bold text-[#10b981] mt-0.5">
              +{formatNaira(summary.runEarnings)}
            </div>
            <div className="text-[10px] text-[#f7f2e8]/55 font-mono-num">
              {t.wallet} {formatNaira(save.cash)}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#201610] border border-[var(--border-hairline)]">
            <div className="text-[#f7f2e8]/60">{t.trips}</div>
            <div className="font-mono-num text-lg font-bold text-[#f7f2e8] mt-0.5">
              {summary.tripsCompleted}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-[#201610] border border-[var(--border-hairline)]">
            <div className="text-[#f7f2e8]/60">{t.distance}</div>
            <div className="font-mono-num text-lg font-bold text-[#f7f2e8] mt-0.5">
              {summary.distanceKm.toFixed(2)} km
            </div>
          </div>
        </div>

        <div className="space-y-2.5">
          {needsTow && (
            <button
              type="button"
              onClick={onRecover}
              className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#10b981] text-[#120d0a] font-semibold text-sm hover:bg-[#34d399]"
            >
              <Wrench className="w-4 h-4" />
              {t.towRecover} ({towCost > 0 ? formatNaira(towCost) : 'Free'})
            </button>
          )}
          <button
            type="button"
            onClick={onRestart}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#f59e0b] text-[#120d0a] font-semibold text-sm hover:bg-[#fbbf24]"
          >
            <RotateCcw className="w-4 h-4" />
            {t.playAgain}
          </button>
          <button
            type="button"
            onClick={onTitle}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#201610] border border-[var(--border-hairline)] text-[#f7f2e8]/85 text-xs font-semibold hover:bg-[#2a1d15]"
          >
            <Home className="w-4 h-4" />
            {t.backToTitle}
          </button>
        </div>
      </div>
    </div>
  );
}
