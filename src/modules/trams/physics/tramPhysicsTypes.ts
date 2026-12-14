import type {
  IAcademyTrialRuntimeState,
  ICabinEnvironmentState,
  IDynamicCityEventState,
  IEndlessShiftState,
  IPassengerModeState,
  IRushHourProfile,
  SurfaceEventFrequency,
} from '../../../core';
import type {
  ITramSbSignalState,
  ITramSplineSample,
  ITramStopSpec,
  ITramTurnoutState,
  TramLineId,
  TramStartMode,
  TramVehicleId,
} from '../routes/tramRouteTypes';
import type { IR3DepotStartupState } from './r3DepotStartupProcedure';

export type TramPhase = 'title' | 'playing' | 'paused' | 'gameover';
export type TramCameraMode =
  | 'cab'
  | 'mirror_left'
  | 'mirror_right'
  | 'exterior'
  | 'pantograph'
  | 'mirror'
  | 'cinematic'
  | 'walk'
  | 'passenger';
export type TramWeatherMode = 'clear' | 'rain' | 'autumn_leaves' | 'winter_ice';
export type TramTimeOfDay = 'morning' | 'noon' | 'sunset' | 'night';
export type TramTurnSignal = 'off' | 'left' | 'right' | 'hazard';
export type TramHeadlightMode = 'off' | 'low' | 'high';
export type TramDoorState = 'closed' | 'opening' | 'open' | 'closing';

export interface ITramArticulatedSectionPose {
  readonly sectionIndex: 0 | 1 | 2 | 3 | 4;
  readonly sM: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yawRad: number;
  readonly pitchRad: number;
  readonly rollRad?: number;
  readonly hingeAngleRad: number;
  readonly hasBogie: boolean;
}

export interface IAiRoadVehicleState {
  readonly id: string;
  readonly kind: 'car' | 'bus';
  readonly sM: number;
  readonly laneOffsetM: number;
  readonly direction: 1 | -1;
  readonly speedKmh: number;
  readonly colorHex: number;
  readonly blockingTrack: boolean;
  readonly yieldedToBell: boolean;
  readonly braking?: boolean;
}

export interface IAiPedestrianCrossingState {
  readonly id: string;
  readonly crossingM: number;
  readonly lateralOffsetM: number;
  readonly encroachingTrack: boolean;
  readonly yieldedToBell: boolean;
}

export interface ITramDriverCardReport {
  readonly totalScore: number;
  readonly grade: 'S' | 'A' | 'B' | 'C' | 'D';
  readonly xpEarned: number;
  readonly punctualityPct: number;
  readonly stopPrecisionAvgM: number;
  readonly sbSignalViolations: number;
  readonly trackBrakeUses: number;
  readonly bellWarningsIssued: number;
  readonly ecoRegenKwh: number;
  readonly distanceKm: number;
  readonly stopsServed: number;
  readonly passengerComfortPct?: number;
  readonly emergencyYieldBonuses?: number;
  readonly nrInterventionsCompleted?: number;
  readonly manualTurnoutThrows?: number;
  readonly completedHalfTrips?: number;
  readonly shiftMultiplier?: number;
}

export interface ITramAudioEventFlags {
  readonly bellPulse: boolean;
  readonly bellContinuous: boolean;
  readonly sandingActive: boolean;
  readonly trackBrakeActive: boolean;
  readonly frogClatterPulse: boolean;
  readonly arcSparkPulse: boolean;
  readonly contactorClackPulse: boolean;
  readonly doorBuzzerPulse: boolean;
  readonly converterHumActive: boolean;
  readonly flangeSquealLevel: number;
  readonly radioSquelchPulse?: boolean;
  readonly ironScrapePulse?: boolean;
  readonly sirenAudioActive?: boolean;
  readonly sirenKind?: 'ambulance' | 'firetruck';
  readonly defoggerFanActive?: boolean;
  readonly collisionAssistPulse?: boolean;
  readonly warsolinoDoorChimePulse?: boolean;
  readonly ztmValidatorPulse?: boolean;
  readonly passengerStopPulse?: boolean;
  readonly sanderHissActive?: boolean;
  readonly trackBrakeGrindActive?: boolean;
  readonly wheelSlipChatterActive?: boolean;
  readonly gearboxWhineLevel?: number;
  readonly paAnnouncementId: number;
  readonly paAnnouncementTextPl: string | null;
  readonly paAnnouncementTextEn: string | null;
}

export interface ITramWalkAroundState {
  readonly active: boolean;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yawRad: number;
  readonly pitchRad: number;
}

export interface ITramSimulationSnapshot {
  readonly phase: TramPhase;
  readonly selectedVehicle: TramVehicleId;
  readonly selectedLine: TramLineId;
  readonly startMode: TramStartMode;
  readonly cameraMode: TramCameraMode;
  readonly weather: TramWeatherMode;
  readonly timeOfDay: TramTimeOfDay;
  readonly elapsedSec: number;
  readonly clockLabel: string;
  readonly positionM: number;
  readonly speedKmh: number;
  readonly accelerationMs2: number;
  readonly controllerNotch: number;
  readonly appliedControllerNotch?: number;
  readonly brakeMode?: 'none' | 'electrodynamic' | 'service' | 'emergency';
  readonly contactorNotchStep: number;
  readonly depotGateOpenRatio: number;
  readonly trackBrakeActive: boolean;
  readonly sandingActive: boolean;
  readonly wheelSlipActive: boolean;
  readonly pantographUp: boolean;
  readonly pantographHeightM: number;
  readonly batteryConverterOn: boolean;
  readonly czuwakAlertActive: boolean;
  readonly r3Startup: IR3DepotStartupState;
  readonly lineVoltageV: number;
  readonly tractionCurrentA: number;
  readonly wsBreakerTripped: boolean;
  readonly inSectionInsulator: boolean;
  readonly arcFlashIntensity: number;
  readonly doorState: TramDoorState;
  readonly doorOpenRatio: number;
  readonly leftDoorsOpen?: boolean;
  readonly rightDoorsOpen?: boolean;
  readonly leftDoorRatio?: number;
  readonly rightDoorRatio?: number;
  readonly activeCab?: 'A' | 'B';
  readonly collisionAssistWarning?: boolean;
  readonly stubCrossoverAvailable?: boolean;
  readonly passengerDoorPermit: boolean;
  readonly turnSignal: TramTurnSignal;
  readonly headlightMode: TramHeadlightMode;
  readonly wipersOn: boolean;
  readonly bellActive: boolean;
  readonly currentStopIndex: number;
  readonly nextStop: ITramStopSpec;
  readonly distanceToNextStopM: number;
  readonly dwellRemainingSec: number;
  readonly canBoardAtStop: boolean;
  readonly passengersOnboard: number;
  readonly totalPassengersCarried: number;
  readonly ecoEnergyUsedKwh: number;
  readonly ecoRegenKwh: number;
  readonly splineSample: ITramSplineSample;
  readonly articulatedSections: readonly ITramArticulatedSectionPose[];
  readonly sbSignals: readonly ITramSbSignalState[];
  readonly nextSbSignal: ITramSbSignalState | null;
  readonly turnouts: readonly ITramTurnoutState[];
  readonly aiVehicles: readonly IAiRoadVehicleState[];
  readonly aiPedestrians: readonly IAiPedestrianCrossingState[];
  readonly hazardAheadAlertPl: string | null;
  readonly hazardAheadAlertEn: string | null;
  readonly statusBannerPl: string | null;
  readonly statusBannerEn: string | null;
  readonly walkAround: ITramWalkAroundState;
  readonly eventFrequency: SurfaceEventFrequency;
  readonly cabinEnv: ICabinEnvironmentState;
  readonly cityEvents: IDynamicCityEventState;
  readonly endlessShift: IEndlessShiftState;
  readonly rushHour: IRushHourProfile;
  readonly academyTrial: IAcademyTrialRuntimeState;
  readonly passengerMode: IPassengerModeState;
  readonly audioEvents: ITramAudioEventFlags;
  readonly driverCard: ITramDriverCardReport | null;
}
