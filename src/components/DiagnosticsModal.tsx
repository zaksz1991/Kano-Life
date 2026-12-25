import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Download,
  HelpCircle,
  RefreshCw,
  X,
  XCircle,
} from 'lucide-react';
import { DiagnosticStatus, runDiagnostics } from '../game/diagnostics';
import { getTranslations } from '../game/i18n';
import { CareerSave, EngineDiagnosticsSnapshot } from '../game/types';

interface DiagnosticsModalProps {
  save: CareerSave;
  getEngineSnapshot: () => EngineDiagnosticsSnapshot | null;
  onClose: () => void;
}

const STATUS_STYLE: Record<DiagnosticStatus, { color: string; bg: string; Icon: typeof CheckCircle2 }> = {
  PASS: { color: '#34d399', bg: 'rgba(16, 185, 129, 0.14)', Icon: CheckCircle2 },
  WARNING: { color: '#fbbf24', bg: 'rgba(245, 158, 11, 0.14)', Icon: AlertTriangle },
  FAIL: { color: '#f87171', bg: 'rgba(239, 68, 68, 0.14)', Icon: XCircle },
  'NOT TESTED': { color: '#94a3b8', bg: 'rgba(148, 163, 184, 0.14)', Icon: HelpCircle },
};

export function DiagnosticsModal({ save, getEngineSnapshot, onClose }: DiagnosticsModalProps) {
  const [runCount, setRunCount] = useState(0);
  const t = getTranslations(save.settings.language);

  const report = useMemo(
    () => runDiagnostics(save, getEngineSnapshot()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [save, runCount],
  );

  const handleExport = () => {
    const json = JSON.stringify(report, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kano-run-diagnostics-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const overallMeta = STATUS_STYLE[report.overall];
  const OverallIcon = overallMeta.Icon;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/78 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="diagnostics-heading"
    >
      <div className="w-full max-w-2xl max-h-[88dvh] flex flex-col rounded-t-2xl sm:rounded-2xl bg-[#160f0b] border border-[var(--border-hairline)] shadow-2xl overflow-hidden pb-[env(safe-area-inset-bottom)]">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 border-b border-[var(--border-hairline)]">
          <div className="flex items-center gap-2.5 min-w-0">
            <Activity className="w-5 h-5 text-[#f59e0b] shrink-0" />
            <div className="min-w-0">
              <h2 id="diagnostics-heading" className="font-display text-xl sm:text-2xl font-bold text-[#f7f2e8] truncate">
                {t.diagnostics}
              </h2>
              <p className="text-[11px] text-[#f7f2e8]/65 font-mono-num truncate">
                {report.viewport} · {report.snapshot?.rendererMode || 'NO ENGINE'} · Save v{save.version}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close diagnostics"
            className="w-11 h-11 sm:w-10 sm:h-10 flex items-center justify-center rounded-xl border border-[var(--border-hairline)] text-[#f7f2e8] hover:bg-[#f7f2e8]/10 shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Summary Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-6 py-3 border-b border-[var(--border-hairline)] bg-[#1c140e]">
          <div
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold"
            style={{ color: overallMeta.color, backgroundColor: overallMeta.bg }}
          >
            <OverallIcon className="w-4 h-4" />
            <span>Overall: {report.overall}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setRunCount((c) => c + 1)}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-semibold border border-[var(--border-hairline)] bg-[#201610] hover:border-[#f59e0b]"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Re-run
            </button>
            <button
              type="button"
              onClick={handleExport}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3 rounded-lg text-xs font-semibold bg-[#f59e0b] text-[#120d0a] hover:bg-[#fbbf24]"
            >
              <Download className="w-3.5 h-3.5" /> Export JSON
            </button>
          </div>
        </div>

        {/* Checks */}
        <div className="p-4 sm:p-6 overflow-y-auto panel-scroll space-y-2.5">
          {report.checks.map((chk) => {
            const meta = STATUS_STYLE[chk.status];
            const Icon = meta.Icon;
            return (
              <div
                key={chk.id}
                className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-[#201610] border border-[var(--border-hairline)]"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#f7f2e8]">{chk.label}</div>
                  <p className="text-xs text-[#f7f2e8]/70 mt-0.5 leading-relaxed">{chk.detail}</p>
                </div>
                <span
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold font-mono-num shrink-0"
                  style={{ color: meta.color, backgroundColor: meta.bg }}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {chk.status}
                </span>
              </div>
            );
          })}
          <p className="text-[11px] text-[#f7f2e8]/50 pt-2">
            Measured directly in this browser session. No mock or fabricated GPU metrics are reported.
          </p>
        </div>
      </div>
    </div>
  );
}
