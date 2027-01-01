import { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) setShowGuide(false);
      return;
    }
    setShowGuide(true);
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
              <div className="space-y-2 text-xs text-[#f7f2e8]/85 leading-relaxed">
                <p>1. Open the game directly in <strong>Chrome</strong> or <strong>Edge</strong>:</p>
                <p className="font-mono-num text-[11px] text-[#fde68a] bg-[#241811] border border-white/10 rounded-lg px-2.5 py-1.5 select-all break-all">
                  https://kano-run.vercel.app
                </p>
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
