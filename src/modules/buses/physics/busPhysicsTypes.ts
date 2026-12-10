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
  BusLineId,
  BusStartMode,
  BusVehicleId,
  IBusRoadSplineSample,
  IBusSplineProjection,
  IBusStopSpec,
  IDieselRefuelStationZone,
  INightGatheringState,
  IPantographChargerZone,
  IRoadTrafficSignalState,
  IkarusGearboxMode,
} from '../routes/busRouteTypes';

export type BusPhase = 'title' | 'playing' | 'paused' | 'gameover';
export type BusCameraMode = 'cab' | 'exterior' | 'curb_doors' | 'junction_look' | 'cinematic' | 'walk' | 'passenger';
export type BusGear = 'D' | 'N' | 'R';
export type BusTurnSignal = 'off' | 'left' | 'right' | 'hazard';
export type BusHeadlightMode = 'day_led' | 'low' | 'high';
export type BusWeatherMode = 'clear' | 'rain' | 'winter_ice';
export type BusTimeOfDay = 'morning' | 'noon' | 'sunset' | 'night';

export interface IBusDoorsState {
  readonly door1Open: boolean;
  readonly door2Open: boolean;
  readonly door3Open: boolean;
  readonly door4Open: boolean;
  readonly door1Ratio: number;
  readonly door2Ratio: number;
  readonly door3Ratio: number;
  readonly door4Ratio: number;
  readonly passengerPermit: boolean;
  readonly stopBrakeEngaged: boolean;
}

export interface IBusOnDemandRequest {
  readonly stopId: string;
  readonly cabinStopBellPressed: boolean;
  readonly passengerWavingAtStop: boolean;
  readonly mustStop: boolean;
}

export interface IBusAiVehicleState {
  readonly id: string;
  readonly kind: 'car' | 'mza_bus';
  readonly sM: number;
  readonly laneOffsetM: number;
  readonly direction: 1 | -1;
  readonly speedKmh: number;
  readonly colorHex: number;
  readonly braking: boolean;
  readonly yieldedToBusBlinker: boolean;
}

export interface IBusAiPedestrianState {
  readonly id: string;
  readonly crossingM: number;
  readonly lateralOffsetM: number;
  readonly inCrosswalk: boolean;
}

export interface IBusDriverCardReport {
  readonly totalScore: number;
  readonly grade: 'S' | 'A' | 'B' | 'C' | 'D';
  readonly xpEarned: number;
  readonly punctualityPct: number;
  readonly curbPrecisionAvgM: number;
  readonly kneelingAndRampBonusCount: number;
  readonly trafficLightViolations: number;
  readonly onDemandMistakes: number;
  readonly blinkerMergeBonuses: number;
  readonly ecoRegenKwh: number;
  readonly finalSocPct: number;
  readonly distanceKm: number;
  readonly stopsServed: number;
  readonly passengerComfortPct?: number;
  readonly emergencyYieldBonuses?: number;
  readonly emergencyYieldViolations?: number;
  readonly nrInterventionsCompleted?: number;
  readonly completedHalfTrips?: number;
  readonly shiftMultiplier?: number;
  readonly isHighFloorIkarus?: boolean;
  readonly smoothGearShiftsCount?: number;
  readonly harshGearShiftsCount?: number;
}

export interface IBusAudioEventFlags {
  readonly hornActive: boolean;
  readonly hornPulse: boolean;
  readonly reverseBeeperActive: boolean;
  readonly blinkerTickActive: boolean;
  readonly kneelingHissPulse: boolean;
  readonly doorWarningBeepPulse: boolean;
  readonly stopRequestBellPulse: boolean;
  readonly zfGearShiftPulse: boolean;
  readonly antiJackknifeAlarmActive: boolean;
  readonly chargerFanActive: boolean;
  readonly cobbleRumbleLevel: number;
  readonly paAnnouncementId: number;
  readonly paAnnouncementTextPl: string | null;
  readonly paAnnouncementTextEn: string | null;
  readonly radioSquelchPulse?: boolean;
  readonly sirenAudioActive?: boolean;
  readonly sirenKind?: 'ambulance' | 'firetruck';
  readonly absPulse?: boolean;
  readonly defoggerFanActive?: boolean;
  readonly curbBumpPulse?: boolean;
  readonly ikarusShiftPulse?: boolean;
  readonly ikarusShiftGrind?: boolean;
  readonly ztmValidatorPulse?: boolean;
  readonly passengerStopPulse?: boolean;
  readonly nightCentralAmbientActive?: boolean;
}

export interface IBusWalkAroundState {
  readonly active: boolean;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yawRad: number;
  readonly pitchRad: number;
}

export interface IBusSimulationSnapshot {
  readonly phase: BusPhase;
  readonly selectedVehicle: BusVehicleId;
  readonly selectedLine: BusLineId;
  readonly startMode: BusStartMode;
  readonly engineRunning: boolean;
  readonly depotBarrierOpenRatio: number;
  readonly cameraMode: BusCameraMode;
  readonly weather: BusWeatherMode;
  readonly timeOfDay: BusTimeOfDay;
  readonly elapsedSec: number;
  readonly clockLabel: string;
  readonly sM: number;
  readonly lateralOffsetM: number;
  readonly worldX: number;
  readonly worldY: number;
  readonly worldZ: number;
  readonly busYawRad: number;
  readonly trailerYawRad: number;
  readonly articulationAngleDeg: number;
  readonly antiJackknifeActive: boolean;
  readonly busPitchRad: number;
  readonly busRollRad: number;
  readonly speedKmh: number;
  readonly accelerationMs2: number;
  readonly throttleInput: number;
  readonly brakeInput: number;
  readonly absActive: boolean;
  readonly retarderStage: 0 | 1 | 2 | 3;
  readonly steeringWheelDeg: number;
  readonly frontWheelAngleRad: number;
  readonly wheelRotationRad: number;
  readonly rearAxleCutInM: number;
  readonly gear: BusGear;
  readonly zfGear: 1 | 2 | 3 | 4 | 5 | 6;
  readonly ikarusGear?: 1 | 2 | 3 | 4 | 5;
  readonly ikarusGearboxMode?: IkarusGearboxMode;
  readonly curbImpactActive?: boolean;
  readonly engineRpm: number;
  readonly dieselFuelPct: number;
  readonly coolantTempC: number;
  readonly activeDieselStation: IDieselRefuelStationZone | null;
  readonly dieselRefuelingActive: boolean;
  readonly parkingBrake: boolean;
  readonly airPressureBar: number;
  readonly batterySocPct: number;
  readonly estimatedRangeKm: number;
  readonly powerKw: number;
  readonly ecoRegenKwh: number;
  readonly roofPantographUp: boolean;
  readonly activeChargerZone: IPantographChargerZone | null;
  readonly fastChargingActive: boolean;
  readonly kneelingActive: boolean;
  readonly kneelingOffsetM: number;
  readonly wheelchairRampOpen: boolean;
  readonly doors: IBusDoorsState;
  readonly turnSignal: BusTurnSignal;
  readonly headlightMode: BusHeadlightMode;
  readonly wipersOn: boolean;
  readonly hornActive: boolean;
  readonly currentStopIndex: number;
  readonly nextStop: IBusStopSpec;
  readonly distanceToNextStopM: number;
  readonly dwellRemainingSec: number;
  readonly canBoardAtStop: boolean;
  readonly onDemandState: IBusOnDemandRequest;
  readonly passengersOnboard: number;
  readonly totalPassengersCarried: number;
  readonly projection: IBusSplineProjection;
  readonly splineSample: IBusRoadSplineSample;
  readonly trafficSignals: readonly IRoadTrafficSignalState[];
  readonly nextTrafficSignal: IRoadTrafficSignalState | null;
  readonly aiVehicles: readonly IBusAiVehicleState[];
  readonly aiPedestrians: readonly IBusAiPedestrianState[];
  readonly statusBannerPl: string | null;
  readonly statusBannerEn: string | null;
  readonly walkAround: IBusWalkAroundState;
  readonly audioEvents: IBusAudioEventFlags;
  readonly driverCard: IBusDriverCardReport | null;
  readonly eventFrequency: SurfaceEventFrequency;
  readonly cabinEnv: ICabinEnvironmentState;
  readonly cityEvents: IDynamicCityEventState;
  readonly endlessShift: IEndlessShiftState;
  readonly rushHour: IRushHourProfile;
  readonly nightGathering: INightGatheringState;
  readonly academyTrial: IAcademyTrialRuntimeState;
  readonly passengerMode: IPassengerModeState;
}
