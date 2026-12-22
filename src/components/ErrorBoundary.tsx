import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'An unexpected error prevented the game from loading.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('DemonTime runtime error:', error, info);
  }

  private handleReload = () => {
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="fixed inset-0 flex items-center justify-center bg-[#06090d] text-[#f8fafc] p-6">
        <div className="w-full max-w-md rounded-2xl border border-[#fbbf24]/35 bg-[#0c1118] p-6 text-center shadow-[0_24px_64px_rgba(0,0,0,0.65)] space-y-4">
          <div className="font-display text-2xl font-extrabold tracking-tight text-white">
            DEMON<span className="text-[#fbbf24]">TIME</span>
          </div>
          <h1 className="font-display text-lg font-bold text-[#fde68a]">
            Unable to Load the Game
          </h1>
          <p className="text-xs text-slate-300 leading-relaxed break-words">
            {this.state.message}
          </p>
          <button
            type="button"
            onClick={this.handleReload}
            className="w-full py-2.5 px-4 rounded-lg bg-gradient-to-r from-[#f59e0b] to-[#d97706] text-[#1a1102] font-display text-sm font-extrabold tracking-wide uppercase cursor-pointer hover:brightness-110 transition-all"
          >
            Reload Game
          </button>
        </div>
      </div>
    );
  }
}
