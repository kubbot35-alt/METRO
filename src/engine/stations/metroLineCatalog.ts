import {
  M1_M2_CONNECTOR_LINE_ID,
  M2_M3_CONNECTOR_LINE_ID,
} from '../tracks/connectorRouteSpec';
import {
  buildSpeedZonesForStations,
  resolveSpeedLimitAtPosition,
} from '../tracks/speedZoneBuilder';
import type { IMetroLineSpec, IStationSpec, MetroLineId } from '../types/stationTypes';
import type { ISpeedLimitZone } from '../types/trackTypes';
import {
  BOARDING_DURATION_SEC,
  PLATFORM_LENGTH_M,
  ROUTE_END_BUFFER_M,
  STATION_SPACING_M,
  STOP_ZONE_HALF_WIDTH_M,
  WARSAW_M1_M2_CONNECTOR_SEEDS,
  WARSAW_M1_SEEDS,
  WARSAW_M2_M3_CONNECTOR_SEEDS,
  WARSAW_M2_SEEDS,
  WARSAW_M3_SEEDS,
  WARSAW_MUSEUM_NIGHT_SEEDS,
  buildStationsFromSeeds,
} from './warsawStationSeeds';

export {
  BOARDING_DURATION_SEC,
  M1_M2_CONNECTOR_LINE_ID,
  M2_M3_CONNECTOR_LINE_ID,
  PLATFORM_LENGTH_M,
  ROUTE_END_BUFFER_M,
  STATION_SPACING_M,
  STOP_ZONE_HALF_WIDTH_M,
  buildSpeedZonesForStations,
};

export const MUSEUM_NIGHT_LINE_ID: MetroLineId = 'MUSEUM_NIGHT';

export const LINE_M1_STATIONS: readonly IStationSpec[] = buildStationsFromSeeds('M1', WARSAW_M1_SEEDS);
export const LINE_M1_SPEED_ZONES: readonly ISpeedLimitZone[] = buildSpeedZonesForStations(LINE_M1_STATIONS, 'M1');

export const LINE_M2_STATIONS: readonly IStationSpec[] = buildStationsFromSeeds('M2', WARSAW_M2_SEEDS);
export const LINE_M2_SPEED_ZONES: readonly ISpeedLimitZone[] = buildSpeedZonesForStations(LINE_M2_STATIONS, 'M2');

export const LINE_M3_STATIONS: readonly IStationSpec[] = buildStationsFromSeeds('M3', WARSAW_M3_SEEDS);
export const LINE_M3_SPEED_ZONES: readonly ISpeedLimitZone[] = buildSpeedZonesForStations(LINE_M3_STATIONS, 'M3');

export const LINE_M1_M2_CONNECTOR_STATIONS: readonly IStationSpec[] = buildStationsFromSeeds(
  'M1M2',
  WARSAW_M1_M2_CONNECTOR_SEEDS,
);
export const LINE_M1_M2_CONNECTOR_SPEED_ZONES: readonly ISpeedLimitZone[] = buildSpeedZonesForStations(
  LINE_M1_M2_CONNECTOR_STATIONS,
  M1_M2_CONNECTOR_LINE_ID,
);

export const LINE_M2_M3_CONNECTOR_STATIONS: readonly IStationSpec[] = buildStationsFromSeeds(
  M2_M3_CONNECTOR_LINE_ID,
  WARSAW_M2_M3_CONNECTOR_SEEDS,
);
export const LINE_M2_M3_CONNECTOR_SPEED_ZONES: readonly ISpeedLimitZone[] = buildSpeedZonesForStations(
  LINE_M2_M3_CONNECTOR_STATIONS,
  M2_M3_CONNECTOR_LINE_ID,
);

export const LINE_MUSEUM_NIGHT_STATIONS: readonly IStationSpec[] = buildStationsFromSeeds(
  'NOC',
  WARSAW_MUSEUM_NIGHT_SEEDS,
);
export const LINE_MUSEUM_NIGHT_SPEED_ZONES: readonly ISpeedLimitZone[] = buildSpeedZonesForStations(
  LINE_MUSEUM_NIGHT_STATIONS,
  MUSEUM_NIGHT_LINE_ID,
);

export const METRO_LINE_M1: IMetroLineSpec = {
  id: 'M1',
  badgeCode: 'M1',
  name: 'Linia M1',
  routeLabel: 'STP Kabaty — Młociny',
  destinationLed: 'MŁOCINY',
  oppositeDestinationLed: 'KABATY',
  colorHex: 0x2563eb,
  cssColor: '#2563eb',
  hasSurfaceStart: true,
  tunnelPortalDistanceM: 300,
  depotId: 'stp_kabaty',
  alignmentIntensity: 'moderate',
  direction: 'normal',
  startStationIndex: 0,
  fullStationCount: LINE_M1_STATIONS.length,
  stations: LINE_M1_STATIONS,
  speedZones: LINE_M1_SPEED_ZONES,
};

export const METRO_LINE_M2: IMetroLineSpec = {
  id: 'M2',
  badgeCode: 'M2',
  name: 'Linia M2',
  routeLabel: 'Bródno — Karolin / STP Karolin',
  destinationLed: 'KAROLIN',
  oppositeDestinationLed: 'BRÓDNO',
  colorHex: 0xdc2626,
  cssColor: '#dc2626',
  hasSurfaceStart: true,
  tunnelPortalDistanceM: 300,
  depotId: 'stp_karolin',
  alignmentIntensity: 'moderate',
  direction: 'normal',
  startStationIndex: 0,
  fullStationCount: LINE_M2_STATIONS.length,
  stations: LINE_M2_STATIONS,
  speedZones: LINE_M2_SPEED_ZONES,
};

export const METRO_LINE_M3: IMetroLineSpec = {
  id: 'M3',
  badgeCode: 'M3',
  name: 'Linia M3 (Przyszła · Drzwi PSD)',
  routeLabel: 'Stadion Narodowy (Peron M3) — Gocław',
  destinationLed: 'GOCŁAW',
  oppositeDestinationLed: 'STADION NARODOWY',
  colorHex: 0x10b981,
  cssColor: '#10b981',
  hasSurfaceStart: false,
  tunnelPortalDistanceM: null,
  alignmentIntensity: 'curvy',
  direction: 'normal',
  startStationIndex: 0,
  fullStationCount: LINE_M3_STATIONS.length,
  stations: LINE_M3_STATIONS,
  speedZones: LINE_M3_SPEED_ZONES,
};

export const METRO_LINE_M1_M2_CONNECTOR: IMetroLineSpec = {
  id: M1_M2_CONNECTOR_LINE_ID,
  badgeCode: 'M1→M2',
  name: 'Przejazd Techniczny M1 → M2 (Łącznica Świętokrzyska)',
  routeLabel: 'STP Kabaty / Centrum — Łącznica Świętokrzyska — Karolin',
  destinationLed: 'M2 KAROLIN',
  oppositeDestinationLed: 'M1 KABATY',
  colorHex: 0xd97706,
  cssColor: '#d97706',
  hasSurfaceStart: true,
  tunnelPortalDistanceM: 300,
  depotId: 'stp_kabaty',
  alignmentIntensity: 'curvy',
  direction: 'normal',
  startStationIndex: 0,
  fullStationCount: LINE_M1_M2_CONNECTOR_STATIONS.length,
  stations: LINE_M1_M2_CONNECTOR_STATIONS,
  speedZones: LINE_M1_M2_CONNECTOR_SPEED_ZONES,
};

export const METRO_LINE_M2_M3_CONNECTOR: IMetroLineSpec = {
  id: M2_M3_CONNECTOR_LINE_ID,
  badgeCode: 'M2→M3',
  name: 'Przejazd Techniczny M2 → M3 (Łącznica Stadion Narodowy)',
  routeLabel: 'Bródno — Stadion Narodowy (Łącznica M2↔M3) — Gocław',
  destinationLed: 'M3 GOCŁAW',
  oppositeDestinationLed: 'M2 BRÓDNO',
  colorHex: 0x14b8a6,
  cssColor: '#14b8a6',
  hasSurfaceStart: false,
  tunnelPortalDistanceM: null,
  alignmentIntensity: 'curvy',
  direction: 'normal',
  startStationIndex: 0,
  fullStationCount: LINE_M2_M3_CONNECTOR_STATIONS.length,
  stations: LINE_M2_M3_CONNECTOR_STATIONS,
  speedZones: LINE_M2_M3_CONNECTOR_SPEED_ZONES,
};

export const METRO_LINE_MUSEUM_NIGHT: IMetroLineSpec = {
  id: MUSEUM_NIGHT_LINE_ID,
  badgeCode: 'NOC',
  name: 'Noc Muzeów w Metrze (M1 → M2 → M3)',
  routeLabel: 'STP Kabaty → M1 → Świętokrzyska → M2 pod Wisłą → Stadion Narodowy → M3 Gocław',
  destinationLed: 'NOC MUZEÓW – PRZEJAZD SPECJALNY',
  oppositeDestinationLed: 'NOC MUZEÓW · STP KABATY',
  colorHex: 0xa855f7,
  cssColor: '#a855f7',
  hasSurfaceStart: true,
  tunnelPortalDistanceM: 300,
  depotId: 'stp_kabaty',
  alignmentIntensity: 'curvy',
  direction: 'normal',
  startStationIndex: 0,
  fullStationCount: LINE_MUSEUM_NIGHT_STATIONS.length,
  stations: LINE_MUSEUM_NIGHT_STATIONS,
  speedZones: LINE_MUSEUM_NIGHT_SPEED_ZONES,
};

export const METRO_LINE_CATALOG: readonly IMetroLineSpec[] = [
  METRO_LINE_M1,
  METRO_LINE_M2,
  METRO_LINE_M3,
  METRO_LINE_M1_M2_CONNECTOR,
  METRO_LINE_M2_M3_CONNECTOR,
  METRO_LINE_MUSEUM_NIGHT,
];

export function getMetroLineSpec(lineId: MetroLineId): IMetroLineSpec {
  if (lineId === MUSEUM_NIGHT_LINE_ID) return METRO_LINE_MUSEUM_NIGHT;
  if (lineId === M1_M2_CONNECTOR_LINE_ID) return METRO_LINE_M1_M2_CONNECTOR;
  if (lineId === M2_M3_CONNECTOR_LINE_ID) return METRO_LINE_M2_M3_CONNECTOR;
  if (lineId === 'M3') return METRO_LINE_M3;
  return lineId === 'M2' ? METRO_LINE_M2 : METRO_LINE_M1;
}

export function getSpeedLimitAt(
  positionM: number,
  zones: readonly ISpeedLimitZone[] = LINE_M1_SPEED_ZONES,
): number {
  return resolveSpeedLimitAtPosition(positionM, zones, 50);
}
