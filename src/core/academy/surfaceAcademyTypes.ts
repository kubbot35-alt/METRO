import type { SurfaceLicenseId } from '../storage/hubSaveTypes';

export type AcademyModuleScope = 'buses' | 'trams';

export interface IAcademyConeSpec {
  readonly id: string;
  readonly sM: number;
  readonly lateralOffsetM: number;
}

export interface IAcademyTrialSpec {
  readonly id: SurfaceLicenseId;
  readonly moduleId: AcademyModuleScope;
  readonly depotLabelPl: string;
  readonly depotLabelEn: string;
  readonly titlePl: string;
  readonly titleEn: string;
  readonly objectivePl: string;
  readonly objectiveEn: string;
  readonly vehicleId: string;
  readonly lineId: string;
  readonly weather: 'clear' | 'rain' | 'snow';
  readonly timeOfDay: 'day' | 'night';
  readonly xpReward: number;
  readonly targetStopS: number;
  readonly targetLateralOffsetM: number;
  readonly maxCurbErrorM: number;
  readonly cones: readonly IAcademyConeSpec[];
}

export interface IAcademyTrialRuntimeState {
  readonly active: boolean;
  readonly trialId: SurfaceLicenseId | null;
  readonly moduleId: AcademyModuleScope;
  readonly status: 'in_progress' | 'passed' | 'failed';
  readonly scorePct: number;
  readonly coneStrikes: number;
  readonly curbHits: number;
  readonly stepProgressLabelPl: string;
  readonly stepProgressLabelEn: string;
  readonly passedChecklist: readonly string[];
  readonly elapsedSec: number;
  readonly reversedInGateSec: number;
  readonly reachedTestSpeed: boolean;
  readonly usedTrackBrake: boolean;
  readonly crossedDeadZoneClean: boolean;
  readonly switchedManualPoint: boolean;
  readonly switchedCabToB: boolean;
}

export interface IAcademyBusTelemetryInput {
  readonly sM: number;
  readonly lateralOffsetM: number;
  readonly speedKmh: number;
  readonly distanceToCurbM: number;
  readonly kneelingActive: boolean;
  readonly doorsOpen: boolean;
  readonly absActive: boolean;
  readonly articulationAngleRad: number;
  readonly onDemandHandledCount: number;
  readonly arrivedAtZlotOnTime: boolean;
}

export interface IAcademyTramTelemetryInput {
  readonly sM: number;
  readonly speedKmh: number;
  readonly trackBrakeActive: boolean;
  readonly doorsOpen: boolean;
  readonly inDeadZone600V: boolean;
  readonly tractionNotch: number;
  readonly manualPointSwitched: boolean;
  readonly activeCabEnd: 'A' | 'B';
}
