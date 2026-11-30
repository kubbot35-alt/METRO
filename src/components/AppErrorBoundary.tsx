import { Component, type ErrorInfo, type ReactNode } from 'react';
import { SETTINGS_STORAGE_KEY } from '../domain/settingsPresets';

export interface IAppErrorBoundaryProps {
  readonly children: ReactNode;
}

interface IAppErrorBoundaryState {
  readonly hasError: boolean;
  readonly errorMessage: string;
}

function clearGraphicsSettingsAndReload(): void {
  try {
    window.localStorage.removeItem(SETTINGS_STORAGE_KEY);
  } catch {
    // Storage may be unavailable in restricted contexts.
  }
  window.location.reload();
}

export class AppErrorBoundary extends Component<IAppErrorBoundaryProps, IAppErrorBoundaryState> {
  public constructor(props: IAppErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  public static getDerivedStateFromError(error: Error): IAppErrorBoundaryState {
    return { hasError: true, errorMessage: error.message || 'Unknown rendering error' };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[Metro M1] Uncaught UI/WebGL error:', error, info.componentStack);
  }

  public render(): ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }
    return (
      <div className="flex h-full w-full items-center justify-center bg-[#06080d] p-6 text-slate-100">
        <div className="w-full max-w-md rounded-xl border border-slate-700/70 bg-slate-900/95 p-6 shadow-2xl">
          <p className="text-xs font-semibold uppercase tracking-widest text-amber-400">Metro M1 · Tryb awaryjny / Recovery</p>
          <h1 className="mt-2 font-display text-xl font-bold text-white">Błąd inicjalizacji grafiki 3D</h1>
          <p className="mt-2 text-sm text-slate-300">
            Nie udało się uruchomić silnika WebGL2 z bieżącymi ustawieniami graficznymi. Odśwież stronę lub zresetuj ustawienia grafiki.
          </p>
          <p className="mt-3 rounded border border-slate-800 bg-slate-950 px-3 py-2 font-mono text-xs text-rose-300">
            {this.state.errorMessage}
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-500"
            >
              Odśwież / Reload
            </button>
            <button
              type="button"
              onClick={clearGraphicsSettingsAndReload}
              className="rounded-lg border border-slate-600 bg-slate-800 px-4 py-2 text-sm font-semibold text-slate-200 hover:bg-slate-700"
            >
              Resetuj ustawienia grafiki
            </button>
          </div>
        </div>
      </div>
    );
  }
}
