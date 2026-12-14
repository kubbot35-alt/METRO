import { resolveConnectorZoneSpan } from './connectorRouteSpec';
import type { IStationSpec, MetroLineId } from '../types/stationTypes';
import type { IDistanceSpan } from '../types/trackTypes';

export type { IDistanceSpan };

export type TurnoutChamberKind =
  | 'terminal_throat'
  | 'siding_throat'
  | 'connector_junction'
  | 'junction_crossover';

export interface ITurnoutChamberSpec {
  readonly id: string;
  readonly kind: TurnoutChamberKind;
  readonly startM: number;
  readonly endM: number;
  readonly frogM: number;
  readonly branchSide: 'left' | 'right';
  readonly lanternLabel: string;
  readonly hasLitSidingTunnel?: boolean;
  readonly hasCrossoverLink?: boolean;
  readonly stationHubName?: string;
}

export interface ITurnoutChamberResolver {
  resolve(
    lineId: MetroLineId,
    stations: readonly IStationSpec[],
    hasSurfaceStart: boolean,
    tunnelPortalDistanceM: number | null,
  ): readonly ITurnoutChamberSpec[];
}

interface IJunctionHubProfile {
  readonly matchName: string;
  readonly code: string;
  readonly branchSide: 'left' | 'right';
  readonly hasLitSidingTunnel: boolean;
  readonly hasCrossoverLink: boolean;
}

const WARSAW_METRO_JUNCTION_HUBS: readonly IJunctionHubProfile[] = [
  { matchName: 'Kabaty', code: 'ZW-A1', branchSide: 'left', hasLitSidingTunnel: true, hasCrossoverLink: true },
  { matchName: 'Wilanowska', code: 'ZW-A7', branchSide: 'right', hasLitSidingTunnel: true, hasCrossoverLink: true },
  { matchName: 'Politechnika', code: 'ZW-A11', branchSide: 'left', hasLitSidingTunnel: true, hasCrossoverLink: true },
  { matchName: 'Świętokrzyska', code: 'ZW-SW', branchSide: 'left', hasLitSidingTunnel: true, hasCrossoverLink: true },
  { matchName: 'Plac Wilsona', code: 'ZW-A18', branchSide: 'right', hasLitSidingTunnel: true, hasCrossoverLink: true },
  { matchName: 'Młociny', code: 'ZW-A23', branchSide: 'right', hasLitSidingTunnel: true, hasCrossoverLink: true },
  { matchName: 'Rondo Daszyńskiego', code: 'ZW-C9', branchSide: 'left', hasLitSidingTunnel: true, hasCrossoverLink: true },
  { matchName: 'Stadion Narodowy', code: 'ZW-C14', branchSide: 'right', hasLitSidingTunnel: true, hasCrossoverLink: true },
  { matchName: 'Bródno', code: 'ZW-C21', branchSide: 'right', hasLitSidingTunnel: true, hasCrossoverLink: true },
];

function spansOverlap(aStart: number, aEnd: number, bStart: number, bEnd: number, padM = 8): boolean {
  return aStart < bEnd + padM && aEnd > bStart - padM;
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
      hasLitSidingTunnel: true,
      hasCrossoverLink: true,
      stationHubName: 'Świętokrzyska',
    },
    {
      id: 'connector_exit',
      kind: 'connector_junction',
      startM: span.endM - 34,
      endM: span.endM + 18,
      frogM: span.endM - 8,
      branchSide: 'right',
      lanternLabel: 'WŁ. M2',
      hasLitSidingTunnel: true,
      hasCrossoverLink: true,
      stationHubName: 'Świętokrzyska',
    },
  ];
}

function buildTerminalChambers(
  stations: readonly IStationSpec[],
  undergroundStartM: number,
): readonly ITurnoutChamberSpec[] {
  if (stations.length === 0) return [];
  const chambers: ITurnoutChamberSpec[] = [];
  const firstSt = stations[0];
  if (firstSt.distanceM - 194 > undergroundStartM + 20) {
    chambers.push({
      id: 'first_approach_throat',
      kind: 'terminal_throat',
      startM: firstSt.distanceM - 194,
      endM: firstSt.distanceM - 142,
      frogM: firstSt.distanceM - 168,
      branchSide: 'left',
      lanternLabel: 'ZW1',
      hasLitSidingTunnel: true,
      hasCrossoverLink: true,
      stationHubName: firstSt.name,
    });
  }
  const lastSt = stations[stations.length - 1];
  if (stations.length >= 2) {
    chambers.push({
      id: 'terminal_approach_throat',
      kind: 'terminal_throat',
      startM: lastSt.distanceM - 194,
      endM: lastSt.distanceM - 142,
      frogM: lastSt.distanceM - 168,
      branchSide: 'right',
      lanternLabel: 'ZW2',
      hasLitSidingTunnel: true,
      hasCrossoverLink: true,
      stationHubName: lastSt.name,
    });
  }
  chambers.push({
    id: 'siding_exit_throat',
    kind: 'siding_throat',
    startM: lastSt.distanceM + 32,
    endM: lastSt.distanceM + 88,
    frogM: lastSt.distanceM + 60,
    branchSide: 'right',
    lanternLabel: 'TOR O2',
    hasLitSidingTunnel: true,
    hasCrossoverLink: true,
    stationHubName: lastSt.name,
  });
  return chambers;
}

function findMatchingHub(stationName: string): IJunctionHubProfile | undefined {
  return WARSAW_METRO_JUNCTION_HUBS.find((hub) => stationName.includes(hub.matchName));
}

function isChamberPlacementClear(
  startM: number,
  endM: number,
  undergroundStartM: number,
  stations: readonly IStationSpec[],
  existing: readonly ITurnoutChamberSpec[],
): boolean {
  if (startM <= undergroundStartM + 14) return false;
  for (let i = 0; i < stations.length; i += 1) {
    if (spansOverlap(startM, endM, stations[i].distanceM - 139, stations[i].distanceM + 22, 4)) return false;
  }
  for (let i = 0; i < existing.length; i += 1) {
    if (spansOverlap(startM, endM, existing[i].startM, existing[i].endM, 12)) return false;
  }
  return true;
}

function buildIntermediateJunctionChambers(
  stations: readonly IStationSpec[],
  undergroundStartM: number,
  existing: readonly ITurnoutChamberSpec[],
): readonly ITurnoutChamberSpec[] {
  const added: ITurnoutChamberSpec[] = [];
  const all = [...existing];
  for (let i = 0; i < stations.length; i += 1) {
    const st = stations[i];
    const hub = findMatchingHub(st.name);
    if (!hub) continue;
    const approachStart = st.distanceM - 196;
    const approachEnd = st.distanceM - 144;
    if (isChamberPlacementClear(approachStart, approachEnd, undergroundStartM, stations, all)) {
      const spec: ITurnoutChamberSpec = {
        id: `junction_${st.id}_approach`,
        kind: 'junction_crossover',
        startM: approachStart,
        endM: approachEnd,
        frogM: st.distanceM - 170,
        branchSide: hub.branchSide,
        lanternLabel: hub.code,
        hasLitSidingTunnel: hub.hasLitSidingTunnel,
        hasCrossoverLink: hub.hasCrossoverLink,
        stationHubName: hub.matchName,
      };
      added.push(spec);
      all.push(spec);
    }
  }
  return added;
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
  const preExisting = [...base, ...connector];
  const junctions = buildIntermediateJunctionChambers(stations, undergroundStartM, preExisting);
  return [...preExisting, ...junctions].sort((a, b) => a.startM - b.startM);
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

export function computeUndergroundShellSpans(
  startBoundary: number,
  endBoundary: number,
  stations: readonly IStationSpec[],
  chambers: readonly ITurnoutChamberSpec[],
): readonly IDistanceSpan[] {
  const cutouts: IDistanceSpan[] = [
    ...stations.map((s) => ({ startM: s.distanceM - 137.5, endM: s.distanceM + 20.5 })),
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
