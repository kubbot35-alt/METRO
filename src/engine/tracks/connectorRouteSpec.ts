import type { IStationSpec, MetroLineId } from '../types/stationTypes';

export const M1_M2_CONNECTOR_LINE_ID = 'M1_M2';
export const M2_M3_CONNECTOR_LINE_ID = 'M2_M3';
export const CONNECTOR_SPEED_LIMIT_KMH = 20;
export const CONNECTOR_CURVATURE_RAD_PER_M = 0.0064;
export const CONNECTOR_PEAK_GRADE = 0.036;
export const CONNECTOR_CLEAR_BONUS_PTS = 250;
export const CONNECTOR_CLEAR_XP_BONUS = 180;

export interface IConnectorZoneSpan {
  readonly startM: number;
  readonly endM: number;
  readonly entryIndex: number;
  readonly exitIndex: number;
  readonly radioTriggerM: number;
}

export function resolveConnectorZoneSpan(
  lineId: MetroLineId,
  stations: readonly IStationSpec[],
): IConnectorZoneSpan | null {
  if (
    (lineId !== M1_M2_CONNECTOR_LINE_ID && lineId !== M2_M3_CONNECTOR_LINE_ID && lineId !== 'M3') ||
    stations.length < 2
  ) {
    return null;
  }
  for (let i = 0; i < stations.length - 1; i += 1) {
    const a = stations[i].name;
    const b = stations[i + 1].name;
    const isM1M2 =
      lineId === M1_M2_CONNECTOR_LINE_ID &&
      ((a === 'Świętokrzyska' && b === 'Rondo ONZ') || (a === 'Rondo ONZ' && b === 'Świętokrzyska'));
    const isM2M3 =
      (lineId === M2_M3_CONNECTOR_LINE_ID || lineId === 'M3') &&
      ((a === 'Stadion Narodowy' && b === 'Dworzec Wschodni') ||
        (a === 'Dworzec Wschodni' && b === 'Stadion Narodowy'));
    if (isM1M2 || (lineId === M2_M3_CONNECTOR_LINE_ID && isM2M3)) {
      const startM = stations[i].distanceM + 55;
      const endM = Math.max(startM + 180, stations[i + 1].distanceM - 85);
      return {
        startM,
        endM,
        entryIndex: i,
        exitIndex: i + 1,
        radioTriggerM: Math.max(40, stations[i].distanceM - 135),
      };
    }
  }
  return null;
}

export function isInsideConnectorTunnel(
  lineId: MetroLineId,
  stations: readonly IStationSpec[],
  positionM: number,
): boolean {
  const span = resolveConnectorZoneSpan(lineId, stations);
  return span !== null && positionM >= span.startM && positionM <= span.endM;
}

function pulse01(u: number): number {
  if (u <= 0 || u >= 1) return 0;
  const s = Math.sin(Math.PI * u);
  return s * s;
}

export function evaluateConnectorTurnoutSway(
  lineId: MetroLineId,
  stations: readonly IStationSpec[],
  positionM: number,
): number {
  const span = resolveConnectorZoneSpan(lineId, stations);
  if (!span) return 0;
  if (positionM >= span.startM - 20 && positionM <= span.startM + 28) {
    const u = (positionM - (span.startM - 20)) / 48;
    return 1.25 * Math.sin(u * Math.PI * 3) * pulse01(u);
  }
  if (positionM >= span.endM - 28 && positionM <= span.endM + 20) {
    const u = (positionM - (span.endM - 28)) / 48;
    return -1.25 * Math.sin(u * Math.PI * 3) * pulse01(u);
  }
  return 0;
}
