import type { DailyContractMetricId } from '../../domain/dailyContractsCatalog';
import type { IDailyContractsState, IDailyContractViewItem } from '../../domain/dailyContractsSystem';
import { useI18n } from '../../i18n/LanguageContext';

interface IDailyContractsQuickTileProps {
  readonly state: IDailyContractsState;
  readonly items: readonly IDailyContractViewItem[];
  readonly onQuickSetup: (contractId: DailyContractMetricId) => void;
  readonly onOpenCareerContracts?: () => void;
}

export function DailyContractsQuickTile({
  state,
  items,
  onQuickSetup,
  onOpenCareerContracts,
}: IDailyContractsQuickTileProps) {
  const { tr } = useI18n();
  const completedCount = items.filter((i) => i.entry.completed).length;

  return (
    <div
      data-testid="daily-contracts-quick-tile"
      className="rounded-lg border border-slate-700/85 bg-[#090f1a]/90 p-2.5 space-y-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[10px] font-mono-tabular uppercase tracking-wider text-cyan-300 font-bold">
            {tr('Codzienne Kontrakty', 'Daily Contracts')} · {state.dateKeyWarsaw}
          </span>
          <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-[9.5px] font-mono-tabular font-bold text-emerald-300">
            {completedCount}/{items.length}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span
            data-testid="daily-contracts-streak-badge"
            className="px-2 py-0.5 rounded bg-amber-500/20 border border-amber-400/60 text-[10px] font-mono-tabular font-bold text-amber-200"
          >
            {tr(`Seria: ${state.streakDays} dni`, `Streak: ${state.streakDays}d`)}
          </span>
          {onOpenCareerContracts && (
            <button
              type="button"
              data-testid="open-daily-contracts-career-btn"
              onClick={onOpenCareerContracts}
              className="text-[10px] font-mono-tabular font-bold text-cyan-300 hover:text-cyan-100 underline cursor-pointer"
            >
              {tr('Szczegóły →', 'Details →')}
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
        {items.map(({ spec, entry, progressPercent }) => (
          <button
            key={spec.id}
            type="button"
            data-testid={`quick-contract-${spec.id}`}
            onClick={() => onQuickSetup(spec.id)}
            className={`text-left rounded-md border px-2 py-1.5 transition-colors cursor-pointer ${
              entry.completed
                ? 'border-emerald-500/65 bg-emerald-950/35 text-emerald-100'
                : 'border-slate-700/80 bg-slate-900/75 hover:border-cyan-400/70 text-slate-200'
            }`}
          >
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10.5px] font-display font-bold truncate">
                {tr(spec.titlePl, spec.titleEn)}
              </span>
              <span className="text-[9.5px] font-mono-tabular font-bold text-[#f5c71a] shrink-0">
                {entry.completed ? '✓' : `+${spec.rewardXp}`}
              </span>
            </div>
            <div className="mt-1 h-1.5 rounded-sm bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all ${entry.completed ? 'bg-emerald-400' : 'bg-cyan-400'}`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
            <div className="mt-0.5 flex items-center justify-between text-[9px] font-mono-tabular text-slate-400">
              <span>
                {entry.currentValue}/{entry.targetValue} {tr(spec.unitPl, spec.unitEn)}
              </span>
              <span>{progressPercent}%</span>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}
