import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'Unexpected error occurred.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('Kano Run ErrorBoundary:', error, info);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="fixed inset-0 flex items-center justify-center bg-[#120d0a] p-6 text-center text-[#f7f2e8]">
          <div className="max-w-sm w-full rounded-2xl bg-[#1c130e] border border-[#f59e0b]/50 p-6 space-y-3 shadow-2xl">
            <h1 className="font-display text-2xl font-extrabold text-[#f59e0b]">Kano Run Paused</h1>
            <p className="text-xs text-[#f7f2e8]/80 leading-relaxed">
              Something went wrong while loading your session. Reloading restores your saved progress safely.
            </p>
            <p className="text-[10px] font-mono text-[#f7f2e8]/50 break-words max-h-20 overflow-y-auto">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full min-h-[44px] rounded-xl bg-[#f59e0b] text-[#120d0a] font-bold text-sm hover:bg-[#fbbf24]"
            >
              Reload Kano Run
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
