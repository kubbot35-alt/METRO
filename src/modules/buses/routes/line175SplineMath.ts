import {
  LINE_175_CHARGER_ZONES,
  LINE_175_STOPS,
  LINE_175_TOTAL_DISTANCE_M,
} from './line175Catalog';
import {
  getBusRouteCatalog,
  R1_WORONICZA_DIESEL_STATION,
} from './line179Catalog';
import type {
  BusLineId,
  BusRoadSurfaceType,
  IBusRoadSplineSample,
  IBusSplineProjection,
  IDieselRefuelStationZone,
  IPantographChargerZone,
} from './busRouteTypes';

function clampS(s: number, lineId: BusLineId = '175'): number {
  if (!Number.isFinite(s)) return 0;
  const maxS = getBusRouteCatalog(lineId).totalDistanceM;
  return Math.max(0, Math.min(maxS, s));
}

function smoothStep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(0.0001, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export function evaluateLine175LateralX(s: number, lineId: BusLineId = '175'): number {
  if (lineId === 'N37') {
    // Os. Kabaty -> Al. KEN -> Puławska gentle sweep -> Marszałkowska -> Dw. Centralny straight gathering plaza
    const pulawskaCurve = smoothStep(1200, 1750, s) * -22;
    const marszalkowskaAlign = smoothStep(2450, 2950, s) * 18;
    const zlotStraight = 1 - smoothStep(3220, 3360, s);
    return pulawskaCurve + marszalkowskaAlign + Math.sin(s / 430) * 9.5 * zlotStraight;
  }
  if (lineId === '179') {
    // R-1 Woronicza depot exit curve onto Ursynów corridor
    const depotMerge = smoothStep(18, 95, s) * 14;
    // Ursynów roundabout 1 deflection (s = 1340..1460)
    const r1T = (s - 1400) / 60;
    const round1 = Math.abs(r1T) < 1 ? Math.pow(Math.cos(r1T * Math.PI * 0.5), 2) * 16.5 : 0;
    // Ursynów roundabout 2 deflection (s = 2240..2360)
    const r2T = (s - 2300) / 60;
    const round2 = Math.abs(r2T) < 1 ? -Math.pow(Math.cos(r2T * Math.PI * 0.5), 2) * 17.5 : 0;
    // Gentle KEN avenue S-waves
    return depotMerge + round1 + round2 + Math.sin(s / 380) * 11;
  }

  let x = Math.sin(s / 440) * 10;
  const zawiszyTurn = smoothStep(1480, 1720, s);
  x += zawiszyTurn * 24;
  const royalTurn = smoothStep(2280, 2560, s);
  x -= royalTurn * 46;
  if (s > 2560) {
    x += Math.sin((s - 2560) / 310) * 12;
  }
  return x;
}

export function evaluateLine175ElevationY(s: number, lineId: BusLineId = '175'): number {
  if (lineId === 'N37') {
    return Number(Math.max(0, Math.sin(s / 640) * 0.5).toFixed(3));
  }
  if (lineId === '179') {
    const metroOverpass = Math.sin(s / 520) * 0.65;
    return Number(Math.max(0, metroOverpass).toFixed(3));
  }
  const airportRamp = (1 - smoothStep(0, 240, s)) * 1.6;
  const royalEscarpment = smoothStep(2350, 2950, s) * 2.4;
  return Number((airportRamp + royalEscarpment).toFixed(3));
}

export function resolveBusSurfaceType(s: number, lineId: BusLineId = '175'): BusRoadSurfaceType {
  if (lineId === 'N37') {
    if (s < 70) return 'depot_r1_apron';
    if (s < 160 || s > 3320) return 'terminus_loop';
    if (s > 1400 && s < 2850) return 'buspas_arterial';
    return 'downtown_asphalt';
  }
  if (lineId === '179') {
    if (s < 75) return 'depot_r1_apron';
    if (s < 160 || s > 3260) return 'terminus_loop';
    if ((s >= 1340 && s <= 1460) || (s >= 2240 && s <= 2360)) return 'ursynow_roundabout';
    return 'downtown_asphalt';
  }
  if (s < 70) return 'depot_r1_apron';
  if (s < 210) return 'airport_terminal';
  if (s < 1540) return 'buspas_arterial';
  if (s < 2410) return 'downtown_asphalt';
  if (s < 3370) return 'royal_route_cobble';
  return 'terminus_loop';
}

export function resolveBusRoadProfile(
  s: number,
  surface: BusRoadSurfaceType,
  lineId: BusLineId = '175',
): {
  readonly roadWidthM: number;
  readonly hasBuspas: boolean;
  readonly buspasLaneOffsetM: number;
  readonly curbRightOffsetM: number;
  readonly speedLimitKmh: number;
} {
  const stops = getBusRouteCatalog(lineId).stops;
  let bayExtra = 0;
  for (const stop of stops) {
    const dist = Math.abs(s - stop.distanceM);
    if (dist < 24) {
      bayExtra = Math.max(bayExtra, (1 - dist / 24) * 1.15);
    }
  }
  if (surface === 'depot_r1_apron') {
    return {
      roadWidthM: 12.5,
      hasBuspas: false,
      buspasLaneOffsetM: 2.2,
      curbRightOffsetM: 3.2,
      speedLimitKmh: 15,
    };
  }
  if (surface === 'ursynow_roundabout') {
    return {
      roadWidthM: 10.5,
      hasBuspas: false,
      buspasLaneOffsetM: 2.2,
      curbRightOffsetM: 2.95,
      speedLimitKmh: 25,
    };
  }
  if (surface === 'royal_route_cobble') {
    return {
      roadWidthM: 8.6,
      hasBuspas: false,
      buspasLaneOffsetM: 2.1,
      curbRightOffsetM: Number((2.65 + bayExtra * 0.4).toFixed(2)),
      speedLimitKmh: 30,
    };
  }
  if (surface === 'airport_terminal' || surface === 'terminus_loop') {
    return {
      roadWidthM: 11.5,
      hasBuspas: true,
      buspasLaneOffsetM: 2.4,
      curbRightOffsetM: Number((3.15 + bayExtra * 0.5).toFixed(2)),
      speedLimitKmh: 30,
    };
  }
  return {
    roadWidthM: 13.8,
    hasBuspas: lineId === '175',
    buspasLaneOffsetM: 2.45,
    curbRightOffsetM: Number((3.25 + bayExtra).toFixed(2)),
    speedLimitKmh: surface === 'buspas_arterial' ? 60 : 50,
  };
}

export function sampleBusRouteSpline(rawS: number, lineId: BusLineId = '175'): IBusRoadSplineSample {
  const s = clampS(rawS, lineId);
  const ds = 1.5;
  const sPrev = clampS(s - ds, lineId);
  const sNext = clampS(s + ds, lineId);
  const span = Math.max(0.5, sNext - sPrev);

  const x = evaluateLine175LateralX(s, lineId);
  const y = evaluateLine175ElevationY(s, lineId);
  const z = -s;

  const dx = evaluateLine175LateralX(sNext, lineId) - evaluateLine175LateralX(sPrev, lineId);
  const dy = evaluateLine175ElevationY(sNext, lineId) - evaluateLine175ElevationY(sPrev, lineId);
  const dz = -sNext - -sPrev;

  const yawRad = Math.atan2(-dx, -dz);
  const horizLen = Math.hypot(dx, dz);
  const pitchRad = Math.atan2(dy, Math.max(0.01, horizLen));

  const xPrev = evaluateLine175LateralX(sPrev, lineId);
  const xNext = evaluateLine175LateralX(sNext, lineId);
  const d2x = (xNext - 2 * x + xPrev) / ((span * 0.5) * (span * 0.5));
  const curvature = Number(Math.abs(d2x).toFixed(5));

  const surfaceType = resolveBusSurfaceType(s, lineId);
  const profile = resolveBusRoadProfile(s, surfaceType, lineId);

  return {
    s,
    x,
    y,
    z,
    yawRad,
    pitchRad,
    curvature,
    roadWidthM: profile.roadWidthM,
    hasBuspas: profile.hasBuspas,
    buspasLaneOffsetM: profile.buspasLaneOffsetM,
    curbRightOffsetM: profile.curbRightOffsetM,
    surfaceType,
    speedLimitKmh: profile.speedLimitKmh,
  };
}

export function sampleLine175Spline(rawS: number): IBusRoadSplineSample {
  return sampleBusRouteSpline(rawS, '175');
}

function wrapAngleRad(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function evaluateBusProjection(
  sM: number,
  lateralOffsetM: number,
  busYawRad: number,
  lineId: BusLineId = '175',
  routeDirection: 1 | -1 = 1,
): IBusSplineProjection {
  const sample = sampleBusRouteSpline(sM, lineId);
  const stops = getBusRouteCatalog(lineId).stops;
  const refYaw = routeDirection === -1 ? sample.yawRad + Math.PI : sample.yawRad;
  const headingErrorRad = wrapAngleRad(busYawRad - refYaw);
  const effectiveLat = routeDirection === -1 ? -lateralOffsetM : lateralOffsetM;
  const distanceToCurbM = Number(Math.max(0, sample.curbRightOffsetM - effectiveLat).toFixed(2));
  const inBuspas = sample.hasBuspas && effectiveLat >= 1.15 && effectiveLat <= sample.curbRightOffsetM + 0.5;
  const nearStop = stops.some((st) => Math.abs(sample.s - st.distanceM) <= 18);
  const inStopBay = nearStop && distanceToCurbM <= 1.25;
  return {
    sM: sample.s,
    lateralOffsetM: Number(lateralOffsetM.toFixed(2)),
    headingErrorRad: Number(headingErrorRad.toFixed(4)),
    distanceToCurbM,
    inBuspas,
    inStopBay,
    sample,
  };
}

export function findActiveChargerZone(
  sM: number,
  lateralOffsetM: number,
  lineId: BusLineId = '175',
): IPantographChargerZone | null {
  const zones = getBusRouteCatalog(lineId).chargerZones;
  for (const zone of zones) {
    if (
      Math.abs(sM - zone.centerS) <= zone.toleranceLongM &&
      Math.abs(lateralOffsetM - zone.lateralOffsetM) <= zone.toleranceLatM
    ) {
      return zone;
    }
  }
  return null;
}

export function findActiveDieselStationZone(
  sM: number,
  lateralOffsetM: number,
): IDieselRefuelStationZone | null {
  const z = R1_WORONICZA_DIESEL_STATION;
  if (
    Math.abs(sM - z.centerS) <= z.toleranceLongM &&
    Math.abs(lateralOffsetM - z.lateralOffsetM) <= z.toleranceLatM
  ) {
    return z;
  }
  return null;
}
