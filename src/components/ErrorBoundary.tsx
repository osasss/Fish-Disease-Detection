import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { getSavedLanguage } from '../services/i18n';

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    const isEn = getSavedLanguage() === 'en';
    return {
      hasError: true,
      errorMessage:
        error?.message ||
        (isEn ? 'An unexpected application error occurred.' : 'Beklenmeyen bir uygulama hatası oluştu.'),
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('AquaVision AI ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      const isEn = getSavedLanguage() === 'en';
      return (
        <div className="min-h-screen bg-[var(--av-bg)] flex items-center justify-center p-6">
          <div className="max-w-lg w-full bg-white border border-slate-200 rounded-lg p-6">
            <div className="flex items-center gap-3 text-rose-700 mb-3">
              <AlertTriangle className="w-5 h-5 shrink-0" />
              <h2 className="text-lg font-semibold">
                {isEn ? 'Application Runtime Error' : 'Uygulama Çalışma Hatası'}
              </h2>
            </div>
            <p className="text-sm text-slate-600 mb-4 leading-relaxed">
              {isEn
                ? 'An unexpected error was caught during an operation. Your data is safe; please reload the page to continue.'
                : 'Bir işlem sırasında beklenmeyen bir hata yakalandı. Verileriniz güvendedir; sayfayı yenileyerek devam edebilirsiniz.'}
            </p>
            <pre className="text-xs font-mono bg-slate-50 border border-slate-200 rounded p-3 text-slate-700 overflow-x-auto mb-5 whitespace-pre-wrap break-all">
              {this.state.errorMessage}
            </pre>
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, errorMessage: '' });
                window.location.reload();
              }}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[var(--av-primary)] rounded-md hover:bg-[var(--av-primary-hover)] transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              {isEn ? 'Reload Application' : 'Uygulamayı Yenile'}
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
