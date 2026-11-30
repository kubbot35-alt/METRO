import type { GameModeId, IStationSpec } from './types';

export const CLOSED_STATION_PASS_LIMIT_KMH = 40;
export const CLOSED_STATION_BONUS_PTS = 120;
export const PASSENGER_BRAKE_RECHARGE_SEC = 3.0;
export const PASSENGER_BRAKE_BONUS_PTS = 150;

export interface IEmergencyProcedureState {
  readonly closedStationIndex: number | null;
  readonly closedStationName: string | null;
  readonly closedStationLimitKmh: number;
  readonly closedStationPassedCount: number;
  readonly passengerBrakeActive: boolean;
  readonly passengerBrakePaChecked: boolean;
  readonly passengerBrakeResetStarted: boolean;
  readonly passengerBrakeRechargeProgress: number;
  readonly brakePipeBar: number;
  readonly passengerBrakeResolvedCount: number;
}

export interface IEmergencyStepContext {
  readonly gameMode: GameModeId;
  readonly skipStations: boolean;
  readonly stations: readonly IStationSpec[];
  readonly stationIndex: number;
  readonly positionM: number;
  readonly speedKmh: number;
  readonly doorOpen: boolean;
  readonly hasOtherFault: boolean;
  readonly dtSec: number;
}

export interface IEmergencyStepResult {
  readonly closedStationTriggeredNow: boolean;
  readonly closedStationPassedOk: boolean;
  readonly closedStationSpeedViolation: boolean;
  readonly closedStationLabel: string | null;
  readonly passengerBrakeTriggeredNow: boolean;
  readonly passengerBrakeResolvedNow: boolean;
  readonly bonusPoints: number;
}

export interface IEmergencyResetResult {
  readonly started: boolean;
  readonly needsPaCheck: boolean;
  readonly messagePl: string;
  readonly messageEn: string;
}

export interface IEmergencyProceduresController {
  reset(): void;
  step(ctx: IEmergencyStepContext): IEmergencyStepResult;
  forceTriggerClosedStation(stations: readonly IStationSpec[], targetStationIndex?: number): string | null;
  forceTriggerPassengerBrake(): boolean;
  acknowledgePassengerBrakeViaPa(): boolean;
  startPassengerBrakeTcmsReset(): IEmergencyResetResult;
  getState(): IEmergencyProcedureState;
}
