import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let message = error.message || 'An unexpected error occurred.';
    try {
      const parsed = JSON.parse(message) as { error?: string; operationType?: string };
      if (parsed && parsed.error) {
        if (parsed.error.includes('Quota exceeded')) {
          message =
            'Firestore daily free-tier quota exceeded. Your progress remains safely stored locally and cloud sync will resume tomorrow.';
        } else {
          message = `Cloud sync error (${parsed.operationType ?? 'operation'}): ${parsed.error}`;
        }
      }
    } catch {
      // Non-JSON runtime error
    }
    return { hasError: true, message };
  }

  override componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Business Empire ErrorBoundary caught:', error, info);
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#070D19] text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-md w-full rounded-2xl bg-[#111B2E] border border-rose-500/40 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center gap-3 text-rose-300">
              <AlertTriangle className="w-6 h-6 shrink-0" aria-hidden="true" />
              <h1 className="font-display font-bold text-lg text-white">
                Temporary Sync Interruption
              </h1>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-bold transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Reload Business Empire</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
