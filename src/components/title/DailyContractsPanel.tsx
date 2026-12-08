import type { DailyContractMetricId } from '../../domain/dailyContractsCatalog';
import type { IDailyContractsState, IDailyContractViewItem } from '../../domain/dailyContractsSystem';
import { useI18n } from '../../i18n/LanguageContext';

interface IDailyContractsPanelProps {
  readonly state: IDailyContractsState;
  readonly items: readonly IDailyContractViewItem[];
  readonly onQuickSetup: (contractId: DailyContractMetricId) => void;
}

export function DailyContractsPanel({ state, items, onQuickSetup }: IDailyContractsPanelProps) {
  const { tr } = useI18n();
  const doneToday = items.filter((item) => item.entry.completed).length;

  return (
    <div data-testid="daily-contracts-panel" className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div className="rounded-lg border border-amber-400/55 bg-amber-950/25 p-3">
          <span className="block text-[10px] font-mono-tabular uppercase text-amber-300 font-bold">
            {tr('Seria Dni (Daily Streak)', 'Daily Streak')}
          </span>
          <span className="block font-display text-2xl font-bold text-amber-100 mt-0.5">
            {state.streakDays} {tr('dni', 'days')}
          </span>
          <span className="block text-[10px] text-slate-400">
            {tr('Strefa: Europe/Warsaw', 'Timezone: Europe/Warsaw')} ({state.dateKeyWarsaw})
          </span>
        </div>

        <div className="rounded-lg border border-cyan-500/45 bg-cyan-950/20 p-3">
          <span className="block text-[10px] font-mono-tabular uppercase text-cyan-300 font-bold">
            {tr('Dzisiejsze kontrakty', 'Today’s Progress')}
          </span>
          <span className="block font-display text-2xl font-bold text-slate-50 mt-0.5">
            {doneToday} / {items.length}
          </span>
          <span className="block text-[10px] text-slate-400">
            {tr('Nowa pula każdego dnia o 00:00 CET', 'Resets daily at 00:00 Warsaw time')}
          </span>
        </div>

        <div className="rounded-lg border border-emerald-500/45 bg-emerald-950/20 p-3">
          <span className="block text-[10px] font-mono-tabular uppercase text-emerald-300 font-bold">
            {tr('Łącznie ukończone', 'All-Time Completed')}
          </span>
          <span className="block font-display text-2xl font-bold text-emerald-100 mt-0.5">
            {state.totalCompletedAllTime}
          </span>
          <span className="block text-[10px] text-slate-400">
            {tr('Zapisywane w profilu i kopii JSON', 'Saved locally & in JSON career backup')}
          </span>
        </div>
      </div>

      <div className="space-y-2.5">
        {items.map(({ spec, entry, progressPercent }) => (
          <article
            key={spec.id}
            data-testid={`daily-contract-card-${spec.id}`}
            className={`rounded-xl border p-3.5 space-y-2.5 ${
              entry.completed
                ? 'border-emerald-500/70 bg-emerald-950/25'
                : 'border-slate-700/85 bg-[#0b111d]/90'
            }`}
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-sm font-bold text-slate-50">
                    {tr(spec.titlePl, spec.titleEn)}
                  </h3>
                  {spec.recommendedLineId && (
                    <span className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-[9.5px] font-mono-tabular font-bold text-cyan-200">
                      {spec.recommendedLineId}
                    </span>
                  )}
                  {entry.completed && (
                    <span className="px-1.5 py-0.5 rounded bg-emerald-500 text-slate-950 text-[9.5px] font-mono-tabular font-bold">
                      {tr('UKOŃCZONO ✓', 'COMPLETED ✓')}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  {tr(spec.descPl, spec.descEn)}
                </p>
              </div>

              <div className="flex flex-col items-end gap-1.5 shrink-0">
                <span className="px-2 py-0.5 rounded bg-[#f5c71a] text-slate-950 text-[10.5px] font-mono-tabular font-bold">
                  +{spec.rewardXp} XP
                </span>
                {!entry.completed && (
                  <button
                    type="button"
                    data-testid={`daily-contract-setup-${spec.id}`}
                    onClick={() => onQuickSetup(spec.id)}
                    className="px-2.5 py-1 rounded-md border border-cyan-400/70 bg-cyan-950/70 hover:bg-cyan-400 hover:text-slate-950 text-[10.5px] font-display font-bold text-cyan-100 transition-colors cursor-pointer"
                  >
                    {spec.recommendStationDuty
                      ? tr('Uruchom Patrol SOM', 'Launch SOM Patrol')
                      : tr('Ustaw trasę', 'Quick Setup')}
                  </button>
                )}
              </div>
            </div>

            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10.5px] font-mono-tabular">
                <span className="text-slate-300">
                  {entry.currentValue} / {entry.targetValue} {tr(spec.unitPl, spec.unitEn)}
                </span>
                <span className={entry.completed ? 'text-emerald-300 font-bold' : 'text-cyan-300 font-bold'}>
                  {progressPercent}%
                </span>
              </div>
              <div className="h-2 rounded-sm bg-slate-800/90 overflow-hidden">
                <div
                  className={`h-full transition-all ${entry.completed ? 'bg-emerald-400' : 'bg-cyan-400'}`}
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
