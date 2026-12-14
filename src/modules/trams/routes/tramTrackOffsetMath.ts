import { getTramRouteCatalog } from './line17Catalog';
import {
  R3_DEPOT_MERGE_END_S_M,
  R3_DEPOT_MERGE_START_S_M,
  sampleTramRouteSpline,
} from './line9SplineMath';
import type { ITramSplineSample, TramLineId } from './tramRouteTypes';

export type TramTrackSide = 'player' | 'oncoming';

export const TRAM_RIGHT_TRACK_OFFSET_M = 1.6;
export const TRAM_LEFT_TRACK_OFFSET_M = -1.6;
export const TRAM_TRACK_CENTERS_SPACING_M = 3.2;
export const TRAM_HALF_GAUGE_M = 0.7175;
export const TRAM_BODY_HALF_WIDTH_M = 1.2;
export const TRAM_RIGHT_PLATFORM_EDGE_X_M = 2.94;
export const TRAM_RIGHT_PLATFORM_CENTER_X_M = 4.14;
export const TRAM_RIGHT_SB_SIGNAL_X_M = 3.35;
export const TRAM_RIGHT_TURNOUT_BOX_X_M = 3.1;

export interface ITramTrackOffsetResolver {
  evaluatePlayerOffsetM(s: number, lineId: TramLineId): number;
  evaluateOncomingOffsetM(s: number, lineId: TramLineId): number;
  sampleTrackPose(s: number, lineId: TramLineId, track: TramTrackSide): ITramSplineSample;
}

function smootherStep01(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(0.0001, edge1 - edge0)));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

/**
 * Returns the lateral X offset (m) of the player's right-hand track centerline from the corridor axis.
 * - Line 17 inside Zajezdnia R-3 Mokotów (s <= 108m) stays dead-center on Bay 2 (0.0m), then smoothly
 *   transitions via a C2 curve across the Woronicza merge (s = 108..208m) onto the right-hand track (+1.60m).
 * - Line 9 runs on the right-hand track (+1.60m) across the entire corridor.
 */
export function evaluatePlayerTrackLateralOffsetM(s: number, lineId: TramLineId = '9'): number {
  if (lineId === '17') {
    const blend = smootherStep01(R3_DEPOT_MERGE_START_S_M, R3_DEPOT_MERGE_END_S_M, s);
    return Number((blend * TRAM_RIGHT_TRACK_OFFSET_M).toFixed(4));
  }
  return TRAM_RIGHT_TRACK_OFFSET_M;
}

/**
 * Returns the lateral X offset (m) of the oncoming left-hand track centerline (-1.60m).
 */
export function evaluateOncomingTrackLateralOffsetM(_s: number, _lineId: TramLineId = '9'): number {
  return TRAM_LEFT_TRACK_OFFSET_M;
}

export function evaluateTrackLateralOffsetM(
  s: number,
  lineId: TramLineId,
  track: TramTrackSide,
): number {
  return track === 'player'
    ? evaluatePlayerTrackLateralOffsetM(s, lineId)
    : evaluateOncomingTrackLateralOffsetM(s, lineId);
}

function offsetCorridorPoint(
  base: ITramSplineSample,
  lateralM: number,
): { readonly x: number; readonly y: number; readonly z: number } {
  const cosY = Math.cos(base.yawRad);
  const sinY = Math.sin(base.yawRad);
  return {
    x: base.x + cosY * lateralM,
    y: base.y,
    z: base.z - sinY * lateralM,
  };
}

/**
 * Samples the exact world-space pose along either the player's right-hand track (+1.60m,
 * transitioning smoothly out of R-3 Mokotów Bay 2) or the oncoming left-hand track (-1.60m),
 * recomputing tangent yaw/pitch on the offset curve so articulated bogies track rail heads cleanly.
 */
export function sampleTramTrackPose(
  rawS: number,
  lineId: TramLineId = '9',
  track: TramTrackSide = 'player',
): ITramSplineSample {
  const maxM = getTramRouteCatalog(lineId).totalDistanceM;
  const s = Math.max(0, Math.min(maxM, Number.isFinite(rawS) ? rawS : 0));
  const ds = 1.25;
  const sPrev = Math.max(0, s - ds);
  const sNext = Math.min(maxM, s + ds);

  const base = sampleTramRouteSpline(s, lineId);
  const cur = offsetCorridorPoint(base, evaluateTrackLateralOffsetM(s, lineId, track));
  const prev = offsetCorridorPoint(
    sampleTramRouteSpline(sPrev, lineId),
    evaluateTrackLateralOffsetM(sPrev, lineId, track),
  );
  const next = offsetCorridorPoint(
    sampleTramRouteSpline(sNext, lineId),
    evaluateTrackLateralOffsetM(sNext, lineId, track),
  );

  const dx = next.x - prev.x;
  const dy = next.y - prev.y;
  const dz = next.z - prev.z;
  const horiz = Math.hypot(dx, dz);

  return {
    ...base,
    x: cur.x,
    y: cur.y,
    z: cur.z,
    yawRad: horiz > 0.01 ? Math.atan2(-dx, -dz) : base.yawRad,
    pitchRad: horiz > 0.01 ? Math.atan2(dy, horiz) : base.pitchRad,
  };
}

/**
 * Returns lateral positions (m from corridor axis) of the left and right rail heads for a track.
 */
export function computeRailHeadOffsetsM(
  s: number,
  lineId: TramLineId,
  track: TramTrackSide,
): readonly [number, number] {
  const center = evaluateTrackLateralOffsetM(s, lineId, track);
  return [
    Number((center - TRAM_HALF_GAUGE_M).toFixed(4)),
    Number((center + TRAM_HALF_GAUGE_M).toFixed(4)),
  ];
}

/**
 * Computes the body-to-body lateral clearance (m) between two 2.40m-wide Warsaw trams passing
 * on the right-hand player track and left-hand oncoming track.
 */
export function computePassingLateralClearanceM(
  playerOffsetM = TRAM_RIGHT_TRACK_OFFSET_M,
  oncomingOffsetM = TRAM_LEFT_TRACK_OFFSET_M,
): number {
  const centerGap = Math.abs(playerOffsetM - oncomingOffsetM);
  return Number((centerGap - TRAM_BODY_HALF_WIDTH_M * 2).toFixed(3));
}

export class WarsawTramTrackOffsetResolver implements ITramTrackOffsetResolver {
  public evaluatePlayerOffsetM(s: number, lineId: TramLineId): number {
    return evaluatePlayerTrackLateralOffsetM(s, lineId);
  }

  public evaluateOncomingOffsetM(s: number, lineId: TramLineId): number {
    return evaluateOncomingTrackLateralOffsetM(s, lineId);
  }

  public sampleTrackPose(s: number, lineId: TramLineId, track: TramTrackSide): ITramSplineSample {
    return sampleTramTrackPose(s, lineId, track);
  }
}
