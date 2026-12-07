import type { IStoryScenarioState } from '../../domain/storyScenarioCatalog';
import { useI18n } from '../../i18n/LanguageContext';

interface IStoryScenarioHudTrackerProps {
  readonly scenario: IStoryScenarioState;
}

export function StoryScenarioHudTracker({ scenario }: IStoryScenarioHudTrackerProps) {
  const { tr } = useI18n();
  if (!scenario.active || !scenario.spec) return null;
  return (
    <aside
      data-testid="story-scenario-hud"
      className="fixed top-[66px] right-3 z-20 w-[290px] sm:w-[320px] rounded-lg border border-amber-400/75 bg-[#0c111b]/95 p-3 shadow-2xl text-slate-100 pointer-events-none"
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-1.5">
        <span className="text-[9.5px] font-mono-tabular uppercase tracking-wider text-amber-300 font-bold">
          {tr('SCENARIUSZ FABULARNY', 'STORY SCENARIO')}
        </span>
        <span className="text-[10px] font-mono-tabular font-bold text-cyan-300">
          {scenario.completedStagesCount} / {scenario.totalStagesCount}
        </span>
      </div>
      <p className="font-display text-xs font-bold text-slate-50 mt-1.5">
        {tr(scenario.spec.titlePl, scenario.spec.titleEn)}
      </p>
      <div className="mt-1.5 rounded border border-cyan-500/40 bg-[#08131f] px-2 py-1.5 text-[10.5px] text-cyan-100 leading-snug">
        <span className="font-mono-tabular font-bold text-cyan-300 mr-1">RADIO:</span>
        {tr(scenario.activeBriefingPl, scenario.activeBriefingEn)}
      </div>
      <ul className="mt-2 space-y-1 text-[10.5px] font-mono-tabular">
        {scenario.stages.map((st, idx) => (
          <li
            key={st.id}
            className={`flex items-start gap-1.5 leading-snug ${
              st.completed
                ? 'text-emerald-300 line-through opacity-80'
                : idx === scenario.currentStageIndex
                  ? 'text-amber-200 font-bold'
                  : 'text-slate-400'
            }`}
          >
            <span className="shrink-0">{st.completed ? '✓' : idx === scenario.currentStageIndex ? '▶' : '·'}</span>
            <span>{tr(st.titlePl, st.titleEn)}</span>
          </li>
        ))}
      </ul>
    </aside>
  );
}
