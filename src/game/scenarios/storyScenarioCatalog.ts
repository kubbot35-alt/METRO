import { M1_M2_CONNECTOR_LINE_ID } from '../../engine/stations';
import type {
  MetroLineId,
  ScenarioMedal,
  StoryScenarioId,
  TimeOfDayId,
  TrainModelId,
  WeatherModeId,
} from '../../engine/types';

export interface IScenarioStageSpec {
  readonly id: string;
  readonly titlePl: string;
  readonly titleEn: string;
  readonly briefingPl: string;
  readonly briefingEn: string;
}

export interface IStoryScenarioSpec {
  readonly id: StoryScenarioId;
  readonly trainModelId: TrainModelId;
  readonly lineId: MetroLineId;
  readonly startStationSlice: number;
  readonly stationCount: number;
  readonly timeOfDayId: TimeOfDayId;
  readonly weatherMode: WeatherModeId;
  readonly coldDarkStart: boolean;
  readonly depotHallStart: boolean;
  readonly badgePl: string;
  readonly badgeEn: string;
  readonly titlePl: string;
  readonly titleEn: string;
  readonly subtitlePl: string;
  readonly subtitleEn: string;
  readonly introRadioPl: string;
  readonly introRadioEn: string;
  readonly stages: readonly IScenarioStageSpec[];
}

export interface IScenarioStageStatus {
  readonly id: string;
  readonly titlePl: string;
  readonly titleEn: string;
  readonly completed: boolean;
  readonly active: boolean;
}

export interface IStoryScenarioState {
  readonly active: boolean;
  readonly scenarioId: StoryScenarioId | null;
  readonly spec: IStoryScenarioSpec | null;
  readonly currentStageIndex: number;
  readonly completedStagesCount: number;
  readonly totalStagesCount: number;
  readonly stages: readonly IScenarioStageStatus[];
  readonly activeBriefingPl: string;
  readonly activeBriefingEn: string;
  readonly earnedMedal: ScenarioMedal;
  readonly completed: boolean;
}

export const STORY_SCENARIO_CATALOG: readonly IStoryScenarioSpec[] = [
  {
    id: 'winter_morning_m1',
    trainModelId: 'alstom',
    lineId: 'M1',
    startStationSlice: 0,
    stationCount: 4,
    timeOfDayId: 'rush',
    weatherMode: 'snow',
    coldDarkStart: true,
    depotHallStart: true,
    badgePl: 'ALSTOM 98B · ZIMA',
    badgeEn: 'ALSTOM 98B · WINTER',
    titlePl: 'Zimowy Poranek na M1',
    titleEn: 'Winter Morning on M1',
    subtitlePl: 'Śnieżyca w STP Kabaty, rozruch Cold & Dark, walka z poślizgiem kół piasecznicą [P] i nadrabianie porannego szczytu.',
    subtitleEn: 'Blizzard at STP Kabaty, Cold & Dark startup, fighting wheel slip with sander [P], and recovering morning rush delay.',
    introRadioPl: 'OCC: „Pociąg 034, w nocy zasypało wyjazd z STP Kabaty. Zrób rozruch Cold & Dark [1–4], pilnuj przyczepności i używaj piasecznicy [P]!”',
    introRadioEn: 'OCC: "Train 034, heavy snow iced the STP Kabaty exit. Run Cold & Dark [1–4], watch rail adhesion, and use the sander [P]!"',
    stages: [
      { id: 'cd_boot', titlePl: 'Rozruch Cold & Dark w hali STP Kabaty [1–4]', titleEn: 'Cold & Dark startup in STP Kabaty hall [1–4]', briefingPl: 'Uruchom baterie, odbierak 750V, próbę hamulca i SIP [1–4].', briefingEn: 'Engage battery, 750V collector, brake test, and SIP [1–4].' },
      { id: 'snow_exit', titlePl: 'Wyjazd przez śnieżycę do tunelu (użyj piasku [P])', titleEn: 'Exit through blizzard into tunnel (use sander [P])', briefingPl: 'Ruszaj płynnie na śliskich szynach STP — w razie poślizgu przytrzymaj [P].', briefingEn: 'Accelerate smoothly on icy STP rails — hold [P] sander if slipping.' },
      { id: 'serve_first', titlePl: 'Obsłuż pierwsze stacje porannego szczytu M1', titleEn: 'Serve first M1 morning rush stations', briefingPl: 'Zatrzymaj dokładnie przy W4 i zabierz pasażerów do centrum.', briefingEn: 'Stop cleanly at W4 markers and board morning commuters.' },
      { id: 'finish_run', titlePl: 'Ukończ poranny kurs z punktualnością', titleEn: 'Complete morning run on schedule', briefingPl: 'Dowieź skład do stacji końcowej odcinka bez naruszeń SOP-2.', briefingEn: 'Reach the final station cleanly with zero SOP-2 violations.' },
    ],
  },
  {
    id: 'power_fault_node',
    trainModelId: 'varsovia',
    lineId: M1_M2_CONNECTOR_LINE_ID,
    startStationSlice: 11,
    stationCount: 4,
    timeOfDayId: 'evening',
    weatherMode: 'clear',
    coldDarkStart: false,
    depotHallStart: false,
    badgePl: 'VARSOVIA · AWARIA 750V',
    badgeEn: 'VARSOVIA · 750V FAULT',
    titlePl: 'Awaria Zasilania na Węźle',
    titleEn: 'Junction Power Outage',
    subtitlePl: 'Wyłączona sekcja 750V i awaria semafora przed Świętokrzyską — przejazd na sygnał zastępczy Sz, wybieg przez strefę martwą i objazd łącznicą na M2.',
    subtitleEn: 'De-energized 750V section & failed signal before Świętokrzyska — pass on Substitute Signal Sz, coast dead zone, and divert onto M2.',
    introRadioPl: 'OCC: „Uwaga Varsovia! Awaria semafora i izolatora sekcyjnego przed węzłem Świętokrzyska. Oczekuj rozkazu Sz [R], przejedź wybiegiem strefę martwą i zjedź łącznicą na M2!”',
    introRadioEn: 'OCC: "Attention Varsovia! Signal & 750V section failure ahead of Świętokrzyska. Expect Sz order [R], coast the dead zone, and divert via Connector to M2!"',
    stages: [
      { id: 'sz_order', titlePl: 'Potwierdź rozkaz Dyspozytora na sygnał Sz [R]', titleEn: 'Acknowledge Dispatcher Sz substitute signal [R]', briefingPl: 'Odbierz rozkaz radiowy [R] i zwolnij przed uszkodzonym semaforem.', briefingEn: 'Confirm radio order [R] and slow down for the failed signal.' },
      { id: 'dead_zone', titlePl: 'Przejedź wybiegiem (0% mocy) strefę martwą 750V', titleEn: 'Coast (0% power) across 750V dead zone', briefingPl: 'Zdejmij moc przed izolatorem sekcyjnym, by nie wybić WS (reset [B]).', briefingEn: 'Cut throttle before the section insulator to avoid tripping WS (reset [B]).' },
      { id: 'connector_s13', titlePl: 'Przejedź łącznicą Świętokrzyska M1↔M2 (≤ 20 km/h)', titleEn: 'Traverse Świętokrzyska Connector M1↔M2 (≤ 20 km/h)', briefingPl: 'Utrzymaj prędkość rozjazdową ≤ 20 km/h na komorze łącznicy.', briefingEn: 'Maintain ≤ 20 km/h through the connector turnout chamber.' },
      { id: 'm2_service', titlePl: 'Włącz się do ruchu na M2 i obsłuż stacje docelowe', titleEn: 'Merge onto M2 and serve destination stations', briefingPl: 'Obsłuż pasażerów na linii M2 i zakończ przejazd awaryjny.', briefingEn: 'Serve Line M2 platforms and complete the emergency diversion.' },
    ],
  },
  {
    id: 'last_night_run',
    trainModelId: 'seria81',
    lineId: 'M1',
    startStationSlice: 0,
    stationCount: 3,
    timeOfDayId: 'night_service',
    weatherMode: 'clear',
    coldDarkStart: false,
    depotHallStart: false,
    badgePl: 'SERIA 81 · NOCNY ZJAZD',
    badgeEn: 'SERIA 81 · NIGHT DEPOT',
    titlePl: 'Ostatni Kurs Nocy',
    titleEn: 'Last Run of the Night',
    subtitlePl: 'Późnonocny kurs klasyczną Serią 81, wysadzenie ostatnich pasażerów, zmiana kabiny na końcówce i zjazd przez myjnię do hali nocnej STP.',
    subtitleEn: 'Late-night classic Seria 81 service, discharge final passengers, cab-change turnaround, and return into night STP depot.',
    introRadioPl: 'OCC: „Seria 81, to ostatni kurs pasażerski tej nocy. Wysadź pasażerów na stacjach końcowych, zmień kabinę [J] i zjedź bezpiecznie na nocny postój!”',
    introRadioEn: 'OCC: "Seria 81, final passenger run tonight. Discharge remaining riders, perform cab-change turnaround [J], and return safely to night depot!"',
    stages: [
      { id: 'night_pax', titlePl: 'Obsłuż ostatnie stacje nocnego kursu Serii 81', titleEn: 'Serve final late-night Seria 81 stations', briefingPl: 'Prowadź klasyczną Serię 81 przez wyciszone stacje nocne.', briefingEn: 'Drive classic Seria 81 smoothly through dimmed night stations.' },
      { id: 'last_stop', titlePl: 'Wysadź ostatnich pasażerów na stacji końcowej', titleEn: 'Discharge last passengers at terminus', briefingPl: 'Zatrzymaj dokładnie przy W4 i wypuść ostatnich pasażerów.', briefingEn: 'Stop accurately at W4 and clear the consist of passengers.' },
      { id: 'cab_change', titlePl: 'Rozpocznij procedurę zmiany czoła / zawracania [J]', titleEn: 'Perform cab-change turnaround procedure [J]', briefingPl: 'Zabezpiecz kabinę i zmień czoło składu (lub dokończ kurs techniczny).', briefingEn: 'Secure cab and switch ends (or complete technical finish).' },
      { id: 'depot_finish', titlePl: 'Zakończ służbę nocną bez naruszeń S1', titleEn: 'Complete night shift with zero S1 violations', briefingPl: 'Zakończ ostatni kurs nocy bezpiecznie i punktualnie.', briefingEn: 'Complete the final night run safely and cleanly.' },
    ],
  },
];

export function getStoryScenarioSpec(id: StoryScenarioId): IStoryScenarioSpec {
  return STORY_SCENARIO_CATALOG.find((s) => s.id === id) ?? STORY_SCENARIO_CATALOG[0];
}
