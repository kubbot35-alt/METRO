import type { DoorState } from '../../types/stationTypes';
import type { TrainModelId, WheelSlipKind } from '../../types/trainTypes';

export const TCMS_PROCEDURE_BONUS_PTS = 150;
export const TCMS_CAR_COUNT = 6;
export const TCMS_BRAKE_ISOLATED_LIMIT_KMH = 45;

export type TcmsCarDoorStatus = 'closed' | 'open' | 'fault' | 'isolated';
export type TcmsCarIsolationKind = 'traction' | 'doors' | 'brake';
export type TcmsFaultKind =
  | 'none'
  | 'inverter_overheat'
  | 'car3_door_lock'
  | 'pressure_drop'
  | 'aux_converter'
  | 'ca_shp_lockout'
  | 'persistent_traction_short'
  | 'mechanical_door_jam'
  | 'brake_disc_overheat';
export type TcmsResolutionAction = 'reset' | 'isolate';

export interface ITcmsCarDiagnostic {
  readonly carNumber: number;
  readonly isMotorCar: boolean;
  readonly doorStatus: TcmsCarDoorStatus;
  readonly inverterTempC: number;
  readonly brakeCylinderBar: number;
  readonly brakeDiscTempC: number;
  readonly faultActive: boolean;
  readonly isolated: boolean;
  readonly tractionIsolated: boolean;
  readonly doorsIsolated: boolean;
  readonly brakeIsolated: boolean;
  readonly persistentTractionShort: boolean;
  readonly mechanicalDoorJam: boolean;
  readonly brakeOverheated: boolean;
}

export interface ITcmsState {
  readonly cars: readonly ITcmsCarDiagnostic[];
  readonly lineVoltageV: number;
  readonly mainPipePressureBar: number;
  readonly meanInverterTempC: number;
  readonly activeFault: TcmsFaultKind;
  readonly faultCarNumber: number | null;
  readonly faultTitlePl: string;
  readonly faultTitleEn: string;
  readonly faultHintPl: string;
  readonly faultHintEn: string;
  readonly recommendedAction: TcmsResolutionAction;
  readonly resolvedFaultsCount: number;
  readonly tractionLimitMultiplier: number;
  readonly activeTractionCarsCount: number;
  readonly isolatedDoorCars: readonly number[];
  readonly isolatedBrakeCars: readonly number[];
  readonly brakeIsolationSpeedLimitKmh: number | null;
  readonly motorCurrentA?: number;
  readonly motorRpmSpikePct?: number;
  readonly axleSlipActive?: boolean;
  readonly wspActive?: boolean;
  readonly wsBreakerTripped?: boolean;
  readonly photocellBlocked?: boolean;
}

export interface ITcmsStepContext {
  readonly enabled: boolean;
  readonly trainModelId: TrainModelId;
  readonly speedKmh: number;
  readonly throttle: number;
  readonly serviceBrake: number;
  readonly emergencyBrake: boolean;
  readonly doorState: DoorState;
  readonly doorFaultActive: boolean;
  readonly doorFaultCarNumber?: number | null;
  readonly photocellBlocked?: boolean;
  readonly powerOutageActive: boolean;
  readonly deadZoneVoltageV?: number;
  readonly wsBreakerTripped?: boolean;
  readonly dtSec: number;
  readonly faultChanceMultiplier?: number;
  readonly wheelSlipKind?: WheelSlipKind;
  readonly wheelSlipIntensity?: number;
}

export interface ITcmsStepOutcome {
  readonly state: ITcmsState;
  readonly faultTriggeredNow: boolean;
}

export interface ITcmsResolveOutcome {
  readonly resolved: boolean;
  readonly bonusPoints: number;
  readonly clearedDoorFault: boolean;
  readonly clearedCaShpLockout?: boolean;
  readonly messagePl: string;
  readonly messageEn: string;
}

export interface ITcmsCarIsolationOutcome {
  readonly changed: boolean;
  readonly carNumber: number;
  readonly kind: TcmsCarIsolationKind;
  readonly nowIsolated: boolean;
  readonly faultCleared: boolean;
  readonly bonusPoints: number;
  readonly messagePl: string;
  readonly messageEn: string;
}

export interface ITcmsSystem {
  getState(): ITcmsState;
  reset(): void;
  step(ctx: ITcmsStepContext): ITcmsStepOutcome;
  resolveActiveFault(action: TcmsResolutionAction): ITcmsResolveOutcome;
  toggleCarIsolation(carNumber: number, kind: TcmsCarIsolationKind): ITcmsCarIsolationOutcome;
  forceTriggerFault(kind?: TcmsFaultKind, carNumber?: number): boolean;
  clearDoorLockFault?(): boolean;
}

export interface IMutableCarIsolation {
  tractionIsolated: boolean;
  doorsIsolated: boolean;
  brakeIsolated: boolean;
}
