export type TrackAlignmentIntensity = 'flat' | 'moderate' | 'curvy';

export type CurveDirection = 'left' | 'right';

export interface IDistanceSpan {
  readonly startM: number;
  readonly endM: number;
}

export interface ICurveZoneSpec {
  readonly startM: number;
  readonly endM: number;
  readonly direction: CurveDirection;
  readonly maxCurvatureRadPerM: number;
  readonly speedLimitKmh?: number;
  readonly signDistanceM?: number;
}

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

export interface ITrackSample {
  readonly distanceM: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly pitch: number;
  readonly gradeFraction: number;
  readonly gradePercent: number;
  readonly curvatureRadPerM: number;
  readonly cantRollRad: number;
  readonly turnoutSwayFactor: number;
  readonly outdoorBlend: number;
}

export interface IElevationPreviewSample {
  readonly offsetM: number;
  readonly elevationM: number;
  readonly gradePermille: number;
}

export interface IBrakeThermalState {
  readonly discTempC: number;
  readonly warningActive: boolean;
  readonly overheatActive: boolean;
  readonly thermalFadeMultiplier: number;
  readonly regenSharePercent: number;
  readonly inVistulaDip: boolean;
}

export interface ITrackProfileSnapshot {
  readonly gradePercent: number;
  readonly gradePermille?: number;
  readonly elevationM: number;
  readonly curvatureRadPerM: number;
  readonly cantRollRad: number;
  readonly turnoutSwayFactor: number;
  readonly outdoorBlend: number;
  readonly inCurveLimitZone: boolean;
  readonly upcomingCurveLimitKmh: number | null;
  readonly upcomingCurveDistanceM: number | null;
  readonly turnoutBogieImpulseY?: number;
  readonly turnoutBogieImpulseRollRad?: number;
  readonly elevationAhead?: readonly IElevationPreviewSample[];
  readonly brakeThermal?: IBrakeThermalState;
}

export interface ISpeedLimitZone {
  readonly startM: number;
  readonly endM: number;
  readonly limitKmh: number;
}

export interface ITrackworkZone {
  readonly id: number;
  readonly startM: number;
  readonly endM: number;
  readonly limitKmh: number;
  readonly reasonPl?: string;
  readonly reasonEn?: string;
}
