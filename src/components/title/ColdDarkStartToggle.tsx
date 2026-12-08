import type { StartupModeId } from '../../domain/crewHandoverSystem';
import type { GameModeId } from '../../domain/types';
import { useI18n } from '../../i18n/LanguageContext';

interface IColdDarkStartToggleProps {
  readonly selectedGameMode: GameModeId;
  readonly coldDarkStart: boolean;
  readonly startupMode?: StartupModeId;
  readonly onToggleColdDarkStart: (enabled: boolean) => void;
  readonly onSelectStartupMode?: (mode: StartupModeId) => void;
}

export function ColdDarkStartToggle({
  selectedGameMode,
  coldDarkStart,
  startupMode,
  onToggleColdDarkStart,
  onSelectStartupMode,
}: IColdDarkStartToggleProps) {
  const { tr } = useI18n();
  if (selectedGameMode !== 'duty' && selectedGameMode !== 'full_shift') return null;

  const activeMode: StartupModeId = startupMode ?? (coldDarkStart ? 'cold_dark' : 'quick');

  const selectMode = (mode: StartupModeId): void => {
    if (onSelectStartupMode) {
      onSelectStartupMode(mode);
    } else {
      onToggleColdDarkStart(mode === 'cold_dark');
    }
  };

  return (
    <div data-testid="cold-dark-start-toggle" className="mt-1.5 rounded-lg border border-slate-700/80 bg-[#0b1019]/92 px-2 py-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-[10px] font-mono-tabular uppercase tracking-[0.16em] text-slate-400">
          {tr('Procedura uruchomienia składu', 'Train Startup Procedure')}
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            data-testid="select-start-quick"
            aria-pressed={activeMode === 'quick'}
            onClick={(e) => {
              e.currentTarget.blur();
              selectMode('quick');
            }}
            className={`px-2.5 py-1 rounded border text-[11px] font-mono-tabular font-bold transition-colors cursor-pointer ${
              activeMode === 'quick'
                ? 'border-emerald-400 bg-emerald-950/75 text-emerald-200'
                : 'border-slate-700 bg-slate-900/90 text-slate-300 hover:border-slate-500'
            }`}
          >
            {tr('Szybki Start (Gotowy)', 'Quick Start (Ready)')}
          </button>
          <button
            type="button"
            data-testid="select-start-cold-dark"
            aria-pressed={activeMode === 'cold_dark'}
            onClick={(e) => {
              e.currentTarget.blur();
              selectMode('cold_dark');
            }}
            className={`px-2.5 py-1 rounded border text-[11px] font-mono-tabular font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeMode === 'cold_dark'
                ? 'border-amber-400 bg-amber-950/75 text-amber-100'
                : 'border-slate-700 bg-slate-900/90 text-slate-300 hover:border-amber-400/60'
            }`}
          >
            <span>{tr('Cold & Dark (Hala)', 'Cold & Dark (Depot)')}</span>
            <span className="px-1 py-0.2 rounded bg-amber-500/25 text-amber-200 text-[9.5px]">+30% XP</span>
          </button>
          <button
            type="button"
            data-testid="select-start-platform-handover"
            aria-pressed={activeMode === 'platform_handover'}
            onClick={(e) => {
              e.currentTarget.blur();
              selectMode('platform_handover');
            }}
            className={`px-2.5 py-1 rounded border text-[11px] font-mono-tabular font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
              activeMode === 'platform_handover'
                ? 'border-cyan-400 bg-cyan-950/80 text-cyan-100'
                : 'border-slate-700 bg-slate-900/90 text-slate-300 hover:border-cyan-400/60'
            }`}
          >
            <span>{tr('Zmiana na Peronie (Przejęcie Służby)', 'Platform Handover (Crew Relief)')}</span>
            <span className="px-1 py-0.2 rounded bg-cyan-500/25 text-cyan-200 text-[9.5px]">EKP</span>
          </button>
        </div>
      </div>
    </div>
  );
}
