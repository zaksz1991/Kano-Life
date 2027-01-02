import { useState } from 'react';
import { Check, Copy, Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

const PRIMARY_LANDING_URL = 'https://ruffneck-entertainment.vercel.app/kano-run';
const STANDALONE_INSTALL_URL = 'https://kano-run.ai.studio';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copiedKey, setCopiedKey] = useState<'primary' | 'standalone' | null>(null);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) setShowGuide(false);
      return;
    }
    setShowGuide(true);
  };

  const handleCopy = async (key: 'primary' | 'standalone', value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1800);
    } catch {
      // Clipboard API may be blocked inside restricted sandboxes; text remains select-all.
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className="w-full min-h-[34px] inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#052e16]/90 border border-[#34d399]/55 px-3 py-1.5 text-[11px] font-bold text-[#a7f3d0] hover:bg-[#10b981] hover:text-[#052e16] transition-colors shadow"
      >
        <Download className="w-3.5 h-3.5 shrink-0" />
        <span>{isInstallable ? 'Install Kano Run App' : 'Install Game to Home Screen'}</span>
      </button>

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Install Kano Run guide"
        >
          <div className="w-full max-w-sm rounded-2xl bg-[#160f0b] border border-[#34d399]/55 p-5 space-y-3 shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                <Smartphone className="w-5 h-5 text-[#34d399] shrink-0" />
                <h3 className="font-display text-xl font-extrabold text-[#f7f2e8]">
                  Install Kano Run
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Close install instructions"
                className="w-8 h-8 rounded-lg border border-white/15 flex items-center justify-center text-[#f7f2e8] hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {isIOS ? (
              <div className="space-y-2 text-xs text-[#f7f2e8]/85 leading-relaxed">
                <p>1. Open Kano Run in <strong>Safari</strong> on your iPhone or iPad.</p>
                <p>2. Tap the <strong>Share</strong> icon in the toolbar.</p>
                <p>3. Scroll down and tap <strong>Add to Home Screen</strong>.</p>
                <p>4. Tap <strong>Add</strong> to launch Kano Run full-screen like an app.</p>
              </div>
            ) : (
              <div className="space-y-2.5 text-xs text-[#f7f2e8]/85 leading-relaxed">
                <p>1. Open Kano Run in <strong>Chrome</strong> or <strong>Edge</strong>:</p>
                <div className="space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#a7f3d0]">
                    Main Landing Page
                  </div>
                  <div className="flex items-center gap-1.5 bg-[#241811] border border-white/10 rounded-lg pl-2.5 pr-1.5 py-1.5">
                    <span className="font-mono-num text-[11px] text-[#fde68a] select-all break-all flex-1">
                      {PRIMARY_LANDING_URL}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopy('primary', PRIMARY_LANDING_URL)}
                      aria-label="Copy main landing URL"
                      className="shrink-0 w-7 h-7 rounded-md bg-white/10 hover:bg-white/20 flex items-center justify-center text-[#f7f2e8]"
                    >
                      {copiedKey === 'primary' ? (
                        <Check className="w-3.5 h-3.5 text-[#34d399]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
                <div className="space-y-1.5">
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#fde68a]">
                    Direct Standalone Install Link
                  </div>
                  <div className="flex items-center gap-1.5 bg-[#241811] border border-white/10 rounded-lg pl-2.5 pr-1.5 py-1.5">
                    <span className="font-mono-num text-[11px] text-[#a7f3d0] select-all break-all flex-1">
                      {STANDALONE_INSTALL_URL}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopy('standalone', STANDALONE_INSTALL_URL)}
                      aria-label="Copy standalone install URL"
                      className="shrink-0 w-7 h-7 rounded-md bg-white/10 hover:bg-white/20 flex items-center justify-center text-[#f7f2e8]"
                    >
                      {copiedKey === 'standalone' ? (
                        <Check className="w-3.5 h-3.5 text-[#34d399]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
                <p>2. Tap the browser menu (<strong>⋮</strong>) and choose <strong>Install App</strong> or <strong>Add to Home Screen</strong>.</p>
                <p className="text-[#a7f3d0]">Works offline with quick launch from your home screen or desktop.</p>
              </div>
            )}
            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[40px] rounded-xl bg-[#10b981] text-[#052e16] font-display text-base font-extrabold hover:bg-[#34d399]"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </>
  );
}
