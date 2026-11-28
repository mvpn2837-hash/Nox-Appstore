import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  {children: React.ReactNode},
  ErrorBoundaryState
> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = {hasError: false, message: ''};
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const rawMessage = error instanceof Error ? error.message : String(error);
    let friendly = 'Something went wrong while loading Nox Store.';
    try {
      const parsed = JSON.parse(rawMessage);
      if (parsed && typeof parsed.error === 'string') {
        friendly = parsed.error.includes('Quota exceeded')
          ? 'Daily database quota exceeded. Please try again tomorrow.'
          : 'Unable to complete the database request. Please refresh and try again.';
      }
    } catch {
      if (rawMessage && rawMessage.length < 180) {
        friendly = rawMessage;
      }
    }
    return {hasError: true, message: friendly};
  }

  componentDidCatch(error: unknown, info: React.ErrorInfo): void {
    console.error('ErrorBoundary caught error:', error, info);
  }

  render(): React.ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-dvh items-center justify-center bg-[#080d19] p-6 text-[#f5f6fb]">
          <div className="w-full max-w-md rounded-2xl border border-[#2c3852] bg-[#111a2b] p-6 text-center shadow-2xl">
            <h1 className="font-display text-xl font-bold text-white">
              Nox Store
            </h1>
            <p className="mt-2.5 text-sm text-[#a8b5cc]">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#895cff] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#7748f5] cursor-pointer"
            >
              Reload Page
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
