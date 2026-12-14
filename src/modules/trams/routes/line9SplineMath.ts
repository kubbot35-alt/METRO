import { getTramRouteCatalog } from './line17Catalog';
import { LINE_9_SECTION_INSULATORS, LINE_9_TOTAL_DISTANCE_M } from './line9Catalog';
import type { ITramSplineSample, TrackSurfaceType, TramLineId } from './tramRouteTypes';

export const R3_DEPOT_LATERAL_OFFSET_X_M = -24.0;
export const R3_DEPOT_MERGE_START_S_M = 108;
export const R3_DEPOT_MERGE_END_S_M = 208;

function clampDistance(s: number, maxM = LINE_9_TOTAL_DISTANCE_M): number {
  if (!Number.isFinite(s)) return 0;
  return Math.max(0, Math.min(maxM, s));
}

function smootherStep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(0.0001, edge1 - edge0)));
  return t * t * t * (t * (t * 6 - 15) + 10);
}

/** C2-continuous bell curve (zero value, 1st, and 2nd derivatives at edge0 and edge1). */
function smoothArch(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(0.0001, edge1 - edge0)));
  const s = Math.sin(t * Math.PI);
  return s * s * s;
}

export function evaluateElevationY(s: number, lineId: TramLineId = '9'): number {
  if (lineId === '17') {
    const mokotowGrade = smootherStep(1260, 1920, s) * 2.6;
    const underpassDip = smoothArch(2380, 2760, s) * -0.9;
    return mokotowGrade + underpassDip;
  }
  const rampUp = smootherStep(1680, 2020, s);
  const rampDown = 1 - smootherStep(2340, 2640, s);
  const bridgeCrown = smoothArch(2000, 2380, s) * 1.4;
  return rampUp * rampDown * 10.5 + bridgeCrown;
}

export function evaluateLateralOffsetX(s: number, lineId: TramLineId = '9'): number {
  if (lineId === '17') {
    // R-3 Mokotów hall (s = 12..62) + yard (62..108) stay dead-straight at x = -24m OFF ul. Woronicza.
    // Smooth 100m C2 curved merge turnout joins ul. Woronicza mainline (x = 0) across s = 108..208m!
    let x = (1 - smootherStep(R3_DEPOT_MERGE_START_S_M, R3_DEPOT_MERGE_END_S_M, s)) * R3_DEPOT_LATERAL_OFFSET_X_M;
    // Gentle turn from ul. Woronicza into ul. Wołoska
    x += smootherStep(440, 620, s) * 18;
    // Smooth curve past Pole Mokotowskie into Al. Niepodległości
    x -= smootherStep(1620, 1900, s) * 14;
    // Gentle corridor sweep blended cleanly out before Woronicza merge (s <= 212m)
    x += Math.sin(s / 430) * 9 * smootherStep(212, 310, s);
    // C2 smooth terminal loop approach at PKP Służewiec
    x += smoothArch(3550, 3820, s) * 16;
    return x;
  }
  // C2 smooth Ochota Pl. Narutowicza loop exit into Al. Jerozolimskie
  let x = -(1 - smootherStep(0, 165, s)) * 18;
  x += Math.sin(s / 410) * 14;
  // Smooth viaduct alignment over Most Poniatowskiego
  const bridgeT = smootherStep(1660, 1940, s) * (1 - smootherStep(2420, 2680, s));
  x = x * (1 - bridgeT) + 6 * bridgeT;
  // C2 smooth terminal loop curve at Rondo Wiatraczna
  x += smoothArch(3440, LINE_9_TOTAL_DISTANCE_M, s) * 22;
  return x;
}

/**
 * Returns local world arc-length per unit `s` (`sqrt((dx/ds)^2 + (dy/ds)^2 + 1)`) so tram
 * speed and articulated bogie spacing stay physically constant through curves and ramps.
 */
export function evaluateSplineArcScale(rawS: number, lineId: TramLineId = '9'): number {
  const maxM = getTramRouteCatalog(lineId).totalDistanceM;
  const s = clampDistance(rawS, maxM);
  const ds = 1.0;
  const sPrev = clampDistance(s - ds, maxM);
  const sNext = clampDistance(s + ds, maxM);
  const span = Math.max(0.25, sNext - sPrev);
  const dx = (evaluateLateralOffsetX(sNext, lineId) - evaluateLateralOffsetX(sPrev, lineId)) / span;
  const dy = (evaluateElevationY(sNext, lineId) - evaluateElevationY(sPrev, lineId)) / span;
  return Math.hypot(dx, dy, 1);
}

/**
 * Signed horizontal curvature (rad/m) used to compute smooth subtle curve cant / superelevation.
 */
export function evaluateSignedCurvature(rawS: number, lineId: TramLineId = '9'): number {
  const maxM = getTramRouteCatalog(lineId).totalDistanceM;
  const s = clampDistance(rawS, maxM);
  const ds = 1.25;
  if (s <= ds || s >= maxM - ds) return 0;
  const xPrev = evaluateLateralOffsetX(s - ds, lineId);
  const xCur = evaluateLateralOffsetX(s, lineId);
  const xNext = evaluateLateralOffsetX(s + ds, lineId);
  const dx = (xNext - xPrev) / (2 * ds);
  const d2x = (xNext - 2 * xCur + xPrev) / (ds * ds);
  const denom = Math.pow(Math.hypot(dx, 1), 3);
  return Number((d2x / Math.max(1, denom)).toFixed(5));
}

export function resolveTrackSurfaceType(s: number, lineId: TramLineId = '9'): TrackSurfaceType {
  if (lineId === '17') {
    if (s < 110) return 'depot_r3_yard';
    if (s < 212 || s > 3530) return 'loop_turnout';
    const nearJunction17 =
      (s >= 270 && s <= 360) ||
      (s >= 1150 && s <= 1255) ||
      (s >= 1625 && s <= 1720) ||
      (s >= 2595 && s <= 2695);
    return nearJunction17 ? 'grooved_asphalt' : 'ballast_green';
  }
  if (s < 145 || s > 3430) return 'loop_turnout';
  if (s >= 1930 && s <= 2470) return 'bridge_viaduct';
  const nearJunction =
    (s >= 415 && s <= 510) ||
    (s >= 1255 && s <= 1355) ||
    (s >= 1675 && s <= 1775) ||
    (s >= 2575 && s <= 2675);
  return nearJunction ? 'grooved_asphalt' : 'ballast_green';
}

export function resolveSpeedLimitKmh(s: number, surface: TrackSurfaceType): number {
  if (surface === 'depot_r3_yard') return 15;
  if (surface === 'loop_turnout') return 20;
  if (surface === 'grooved_asphalt') return 35;
  if (surface === 'bridge_viaduct') return 60;
  if (s > 2680 && s < 3380) return 65;
  return 55;
}

export function resolveWireHeightM(s: number): number {
  const base = 5.35;
  const sag = Math.sin(((s % 36) / 36) * Math.PI) * -0.05;
  const bridgeLowering = s >= 1940 && s <= 2460 ? -0.12 : 0;
  return Number((base + sag + bridgeLowering).toFixed(3));
}

export function isInsideSectionInsulator(s: number, lineId: TramLineId = '9'): boolean {
  const zones = lineId === '17' ? getTramRouteCatalog('17').insulators : LINE_9_SECTION_INSULATORS;
  return zones.some((zone) => s >= zone.startM && s <= zone.endM);
}

export function sampleTramRouteSpline(rawS: number, lineId: TramLineId = '9'): ITramSplineSample {
  const maxM = getTramRouteCatalog(lineId).totalDistanceM;
  const s = clampDistance(rawS, maxM);
  const ds = 1.25;
  const sPrev = clampDistance(s - ds, maxM);
  const sNext = clampDistance(s + ds, maxM);

  const x = evaluateLateralOffsetX(s, lineId);
  const y = evaluateElevationY(s, lineId);
  const z = -s;

  const xPrev = evaluateLateralOffsetX(sPrev, lineId);
  const xNext = evaluateLateralOffsetX(sNext, lineId);
  const dx = xNext - xPrev;
  const dy = evaluateElevationY(sNext, lineId) - evaluateElevationY(sPrev, lineId);
  const dz = -sNext - -sPrev;

  const yawRad = Math.atan2(-dx, -dz);
  const horizLen = Math.hypot(dx, dz);
  const pitchRad = Math.atan2(dy, Math.max(0.01, horizLen));
  const curvature = Math.abs(evaluateSignedCurvature(s, lineId));

  const surfaceType = resolveTrackSurfaceType(s, lineId);
  const wireHeightM = resolveWireHeightM(s);
  const speedLimitKmh = resolveSpeedLimitKmh(s, surfaceType);

  return {
    s,
    x,
    y,
    z,
    yawRad,
    pitchRad,
    curvature,
    surfaceType,
    wireHeightM,
    speedLimitKmh,
  };
}

export function sampleLine9Spline(rawS: number): ITramSplineSample {
  return sampleTramRouteSpline(rawS, '9');
}
