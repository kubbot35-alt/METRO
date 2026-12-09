import { Component, type ErrorInfo, type ReactNode } from 'react';
import {
  defaultErrorRecoveryService,
  type IErrorRecoveryService,
} from '../domain/errorRecoveryStorage';
import { safeExitPointerLock } from '../input/pointerLockGuard';

export interface IAppErrorBoundaryProps {
  readonly children: ReactNode;
  readonly recoveryService?: IErrorRecoveryService;
}

interface IAppErrorBoundaryState {
  readonly hasError: boolean;
  readonly errorMessage: string;
  readonly errorOrigin: string;
  readonly clearedNotice: string | null;
}

function navigateSafelyToMenu(recovery: IErrorRecoveryService): void {
  safeExitPointerLock();
  const safeUrl = recovery.buildSafeMenuUrl(window.location.href);
  window.location.assign(safeUrl);
}

export class AppErrorBoundary extends Component<IAppErrorBoundaryProps, IAppErrorBoundaryState> {
  public constructor(props: IAppErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '', errorOrigin: '', clearedNotice: null };
  }

  public static getDerivedStateFromError(error: Error): IAppErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Unknown UI / WebGL error',
      errorOrigin: error.name || 'RuntimeError',
      clearedNotice: null,
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    safeExitPointerLock();
    console.error('[Metro Warszawa] Uncaught UI/WebGL error:', error, info.componentStack);
  }

  private handleReturnToMenu = (): void => {
    const recovery = this.props.recoveryService ?? defaultErrorRecoveryService;
    navigateSafelyToMenu(recovery);
  };

  private handleClearCorruptedSave = (): void => {
    const recovery = this.props.recoveryService ?? defaultErrorRecoveryService;
    const removed = recovery.clearCorruptedSaveData();
    this.setState({
      clearedNotice: `Wyczyszczono ${removed} wpisów zapisu / Cleared ${removed} save entries. Przeładowywanie...`,
    });
    window.setTimeout(() => navigateSafelyToMenu(recovery), 180);
  };

  public render(): ReactNode {
    if (!this.state.hasError) return this.props.children;
    return (
      <div
        role="alert"
        data-testid="app-error-boundary"
        className="flex h-full w-full items-center justify-center bg-[#06080d] p-6 text-slate-100"
      >
        <div className="w-full max-w-lg rounded-xl border border-rose-500/40 bg-slate-900/95 p-6 shadow-2xl">
          <p className="text-xs font-semibold uppercase tracking-widest text-amber-400">
            Metro Warszawa · Tryb awaryjny / Safe Recovery
          </p>
          <h1 className="mt-2 font-display text-xl font-bold text-white">
            Wykryto błąd aplikacji / Application Error Detected
          </h1>
          <p className="mt-2 text-sm text-slate-300">
            Symulator przechwycił krytyczny wyjątek, aby zapobiec białemu ekranowi. Wróć bezpiecznie do menu lub wyczyść uszkodzony zapis gry.
          </p>
          <p className="mt-1 text-xs text-slate-400">
            The simulator caught a critical error to prevent a white screen. Return safely to the Main Menu or clear corrupted local save data.
          </p>
          <div className="mt-3 rounded border border-slate-800 bg-slate-950 px-3 py-2.5 font-mono text-xs text-rose-300 break-words">
            <span className="font-bold text-rose-400">{this.state.errorOrigin}: </span>
            {this.state.errorMessage}
          </div>
          {this.state.clearedNotice && (
            <p className="mt-2 text-xs font-medium text-emerald-300">{this.state.clearedNotice}</p>
          )}
          <div className="mt-5 flex flex-wrap gap-2.5">
            <button
              type="button"
              data-testid="error-return-menu-btn"
              onClick={this.handleReturnToMenu}
              className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-500 cursor-pointer"
            >
              Wróć bezpiecznie do Menu / Return to Menu
            </button>
            <button
              type="button"
              data-testid="error-clear-save-btn"
              onClick={this.handleClearCorruptedSave}
              className="rounded-lg border border-amber-500/50 bg-amber-950/60 px-4 py-2 text-sm font-semibold text-amber-200 hover:bg-amber-900/70 cursor-pointer"
            >
              Wyczyść uszkodzony zapis / Clear Corrupted Save
            </button>
          </div>
        </div>
      </div>
    );
  }
}

