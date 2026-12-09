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

export const LINE_17_TOTAL_DISTANCE_M = 3100;
export const R3_MOKOTOW_DEPOT_GATE_M = 62;

export const LINE_17_STOPS: readonly ITramStopSpec[] = [
  {
    id: 'sluzewiec',
    index: 0,
    namePl: 'PKP Służewiec (Pętla)',
    nameEn: 'Służewiec (Terminal Loop)',
    distanceM: 92,
    dwellSec: 15,
    isTerminalLoop: true,
    metroTransferLine: null,
    landmarkHintPl: 'Pętla Służewiec Przemysłowy · Biurowce Mordoru',
    landmarkHintEn: 'Służewiec Business District Loop · Office Towers',
  },
  {
    id: 'r3_mokotow_woronicza',
    index: 1,
    namePl: 'Zajezdnia R-3 Mokotów / Woronicza',
    nameEn: 'R-3 Mokotów Depot / Woronicza',
    distanceM: 390,
    dwellSec: 15,
    isTerminalLoop: false,
    metroTransferLine: null,
    landmarkHintPl: 'Zajezdnia Tramwajowa R-3 Mokotów · Wyjazd z hali postojowej',
    landmarkHintEn: 'R-3 Mokotów Tram Depot · Storage Hall Turnout',
  },
  {
    id: 'domaniewska',
    index: 2,
    namePl: 'Domaniewska',
    nameEn: 'Domaniewska St.',
    distanceM: 770,
    dwellSec: 14,
    isTerminalLoop: false,
    metroTransferLine: null,
    landmarkHintPl: 'Centrum Biurowe Wołoska / Domaniewska',
    landmarkHintEn: 'Wołoska / Domaniewska Office Hub',
  },
  {
    id: 'woloska_szpital',
    index: 3,
    namePl: 'Wołoska (Szpital MSWiA)',
    nameEn: 'Wołoska (MSWiA Hospital)',
    distanceM: 1180,
    dwellSec: 15,
    isTerminalLoop: false,
    metroTransferLine: null,
    landmarkHintPl: 'ul. Wołoska · Państwowy Instytut Medyczny MSWiA',
    landmarkHintEn: 'Wołoska Ave · Central Clinical Hospital',
  },
  {
    id: 'pole_mokotowskie',
    index: 4,
    namePl: 'Pole Mokotowskie',
    nameEn: 'Pole Mokotowskie Park',
    distanceM: 1620,
    dwellSec: 17,
    isTerminalLoop: false,
    metroTransferLine: 'M1_M2',
    landmarkHintPl: 'Park Pole Mokotowskie · Przesiadka: Metro M1 · Zielone torowisko',
    landmarkHintEn: 'Pole Mokotowskie Park · Transfer: Metro M1 · Green Trackbed',
  },
  {
    id: 'gus',
    index: 5,
    namePl: 'GUS (Al. Niepodległości)',
    nameEn: 'GUS (Niepodległości Ave)',
    distanceM: 2040,
    dwellSec: 15,
    isTerminalLoop: false,
    metroTransferLine: null,
    landmarkHintPl: 'Główny Urząd Statystyczny · Trasa Łazienkowska',
    landmarkHintEn: 'Central Statistical Office · Łazienkowska Route',
  },
  {
    id: 'dw_centralny_17',
    index: 6,
    namePl: 'Dw. Centralny (Al. Jana Pawła II)',
    nameEn: 'Central Station (Jana Pawła II Ave)',
    distanceM: 2510,
    dwellSec: 18,
    isTerminalLoop: false,
    metroTransferLine: null,
    landmarkHintPl: 'Dworzec Centralny PKP · Złote Tarasy · Varso Tower',
    landmarkHintEn: 'Central Railway Station · Varso Tower',
  },
  {
    id: 'rondo_onz',
    index: 7,
    namePl: 'Rondo ONZ (Pętla / Zawrotka)',
    nameEn: 'Rondo ONZ (Terminal)',
    distanceM: 2960,
    dwellSec: 18,
    isTerminalLoop: true,
    metroTransferLine: 'M2',
    landmarkHintPl: 'Rondo ONZ · Przesiadka: Metro M2 · Wieżowce Woli',
    landmarkHintEn: 'ONZ Roundabout · Transfer: Metro M2 · Wola Skyscrapers',
  },
];

export const LINE_17_SECTION_INSULATORS: readonly ISectionInsulatorZone[] = [
  { id: 'ins_r3_gate', labelPl: 'Izolator sekcyjny 600V Brama Zajezdni R-3', labelEn: '600V Section Insulator R-3 Depot Gate', startM: 64, endM: 74 },
  { id: 'ins_woronicza', labelPl: 'Izolator sekcyjny 600V Woronicza / Wołoska', labelEn: '600V Section Insulator Woronicza / Wołoska', startM: 345, endM: 357 },
  { id: 'ins_rakowiecka', labelPl: 'Izolator sekcyjny 600V Pole Mokotowskie', labelEn: '600V Section Insulator Pole Mokotowskie', startM: 1555, endM: 1568 },
  { id: 'ins_koszykowa', labelPl: 'Izolator sekcyjny 600V Al. Jana Pawła II', labelEn: '600V Section Insulator Jana Pawła II Ave', startM: 2430, endM: 2444 },
];

export const LINE_17_SB_SIGNALS: readonly ITramSbSignalSpec[] = [
  { id: 'sb_woronicza', junctionNamePl: 'Węzeł R-3 Mokotów / Woronicza', junctionNameEn: 'R-3 Mokotów / Woronicza Junction', distanceM: 365, cyclePeriodSec: 44, greenOffsetSec: 2, greenDurationSec: 28 },
  { id: 'sb_domaniewska', junctionNamePl: 'Skrzyżowanie Wołoska / Domaniewska', junctionNameEn: 'Wołoska / Domaniewska Junction', distanceM: 742, cyclePeriodSec: 46, greenOffsetSec: 10, greenDurationSec: 28 },
  { id: 'sb_rakowiecka', junctionNamePl: 'Pole Mokotowskie / Rakowiecka', junctionNameEn: 'Pole Mokotowskie / Rakowiecka', distanceM: 1592, cyclePeriodSec: 48, greenOffsetSec: 6, greenDurationSec: 29 },
  { id: 'sb_centralny_17', junctionNamePl: 'Węzeł Al. Jerozolimskie / Jana Pawła II', junctionNameEn: 'Jerozolimskie / Jana Pawła II Junction', distanceM: 2475, cyclePeriodSec: 50, greenOffsetSec: 14, greenDurationSec: 30 },
  { id: 'sb_rondo_onz_loop', junctionNamePl: 'Rondo ONZ · Zawrotka Końcowa', junctionNameEn: 'Rondo ONZ · Terminal Turnback', distanceM: 2925, cyclePeriodSec: 42, greenOffsetSec: 0, greenDurationSec: 32 },
];

export const LINE_17_TURNOUTS: readonly ITramTurnoutSpec[] = [
  { id: 'sw_r3_mokotow_exit', namePl: 'Zwrotnica wyjazdowa Zajezdni R-3 Mokotów', nameEn: 'R-3 Mokotów Depot Exit Turnout', distanceM: 76, requiredDirection: 'straight' },
  { id: 'sw_woronicza_merge', namePl: 'Zwrotnica włączeniowa ul. Woronicza', nameEn: 'Woronicza Ave Merge Turnout', distanceM: 358, requiredDirection: 'straight' },
  { id: 'sw_rakowiecka_jct', namePl: 'Zwrotnica Rakowiecka / Niepodległości', nameEn: 'Rakowiecka / Niepodległości Turnout', distanceM: 1582, requiredDirection: 'straight' },
  { id: 'sw_rondo_onz_loop', namePl: 'Zwrotnica końcowa Rondo ONZ', nameEn: 'Rondo ONZ Terminal Turnout', distanceM: 2915, requiredDirection: 'loop' },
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
