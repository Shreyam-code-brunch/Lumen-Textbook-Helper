import { Component, type ErrorInfo, type ReactNode } from 'react';

interface AppErrorBoundaryProps {
  children: ReactNode;
}

interface AppErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class AppErrorBoundary extends Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Unexpected rendering error.',
    };
  }

  componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Error captured in state for user-friendly recovery UI
  }

  private handleResetAndReload = () => {
    try {
      window.localStorage.removeItem('textbook-helper:saved-sets:v1');
      window.localStorage.removeItem('textbook-helper:telemetry:v1');
      window.localStorage.removeItem('textbook-helper:assistant-sessions:v1');
    } catch {
      // Ignore storage access errors
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7f3ee] dark:bg-[#0b0e14] p-6 text-[#182230] dark:text-[#f5f2eb]">
        <div className="w-full max-w-md rounded-2xl border border-[#d4af61]/60 bg-[#fffdfa] dark:bg-[#131823] p-6 shadow-xl">
          <div className="flex items-center gap-2.5">
            <img
              src="/pwa-192x192.png"
              alt="Lumen logo"
              className="h-8 w-8 rounded-lg object-cover shadow-xs"
            />
            <p className="text-xs font-bold tracking-[0.16em] text-[#641c32] dark:text-[#f4a4b8] uppercase">
              Lumen Textbook Helper
            </p>
          </div>
          <h1 className="font-display mt-2 text-xl font-bold text-[#202b43] dark:text-[#f3f0e8]">
            Unable to display this view
          </h1>
          <p className="mt-2 text-sm text-[#555960]">
            {this.state.message || 'An unexpected issue prevented the screen from rendering.'}
          </p>
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-xl bg-[#641c32] px-4 py-2 text-xs font-semibold text-[#f5ebd7] hover:bg-[#481224] cursor-pointer"
            >
              Reload App
            </button>
            <button
              type="button"
              onClick={this.handleResetAndReload}
              className="rounded-xl border border-[#e2d9ce] bg-[#f7f3ee] dark:bg-[#0b0e14] px-4 py-2 text-xs font-semibold text-[#202b43] dark:text-[#f3f0e8] hover:border-[#d4af61] cursor-pointer"
            >
              Reset Local Cache &amp; Reload
            </button>
          </div>
        </div>
      </div>
    );
  }
}
