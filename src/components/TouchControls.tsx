import { ArrowLeft, ArrowRight, ArrowUp, ChevronDown, Volume2 } from 'lucide-react';

interface TouchControlsProps {
  large: boolean;
  onInput: (partial: { throttle?: number; steer?: number; brake?: number; drift?: boolean }) => void;
  onHorn: () => void;
}

export function TouchControls({ large, onInput, onHorn }: TouchControlsProps) {
  const steerSize = large ? 'w-[60px] h-[60px] sm:w-16 sm:h-16' : 'w-[52px] h-[52px] sm:w-14 sm:h-14';
  const pedalSize = large ? 'w-[56px] h-[56px] sm:w-16 sm:h-16' : 'w-[48px] h-[48px] sm:w-14 sm:h-14';
  const gasSize = large ? 'w-[64px] h-[72px] sm:w-18 sm:h-20' : 'w-[58px] h-[66px] sm:w-16 sm:h-[72px]';
  const utilBtn = large ? 'h-12 px-3.5' : 'h-11 px-3';
  const baseBtn =
    'flex items-center justify-center rounded-xl border border-[#f7f2e8]/25 bg-[#140e0a]/88 text-[#f7f2e8] active:bg-[#f59e0b] active:text-[#120d0a] transition-colors select-none touch-none shadow-lg';

  return (
    <div
      className="fixed left-0 right-0 bottom-0 flex items-end justify-between pointer-events-none z-20"
      style={{
        paddingLeft: 'max(0.75rem, env(safe-area-inset-left))',
        paddingRight: 'max(0.75rem, env(safe-area-inset-right))',
        paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))',
      }}
    >
      {/* Left Thumb: Steering */}
      <div className="flex items-center gap-2 sm:gap-2.5 pointer-events-auto">
        <button
          type="button"
          aria-label="Steer Left"
          className={`${steerSize} ${baseBtn}`}
          onPointerDown={() => onInput({ steer: 1 })}
          onPointerUp={() => onInput({ steer: 0 })}
          onPointerCancel={() => onInput({ steer: 0 })}
          onPointerLeave={() => onInput({ steer: 0 })}
        >
          <ArrowLeft className={large ? 'w-7 h-7' : 'w-6 h-6'} />
        </button>
        <button
          type="button"
          aria-label="Steer Right"
          className={`${steerSize} ${baseBtn}`}
          onPointerDown={() => onInput({ steer: -1 })}
          onPointerUp={() => onInput({ steer: 0 })}
          onPointerCancel={() => onInput({ steer: 0 })}
          onPointerLeave={() => onInput({ steer: 0 })}
        >
          <ArrowRight className={large ? 'w-7 h-7' : 'w-6 h-6'} />
        </button>
      </div>

      {/* Right Thumb: Compact stacked utility row above Brake + Gas pedals */}
      <div className="flex flex-col items-end gap-2 pointer-events-auto">
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Horn"
            onClick={onHorn}
            className={`${utilBtn} ${baseBtn} gap-1 text-[11px] font-semibold`}
          >
            <Volume2 className="w-4 h-4" />
            <span className="hidden min-[400px]:inline">Horn</span>
          </button>
          <button
            type="button"
            aria-label="Handbrake Drift"
            className={`${utilBtn} ${baseBtn} text-[11px] font-semibold`}
            onPointerDown={() => onInput({ drift: true })}
            onPointerUp={() => onInput({ drift: false })}
            onPointerCancel={() => onInput({ drift: false })}
            onPointerLeave={() => onInput({ drift: false })}
          >
            Drift
          </button>
        </div>
        <div className="flex items-end gap-2 sm:gap-2.5">
          <button
            type="button"
            aria-label="Brake or Reverse"
            className={`${pedalSize} ${baseBtn} border-[#ef4444]/45`}
            onPointerDown={() => onInput({ brake: 1 })}
            onPointerUp={() => onInput({ brake: 0 })}
            onPointerCancel={() => onInput({ brake: 0 })}
            onPointerLeave={() => onInput({ brake: 0 })}
          >
            <ChevronDown className={large ? 'w-7 h-7' : 'w-6 h-6'} />
          </button>
          <button
            type="button"
            aria-label="Accelerate"
            className={`${gasSize} ${baseBtn} bg-[#f59e0b]/92 text-[#120d0a] border-[#fde68a]/65 active:bg-[#fbbf24]`}
            onPointerDown={() => onInput({ throttle: 1 })}
            onPointerUp={() => onInput({ throttle: 0 })}
            onPointerCancel={() => onInput({ throttle: 0 })}
            onPointerLeave={() => onInput({ throttle: 0 })}
          >
            <ArrowUp className={large ? 'w-8 h-8' : 'w-7 h-7'} />
          </button>
        </div>
      </div>
    </div>
  );
}
