import {
  LINE_9_SB_SIGNALS,
  LINE_9_SECTION_INSULATORS,
  LINE_9_STOPS,
  LINE_9_TOTAL_DISTANCE_M,
  LINE_9_TURNOUTS,
} from './line9Catalog';
import type {
  ISectionInsulatorZone,
  ITramSbSignalSpec,
  ITramStopSpec,
  ITramTurnoutSpec,
  TramLineId,
} from './tramRouteTypes';

export const LINE_17_TOTAL_DISTANCE_M = 3820;
export const R3_MOKOTOW_DEPOT_GATE_M = 62;

export const LINE_17_STOPS: readonly ITramStopSpec[] = [
  {
    id: 'r3_mokotow_woronicza',
    index: 0,
    namePl: 'Zajezdnia R-3 Mokotów / Woronicza',
    nameEn: 'R-3 Mokotów Depot / Woronicza',
    distanceM: 320,
    dwellSec: 15,
    isTerminalLoop: false,
    metroTransferLine: null,
    landmarkHintPl: 'ul. Woronicza · Przystanek przy bramie Zajezdni R-3 Mokotów',
    landmarkHintEn: 'Woronicza St. · R-3 Mokotów Depot Mainline Stop',
  },
  {
    id: 'woloska_szpital',
    index: 1,
    namePl: 'Wołoska (Szpital MSWiA)',
    nameEn: 'Wołoska (MSWiA Hospital)',
    distanceM: 760,
    dwellSec: 15,
    isTerminalLoop: false,
    metroTransferLine: null,
    landmarkHintPl: 'ul. Wołoska · Państwowy Instytut Medyczny MSWiA',
    landmarkHintEn: 'Wołoska Ave · Central Clinical Hospital',
  },
  {
    id: 'domaniewska',
    index: 2,
    namePl: 'Domaniewska',
    nameEn: 'Domaniewska St.',
    distanceM: 1220,
    dwellSec: 14,
    isTerminalLoop: false,
    metroTransferLine: null,
    landmarkHintPl: 'Centrum Biurowe Wołoska / Domaniewska · Mordor',
    landmarkHintEn: 'Wołoska / Domaniewska Office Hub',
  },
  {
    id: 'pole_mokotowskie',
    index: 3,
    namePl: 'Pole Mokotowskie',
    nameEn: 'Pole Mokotowskie Park',
    distanceM: 1690,
    dwellSec: 17,
    isTerminalLoop: false,
    metroTransferLine: 'M1_M2',
    landmarkHintPl: 'Park Pole Mokotowskie · Przesiadka: Metro M1 · Zielone torowisko',
    landmarkHintEn: 'Pole Mokotowskie Park · Transfer: Metro M1 · Green Trackbed',
  },
  {
    id: 'gus',
    index: 4,
    namePl: 'GUS (Al. Niepodległości)',
    nameEn: 'GUS (Niepodległości Ave)',
    distanceM: 2170,
    dwellSec: 15,
    isTerminalLoop: false,
    metroTransferLine: null,
    landmarkHintPl: 'Główny Urząd Statystyczny · Trasa Łazienkowska',
    landmarkHintEn: 'Central Statistical Office · Łazienkowska Route',
  },
  {
    id: 'dw_centralny_17',
    index: 5,
    namePl: 'Dw. Centralny (Al. Jana Pawła II)',
    nameEn: 'Central Station (Jana Pawła II Ave)',
    distanceM: 2660,
    dwellSec: 18,
    isTerminalLoop: false,
    metroTransferLine: null,
    landmarkHintPl: 'Dworzec Centralny PKP · Złote Tarasy · Varso Tower',
    landmarkHintEn: 'Central Railway Station · Varso Tower',
  },
  {
    id: 'rondo_onz',
    index: 6,
    namePl: 'Rondo ONZ',
    nameEn: 'ONZ Roundabout',
    distanceM: 3140,
    dwellSec: 17,
    isTerminalLoop: false,
    metroTransferLine: 'M2',
    landmarkHintPl: 'Rondo ONZ · Przesiadka: Metro M2 · Wieżowce Woli',
    landmarkHintEn: 'ONZ Roundabout · Transfer: Metro M2 · Wola Skyscrapers',
  },
  {
    id: 'sluzewiec',
    index: 7,
    namePl: 'PKP Służewiec (Pętla)',
    nameEn: 'PKP Służewiec (Terminal Loop)',
    distanceM: 3640,
    dwellSec: 18,
    isTerminalLoop: true,
    metroTransferLine: null,
    landmarkHintPl: 'Wydzielona Pętla PKP Służewiec · Ekspedycja TW · Biurowce Mokotowa',
    landmarkHintEn: 'Dedicated PKP Służewiec Terminal Loop · TW Dispatch',
  },
];

export const LINE_17_SECTION_INSULATORS: readonly ISectionInsulatorZone[] = [
  { id: 'ins_woronicza', labelPl: 'Izolator sekcyjny 600V Woronicza / Wołoska', labelEn: '600V Section Insulator Woronicza / Wołoska', startM: 690, endM: 702 },
  { id: 'ins_rakowiecka', labelPl: 'Izolator sekcyjny 600V Pole Mokotowskie', labelEn: '600V Section Insulator Pole Mokotowskie', startM: 1620, endM: 1634 },
  { id: 'ins_koszykowa', labelPl: 'Izolator sekcyjny 600V Al. Jana Pawła II', labelEn: '600V Section Insulator Jana Pawła II Ave', startM: 2580, endM: 2594 },
  { id: 'ins_rondo_onz', labelPl: 'Izolator sekcyjny 600V Rondo ONZ', labelEn: '600V Section Insulator ONZ Roundabout', startM: 3380, endM: 3394 },
];

export const LINE_17_SB_SIGNALS: readonly ITramSbSignalSpec[] = [
  { id: 'sb_woronicza', junctionNamePl: 'Węzeł Włączeniowy R-3 / Woronicza', junctionNameEn: 'R-3 / Woronicza Merge Junction', distanceM: 292, cyclePeriodSec: 44, greenOffsetSec: 2, greenDurationSec: 28 },
  { id: 'sb_domaniewska', junctionNamePl: 'Skrzyżowanie Wołoska / Domaniewska', junctionNameEn: 'Wołoska / Domaniewska Junction', distanceM: 1188, cyclePeriodSec: 46, greenOffsetSec: 10, greenDurationSec: 28 },
  { id: 'sb_rakowiecka', junctionNamePl: 'Pole Mokotowskie / Rakowiecka', junctionNameEn: 'Pole Mokotowskie / Rakowiecka', distanceM: 1658, cyclePeriodSec: 48, greenOffsetSec: 6, greenDurationSec: 29 },
  { id: 'sb_centralny_17', junctionNamePl: 'Węzeł Al. Jerozolimskie / Jana Pawła II', junctionNameEn: 'Jerozolimskie / Jana Pawła II Junction', distanceM: 2628, cyclePeriodSec: 50, greenOffsetSec: 14, greenDurationSec: 30 },
  { id: 'sb_sluzewiec_loop', junctionNamePl: 'Wjazd na Pętlę PKP Służewiec', junctionNameEn: 'PKP Służewiec Loop Entry', distanceM: 3592, cyclePeriodSec: 42, greenOffsetSec: 0, greenDurationSec: 32 },
];

export const LINE_17_TURNOUTS: readonly ITramTurnoutSpec[] = [
  { id: 'sw_r3_mokotow_exit', namePl: 'Zwrotnica wyjazdowa Zajezdni R-3 Mokotów', nameEn: 'R-3 Mokotów Depot Exit Turnout', distanceM: 192, requiredDirection: 'straight' },
  { id: 'sw_woronicza_merge', namePl: 'Zwrotnica rozjazdowa ul. Wołoska', nameEn: 'Wołoska Ave Junction Turnout', distanceM: 730, requiredDirection: 'straight' },
  { id: 'sw_rakowiecka_jct', namePl: 'Zwrotnica Rakowiecka / Niepodległości', nameEn: 'Rakowiecka / Niepodległości Turnout', distanceM: 1648, requiredDirection: 'straight' },
  { id: 'sw_sluzewiec_loop', namePl: 'Zwrotnica wjazdowa Pętla PKP Służewiec', nameEn: 'PKP Służewiec Loop Entry Turnout', distanceM: 3578, requiredDirection: 'loop' },
];

export function getTramRouteCatalog(lineId: TramLineId) {
  if (lineId === '17') {
    return {
      lineId: '17' as const,
      totalDistanceM: LINE_17_TOTAL_DISTANCE_M,
      stops: LINE_17_STOPS,
      insulators: LINE_17_SECTION_INSULATORS,
      sbSignals: LINE_17_SB_SIGNALS,
      turnouts: LINE_17_TURNOUTS,
    };
  }
  return {
    lineId: '9' as const,
    totalDistanceM: LINE_9_TOTAL_DISTANCE_M,
    stops: LINE_9_STOPS,
    insulators: LINE_9_SECTION_INSULATORS,
    sbSignals: LINE_9_SB_SIGNALS,
    turnouts: LINE_9_TURNOUTS,
  };
}
