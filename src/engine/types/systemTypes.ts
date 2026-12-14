import type { DoorSide, TimeOfDayId, TurnaroundPhase } from './stationTypes';
import type { TrainModelId } from './trainTypes';

export type GameModeId =
  | 'duty'
  | 'full_shift'
  | 'sandbox'
  | 'challenge'
  | 'academy'
  | 'passenger'
  | 'trainspotting'
  | 'dispatcher'
  | 'exam'
  | 'station_duty';

export type SignalAspect = 'green' | 'yellow' | 'red';

export type WarsawSignalCode = 'S1' | 'S2' | 'S5' | 'S10' | 'S13' | 'Ms1' | 'Ms2' | 'Sz';

export type SemaphoreKind = 'tunnel' | 'mast' | 'dwarf_shunt';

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

export type Sop2Status = 'normal' | 'warning' | 'intervention';

export type Sop2TargetReason = 'curve' | 'station' | 'signal' | 'trackwork' | 'zone' | null;

export interface ISop2State {
  readonly currentLimitKmh: number;
  readonly targetLimitKmh: number | null;
  readonly targetDistanceM: number | null;
  readonly targetReason: Sop2TargetReason;
  readonly status: Sop2Status;
  readonly excessKmh: number;
  readonly overspeedHoldSec: number;
  readonly interventionActive: boolean;
  readonly interventionEnabled: boolean;
  readonly interventionsCount: number;
}

export type CzuwakPhase = 'idle' | 'lamp' | 'buzzer' | 'lockout';

export interface ICzuwakState {
  readonly active: boolean;
  readonly remainingSec: number;
  readonly maxWindowSec: number;
  readonly phase?: CzuwakPhase;
  readonly enabled?: boolean;
  readonly buzzerActive?: boolean;
  readonly tcmsResetRequired?: boolean;
  readonly inactivitySec?: number;
  readonly lampDurationSec?: number;
  readonly buzzerDurationSec?: number;
}

export type AtoStatus =
  | 'off'
  | 'cruising'
  | 'signal-hold'
  | 'approaching'
  | 'boarding'
  | 'departing';

export type DoorFaultPhase = 'none' | 'awaiting-retry' | 'resetting';

export interface IDoorFaultState {
  readonly phase: DoorFaultPhase;
  readonly remainingSec: number;
  readonly blockedCarNumber?: number | null;
  readonly photocellBlocked?: boolean;
}

export type OncomingTrainMode =
  | 'cruise'
  | 'station-arriving'
  | 'station-dwelling'
  | 'station-departing';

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

export type TurnaroundProcedureStepId =
  | 'secure_active_cab'
  | 'move_to_opposite_cab'
  | 'activate_opposite_cab'
  | 'completed';

export interface ITurnaroundProcedureState {
  readonly activeStep: TurnaroundProcedureStepId;
  readonly leverNeutral: boolean;
  readonly parkingBrakeApplied: boolean;
  readonly deskDeactivated: boolean;
  readonly step1Complete: boolean;
  readonly movedToOppositeCab: boolean;
  readonly walkAroundBonusEarned: boolean;
  readonly step2Complete: boolean;
  readonly oppositeDeskActivated: boolean;
  readonly markerLightsConfigured: boolean;
  readonly sipDirectionReversed: boolean;
  readonly radioDepartureReported: boolean;
  readonly step3Complete: boolean;
}

export type TurnaroundProcedureActionId =
  | 'apply_parking_brake'
  | 'deactivate_desk'
  | 'move_walk_transfer'
  | 'activate_opposite_desk'
  | 'configure_lights'
  | 'reverse_sip'
  | 'report_radio_ready'
  | 'start_cab_switch';

export interface ITurnaroundState {
  readonly phase: TurnaroundPhase;
  readonly canEnterSiding: boolean;
  readonly directTerminusMode?: boolean;
  readonly sidingStartM: number;
  readonly bufferStopM: number;
  readonly distanceToBufferM: number;
  readonly inStopZone: boolean;
  readonly maxSidingSpeedKmh: number;
  readonly switchProgress: number;
  readonly legsCompleted: number;
  readonly cumulativeDistanceM: number;
  readonly technicalDiversionCompleted?: boolean;
  readonly procedure?: ITurnaroundProcedureState;
}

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

export type { HeadlightMode, WeatherModeId, WheelSlipKind } from './trainTypes';
import type { HeadlightMode, WeatherModeId, WheelSlipKind } from './trainTypes';

export type DynamicWeatherStageId =
  | 'clear_sky'
  | 'gathering_clouds'
  | 'thunderstorm'
  | 'clearing'
  | 'snow_squall';

export interface IWeatherState {
  readonly mode: WeatherModeId;
  readonly wipersOn: boolean;
  readonly wiperPhaseRad: number;
  readonly rainIntensity: number;
  readonly snowIntensity: number;
  readonly frostIntensity: number;
  readonly wetRailsActive: boolean;
  readonly wheelSlipActive: boolean;
  readonly wheelSlipKind: WheelSlipKind;
  readonly sanderActive: boolean;
  readonly adhesionCoeff: number;
  readonly frictionMu?: number;
  readonly sandLevelPercent?: number;
  readonly sandEmpty?: boolean;
  readonly wspActive?: boolean;
  readonly wheelSlipIntensity?: number;
  readonly wetness?: number;
  readonly dynamicStage?: DynamicWeatherStageId;
  readonly lightningFlashIntensity?: number;
  readonly thunderCountdownSec?: number | null;
}

export interface ILightingAndSparksState {
  readonly headlightMode: HeadlightMode;
  readonly cabLightOn: boolean;
  readonly sunVisorDown: boolean;
  readonly dimHighBeamPromptActive: boolean;
  readonly highBeamCourtesyCount: number;
  readonly sparkIntensity: number;
  readonly sparkSide: DoorSide;
  readonly sparkEventId: number;
}

export type CctvPreviewChannel = 'auto' | 'left' | 'right' | 'interior';

export type GraphicsQualityId = 'low' | 'medium' | 'high' | 'ultra';
