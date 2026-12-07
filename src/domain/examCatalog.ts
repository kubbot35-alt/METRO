import { M1_M2_CONNECTOR_LINE_ID } from './connectorRouteSpec';
import type { ExamId, MetroLineId, TimeOfDayId, TrainLiveryId, TrainModelId } from './types';

export const EXAM_PASS_THRESHOLD_PTS = 85;
export const EXAM_MAX_SCORE_PTS = 100;

export interface IExamCriterionSpec {
  readonly id: string;
  readonly maxPoints: number;
  readonly labelPl: string;
  readonly labelEn: string;
}

export interface IExamSpec {
  readonly id: ExamId;
  readonly trainModelId: TrainModelId;
  readonly rewardLiveryId: TrainLiveryId;
  readonly lineId: MetroLineId;
  readonly startStationSlice: number;
  readonly stationCount: number;
  readonly timeOfDayId: TimeOfDayId;
  readonly coldDarkRequired: boolean;
  readonly depotHallStart: boolean;
  readonly forceLeadingTrain: boolean;
  readonly forceMinimalHud: boolean;
  readonly scriptedTcmsFaultAtM: number | null;
  readonly scriptedCzuwakAtM: number | null;
  readonly titlePl: string;
  readonly titleEn: string;
  readonly badgePl: string;
  readonly badgeEn: string;
  readonly subtitlePl: string;
  readonly subtitleEn: string;
  readonly requirementsPl: readonly string[];
  readonly requirementsEn: readonly string[];
  readonly criteria: readonly IExamCriterionSpec[];
}

export interface IExamCriterionResult {
  readonly id: string;
  readonly labelPl: string;
  readonly labelEn: string;
  readonly earnedPoints: number;
  readonly maxPoints: number;
  readonly status: 'pending' | 'passed' | 'failed';
  readonly detailPl: string;
  readonly detailEn: string;
}

export interface IExamReport {
  readonly examId: ExamId;
  readonly trainModelId: TrainModelId;
  readonly rewardLiveryId: TrainLiveryId;
  readonly totalScore: number;
  readonly maxScore: number;
  readonly passThreshold: number;
  readonly passed: boolean;
  readonly abortedByS1: boolean;
  readonly criteria: readonly IExamCriterionResult[];
  readonly summaryPl: string;
  readonly summaryEn: string;
}

export interface IExamState {
  readonly active: boolean;
  readonly examId: ExamId;
  readonly spec: IExamSpec;
  readonly liveScore: number;
  readonly maxScore: number;
  readonly passThreshold: number;
  readonly criteria: readonly IExamCriterionResult[];
  readonly report: IExamReport | null;
}

export const LICENSE_EXAM_CATALOG: readonly IExamSpec[] = [
  {
    id: 'exam_seria81',
    trainModelId: 'seria81',
    rewardLiveryId: 'depot_classic_81',
    lineId: 'M1',
    startStationSlice: 0,
    stationCount: 3,
    timeOfDayId: 'midday',
    coldDarkRequired: true,
    depotHallStart: true,
    forceLeadingTrain: false,
    forceMinimalHud: false,
    scriptedTcmsFaultAtM: 420,
    scriptedCzuwakAtM: null,
    titlePl: 'Egzamin 1: Seria 81 — Klasyk M1',
    titleEn: 'Exam 1: Seria 81 — M1 Classic',
    badgePl: 'LICENCJA SERIA 81',
    badgeEn: 'SERIA 81 LICENSE',
    subtitlePl: 'Cold & Dark w STP Kabaty, wyjazd na Ms2, reset usterki TCMS [T] i precyzja W4 ≤ 1,0 m.',
    subtitleEn: 'Cold & Dark in STP Kabaty, Ms2 shunting exit, TCMS fault reset [T], and W4 stop ≤ 1.0 m.',
    requirementsPl: [
      'Pełny rozruch Cold & Dark [1]–[4] w hali STP Kabaty',
      'Wyjazd manewrowy na tarczę Ms2 (≤ 20 km/h)',
      'Ręczny reset usterki TCMS [T] na szlaku M1',
      'Zatrzymanie przy wskaźniku W4 z dokładnością ≤ 1,0 m',
    ],
    requirementsEn: [
      'Complete Cold & Dark startup [1]–[4] in STP Kabaty hall',
      'Shunting departure on Ms2 dwarf signal (≤ 20 km/h)',
      'Manual TCMS fault reset [T] on M1 mainline',
      'Precision station stop within ≤ 1.0 m of W4 marker',
    ],
    criteria: [
      { id: 'cold_dark', maxPoints: 25, labelPl: 'Rozruch Cold & Dark [1]-[4]', labelEn: 'Cold & Dark Startup [1]-[4]' },
      { id: 'ms2_shunt', maxPoints: 20, labelPl: 'Wyjazd manewrowy Ms2 (≤20 km/h)', labelEn: 'Ms2 Shunting Exit (≤20 km/h)' },
      { id: 'tcms_reset', maxPoints: 25, labelPl: 'Reset usterki TCMS [T]', labelEn: 'TCMS Fault Reset [T]' },
      { id: 'w4_precision', maxPoints: 30, labelPl: 'Precyzja zatrzymania W4 ≤ 1,0 m', labelEn: 'W4 Stop Precision ≤ 1.0 m' },
    ],
  },
  {
    id: 'exam_inspiro',
    trainModelId: 'inspiro',
    rewardLiveryId: 'depot_metro_inspiro',
    lineId: 'M1',
    startStationSlice: 0,
    stationCount: 3,
    timeOfDayId: 'rush',
    coldDarkRequired: false,
    depotHallStart: false,
    forceLeadingTrain: true,
    forceMinimalHud: false,
    scriptedTcmsFaultAtM: null,
    scriptedCzuwakAtM: 760,
    titlePl: 'Egzamin 2: Siemens Inspiro — Szczyt i SOP-2',
    titleEn: 'Exam 2: Siemens Inspiro — Rush Hour & SOP-2',
    badgePl: 'LICENCJA INSPIRO',
    badgeEn: 'INSPIRO LICENSE',
    subtitlePl: 'Gęsty ruch AI na sygnałach S5, czuwak CA/SHP oraz płynny Eco-Driving bez przekroczeń.',
    subtitleEn: 'Dense Rush Hour AI on S5 aspects, timely CA/SHP response, and smooth Eco-Driving.',
    requirementsPl: [
      'Utrzymanie odstępu za pociągiem AI na sygnałach S5',
      'Terminowe zbicie Czuwaka CA/SHP [Spacja]/[C]',
      'Płynne hamowanie Eco-Driving (wynik Eco ≥ 65%)',
      'Zero naruszeń S1, SOP-2 oraz przekroczeń prędkości',
    ],
    requirementsEn: [
      'Maintain safe headway behind AI train on S5 signals',
      'Timely CA/SHP vigilance acknowledgement [Space]/[C]',
      'Smooth Eco-Driving braking (Eco score ≥ 65%)',
      'Zero S1 SPAD, SOP-2 interventions, or overspeeds',
    ],
    criteria: [
      { id: 's5_headway', maxPoints: 25, labelPl: 'Odstęp blokowy i sygnały S5', labelEn: 'Block Headway & S5 Signals' },
      { id: 'ca_shp_ack', maxPoints: 25, labelPl: 'Reakcja na Czuwak CA/SHP', labelEn: 'CA/SHP Vigilance Response' },
      { id: 'eco_smooth', maxPoints: 25, labelPl: 'Eco-Driving i komfort jazdy', labelEn: 'Eco-Driving & Ride Comfort' },
      { id: 'zero_sop2', maxPoints: 25, labelPl: 'Zero naruszeń SOP-2 / S1', labelEn: 'Zero SOP-2 / S1 Violations' },
    ],
  },
  {
    id: 'exam_varsovia',
    trainModelId: 'varsovia',
    rewardLiveryId: 'depot_varsovia_pro',
    lineId: M1_M2_CONNECTOR_LINE_ID,
    startStationSlice: 12,
    stationCount: 3,
    timeOfDayId: 'evening',
    coldDarkRequired: false,
    depotHallStart: false,
    forceLeadingTrain: true,
    forceMinimalHud: true,
    scriptedTcmsFaultAtM: null,
    scriptedCzuwakAtM: 920,
    titlePl: 'Egzamin 3: Škoda Varsovia — Łącznica M1↔M2',
    titleEn: 'Exam 3: Škoda Varsovia — M1↔M2 Connector',
    badgePl: 'LICENCJA VARSOVIA',
    badgeEn: 'VARSOVIA LICENSE',
    subtitlePl: 'Przejazd komorą rozjazdową na sygnale S13 (20 km/h) łącznicą Świętokrzyska w minimalnym HUD [F1].',
    subtitleEn: 'Traverse Świętokrzyska turnout chamber on S13 (20 km/h) merging into M2 with Minimal HUD [F1].',
    requirementsPl: [
      'Przejazd przez łącznicę Świętokrzyska na S13 (≤ 20 km/h)',
      'Włączenie się do ruchu na M2 (Rondo ONZ → Daszyńskiego)',
      'Jazda w trybie Minimalnego HUD [F1] na wskaźnikach 3D',
      'Obsługa stacji bez naruszeń S1 i bez interwencji SOP-2',
    ],
    requirementsEn: [
      'Traverse Świętokrzyska connector on S13 (≤ 20 km/h)',
      'Merge cleanly into M2 traffic (Rondo ONZ → Daszyńskiego)',
      'Drive in Minimal HUD [F1] using 3D cab instruments',
      'Complete route with zero S1 or SOP-2 violations',
    ],
    criteria: [
      { id: 's13_connector', maxPoints: 35, labelPl: 'Łącznica na S13 (≤ 20 km/h)', labelEn: 'Connector on S13 (≤ 20 km/h)' },
      { id: 'm2_merge', maxPoints: 25, labelPl: 'Włączenie do ruchu M2', labelEn: 'M2 Traffic Merge' },
      { id: 'minimal_hud', maxPoints: 20, labelPl: 'Prowadzenie z Minimalnym HUD [F1]', labelEn: 'Minimal HUD [F1] Discipline' },
      { id: 'clean_run', maxPoints: 20, labelPl: 'Bezpieczeństwo SOP-2 i W4', labelEn: 'SOP-2 & W4 Safety' },
    ],
  },
  {
    id: 'exam_alstom',
    trainModelId: 'alstom',
    rewardLiveryId: 'depot_alstom_onix',
    lineId: 'M1',
    startStationSlice: 2,
    stationCount: 4,
    timeOfDayId: 'midday',
    coldDarkRequired: false,
    depotHallStart: false,
    forceLeadingTrain: true,
    forceMinimalHud: false,
    scriptedTcmsFaultAtM: null,
    scriptedCzuwakAtM: 880,
    titlePl: 'Egzamin 4: Alstom Metropolis 98B — Strefy Martwe i ONIX',
    titleEn: 'Exam 4: Alstom Metropolis 98B — Dead Zones & ONIX',
    badgePl: 'LICENCJA ALSTOM 98B',
    badgeEn: 'ALSTOM 98B LICENSE',
    subtitlePl: 'Wybieg bez prądu przez strefy martwe 750V (bez wybicia WS), precyzja W4 ≤ 1,5 m i czysty rozruch ONIX.',
    subtitleEn: 'Coast 750V dead zones without tripping WS breaker, W4 stop ≤ 1.5 m, and smooth ONIX driving.',
    requirementsPl: [
      'Czysty przejazd wybiegiem (0% mocy) przez strefę martwą 750V DC',
      'Brak wybicia Wyłącznika Szybkiego WS (lub natychmiastowe załączenie [B])',
      'Zatrzymanie przy wskaźniku W4 z dokładnością ≤ 1,5 m',
      'Zero naruszeń S1, SOP-2 oraz przekroczeń prędkości na M1',
    ],
    requirementsEn: [
      'Coast cleanly (0% power) across 750V DC third-rail dead zone',
      'Zero WS fast-breaker trips (or immediate reset [B])',
      'Precision platform stop within ≤ 1.5 m of W4 marker',
      'Zero S1 SPAD, SOP-2 interventions, or overspeeds on M1',
    ],
    criteria: [
      { id: 'dead_zone_coast', maxPoints: 30, labelPl: 'Wybieg przez strefę martwą 750V', labelEn: '750V Dead-Zone Coasting' },
      { id: 'ws_discipline', maxPoints: 25, labelPl: 'Dyscyplina Wyłącznika Szybkiego WS', labelEn: 'WS Breaker Discipline' },
      { id: 'w4_alstom', maxPoints: 25, labelPl: 'Precyzja zatrzymania W4 ≤ 1,5 m', labelEn: 'W4 Stop Precision ≤ 1.5 m' },
      { id: 'alstom_safety', maxPoints: 20, labelPl: 'Zero naruszeń SOP-2 / S1', labelEn: 'Zero SOP-2 / S1 Violations' },
    ],
  },
];

export function getLicenseExamSpec(examId: ExamId): IExamSpec {
  return LICENSE_EXAM_CATALOG.find((e) => e.id === examId) ?? LICENSE_EXAM_CATALOG[0];
}
