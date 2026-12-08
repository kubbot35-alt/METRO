import type {
  DoorSide,
  OncomingTrainMode,
  SemaphoreKind,
  SignalAspect,
  TimeOfDayId,
  TrainModelId,
  WarsawSignalCode,
} from './coreTypes';

export type {
  IBrakeThermalState,
  ICurveZoneSpec,
  IElevationPreviewSample,
  ISpeedLimitZone,
  ITrackProfileSnapshot,
  ITrackSample,
  ITrackworkZone,
} from '../../engine/types/trackTypes';

export type {
  ICustomLineDraft,
  ICustomStationDraft,
  IMetroLineSpec,
  IStationProgress,
  IStationSpec,
} from '../../engine/types/stationTypes';

export interface ITimeOfDaySpec {
  readonly id: TimeOfDayId;
  readonly name: string;
  readonly clockLabel: string;
  readonly description: string;
  readonly startClockSec: number;
  readonly boardingDurationSec: number;
  readonly passengerMultiplier: number;
  readonly redSignalProbability: number;
  readonly trafficSpawnMinSec: number;
  readonly trafficSpawnMaxSec: number;
  readonly stationLightIntensityA: number;
  readonly stationLightIntensityB: number;
  readonly ambientLightIntensity: number;
  readonly stationLightColorHex: number;
  readonly fogDensity: number;
}

export interface IOncomingTrainState {
  readonly active: boolean;
  readonly mode: OncomingTrainMode;
  readonly stationIndex: number | null;
  readonly positionM: number;
  readonly speedMs: number;
  readonly modelId: TrainModelId;
  readonly doorsOpen: boolean;
  readonly doorSide: DoorSide | null;
  readonly headlightsOn: boolean;
}

export interface ILeadingTrainState {
  readonly active: boolean;
  readonly mode: OncomingTrainMode;
  readonly stationIndex: number | null;
  readonly positionM: number;
  readonly speedMs: number;
  readonly speedKmh: number;
  readonly modelId: TrainModelId;
  readonly doorsOpen: boolean;
  readonly doorSide: DoorSide | null;
  readonly headlightsOn: boolean;
  readonly delayed: boolean;
  readonly distanceAheadM: number | null;
  readonly blocksAhead: number | null;
}

export interface ISemaphoreState {
  readonly id: number;
  readonly distanceM: number;
  readonly aspect: SignalAspect;
  readonly violated: boolean;
  readonly waitRemainingSec: number | null;
  readonly code?: WarsawSignalCode;
  readonly designation?: string;
  readonly kind?: SemaphoreKind;
  readonly speedStripKmh?: 20 | 40 | null;
  readonly directionArrow?: 'straight' | 'diverge' | null;
  readonly substituteAuthorized?: boolean;
}

export interface ISemaphoreProgress {
  readonly signal: ISemaphoreState;
  readonly distanceAheadM: number;
}
