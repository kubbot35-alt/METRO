import type { DoorSide } from '../types/stationTypes';
import type { TrainModelId } from '../types/trainTypes';
import type { ISemaphoreState } from '../types/systemTypes';

export type TrailingTrainMode = 'cruise' | 'caution' | 'queued-s1' | 'station-hold';

export interface ITrailingTrainState {
  readonly id: string;
  readonly modelId: TrainModelId;
  readonly positionM: number;
  readonly speedMs: number;
  readonly speedKmh: number;
  readonly mode: TrailingTrainMode;
  readonly queuedAtSignal: boolean;
  readonly distanceBehindPlayerM: number;
  readonly blocksBehindPlayer: number;
  readonly headlightsOn: boolean;
  readonly doorsOpen: boolean;
  readonly doorSide: DoorSide;
}

export interface ITrailingTrafficQueueState {
  readonly active: boolean;
  readonly trains: readonly ITrailingTrainState[];
  readonly queuedCount: number;
  readonly delayUrgencySec: number;
  readonly dispatcherUrgeCount: number;
  readonly targetHeadwaySec: number;
}

export interface ITrailingTrafficStepInput {
  readonly enabled: boolean;
  readonly playerPositionM: number;
  readonly playerSpeedKmh: number;
  readonly signals: readonly ISemaphoreState[];
  readonly targetHeadwaySec: number;
  readonly dtSec: number;
}

export interface ITrailingTrafficStepResult {
  readonly dispatcherUrgeTriggeredNow: boolean;
  readonly queuedCount: number;
  readonly urgencyMessagePl: string | null;
  readonly urgencyMessageEn: string | null;
}

export interface ITrailingTrafficQueueController {
  reset(): void;
  step(input: ITrailingTrafficStepInput): ITrailingTrafficStepResult;
  getState(): ITrailingTrafficQueueState;
}
