import {
  CONNECTOR_CURVATURE_RAD_PER_M,
  CONNECTOR_PEAK_GRADE,
  CONNECTOR_SPEED_LIMIT_KMH,
  M1_M2_CONNECTOR_LINE_ID,
} from './connectorRouteSpec';
import {
  M1_CURVE_PATTERNS,
  M1_GRADE_PEAKS,
  M2_CURVE_PATTERNS,
  M2_GRADE_PEAKS,
  type ICurvePattern,
} from './trackAlignmentPatterns';
import {
  STATION_HALL_END_OFFSET_M,
  STATION_HALL_START_OFFSET_M,
} from './trackGeometry';
import type {
  ICurveZoneSpec,
  IStationSpec,
  MetroLineId,
  TrackAlignmentIntensity,
} from './types';

export const M1_TUNNEL_PORTAL_M = 300;
export const M1_SURFACE_ELEVATION_M = 4.8;
const STATION_FLAT_PAD_M = 12;
const CURVE_SPEED_LIMIT_KMH = 45;
const CURVE_SIGN_LEAD_M = 40;

export interface IGradeZoneSpec {
  readonly startM: number;
  readonly endM: number;
  readonly peakGrade: number;
  readonly label?: string;
}

export interface IVistulaUnderRiverSpan {
  readonly startM: number;
  readonly troughStartM: number;
  readonly troughEndM: number;
  readonly endM: number;
  readonly descentPeakPermille: number;
  readonly ascentPeakPermille: number;
}

export function isVistulaRiverSegment(prev: IStationSpec, next: IStationSpec): boolean {
  return (
    (prev.name === 'Stadion Narodowy' && next.name === 'Centrum Nauki Kopernik') ||
    (prev.name === 'Centrum Nauki Kopernik' && next.name === 'Stadion Narodowy')
  );
}

export function resolveVistulaUnderRiverSpan(
  lineId: MetroLineId,
  stations: readonly IStationSpec[],
): IVistulaUnderRiverSpan | null {
  if (lineId !== 'M2') return null;
  for (let i = 0; i < stations.length - 1; i += 1) {
    if (!isVistulaRiverSegment(stations[i], stations[i + 1])) continue;
    const prevEnd = stations[i].distanceM + STATION_HALL_END_OFFSET_M + STATION_FLAT_PAD_M;
    const nextStart = stations[i + 1].distanceM - STATION_HALL_START_OFFSET_M - STATION_FLAT_PAD_M;
    const span = nextStart - prevEnd;
    if (span < 220) return null;
    const startM = Math.round(prevEnd + 10);
    const endM = Math.round(nextStart - 10);
    const mid = (startM + endM) * 0.5;
    const troughHalf = Math.min(38, Math.max(24, (endM - startM) * 0.14));
    return {
      startM,
      troughStartM: Math.round(mid - troughHalf),
      troughEndM: Math.round(mid + troughHalf),
      endM,
      descentPeakPermille: -38,
      ascentPeakPermille: 38,
    };
  }
  return null;
}

export function raisedCosinePulse(u: number): number {
  if (u <= 0 || u >= 1) return 0;
  const s = Math.sin(Math.PI * u);
  return s * s;
}

export function smoothstep01(t: number): number {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
}

function isConnectorSegment(lineId: MetroLineId, prev: IStationSpec, next: IStationSpec): boolean {
  if (lineId !== M1_M2_CONNECTOR_LINE_ID) return false;
  return (prev.name === 'Świętokrzyska' && next.name === 'Rondo ONZ') ||
    (prev.name === 'Rondo ONZ' && next.name === 'Świętokrzyska');
}

function buildOpeningCurve(
  stations: readonly IStationSpec[],
  hasSurfaceStart: boolean,
  scale: number,
): ICurveZoneSpec | null {
  if (hasSurfaceStart || stations.length === 0) return null;
  const firstHallStart = stations[0].distanceM - STATION_HALL_START_OFFSET_M - STATION_FLAT_PAD_M;
  if (firstHallStart <= 360) return null;
  return {
    startM: 150,
    endM: 370,
    direction: 'right',
    maxCurvatureRadPerM: 0.0044 * scale,
    speedLimitKmh: CURVE_SPEED_LIMIT_KMH,
    signDistanceM: 150 - CURVE_SIGN_LEAD_M,
  };
}

function buildInterStationCurve(
  lineId: MetroLineId,
  prevStation: IStationSpec,
  nextStation: IStationSpec,
  pattern: ICurvePattern,
  intensity: TrackAlignmentIntensity,
  scale: number,
): ICurveZoneSpec | null {
  const prevEnd = prevStation.distanceM + STATION_HALL_END_OFFSET_M + STATION_FLAT_PAD_M;
  const nextStart = nextStation.distanceM - STATION_HALL_START_OFFSET_M - STATION_FLAT_PAD_M;
  const span = nextStart - prevEnd;
  if (span < 180) return null;
  if (isConnectorSegment(lineId, prevStation, nextStation)) {
    const startM = prevStation.distanceM + 55;
    const endM = Math.max(startM + 200, nextStation.distanceM - 85);
    return {
      startM,
      endM,
      direction: 'left',
      maxCurvatureRadPerM: CONNECTOR_CURVATURE_RAD_PER_M,
      speedLimitKmh: CONNECTOR_SPEED_LIMIT_KMH,
      signDistanceM: startM - CURVE_SIGN_LEAD_M,
    };
  }
  const isSharp = pattern.sharp || intensity === 'curvy';
  const curveLen = Math.min(260, span - 80);
  const startM = Math.round(prevEnd + (span - curveLen) * 0.45);
  return {
    startM,
    endM: Math.round(startM + curveLen),
    direction: pattern.dir,
    maxCurvatureRadPerM: Math.min(0.0062, pattern.maxKappa * scale),
    speedLimitKmh: isSharp ? CURVE_SPEED_LIMIT_KMH : undefined,
    signDistanceM: isSharp ? startM - CURVE_SIGN_LEAD_M : undefined,
  };
}

export function buildCurveZones(
  lineId: MetroLineId,
  stations: readonly IStationSpec[],
  hasSurfaceStart: boolean,
  intensity: TrackAlignmentIntensity,
): readonly ICurveZoneSpec[] {
  if (intensity === 'flat') return [];
  const curves: ICurveZoneSpec[] = [];
  const scale = intensity === 'curvy' ? 1.24 : 1.0;
  const opening = buildOpeningCurve(stations, hasSurfaceStart, scale);
  if (opening) curves.push(opening);
  const patterns = lineId === 'M2' ? M2_CURVE_PATTERNS : M1_CURVE_PATTERNS;
  for (let i = 0; i < stations.length - 1; i += 1) {
    const zone = buildInterStationCurve(lineId, stations[i], stations[i + 1], patterns[i % patterns.length], intensity, scale);
    if (zone) curves.push(zone);
  }
  return curves;
}

function buildOpeningGrade(
  stations: readonly IStationSpec[],
  hasSurfaceStart: boolean,
  intensity: TrackAlignmentIntensity,
): IGradeZoneSpec | null {
  if (hasSurfaceStart) {
    return { startM: 215, endM: 475, peakGrade: -(2 * M1_SURFACE_ELEVATION_M) / 260, label: 'PORTAL STP' };
  }
  if (intensity === 'flat') return null;
  const firstHallStart = (stations[0]?.distanceM ?? 600) - STATION_HALL_START_OFFSET_M - STATION_FLAT_PAD_M;
  if (firstHallStart <= 360) return null;
  return {
    startM: 120,
    endM: Math.min(420, firstHallStart - 20),
    peakGrade: intensity === 'curvy' ? -0.031 : -0.024,
  };
}

function buildInterStationGrades(
  lineId: MetroLineId,
  prev: IStationSpec,
  next: IStationSpec,
  rawPeak: number,
  gradeScale: number,
): readonly IGradeZoneSpec[] {
  const prevEnd = prev.distanceM + STATION_HALL_END_OFFSET_M + STATION_FLAT_PAD_M;
  const nextStart = next.distanceM - STATION_HALL_START_OFFSET_M - STATION_FLAT_PAD_M;
  if (nextStart - prevEnd < 160) return [];
  if (lineId === 'M2' && isVistulaRiverSegment(prev, next)) {
    const startM = Math.round(prevEnd + 10);
    const endM = Math.round(nextStart - 10);
    const mid = (startM + endM) * 0.5;
    const troughHalf = Math.min(38, Math.max(24, (endM - startM) * 0.14));
    return [
      { startM, endM: Math.round(mid - troughHalf), peakGrade: -0.038, label: 'WISŁA ↓' },
      { startM: Math.round(mid + troughHalf), endM, peakGrade: 0.038, label: 'WISŁA ↑' },
    ];
  }
  const peak = isConnectorSegment(lineId, prev, next)
    ? CONNECTOR_PEAK_GRADE
    : Math.max(-0.04, Math.min(0.04, rawPeak * gradeScale));
  return [{ startM: prevEnd + 18, endM: nextStart - 18, peakGrade: peak }];
}

export function buildGradeZones(
  lineId: MetroLineId,
  stations: readonly IStationSpec[],
  hasSurfaceStart: boolean,
  intensity: TrackAlignmentIntensity,
): readonly IGradeZoneSpec[] {
  const grades: IGradeZoneSpec[] = [];
  const opening = buildOpeningGrade(stations, hasSurfaceStart, intensity);
  if (opening) grades.push(opening);
  if (intensity === 'flat') return grades;
  const gradeScale = intensity === 'curvy' ? 1.28 : 1.0;
  const interPeaks = lineId === 'M2' ? M2_GRADE_PEAKS : M1_GRADE_PEAKS;
  for (let i = 0; i < stations.length - 1; i += 1) {
    grades.push(...buildInterStationGrades(lineId, stations[i], stations[i + 1], interPeaks[i % interPeaks.length], gradeScale));
  }
  return grades;
}
