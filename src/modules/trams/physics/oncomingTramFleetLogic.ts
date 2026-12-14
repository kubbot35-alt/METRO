import { getTramStreetCorridorBounds } from '../scene/tramZoneIsolationSpec';
import type { TramLineId, TramVehicleId } from '../routes/tramRouteTypes';
import { sampleTramTrackPose, TRAM_LEFT_TRACK_OFFSET_M } from '../routes/tramTrackOffsetMath';

export interface IOncomingTramUnit {
  readonly id: string;
  readonly vehicleId: TramVehicleId;
  readonly routeNumber: string;
  readonly destinationPl: string;
  readonly sM: number;
  readonly speedKmh: number;
  readonly lateralOffsetM: number;
}

export interface IOncomingTramSectionPose {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yawRad: number;
  readonly pitchRad: number;
}

export interface IOncomingTramFleetScheduler {
  createInitialFleet(lineId: TramLineId): readonly IOncomingTramUnit[];
  stepFleet(
    fleet: readonly IOncomingTramUnit[],
    lineId: TramLineId,
    dtSec: number,
  ): readonly IOncomingTramUnit[];
}

interface IFleetTemplate {
  readonly vehicleId: TramVehicleId;
  readonly route9: string;
  readonly dest9: string;
  readonly route17: string;
  readonly dest17: string;
  readonly cruiseKmh: number;
}

const MIXED_WTP_FLEET_TEMPLATES: readonly IFleetTemplate[] = [
  {
    vehicleId: 'pesa_120na_swing',
    route9: '9',
    dest9: 'P+R AL. KRAKOWSKA',
    route17: '17',
    dest17: 'WINNICA',
    cruiseKmh: 38,
  },
  {
    vehicleId: 'konstal_105na',
    route9: '7',
    dest9: 'P+R AL. KRAKOWSKA',
    route17: '31',
    dest17: 'METRO WIERZBNO',
    cruiseKmh: 34,
  },
  {
    vehicleId: 'hyundai_140n_warsolino',
    route9: '24',
    dest9: 'NOWE BEMOWO',
    route17: '33',
    dest17: 'METRO MŁOCINY',
    cruiseKmh: 40,
  },
  {
    vehicleId: 'pesa_120na_swing',
    route9: '9',
    dest9: 'OKĘCIE',
    route17: '17',
    dest17: 'METRO MŁOCINY',
    cruiseKmh: 37,
  },
  {
    vehicleId: 'hyundai_140n_warsolino',
    route9: '25',
    dest9: 'BANACHA',
    route17: '17',
    dest17: 'TARCHOMIN KOŚCIELNY',
    cruiseKmh: 39,
  },
  {
    vehicleId: 'konstal_105na',
    route9: '9',
    dest9: 'PL. NARUTOWICZA',
    route17: '41',
    dest17: 'ŻERAŃ WSCHODNI',
    cruiseKmh: 35,
  },
];

const CORRIDOR_SAFETY_MARGIN_M = 24;
const MIN_ONCOMING_HEADWAY_M = 460;

function resolveActiveCorridorSpan(lineId: TramLineId): { readonly minS: number; readonly maxS: number } {
  const bounds = getTramStreetCorridorBounds(lineId);
  const minS = bounds.streetStartM + CORRIDOR_SAFETY_MARGIN_M;
  const maxS = bounds.streetEndM - CORRIDOR_SAFETY_MARGIN_M;
  return { minS, maxS: Math.max(minS + 400, maxS) };
}

/**
 * Creates a deterministic, evenly-spaced mixed WTP fleet (Swing, 105Na, Warsolino)
 * running along the left-hand oncoming track (-1.60m), strictly outside R-3 depot and loops.
 */
export function createInitialOncomingTramFleet(lineId: TramLineId): readonly IOncomingTramUnit[] {
  const { minS, maxS } = resolveActiveCorridorSpan(lineId);
  const count = MIXED_WTP_FLEET_TEMPLATES.length;
  const span = maxS - minS;
  const step = Math.max(MIN_ONCOMING_HEADWAY_M, span / count);

  return MIXED_WTP_FLEET_TEMPLATES.map((tpl, idx) => {
    const startS = Math.min(maxS - 10, minS + 140 + idx * step);
    const wrappedS = startS > maxS ? minS + ((startS - minS) % span) : startS;
    return {
      id: `ai-tram-${lineId}-${idx + 1}`,
      vehicleId: tpl.vehicleId,
      routeNumber: lineId === '17' ? tpl.route17 : tpl.route9,
      destinationPl: lineId === '17' ? tpl.dest17 : tpl.dest9,
      sM: Number(wrappedS.toFixed(2)),
      speedKmh: tpl.cruiseKmh,
      lateralOffsetM: TRAM_LEFT_TRACK_OFFSET_M,
    };
  });
}

/**
 * Advances oncoming AI trams southward (decreasing sM) along the left-hand track (-1.60m),
 * wrapping seamlessly from the corridor start back to the far street boundary so they never
 * enter Zajezdnia R-3 Mokotów or terminal loops.
 */
export function stepOncomingTramFleet(
  fleet: readonly IOncomingTramUnit[],
  lineId: TramLineId,
  dtSec: number,
): readonly IOncomingTramUnit[] {
  const safeDt = Math.max(0, Math.min(0.1, Number.isFinite(dtSec) ? dtSec : 0));
  if (safeDt <= 0 || fleet.length === 0) return fleet;
  const { minS, maxS } = resolveActiveCorridorSpan(lineId);
  const span = maxS - minS;

  return fleet.map((unit) => {
    const travelM = (unit.speedKmh / 3.6) * safeDt;
    let nextS = unit.sM - travelM;
    while (nextS < minS) {
      nextS += span;
    }
    if (nextS > maxS) {
      nextS = minS + ((nextS - minS) % span);
    }
    return {
      ...unit,
      sM: Number(nextS.toFixed(2)),
      lateralOffsetM: TRAM_LEFT_TRACK_OFFSET_M,
    };
  });
}

function getOncomingSectionOffsetsM(vehicleId: TramVehicleId): readonly number[] {
  if (vehicleId === 'konstal_105na') return [0, 14.1];
  if (vehicleId === 'hyundai_140n_warsolino') return [0, 6.5, 13.0, 19.5, 26.0];
  return [0, 6.0, 11.6, 17.2, 23.2];
}

/**
 * Samples world-space articulated section poses for an oncoming tram facing reverse (-sM)
 * strictly along the left-hand track centerline (-1.60m).
 */
export function sampleOncomingTramSectionPoses(
  unit: IOncomingTramUnit,
  lineId: TramLineId,
): readonly IOncomingTramSectionPose[] {
  const offsets = getOncomingSectionOffsetsM(unit.vehicleId);
  return offsets.map((backOffsetM) => {
    const sampleS = unit.sM + backOffsetM;
    const pose = sampleTramTrackPose(sampleS, lineId, 'oncoming');
    return {
      x: pose.x,
      y: pose.y,
      z: pose.z,
      yawRad: pose.yawRad + Math.PI,
      pitchRad: -pose.pitchRad,
    };
  });
}

export class WarsawOncomingTramFleetScheduler implements IOncomingTramFleetScheduler {
  public createInitialFleet(lineId: TramLineId): readonly IOncomingTramUnit[] {
    return createInitialOncomingTramFleet(lineId);
  }

  public stepFleet(
    fleet: readonly IOncomingTramUnit[],
    lineId: TramLineId,
    dtSec: number,
  ): readonly IOncomingTramUnit[] {
    return stepOncomingTramFleet(fleet, lineId, dtSec);
  }
}
