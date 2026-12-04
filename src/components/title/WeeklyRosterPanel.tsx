import {
  WEEKLY_ROSTER_BONUS_XP,
  WEEKLY_ROSTER_MIN_AVG_PCT,
  WEEKLY_ROSTER_SCHEDULE,
  computeRosterSummary,
} from '../../domain/weeklyRosterSystem';
import type { IWeeklyRosterDaySpec, IWeeklyRosterState, RosterDayIndex } from '../../domain/weeklyRosterTypes';
import { useI18n } from '../../i18n/LanguageContext';

interface IWeeklyRosterPanelProps {
  readonly state: IWeeklyRosterState;
  readonly onStartDay: (dayIndex: RosterDayIndex) => void;
  readonly onResetWeek: () => void;
}

function RosterDayCard({
  spec,
  completed,
  bestRatingPct,
  onStart,
}: {
  readonly spec: IWeeklyRosterDaySpec;
  readonly completed: boolean;
  readonly bestRatingPct: number;
  readonly onStart: () => void;
}) {
  const { tr } = useI18n();
  return (
    <div
      data-testid={`roster-day-card-${spec.dayIndex}`}
      className={`rounded-lg border p-2.5 flex flex-col justify-between gap-2 ${
        completed
          ? 'border-emerald-500/60 bg-emerald-950/25'
          : 'border-slate-700/80 bg-slate-900/75'
      }`}
    >
      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="px-1.5 py-0.5 rounded bg-[#f5c71a] text-slate-950 font-mono-tabular text-[10px] font-bold">
              {tr(spec.dayCodePl, spec.dayCodeEn)}
            </span>
            <span className="font-mono-tabular text-[10px] text-cyan-300 font-semibold">
              {spec.lineId} · {spec.trainModelId.toUpperCase()}
            </span>
          </div>
          <span
            className={`px-1.5 py-0.5 rounded font-mono-tabular text-[10px] font-bold ${
              completed ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-800 text-slate-400'
            }`}
          >
            {completed ? `${bestRatingPct}%` : tr('DO ZROBIENIA', 'PENDING')}
          </span>
        </div>
        <h3 className="font-display text-xs font-bold text-slate-100 leading-snug">
          {tr(spec.titlePl, spec.titleEn)}
        </h3>
        <p className="text-[11px] text-slate-400 leading-snug">
          {tr(spec.descriptionPl, spec.descriptionEn)}
        </p>
      </div>
      <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-800/80">
        <span className="text-[10px] font-mono-tabular text-slate-400">
          {spec.dynamicTimeRate}× · {spec.weatherMode.toUpperCase()}
          {spec.coldDarkStart ? ' · C&D' : ''}
        </span>
        <button
          type="button"
          data-testid={`roster-start-day-${spec.dayIndex}`}
          onClick={onStart}
          className="px-2.5 py-1 rounded bg-[#f5c71a] hover:bg-amber-300 text-slate-950 font-display font-bold text-[11px] cursor-pointer"
        >
          {completed ? tr('Powtórz dyżur', 'Replay Shift') : tr('Rozpocznij dyżur', 'Start Shift')}
        </button>
      </div>
    </div>
  );
}

export function WeeklyRosterPanel({ state, onStartDay, onResetWeek }: IWeeklyRosterPanelProps) {
  const { tr } = useI18n();
  const summary = computeRosterSummary(state);
  const rewardReady = state.weeklyBonusClaimed || summary.qualifiesForWeeklyReward;
  return (
    <div data-testid="weekly-roster-panel" className="space-y-3">
      <div className="rounded-lg border border-amber-400/40 bg-[#0b1220] px-3 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[10px] font-mono-tabular uppercase tracking-wider text-[#f5c71a] font-bold">
            {tr(`Grafik Tygodniowy · ${state.weekKey}`, `Weekly Roster · ${state.weekKey}`)}
          </p>
          <p className="text-xs text-slate-200 mt-0.5">
            {tr(
              `Ukończono ${summary.completedDaysCount}/5 dni · Średnia: ${summary.averageRatingPct}% (wymagane ${WEEKLY_ROSTER_MIN_AVG_PCT}%)`,
              `Completed ${summary.completedDaysCount}/5 days · Average: ${summary.averageRatingPct}% (target ${WEEKLY_ROSTER_MIN_AVG_PCT}%)`,
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`px-2 py-1 rounded font-mono-tabular text-[10.5px] font-bold ${
              rewardReady
                ? 'bg-emerald-500/20 border border-emerald-400/60 text-emerald-300'
                : 'bg-slate-800 border border-slate-700 text-amber-200'
            }`}
          >
            {rewardReady
              ? tr('NAGRODA ODEBRANA: +1500 XP + WYSTRÓJ', 'REWARD EARNED: +1500 XP + CAB DECOR')
              : tr(`CEL: +${WEEKLY_ROSTER_BONUS_XP} XP + SMYCZ WTP`, `GOAL: +${WEEKLY_ROSTER_BONUS_XP} XP + WTP LANYARD`)}
          </span>
          <button
            type="button"
            data-testid="roster-reset-week-btn"
            onClick={onResetWeek}
            className="px-2 py-1 rounded border border-slate-700 bg-slate-900 hover:border-slate-500 text-slate-300 text-[10.5px] font-mono-tabular cursor-pointer"
          >
            {tr('Resetuj tydzień', 'Reset Week')}
          </button>
        </div>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {WEEKLY_ROSTER_SCHEDULE.map((spec) => {
          const dayRes = state.days[spec.dayIndex];
          return (
            <RosterDayCard
              key={spec.dayIndex}
              spec={spec}
              completed={Boolean(dayRes?.completed)}
              bestRatingPct={dayRes?.bestRatingPct ?? 0}
              onStart={() => onStartDay(spec.dayIndex)}
            />
          );
        })}
      </div>
    </div>
  );
}
