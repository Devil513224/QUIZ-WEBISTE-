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
    return {
      hasError: true,
      message: error?.message || 'An unexpected error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      let friendly = 'Something went wrong while loading application data.';
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed?.error) {
          friendly = `Database access issue (${parsed.operationType || 'read'}): ${parsed.error}`;
        }
      } catch {
        if (this.state.message) friendly = this.state.message;
      }

      const isChunkError =
        friendly.includes('dynamically imported module') ||
        friendly.includes('Loading chunk') ||
        friendly.includes('Failed to fetch');

      if (isChunkError) {
        friendly = 'A newer version of this page was loaded. Please refresh to continue.';
      }

      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F4F7FC] p-6 text-[#172033] dark:bg-[#0B1730] dark:text-[#F1F5F9]">
          <div className="w-full max-w-md rounded-2xl border border-[#E5484D]/30 bg-white p-6 text-center shadow-lg dark:border-[#E5484D]/40 dark:bg-[#122443]">
            <AlertTriangle className="mx-auto mb-3 h-10 w-10 text-[#E5484D]" />
            <h1 className="font-display text-xl font-bold text-[#102544] dark:text-white">LEARN WITH TG</h1>
            <p className="mt-2 text-sm text-[#64748B] dark:text-[#9FB0C8]">{friendly}</p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="inline-flex items-center gap-2 rounded-xl bg-[#FACC15] px-5 py-2.5 text-sm font-bold text-[#102544] transition-colors hover:bg-[#EAB308]"
              >
                <RotateCcw className="h-4 w-4" />
                <span>Refresh Page</span>
              </button>
              <button
                type="button"
                onClick={() => window.location.assign('/')}
                className="inline-flex items-center gap-2 rounded-xl border border-[#CBD5E1] px-4 py-2.5 text-sm font-semibold text-[#102544] transition-colors hover:bg-[#F8FAFC] dark:border-[#24385C] dark:text-white dark:hover:bg-[#16294B]"
              >
                <span>Go Home</span>
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
