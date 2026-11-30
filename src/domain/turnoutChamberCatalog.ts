import { resolveConnectorZoneSpan } from './connectorRouteSpec';
import type { MetroLineId } from './types/coreTypes';
import type { IStationSpec } from './types/routeAndTrackTypes';

export type TurnoutChamberKind = 'terminal_throat' | 'siding_throat' | 'connector_junction';

export interface ITurnoutChamberSpec {
  readonly id: string;
  readonly kind: TurnoutChamberKind;
  readonly startM: number;
  readonly endM: number;
  readonly frogM: number;
  readonly branchSide: 'left' | 'right';
  readonly lanternLabel: string;
}

export interface ITurnoutChamberResolver {
  resolve(
    lineId: MetroLineId,
    stations: readonly IStationSpec[],
    hasSurfaceStart: boolean,
    tunnelPortalDistanceM: number | null,
  ): readonly ITurnoutChamberSpec[];
}

function buildConnectorChambers(
  lineId: MetroLineId,
  stations: readonly IStationSpec[],
): readonly ITurnoutChamberSpec[] {
  const span = resolveConnectorZoneSpan(lineId, stations);
  if (!span) return [];
  return [
    {
      id: 'connector_entry',
      kind: 'connector_junction',
      startM: span.startM - 16,
      endM: span.startM + 36,
      frogM: span.startM + 10,
      branchSide: 'left',
      lanternLabel: 'M1→M2',
    },
    {
      id: 'connector_exit',
      kind: 'connector_junction',
      startM: span.endM - 34,
      endM: span.endM + 18,
      frogM: span.endM - 8,
      branchSide: 'right',
      lanternLabel: 'WŁ. M2',
    },
  ];
}

function buildTerminalChambers(
  stations: readonly IStationSpec[],
  undergroundStartM: number,
): readonly ITurnoutChamberSpec[] {
  if (stations.length === 0) return [];
  const chambers: ITurnoutChamberSpec[] = [];
  const firstDist = stations[0].distanceM;
  if (firstDist - 156 > undergroundStartM + 20) {
    chambers.push({
      id: 'first_approach_throat',
      kind: 'terminal_throat',
      startM: firstDist - 156,
      endM: firstDist - 102,
      frogM: firstDist - 129,
      branchSide: 'left',
      lanternLabel: 'ZW1',
    });
  }
  const lastDist = stations[stations.length - 1].distanceM;
  if (stations.length >= 2) {
    chambers.push({
      id: 'terminal_approach_throat',
      kind: 'terminal_throat',
      startM: lastDist - 156,
      endM: lastDist - 102,
      frogM: lastDist - 129,
      branchSide: 'right',
      lanternLabel: 'ZW2',
    });
  }
  chambers.push({
    id: 'siding_exit_throat',
    kind: 'siding_throat',
    startM: lastDist + 32,
    endM: lastDist + 88,
    frogM: lastDist + 60,
    branchSide: 'right',
    lanternLabel: 'TOR O2',
  });
  return chambers;
}

export function resolveTurnoutChambers(
  lineId: MetroLineId,
  stations: readonly IStationSpec[],
  hasSurfaceStart: boolean,
  tunnelPortalDistanceM: number | null,
): readonly ITurnoutChamberSpec[] {
  const undergroundStartM = hasSurfaceStart ? (tunnelPortalDistanceM ?? 300) : 0;
  const base = buildTerminalChambers(stations, undergroundStartM);
  const connector = buildConnectorChambers(lineId, stations);
  return [...base, ...connector].sort((a, b) => a.startM - b.startM);
}

export function isInsideTurnoutChamber(
  chambers: readonly ITurnoutChamberSpec[],
  positionM: number,
  marginM = 0,
): boolean {
  for (let i = 0; i < chambers.length; i += 1) {
    if (positionM >= chambers[i].startM - marginM && positionM <= chambers[i].endM + marginM) {
      return true;
    }
  }
  return false;
}

export interface IDistanceSpan {
  readonly startM: number;
  readonly endM: number;
}

export function computeUndergroundShellSpans(
  startBoundary: number,
  endBoundary: number,
  stations: readonly IStationSpec[],
  chambers: readonly ITurnoutChamberSpec[],
): readonly IDistanceSpan[] {
  const cutouts: IDistanceSpan[] = [
    ...stations.map((s) => ({ startM: s.distanceM - 98, endM: s.distanceM + 28 })),
    ...chambers.map((c) => ({ startM: c.startM, endM: c.endM })),
  ].sort((a, b) => a.startM - b.startM);
  const spans: IDistanceSpan[] = [];
  let cursor = startBoundary;
  const overlapM = 4.5;
  for (let i = 0; i < cutouts.length; i += 1) {
    const cut = cutouts[i];
    if (cut.startM > cursor + 2) spans.push({ startM: cursor, endM: cut.startM + overlapM });
    cursor = Math.max(cursor, cut.endM - overlapM);
  }
  if (endBoundary > cursor + 2) spans.push({ startM: cursor, endM: endBoundary });
  return spans;
}

export class TurnoutChamberResolver implements ITurnoutChamberResolver {
  public resolve(
    lineId: MetroLineId,
    stations: readonly IStationSpec[],
    hasSurfaceStart: boolean,
    tunnelPortalDistanceM: number | null,
  ): readonly ITurnoutChamberSpec[] {
    return resolveTurnoutChambers(lineId, stations, hasSurfaceStart, tunnelPortalDistanceM);
  }
}
