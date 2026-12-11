import { buildSpeedZonesForStations } from '../tracks/speedZoneBuilder';
import type { IMetroLineSpec, IStationSpec, RouteDirection } from '../types/stationTypes';
import {
  ACTIVE_SCENE_CULL_RANGE_M,
  DEFAULT_SCENE_CULL_RANGE_M,
  computeSlidingRouteWindow,
  isSpanWithinCullingRange,
  isWithinCullingRange,
  type ISlidingRouteBead,
  type ISlidingRouteWindow,
} from './routeWindow';
import { STATION_SPACING_M } from './warsawStationSeeds';

export {
  ACTIVE_SCENE_CULL_RANGE_M,
  DEFAULT_SCENE_CULL_RANGE_M,
  computeSlidingRouteWindow,
  isSpanWithinCullingRange,
  isWithinCullingRange,
  type ISlidingRouteBead,
  type ISlidingRouteWindow,
};

export interface IRouteStartOption {
  readonly startIndex: number;
  readonly labelPl: string;
  readonly labelEn: string;
  readonly remainingStations: number;
}

export function getOrderedStationsForDirection(
  baseLine: IMetroLineSpec,
  direction: RouteDirection,
): readonly IStationSpec[] {
  return direction === 'reverse' ? [...baseLine.stations].reverse() : baseLine.stations;
}

function resolveDepotPrefix(
  baseLine: IMetroLineSpec,
  direction: RouteDirection,
): string | null {
  if (!baseLine.hasSurfaceStart) return null;
  if (baseLine.id === 'M2' || baseLine.depotId === 'stp_karolin') {
    return 'STP Karolin';
  }
  return direction === 'normal' ? 'STP Kabaty' : null;
}

function buildStartOption(
  stationName: string,
  idx: number,
  remaining: number,
  depotPrefix: string | null,
  isConnectorLine: boolean,
): IRouteStartOption {
  if (idx === 0) {
    const startName =
      depotPrefix === 'STP Karolin'
        ? `STP Karolin / ${stationName}`
        : (depotPrefix ?? stationName);
    return {
      startIndex: 0,
      labelPl: `${startName} — początek linii (${remaining} st.)`,
      labelEn: `${startName} — full line (${remaining} st.)`,
      remainingStations: remaining,
    };
  }
  const connectorTagPl = isConnectorLine && stationName === 'Centrum' ? ' — przed Łącznicą M1→M2' : '';
  const connectorTagEn = isConnectorLine && stationName === 'Centrum' ? ' — before M1→M2 Connector' : '';
  return {
    startIndex: idx,
    labelPl: `${idx + 1}. ${stationName}${connectorTagPl} (${remaining} st.)`,
    labelEn: `${idx + 1}. ${stationName}${connectorTagEn} (${remaining} st.)`,
    remainingStations: remaining,
  };
}

export function getRouteStartOptions(
  baseLine: IMetroLineSpec,
  direction: RouteDirection,
): readonly IRouteStartOption[] {
  const ordered = getOrderedStationsForDirection(baseLine, direction);
  const total = ordered.length;
  const maxStart = Math.max(0, total - 2);
  const depotPrefix = resolveDepotPrefix(baseLine, direction);
  const isConnectorLine = baseLine.id === 'M1_M2';
  const options: IRouteStartOption[] = [];
  for (let idx = 0; idx <= maxStart; idx += 1) {
    options.push(buildStartOption(ordered[idx].name, idx, total - idx, depotPrefix, isConnectorLine));
  }
  return options;
}

function computeOriginalSpacings(
  stations: readonly IStationSpec[],
  direction: RouteDirection,
): readonly number[] {
  const forward: number[] = stations.map((s, i) =>
    i === 0 ? s.distanceM : Math.max(400, s.distanceM - stations[i - 1].distanceM),
  );
  if (direction === 'normal') return forward;
  const reversedSpacings: number[] = [STATION_SPACING_M];
  for (let i = stations.length - 1; i > 0; i -= 1) {
    reversedSpacings.push(forward[i]);
  }
  return reversedSpacings;
}

function reindexSlicedStations(
  baseLine: IMetroLineSpec,
  ordered: readonly IStationSpec[],
  startIndex: number,
  direction: RouteDirection,
): readonly IStationSpec[] {
  const sliced = ordered.slice(startIndex);
  const spacings = computeOriginalSpacings(baseLine.stations, direction);
  const prefix = baseLine.badgeCode ?? baseLine.id;
  let cumulativeM = 0;
  return sliced.map((station, idx) => {
    const origIdx = startIndex + idx;
    cumulativeM += idx === 0 ? STATION_SPACING_M : spacings[origIdx] ?? STATION_SPACING_M;
    return {
      ...station,
      id: idx + 1,
      code: station.code || `${prefix}-${String(origIdx + 1).padStart(2, '0')}`,
      distanceM: cumulativeM,
    };
  });
}

export function compileRouteVariant(
  baseLine: IMetroLineSpec,
  direction: RouteDirection,
  startStationIndex: number,
): IMetroLineSpec {
  const ordered = getOrderedStationsForDirection(baseLine, direction);
  const clampedStart = Math.max(0, Math.min(Math.max(0, ordered.length - 2), Math.floor(startStationIndex)));
  const isNormal = direction === 'normal';
  const depotPrefix = clampedStart === 0 ? resolveDepotPrefix(baseLine, direction) : null;
  const keepSurface = depotPrefix !== null;
  const stations = reindexSlicedStations(baseLine, ordered, clampedStart, direction);
  const firstStation = stations[0]?.name ?? baseLine.name;
  const firstName =
    depotPrefix === 'STP Karolin' ? `STP Karolin / ${firstStation}` : (depotPrefix ?? firstStation);
  const lastName = stations[stations.length - 1]?.name ?? '';
  return {
    ...baseLine,
    routeLabel: `${firstName} — ${lastName}`,
    destinationLed: isNormal ? baseLine.destinationLed : baseLine.oppositeDestinationLed,
    oppositeDestinationLed: isNormal ? baseLine.oppositeDestinationLed : baseLine.destinationLed,
    hasSurfaceStart: keepSurface,
    tunnelPortalDistanceM: keepSurface ? baseLine.tunnelPortalDistanceM : null,
    direction,
    startStationIndex: clampedStart,
    fullStationCount: baseLine.stations.length,
    stations,
    speedZones: buildSpeedZonesForStations(stations, baseLine.id),
  };
}
