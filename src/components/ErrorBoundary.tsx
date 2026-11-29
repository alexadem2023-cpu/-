import React from 'react';
import {useSettings} from '../contexts/SettingsContext';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class ErrorBoundaryInner extends React.Component<
  {children: React.ReactNode; title: string; retryLabel: string},
  ErrorBoundaryState
> {
  constructor(props: {children: React.ReactNode; title: string; retryLabel: string}) {
    super(props);
    this.state = {hasError: false, message: ''};
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {hasError: true, message: error.message};
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[#FAF9F6] dark:bg-[#12100E] text-stone-900 dark:text-stone-100">
          <div className="w-full max-w-md rounded-2xl border border-stone-200 dark:border-stone-800 bg-white dark:bg-stone-900 p-6 space-y-4 text-center">
            <h2 className="text-lg font-semibold text-rose-700 dark:text-rose-400">
              {this.props.title}
            </h2>
            <p className="text-sm text-stone-600 dark:text-stone-400 break-words">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full min-h-[48px] rounded-xl bg-[#3B2314] dark:bg-amber-600 text-white font-medium text-sm hover:opacity-95 transition-opacity"
            >
              {this.props.retryLabel}
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export const ErrorBoundary: React.FC<{children: React.ReactNode}> = ({children}) => {
  const {t} = useSettings();
  return (
    <ErrorBoundaryInner title={t.common.errorTitle} retryLabel={t.common.retry}>
      {children}
    </ErrorBoundaryInner>
  );
};
