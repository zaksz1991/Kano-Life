import { useCallback, useState } from 'react';
import { ArrowLeft, ArrowRight, ArrowUp, Camera, ChevronDown, Flame, Volume2 } from 'lucide-react';

interface TouchControlsProps {
  large: boolean;
  onInput: (partial: { throttle?: number; steer?: number; brake?: number; drift?: boolean }) => void;
  onHorn: () => void;
  onCycleCamera: () => void;
}

type BtnKey = 'left' | 'right' | 'gas' | 'brake' | 'drift';

function tapHaptic(ms = 10): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(ms);
    }
  } catch {
    // Ignore on devices without vibration permission
  }
}

export function TouchControls({ large, onInput, onHorn, onCycleCamera }: TouchControlsProps) {
  const [pressed, setPressed] = useState<Record<BtnKey, boolean>>({
    left: false,
    right: false,
    gas: false,
    brake: false,
    drift: false,
  });

  const setKey = useCallback(
    (key: BtnKey, down: boolean, payload: { throttle?: number; steer?: number; brake?: number; drift?: boolean }) => {
      setPressed((prev) => (prev[key] === down ? prev : { ...prev, [key]: down }));
      onInput(payload);
    },
    [onInput],
  );

  const steerSize = large ? 'w-[54px] h-[54px] sm:w-16 sm:h-16' : 'w-[46px] h-[46px] sm:w-14 sm:h-14';
  const pedalSize = large ? 'w-[48px] h-[48px] sm:w-16 sm:h-16' : 'w-[42px] h-[44px] sm:w-14 sm:h-14';
  const driftSize = large ? 'w-[46px] h-[48px] sm:w-14 sm:h-14' : 'w-[40px] h-[44px] sm:w-12 sm:h-12';
  const gasSize = large ? 'w-[58px] h-[62px] sm:w-[72px] sm:h-20' : 'w-[52px] h-[56px] sm:w-16 sm:h-[74px]';
  const utilBtn = large ? 'h-9 px-2.5 sm:h-11 sm:px-3' : 'h-8 px-2 sm:h-10 sm:px-2.5';
  const baseBtn =
    'flex flex-col items-center justify-center rounded-xl sm:rounded-2xl border select-none touch-none shadow-lg transition-transform duration-75';

  const captureHandlers = (
    key: BtnKey,
    downPayload: { throttle?: number; steer?: number; brake?: number; drift?: boolean },
    upPayload: { throttle?: number; steer?: number; brake?: number; drift?: boolean },
    haptic = false,
  ) => ({
    onPointerDown: (e: React.PointerEvent<HTMLButtonElement>) => {
      e.currentTarget.setPointerCapture?.(e.pointerId);
      if (haptic) tapHaptic(12);
      setKey(key, true, downPayload);
    },
    onPointerUp: (e: React.PointerEvent<HTMLButtonElement>) => {
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        e.currentTarget.releasePointerCapture?.(e.pointerId);
      }
      setKey(key, false, upPayload);
    },
    onPointerCancel: () => {
      setKey(key, false, upPayload);
    },
  });

  return (
    <div
      className="fixed left-0 right-0 bottom-0 flex items-end justify-between pointer-events-none z-20"
      style={{
        paddingLeft: 'max(0.45rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.45rem, env(safe-area-inset-right))',
        paddingBottom: 'max(0.4rem, env(safe-area-inset-bottom))',
      }}
    >
      {/* Left Thumb: Multi-touch safe Steering with active highlight */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 pointer-events-auto">
        <button
          type="button"
          aria-label="Steer Left"
          className={`${steerSize} ${baseBtn} ${
            pressed.left
              ? 'bg-[#f59e0b] text-[#120d0a] border-[#fde68a] scale-95'
              : 'bg-[#140e0a]/90 text-[#f7f2e8] border-[#f7f2e8]/25'
          }`}
          {...captureHandlers('left', { steer: 1 }, { steer: 0 })}
        >
          <ArrowLeft className={large ? 'w-6 h-6 sm:w-7 sm:h-7' : 'w-5 h-5 sm:w-6 sm:h-6'} />
        </button>
        <button
          type="button"
          aria-label="Steer Right"
          className={`${steerSize} ${baseBtn} ${
            pressed.right
              ? 'bg-[#f59e0b] text-[#120d0a] border-[#fde68a] scale-95'
              : 'bg-[#140e0a]/90 text-[#f7f2e8] border-[#f7f2e8]/25'
          }`}
          {...captureHandlers('right', { steer: -1 }, { steer: 0 })}
        >
          <ArrowRight className={large ? 'w-6 h-6 sm:w-7 sm:h-7' : 'w-5 h-5 sm:w-6 sm:h-6'} />
        </button>
      </div>

      {/* Right Thumb: Compact utilities + Drift + Brake + Gas */}
      <div className="flex flex-col items-end gap-1.5 sm:gap-2 pointer-events-auto">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            aria-label="Horn"
            onClick={() => {
              tapHaptic(14);
              onHorn();
            }}
            className={`${utilBtn} flex items-center justify-center rounded-xl border border-[#f7f2e8]/25 bg-[#140e0a]/90 text-[#f7f2e8] active:bg-[#f59e0b] active:text-[#120d0a] shadow-lg gap-1 text-[10px] sm:text-[11px] font-semibold select-none touch-none`}
          >
            <Volume2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span className="hidden min-[440px]:inline">Horn</span>
          </button>
          <button
            type="button"
            aria-label="Switch Camera View"
            onClick={() => {
              tapHaptic(8);
              onCycleCamera();
            }}
            className={`${utilBtn} flex items-center justify-center rounded-xl border border-[#f7f2e8]/25 bg-[#140e0a]/90 text-[#f7f2e8] active:bg-[#f59e0b] active:text-[#120d0a] shadow-lg gap-1 text-[10px] sm:text-[11px] font-semibold select-none touch-none`}
          >
            <Camera className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            <span className="hidden min-[440px]:inline">Cam</span>
          </button>
        </div>

        <div className="flex items-end gap-1.5 sm:gap-2.5">
          <button
            type="button"
            aria-label="Drift"
            className={`${driftSize} ${baseBtn} ${
              pressed.drift
                ? 'bg-[#c084fc] text-[#14091f] border-[#e9d5ff] scale-95'
                : 'bg-[#1e102e]/92 text-[#e9d5ff] border-[#a855f7]/55'
            }`}
            {...captureHandlers('drift', { drift: true }, { drift: false }, true)}
          >
            <Flame className={large ? 'w-4 h-4 sm:w-5 sm:h-5' : 'w-3.5 h-3.5 sm:w-4 sm:h-4'} />
            <span className="text-[7px] sm:text-[8px] font-black uppercase leading-none mt-0.5 tracking-wide">Drift</span>
          </button>
          <button
            type="button"
            aria-label="Brake or Reverse"
            className={`${pedalSize} ${baseBtn} ${
              pressed.brake
                ? 'bg-[#ef4444] text-white border-[#fca5a5] scale-95'
                : 'bg-[#2a0f0f]/90 text-[#fecaca] border-[#ef4444]/50'
            }`}
            {...captureHandlers('brake', { brake: 1 }, { brake: 0 })}
          >
            <ChevronDown className={large ? 'w-6 h-6 sm:w-7 sm:h-7' : 'w-5 h-5 sm:w-6 sm:h-6'} />
          </button>
          <button
            type="button"
            aria-label="Accelerate"
            className={`${gasSize} ${baseBtn} ${
              pressed.gas
                ? 'bg-[#fbbf24] text-[#120d0a] border-white scale-95'
                : 'bg-[#f59e0b]/94 text-[#120d0a] border-[#fde68a]/75'
            }`}
            {...captureHandlers('gas', { throttle: 1 }, { throttle: 0 })}
          >
            <ArrowUp className={large ? 'w-7 h-7 sm:w-8 sm:h-8' : 'w-6 h-6 sm:w-7 sm:h-7'} />
            <span className="text-[7px] sm:text-[8px] font-black uppercase leading-none tracking-wide">Go</span>
          </button>
        </div>
      </div>
    </div>
  );
}
