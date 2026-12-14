import { useState } from 'react';
import { CHALLENGE_CATALOG } from '../../domain/challengeCatalog';
import { getLocalizedChallenge } from '../../domain/i18nCatalog';
import type { ICustomScenarioSpec } from '../../domain/scenarioStudioTypes';
import { SPECIAL_MODE_CARDS, type SpecialModeCardId } from '../../domain/specialModesCatalog';
import { getMetroLineSpec } from '../../domain/routeData';
import type { ChallengeId, ExamId, GameModeId, IDriverProfileStats, IMetroLineSpec, MetroLineId, StoryScenarioId } from '../../domain/types';
import { useI18n } from '../../i18n/LanguageContext';
import { LicenseExamSection } from './LicenseExamSection';
import { PassengerAndSpottingPanel } from './PassengerAndSpottingPanel';
import { ScenarioStudioModal } from './ScenarioStudioModal';
import { StoryScenariosSection } from './StoryScenariosSection';

interface ITitleSpecialModesTabProps {
  readonly activeLine: IMetroLineSpec;
  readonly driverProfile: IDriverProfileStats;
  readonly selectedGameMode: GameModeId;
  readonly selectedChallengeId: ChallengeId;
  readonly trainspottingSpotIndex: number;
  readonly somSelectedLineId: MetroLineId;
  readonly somSelectedStationIndex: number;
  readonly onSelectSomLine: (lineId: MetroLineId) => void;
  readonly onSelectSomStationIndex: (stationIndex: number) => void;
  readonly onStartStationDutyPatrol: (lineId?: MetroLineId, stationIndex?: number) => void;
  readonly onStartLicenseExam: (examId: ExamId) => void;
  readonly onStartStoryScenario: (scenarioId: StoryScenarioId) => void;
  readonly onStartStpKabatyPullout?: () => void;
  readonly onStartCustomScenario: (spec: ICustomScenarioSpec) => void;
  readonly onLaunchSpecialMode: (id: SpecialModeCardId) => void;
  readonly onSelectGameMode: (mode: GameModeId) => void;
  readonly onSelectChallenge: (id: ChallengeId) => void;
  readonly onSelectTrainspottingSpot: (idx: number) => void;
  readonly onStart: () => void;
}

function SpecialModeCard({ id, accentHex, badge, title, desc, cta, onLaunch, extraContent }: {
  readonly id: SpecialModeCardId;
  readonly accentHex: string;
  readonly badge: string;
  readonly title: string;
  readonly desc: string;
  readonly cta: string;
  readonly onLaunch: () => void;
  readonly extraContent?: React.ReactNode;
}) {
  return (
    <article data-testid={`special-mode-card-${id}`} className="rounded-xl border border-slate-700/80 bg-[#0b101a]/88 p-3.5 flex flex-col justify-between gap-3 hover:border-slate-500 transition-colors">
      <div>
        <span className="inline-block px-2 py-0.5 rounded text-[9.5px] font-mono-tabular font-bold uppercase tracking-wider text-slate-950" style={{ backgroundColor: accentHex }}>
          {badge}
        </span>
        <h3 className="font-display text-base font-bold text-slate-50 mt-2">{title}</h3>
        <p className="text-xs text-slate-300 leading-relaxed mt-1">{desc}</p>
        {extraContent}
      </div>
      <button type="button" data-testid={`launch-special-${id}`} onClick={onLaunch} className="w-full py-2 rounded-md border border-slate-600/80 bg-slate-800/80 hover:bg-[#f5c71a] hover:border-[#f5c71a] hover:text-slate-950 text-xs font-display font-bold text-slate-100 transition-colors cursor-pointer">
        {cta}
      </button>
    </article>
  );
}

function ChallengeStrip({ selectedChallengeId, onSelectChallenge, onStartChallenge }: {
  readonly selectedChallengeId: ChallengeId;
  readonly onSelectChallenge: (id: ChallengeId) => void;
  readonly onStartChallenge: () => void;
}) {
  const { lang, tr } = useI18n();
  return (
    <div className="rounded-xl border border-slate-800 bg-[#090d16]/85 p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[10px] font-mono-tabular uppercase tracking-[0.18em] text-[#f5c71a] font-bold">{tr('Pozostałe scenariusze wyzwań', 'Additional Challenge Scenarios')}</p>
        <button type="button" data-testid="launch-selected-challenge-btn" onClick={onStartChallenge} className="px-3 py-1 rounded bg-[#d61f2c] hover:bg-rose-500 text-white text-xs font-display font-bold cursor-pointer">
          {tr('Uruchom wybrane wyzwanie', 'Start Selected Challenge')}
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
        {CHALLENGE_CATALOG.map((c) => {
          const loc = getLocalizedChallenge(lang, c.id, c);
          const active = c.id === selectedChallengeId;
          return (
            <button key={c.id} type="button" data-testid={`select-challenge-${c.id}`} aria-pressed={active} onClick={() => onSelectChallenge(c.id)} className={`text-left rounded-lg border p-2 transition-colors cursor-pointer ${active ? 'border-[#f5c71a] bg-[#f5c71a]/12 text-white' : 'border-slate-700/80 bg-slate-900/70 hover:border-slate-500 text-slate-300'}`}>
              <span className="block font-display text-xs font-bold truncate">{loc.title}</span>
              <span className="block text-[9.5px] font-mono-tabular text-fuchsia-300 truncate">{loc.badge}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ObserverLaunchStrip({ activeLine, selectedGameMode, trainspottingSpotIndex, onSelectGameMode, onSelectTrainspottingSpot, onStart }: Pick<ITitleSpecialModesTabProps, 'activeLine' | 'selectedGameMode' | 'trainspottingSpotIndex' | 'onSelectGameMode' | 'onSelectTrainspottingSpot' | 'onStart'>) {
  const { tr } = useI18n();
  const isSpotting = selectedGameMode === 'trainspotting';
  const launchObserver = (): void => {
    if (selectedGameMode !== 'passenger' && selectedGameMode !== 'trainspotting') onSelectGameMode('passenger');
    onStart();
  };
  return (
    <div className="rounded-xl border border-emerald-500/35 bg-[#090d16]/85 p-3.5 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[10px] font-mono-tabular uppercase tracking-[0.18em] text-emerald-300 font-bold">{tr('Tryb Obserwatora: Pasażer / Trainspotting', 'Observer Mode: Passenger / Trainspotting')}</p>
        <button type="button" data-testid="launch-observer-mode-btn" onClick={launchObserver} className="px-3 py-1 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-display font-bold cursor-pointer">
          {isSpotting ? tr('Uruchom Trainspotting', 'Start Trainspotting') : tr('Uruchom Jazdę Pasażera', 'Start Passenger Ride')}
        </button>
      </div>
      <PassengerAndSpottingPanel activeLine={activeLine} selectedGameMode={selectedGameMode} selectedSpotIndex={trainspottingSpotIndex} onSelectGameMode={onSelectGameMode} onSelectTrainspottingSpot={onSelectTrainspottingSpot} />
    </div>
  );
}

export function TitleSpecialModesTab(props: ITitleSpecialModesTabProps) {
  const { tr } = useI18n();
  const [studioOpen, setStudioOpen] = useState(false);
  return (
    <section data-testid="title-special-tab" className="w-full max-w-[920px] metro-glass-panel rounded-xl p-4 sm:p-5 space-y-4 shadow-2xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-mono-tabular uppercase tracking-[0.18em] text-[#f5c71a] font-bold">{tr('Scenariusze fabularne, Studio Misji, egzaminy i OCC 2.0', 'Story Scenarios, Scenario Studio, Exams & OCC 2.0')}</p>
          <h2 className="font-display text-xl font-bold text-slate-50 mt-0.5">{tr('Tryby Specjalne', 'Special Modes')}</h2>
        </div>
        <button
          type="button"
          data-testid="open-scenario-studio-btn"
          onClick={() => setStudioOpen(true)}
          className="px-3.5 py-2 rounded-lg border border-sky-400/60 bg-sky-500/20 hover:bg-sky-500/35 text-sky-100 text-xs font-display font-bold cursor-pointer transition-colors"
        >
          ✦ {tr('Otwórz Studio Scenariuszy i Awarii', 'Open Scenario & Failure Studio')}
        </button>
      </div>
      <div className="rounded-xl border border-amber-400/45 bg-amber-500/10 p-3.5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-mono-tabular uppercase tracking-wider text-amber-300 font-bold">
            {tr('Scenariusz Specjalny · Baza Techniczno-Postojowa', 'Special Scenario · Surface Depot')}
          </p>
          <h3 className="font-display text-sm font-bold text-slate-50">
            {tr('Poranny wyjazd z STP Kabaty na linię M1', 'Morning Pull-Out from STP Kabaty onto Line M1')}
          </h3>
          <p className="text-[11px] text-slate-300">
            {tr('Bateria [1], 750V [2], test hamulca [3] i czuwaka [C], tarcza Ms1→Ms2, rozjazdy oraz podstawienie w A1 Kabaty.', 'Battery [1], 750V [2], brake [3] & czuwak [C] test, Ms1→Ms2 dwarf signal, turnouts & A1 Kabaty berthing.')}
          </p>
        </div>
        <button
          type="button"
          data-testid="special-launch-stp-kabaty-btn"
          onClick={() => props.onStartStpKabatyPullout?.()}
          className="px-3.5 py-2 rounded-lg bg-[#f5c71a] hover:bg-amber-300 text-slate-950 font-display font-bold text-xs cursor-pointer shrink-0"
        >
          {tr('URUCHOM WYJAZD STP', 'START STP PULL-OUT')}
        </button>
      </div>
      <StoryScenariosSection driverProfile={props.driverProfile} onStartStoryScenario={props.onStartStoryScenario} />
      <LicenseExamSection driverProfile={props.driverProfile} onStartLicenseExam={props.onStartLicenseExam} />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {SPECIAL_MODE_CARDS.map((card) => {
          const isSom = card.id === 'station_duty';
          const somLineSpec = isSom ? getMetroLineSpec(props.somSelectedLineId) : null;
          const somPicker = isSom && somLineSpec ? (
            <div data-testid="som-station-picker" className="mt-2.5 pt-2 border-t border-slate-800 space-y-1.5">
              <div className="flex items-center gap-1">
                {(['M1', 'M2', 'M3'] as const).map((lid) => {
                  const active = props.somSelectedLineId === lid;
                  return (
                    <button
                      key={lid}
                      type="button"
                      data-testid={`som-line-${lid}`}
                      aria-pressed={active}
                      onClick={() => props.onSelectSomLine(lid)}
                      className={`px-2 py-0.5 rounded text-[10px] font-mono-tabular font-bold cursor-pointer border ${
                        active
                          ? 'border-sky-300 bg-sky-500 text-slate-950'
                          : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      {lid}
                    </button>
                  );
                })}
              </div>
              <select
                data-testid="som-station-select"
                aria-label={tr('Wybierz stację dyżuru SOM', 'Select SOM duty station')}
                value={Math.min(props.somSelectedStationIndex, somLineSpec.stations.length - 1)}
                onChange={(e) => props.onSelectSomStationIndex(Number(e.target.value))}
                className="w-full rounded-md border border-slate-700 bg-slate-950 px-2 py-1 text-[11px] font-mono-tabular text-slate-100"
              >
                {somLineSpec.stations.map((st, idx) => (
                  <option key={st.code} value={idx}>
                    {st.name}
                  </option>
                ))}
              </select>
            </div>
          ) : undefined;
          return (
            <SpecialModeCard
              key={card.id}
              id={card.id}
              accentHex={card.accentHex}
              badge={tr(card.badgePl, card.badgeEn)}
              title={tr(card.titlePl, card.titleEn)}
              desc={tr(card.descPl, card.descEn)}
              cta={tr(card.ctaPl, card.ctaEn)}
              extraContent={somPicker}
              onLaunch={() =>
                isSom
                  ? props.onStartStationDutyPatrol(props.somSelectedLineId, props.somSelectedStationIndex)
                  : props.onLaunchSpecialMode(card.id)
              }
            />
          );
        })}
      </div>
      <ObserverLaunchStrip activeLine={props.activeLine} selectedGameMode={props.selectedGameMode} trainspottingSpotIndex={props.trainspottingSpotIndex} onSelectGameMode={props.onSelectGameMode} onSelectTrainspottingSpot={props.onSelectTrainspottingSpot} onStart={props.onStart} />
      <ChallengeStrip selectedChallengeId={props.selectedChallengeId} onSelectChallenge={(id) => { props.onSelectGameMode('challenge'); props.onSelectChallenge(id); }} onStartChallenge={() => { props.onSelectGameMode('challenge'); props.onStart(); }} />
      {studioOpen && (
        <ScenarioStudioModal
          onClose={() => setStudioOpen(false)}
          onLaunchScenario={(spec) => {
            setStudioOpen(false);
            props.onStartCustomScenario(spec);
          }}
        />
      )}
    </section>
  );
}
