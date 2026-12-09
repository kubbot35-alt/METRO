import { getTramRouteCatalog } from './line17Catalog';
import { LINE_9_SECTION_INSULATORS, LINE_9_TOTAL_DISTANCE_M } from './line9Catalog';
import type { ITramSplineSample, TrackSurfaceType, TramLineId } from './tramRouteTypes';

function clampDistance(s: number, maxM = LINE_9_TOTAL_DISTANCE_M): number {
  if (!Number.isFinite(s)) return 0;
  return Math.max(0, Math.min(maxM, s));
}

function smoothStep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(0.0001, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function evaluateElevationY(s: number, lineId: TramLineId = '9'): number {
  if (lineId === '17') {
    const mokotowGrade = smoothStep(1150, 1780, s) * 2.6;
    const underpassDip = Math.sin(Math.max(0, Math.min(1, (s - 2200) / 360)) * Math.PI) * -0.9;
    return Number((mokotowGrade + underpassDip).toFixed(3));
  }
  const rampUp = smoothStep(1420, 1740, s);
  const rampDown = 1 - smoothStep(2060, 2320, s);
  const bridgeCrown = Math.sin(Math.max(0, Math.min(1, (s - 1720) / 380)) * Math.PI) * 1.4;
  return rampUp * rampDown * 10.5 + bridgeCrown;
}

export function evaluateLateralOffsetX(s: number, lineId: TramLineId = '9'): number {
  if (lineId === '17') {
    let x = 0;
    if (s < 85) {
      // R-3 Mokotów depot turnout S-curve into main corridor
      x -= (1 - smoothStep(20, 85, s)) * 7.2;
    }
    // Turn from Woronicza into Wołoska (s = 340..460)
    x += smoothStep(340, 460, s) * 18;
    // Gentle bend by Pole Mokotowskie into Al. Niepodległości
    x -= smoothStep(1480, 1720, s) * 14;
    x += Math.sin(s / 410) * 9;
    if (s > 2910) {
      const loopT = (s - 2910) / 190;
      x += Math.sin(loopT * Math.PI) * 18;
    }
    return x;
  }
  let x = 0;
  if (s < 140) {
    const loopPhase = (1 - s / 140) * Math.PI * 0.85;
    x -= Math.sin(loopPhase) * 24;
  }
  x += Math.sin(s / 380) * 14;
  if (s > 1400 && s < 2380) {
    const bridgeT = smoothStep(1400, 1650, s) * (1 - smoothStep(2150, 2380, s));
    x = x * (1 - bridgeT) + 6 * bridgeT;
  }
  if (s > 3015) {
    const loopT = (s - 3015) / (LINE_9_TOTAL_DISTANCE_M - 3015);
    x += Math.sin(loopT * Math.PI * 1.15) * 28;
  }
  return x;
}

export function resolveTrackSurfaceType(s: number, lineId: TramLineId = '9'): TrackSurfaceType {
  if (lineId === '17') {
    if (s < 78) return 'depot_r3_yard';
    if (s < 130 || s > 2910) return 'loop_turnout';
    const nearJunction17 =
      (s >= 340 && s <= 430) ||
      (s >= 720 && s <= 810) ||
      (s >= 1560 && s <= 1650) ||
      (s >= 2450 && s <= 2550);
    return nearJunction17 ? 'grooved_asphalt' : 'ballast_green';
  }
  if (s < 145 || s > 3005) return 'loop_turnout';
  if (s >= 1640 && s <= 2180) return 'bridge_viaduct';
  const nearJunction =
    (s >= 360 && s <= 450) ||
    (s >= 1070 && s <= 1190) ||
    (s >= 1435 && s <= 1545) ||
    (s >= 2250 && s <= 2365);
  return nearJunction ? 'grooved_asphalt' : 'ballast_green';
}

export function resolveSpeedLimitKmh(s: number, surface: TrackSurfaceType): number {
  if (surface === 'depot_r3_yard') return 15;
  if (surface === 'loop_turnout') return 20;
  if (surface === 'grooved_asphalt') return 35;
  if (surface === 'bridge_viaduct') return 60;
  if (s > 2400 && s < 2960) return 65;
  return 55;
}

export function resolveWireHeightM(s: number): number {
  const base = 5.35;
  const sag = Math.sin(((s % 36) / 36) * Math.PI) * -0.06;
  const bridgeLowering = s >= 1650 && s <= 2160 ? -0.14 : 0;
  return Number((base + sag + bridgeLowering).toFixed(3));
}

export function isInsideSectionInsulator(s: number, lineId: TramLineId = '9'): boolean {
  const zones = lineId === '17' ? getTramRouteCatalog('17').insulators : LINE_9_SECTION_INSULATORS;
  return zones.some((zone) => s >= zone.startM && s <= zone.endM);
}

export function sampleTramRouteSpline(rawS: number, lineId: TramLineId = '9'): ITramSplineSample {
  const maxM = getTramRouteCatalog(lineId).totalDistanceM;
  const s = clampDistance(rawS, maxM);
  const ds = 1.5;
  const sPrev = clampDistance(s - ds, maxM);
  const sNext = clampDistance(s + ds, maxM);
  const span = Math.max(0.5, sNext - sPrev);

  const x = evaluateLateralOffsetX(s, lineId);
  const y = evaluateElevationY(s, lineId);
  const z = -s;

  const dx = evaluateLateralOffsetX(sNext, lineId) - evaluateLateralOffsetX(sPrev, lineId);
  const dy = evaluateElevationY(sNext, lineId) - evaluateElevationY(sPrev, lineId);
  const dz = -sNext - -sPrev;

  const yawRad = Math.atan2(-dx, -dz);
  const horizLen = Math.hypot(dx, dz);
  const pitchRad = Math.atan2(dy, Math.max(0.01, horizLen));

  const xPrev = evaluateLateralOffsetX(sPrev, lineId);
  const xNext = evaluateLateralOffsetX(sNext, lineId);
  const d2x = (xNext - 2 * x + xPrev) / ((span * 0.5) * (span * 0.5));
  const curvature = Number(Math.abs(d2x).toFixed(5));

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
