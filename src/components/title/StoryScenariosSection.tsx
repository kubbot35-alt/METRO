import { STORY_SCENARIO_CATALOG } from '../../domain/storyScenarioCatalog';
import type { IDriverProfileStats, ScenarioMedal, StoryScenarioId } from '../../domain/types';
import { useI18n } from '../../i18n/LanguageContext';

interface IStoryScenariosSectionProps {
  readonly driverProfile: IDriverProfileStats;
  readonly onStartStoryScenario: (id: StoryScenarioId) => void;
}

function getMedalBadge(medal: ScenarioMedal | undefined, tr: (pl: string, en: string) => string): {
  readonly label: string;
  readonly cls: string;
} {
  if (medal === 'gold') return { label: tr('ZŁOTO', 'GOLD'), cls: 'bg-[#f5c71a] text-slate-950' };
  if (medal === 'silver') return { label: tr('SREBRO', 'SILVER'), cls: 'bg-slate-200 text-slate-950' };
  if (medal === 'bronze') return { label: tr('BRĄZ', 'BRONZE'), cls: 'bg-amber-700 text-amber-50' };
  return { label: tr('BRAK MEDALU', 'NO MEDAL'), cls: 'bg-slate-800 text-slate-400' };
}

export function StoryScenariosSection({ driverProfile, onStartStoryScenario }: IStoryScenariosSectionProps) {
  const { tr } = useI18n();
  const medals = driverProfile.scenarioMedals ?? {};
  return (
    <div data-testid="story-scenarios-section" className="rounded-xl border border-cyan-500/45 bg-[#090d16]/94 p-3.5 sm:p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-[10px] font-mono-tabular uppercase tracking-[0.18em] text-cyan-300 font-bold">
            {tr('Wieloetapowe Misje Specjalne · Medale Brąz / Srebro / Złoto', 'Multi-Stage Story Missions · Bronze / Silver / Gold Medals')}
          </p>
          <h3 className="font-display text-lg font-bold text-slate-50 mt-0.5">
            {tr('Scenariusze Fabularne („Dzień z Życia Metra”)', 'Story Scenarios (“A Day in Warsaw Metro”)')}
          </h3>
        </div>
        <span className="px-2.5 py-1 rounded-md border border-slate-700 bg-slate-900/90 text-[11px] font-mono-tabular font-bold text-amber-300">
          {tr(`Medale: ${Object.keys(medals).length} / ${STORY_SCENARIO_CATALOG.length}`, `Medals: ${Object.keys(medals).length} / ${STORY_SCENARIO_CATALOG.length}`)}
        </span>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {STORY_SCENARIO_CATALOG.map((sc) => {
          const medal = getMedalBadge(medals[sc.id], tr);
          const accentHex = sc.id === 'winter_morning_m1' ? '#38bdf8' : sc.id === 'power_fault_node' ? '#f59e0b' : '#c084fc';
          return (
            <article key={sc.id} data-testid={`story-scenario-card-${sc.id}`} className="rounded-xl border border-slate-700/90 bg-[#0b111c]/95 p-3.5 flex flex-col justify-between gap-3">
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="px-2 py-0.5 rounded text-[9.5px] font-mono-tabular font-bold uppercase text-slate-950" style={{ backgroundColor: accentHex }}>
                    {tr(sc.badgePl, sc.badgeEn)}
                  </span>
                  <span data-testid={`story-medal-${sc.id}`} className={`px-2 py-0.5 rounded text-[9.5px] font-mono-tabular font-bold ${medal.cls}`}>
                    {medal.label}
                  </span>
                </div>
                <div>
                  <h4 className="font-display text-sm font-bold text-slate-50 leading-snug">{tr(sc.titlePl, sc.titleEn)}</h4>
                  <p className="text-[11px] text-slate-300 leading-snug mt-1">{tr(sc.subtitlePl, sc.subtitleEn)}</p>
                </div>
                <p className="text-[10.5px] text-cyan-200/90 border-t border-slate-800 pt-2 leading-snug">
                  {tr(sc.introRadioPl, sc.introRadioEn)}
                </p>
              </div>
              <button
                type="button"
                data-testid={`launch-story-${sc.id}`}
                onClick={() => onStartStoryScenario(sc.id)}
                className="w-full py-2 rounded-md bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-display font-bold transition-colors cursor-pointer"
              >
                {tr('Uruchom scenariusz', 'Launch Scenario')}
              </button>
            </article>
          );
        })}
      </div>
    </div>
  );
}
