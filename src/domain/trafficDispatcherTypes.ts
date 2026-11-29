import type { DriverGrade, IMetroLineSpec, SignalAspect, TrainModelId } from './types';

export const DISPATCHER_SHIFT_DURATION_SEC = 300;
export const DISPATCHER_TARGET_HEADWAY_SEC = 150;
export const DISPATCHER_INCIDENT_BONUS_PTS = 120;

export type DispatcherTrackDirection = 'forward' | 'reverse';
export type DispatcherTimeScale = 1 | 3 | 10;
export type DispatcherIncidentKind = 'sbl_block_lock' | 'platform_crowding' | 'relay_fault';

export interface IDispatcherTrain {
  readonly id: string;
  readonly code: string;
  readonly modelId: TrainModelId;
  readonly direction: DispatcherTrackDirection;
  readonly positionM: number;
  readonly progress01: number;
  readonly speedKmh: number;
  readonly heldByDispatcher: boolean;
  readonly stoppedAtSignal: boolean;
  readonly dwellingAtStationCode: string | null;
  readonly dwellRemainingSec: number;
  readonly passengersOnBoard: number;
}

export interface IDispatcherSignal {
  readonly id: number;
  readonly code: string;
  readonly direction: DispatcherTrackDirection;
  readonly distanceM: number;
  readonly progress01: number;
  readonly aspect: SignalAspect;
  readonly manualRedOverride: boolean;
}

export interface IDispatcherIncident {
  readonly id: number;
  readonly kind: DispatcherIncidentKind;
  readonly stationCode: string;
  readonly stationName: string;
  readonly signalId: number | null;
  readonly titlePl: string;
  readonly titleEn: string;
  readonly actionLabelPl: string;
  readonly actionLabelEn: string;
}

export interface ITrafficDispatcherState {
  readonly active: boolean;
  readonly lineId: string;
  readonly lineBadge: string;
  readonly lineName: string;
  readonly lineColorCss: string;
  readonly totalDistanceM: number;
  readonly elapsedShiftSec: number;
  readonly remainingShiftSec: number;
  readonly timeScale: 1 | 3 | 10;
  readonly flowPercent: number;
  readonly averageFlowPercent: number;
  readonly passengersCarried: number;
  readonly trainsDispatchedCount: number;
  readonly incidentsResolvedCount: number;
  readonly headwayRegularityPercent: number;
  readonly forwardDispatchCooldownSec: number;
  readonly reverseDispatchCooldownSec: number;
  readonly trains: readonly IDispatcherTrain[];
  readonly signals: readonly IDispatcherSignal[];
  readonly activeIncident: IDispatcherIncident | null;
  readonly shiftCompleted: boolean;
  readonly evaluatedGrade: DriverGrade;
  readonly score: number;
}

export interface ITrafficDispatcherController {
  reset(line: IMetroLineSpec): void;
  setActive(active: boolean, line: IMetroLineSpec): void;
  step(dtSec: number): { readonly incidentTriggeredNow: boolean; readonly shiftCompletedNow: boolean };
  dispatchTrain(direction: DispatcherTrackDirection, modelId?: TrainModelId): boolean;
  toggleSignalAspect(signalId: number): boolean;
  toggleTrainHold(trainId: string): boolean;
  resolveActiveIncident(): boolean;
  setTimeScale(scale: 1 | 3 | 10): void;
  finishShiftNow(): void;
  getState(): ITrafficDispatcherState;
}
