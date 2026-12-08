import { CONNECTOR_SPEED_LIMIT_KMH, resolveConnectorZoneSpan } from './connectorRouteSpec';
import type { IStationSpec, MetroLineId } from '../types/stationTypes';
import type { ISpeedLimitZone } from '../types/trackTypes';

const CRUISE_LIMITS_KMH: readonly number[] = [75, 80, 70, 80, 75, 80, 70, 80, 75, 80, 75, 70];

export function buildSpeedZonesForStations(
  stations: readonly IStationSpec[],
  lineId: MetroLineId = 'M1',
): readonly ISpeedLimitZone[] {
  const connectorSpan = resolveConnectorZoneSpan(lineId, stations);
  const zones: ISpeedLimitZone[] = [{ startM: 0, endM: 150, limitKmh: 60 }];
  stations.forEach((station, idx) => {
    const cruiseStart = idx === 0 ? 150 : stations[idx - 1].distanceM + 40;
    const approachStart = Math.max(cruiseStart + 40, station.distanceM - 170);
    const approachEnd = station.distanceM + 40;
    const isConnector = connectorSpan !== null && idx === connectorSpan.exitIndex;
    zones.push({
      startM: cruiseStart,
      endM: approachStart,
      limitKmh: isConnector ? CONNECTOR_SPEED_LIMIT_KMH : CRUISE_LIMITS_KMH[idx % CRUISE_LIMITS_KMH.length],
    });
    zones.push({
      startM: approachStart,
      endM: approachEnd,
      limitKmh: isConnector ? CONNECTOR_SPEED_LIMIT_KMH : 45,
    });
  });
  const lastDist = stations[stations.length - 1]?.distanceM ?? 7200;
  zones.push({ startM: lastDist + 40, endM: lastDist + 240, limitKmh: 45 });
  return zones;
}

export function resolveSpeedLimitAtPosition(
  positionM: number,
  zones: readonly ISpeedLimitZone[],
  fallbackLimitKmh = 50,
): number {
  for (let i = 0; i < zones.length; i += 1) {
    if (positionM >= zones[i].startM && positionM < zones[i].endM) {
      return zones[i].limitKmh;
    }
  }
  return zones[zones.length - 1]?.limitKmh ?? fallbackLimitKmh;
}
