import { buildSpeedZonesForStations, getMetroLineSpec, STATION_SPACING_M } from '../../engine/stations';
import type { IMetroLineSpec, ISpeedLimitZone, IStationSpec } from '../../engine/types';
import type { ICustomScenarioSpec, IScenarioPinnedEvent } from './scenarioStudioTypes';

export function buildCustomScenarioLineSpec(spec: ICustomScenarioSpec): IMetroLineSpec {
  const base = getMetroLineSpec(spec.lineId);
  const maxIdx = Math.max(1, base.stations.length - 1);
  const startIdx = Math.max(0, Math.min(maxIdx - 1, Math.floor(spec.startStationIndex)));
  const endIdx = Math.max(startIdx + 1, Math.min(maxIdx, Math.floor(spec.endStationIndex)));
  const sliced = base.stations.slice(startIdx, endIdx + 1);
  const stations = reindexScenarioStations(base, sliced, startIdx);
  const baseSpeedZones = buildSpeedZonesForStations(stations, spec.lineId);
  const speedZones = applyScenarioTsrZones(baseSpeedZones, stations, spec.pinnedEvents);
  const keepSurface = startIdx === 0 && base.hasSurfaceStart;
  return {
    ...base,
    routeLabel: `${stations[0]?.name ?? base.name} — ${stations[stations.length - 1]?.name ?? ''}`,
    hasSurfaceStart: keepSurface,
    tunnelPortalDistanceM: keepSurface ? base.tunnelPortalDistanceM : null,
    startStationIndex: startIdx,
    fullStationCount: base.stations.length,
    stations,
    speedZones,
  };
}

function reindexScenarioStations(
  base: IMetroLineSpec,
  sliced: readonly IStationSpec[],
  startIdx: number,
): readonly IStationSpec[] {
  const prefix = base.badgeCode ?? base.id;
  let cumulativeM = 0;
  return sliced.map((st, idx) => {
    const origIdx = startIdx + idx;
    const prevOrig = origIdx > 0 ? base.stations[origIdx - 1] : null;
    const spacing = idx === 0 ? STATION_SPACING_M : Math.max(420, st.distanceM - (prevOrig?.distanceM ?? 0));
    cumulativeM += spacing;
    return {
      ...st,
      id: idx + 1,
      code: `${prefix}-${String(origIdx + 1).padStart(2, '0')}`,
      distanceM: cumulativeM,
    };
  });
}

function applyScenarioTsrZones(
  zones: readonly ISpeedLimitZone[],
  stations: readonly IStationSpec[],
  events: readonly IScenarioPinnedEvent[],
): readonly ISpeedLimitZone[] {
  const tsrEvents = events.filter((ev) => ev.kind === 'tsr_30');
  if (tsrEvents.length === 0) return zones;
  const injected: ISpeedLimitZone[] = tsrEvents.map((ev) => {
    const st = stations[Math.max(0, Math.min(stations.length - 1, ev.stationIndex))];
    const baseDist = st ? st.distanceM : 300;
    const startM = ev.locationType === 'tunnel_after' ? baseDist + 95 : Math.max(40, baseDist - 260);
    return {
      startM,
      endM: startM + 240,
      limitKmh: 30,
      label: 'TSR 30 km/h (Scenariusz)',
    };
  });
  return [...zones, ...injected].sort((a, b) => a.startM - b.startM);
}
