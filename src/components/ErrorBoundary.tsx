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
    return { hasError: true, message: error?.message || 'Unexpected error' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('OXPID Browser UI Error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div role="alert" aria-live="assertive" className="h-screen w-screen flex items-center justify-center bg-[#e4e2f2] text-[#1f1e2e] p-6 select-none">
          <div className="max-w-md w-full rounded-3xl bg-white/90 shadow-xl ring-1 ring-black/[0.06] p-8 text-center">
            <h1 className="text-[20px] font-bold mb-2">OXPID Browser hit a snag</h1>
            <p className="text-[13px] text-[#6c697f] mb-5 break-words">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 rounded-xl bg-[#635bff] text-white text-[13px] font-semibold shadow-md hover:opacity-90 transition-opacity"
            >
              Reload Browser
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
