import type { TrainModelId } from '../types/trainTypes';
import type { ISemaphoreState } from '../types/systemTypes';
import type {
  ITrailingTrafficQueueController,
  ITrailingTrafficQueueState,
  ITrailingTrafficStepInput,
  ITrailingTrafficStepResult,
  ITrailingTrainState,
  TrailingTrainMode,
} from './trailingTrafficQueueTypes';

const TRAILING_MODELS: readonly TrainModelId[] = ['varsovia', 'alstom', 'inspiro', 'seria81'];
const CONSIST_LENGTH_M = 117;
const SAFE_STOP_GAP_M = 58;
const CAUTION_GAP_M = 210;
const MAX_AI_SPEED_MS = 19.5;
const AI_ACCEL_MS2 = 0.85;
const AI_BRAKE_MS2 = 1.25;
const BLOCK_SPAN_M = 320;
const URGE_TRIGGER_SEC = 10;
const URGE_COOLDOWN_SEC = 34;

interface IMutableTrailingTrain {
  readonly id: string;
  readonly modelId: TrainModelId;
  positionM: number;
  speedMs: number;
  mode: TrailingTrainMode;
  queuedAtSignal: boolean;
}

function computeSpacingFromHeadway(targetHeadwaySec: number): number {
  const clamped = Math.max(120, Math.min(480, targetHeadwaySec));
  return Math.round(330 + ((clamped - 120) / 360) * 420);
}

function findStopSignalAhead(
  trainPosM: number,
  leaderTailM: number,
  signals: readonly ISemaphoreState[],
): number | null {
  let stopM: number | null = null;
  for (let i = 0; i < signals.length; i += 1) {
    const sigM = signals[i].distanceM;
    if (sigM > trainPosM - 2 && sigM < leaderTailM - 15) {
      if (leaderTailM - sigM <= BLOCK_SPAN_M + 40) {
        stopM = stopM === null ? sigM - 14 : Math.min(stopM, sigM - 14);
      }
    }
  }
  return stopM;
}

function computeTargetSpeedMs(
  trainPosM: number,
  leaderPosM: number,
  signals: readonly ISemaphoreState[],
): { readonly targetSpeedMs: number; readonly mode: TrailingTrainMode; readonly queuedAtSignal: boolean } {
  const leaderTailM = leaderPosM - CONSIST_LENGTH_M;
  const rawGapM = leaderTailM - trainPosM;
  const sigStopM = findStopSignalAhead(trainPosM, leaderTailM, signals);
  const stopDistM = sigStopM !== null ? Math.min(rawGapM - SAFE_STOP_GAP_M, sigStopM - trainPosM) : rawGapM - SAFE_STOP_GAP_M;
  if (stopDistM <= 24) {
    return { targetSpeedMs: 0, mode: 'queued-s1', queuedAtSignal: true };
  }
  if (stopDistM <= CAUTION_GAP_M) {
    const ratio = Math.max(0.16, Math.min(1, (stopDistM - 24) / (CAUTION_GAP_M - 24)));
    return { targetSpeedMs: MAX_AI_SPEED_MS * ratio * 0.78, mode: 'caution', queuedAtSignal: false };
  }
  return { targetSpeedMs: MAX_AI_SPEED_MS, mode: 'cruise', queuedAtSignal: false };
}

function stepSingleTrain(
  train: IMutableTrailingTrain,
  leaderPosM: number,
  signals: readonly ISemaphoreState[],
  dtSec: number,
): void {
  const guidance = computeTargetSpeedMs(train.positionM, leaderPosM, signals);
  if (train.speedMs < guidance.targetSpeedMs) {
    train.speedMs = Math.min(guidance.targetSpeedMs, train.speedMs + AI_ACCEL_MS2 * dtSec);
  } else {
    train.speedMs = Math.max(guidance.targetSpeedMs, train.speedMs - AI_BRAKE_MS2 * dtSec);
  }
  train.positionM += train.speedMs * dtSec;
  const maxAllowedPos = leaderPosM - CONSIST_LENGTH_M - SAFE_STOP_GAP_M;
  if (train.positionM > maxAllowedPos) {
    train.positionM = maxAllowedPos;
    train.speedMs = 0;
  }
  train.mode = train.speedMs < 0.35 && guidance.queuedAtSignal ? 'queued-s1' : guidance.mode;
  train.queuedAtSignal = train.mode === 'queued-s1';
}

function toImmutableTrain(t: IMutableTrailingTrain, playerPosM: number): ITrailingTrainState {
  const distBehind = Math.max(0, playerPosM - t.positionM);
  return {
    id: t.id, modelId: t.modelId, positionM: t.positionM, speedMs: t.speedMs, speedKmh: t.speedMs * 3.6,
    mode: t.mode, queuedAtSignal: t.queuedAtSignal, distanceBehindPlayerM: distBehind,
    blocksBehindPlayer: Math.max(1, Math.ceil(distBehind / BLOCK_SPAN_M)),
    headlightsOn: true, doorsOpen: false, doorSide: 'left',
  };
}

export class TrailingTrafficQueueSystem implements ITrailingTrafficQueueController {
  private trains: IMutableTrailingTrain[] = [];
  private active = false;
  private delayUrgencySec = 0;
  private urgeCooldownSec = 0;
  private dispatcherUrgeCount = 0;
  private targetHeadwaySec = 180;
  private lastPlayerPosM = 0;

  public reset(): void {
    this.trains = [];
    this.active = false;
    this.delayUrgencySec = 0;
    this.urgeCooldownSec = 0;
    this.dispatcherUrgeCount = 0;
    this.lastPlayerPosM = 0;
  }

  public step(input: ITrailingTrafficStepInput): ITrailingTrafficStepResult {
    this.targetHeadwaySec = input.targetHeadwaySec;
    this.lastPlayerPosM = input.playerPositionM;
    if (!input.enabled || input.playerPositionM < 180) {
      this.active = false;
      this.trains = [];
      this.delayUrgencySec = 0;
      return { dispatcherUrgeTriggeredNow: false, queuedCount: 0, urgencyMessagePl: null, urgencyMessageEn: null };
    }
    this.ensureFleetInitialized(input.playerPositionM, input.targetHeadwaySec);
    this.active = true;
    const dt = Math.max(0, Math.min(input.dtSec, 0.1));
    this.advanceFleet(input.playerPositionM, input.signals, dt);
    return this.evaluateQueueUrgency(input.playerSpeedKmh, dt);
  }

  public getState(): ITrailingTrafficQueueState {
    const immutable = this.trains.map((t) => toImmutableTrain(t, this.lastPlayerPosM));
    return {
      active: this.active && immutable.length > 0,
      trains: immutable,
      queuedCount: immutable.filter((t) => t.queuedAtSignal).length,
      delayUrgencySec: this.delayUrgencySec,
      dispatcherUrgeCount: this.dispatcherUrgeCount,
      targetHeadwaySec: this.targetHeadwaySec,
    };
  }

  private ensureFleetInitialized(playerPosM: number, headwaySec: number): void {
    if (this.trains.length > 0) return;
    const spacingM = computeSpacingFromHeadway(headwaySec);
    const count = headwaySec <= 210 ? 3 : 2;
    this.trains = Array.from({ length: count }, (_, idx) => ({
      id: `T1-AI-${idx + 1}`,
      modelId: TRAILING_MODELS[idx % TRAILING_MODELS.length],
      positionM: playerPosM - spacingM * (idx + 1),
      speedMs: 14,
      mode: 'cruise',
      queuedAtSignal: false,
    }));
  }

  private advanceFleet(playerPosM: number, signals: readonly ISemaphoreState[], dt: number): void {
    const spacingM = computeSpacingFromHeadway(this.targetHeadwaySec);
    let leaderPos = playerPosM;
    for (let i = 0; i < this.trains.length; i += 1) {
      const train = this.trains[i];
      if (leaderPos - train.positionM > spacingM * 2.4) {
        train.positionM = leaderPos - spacingM * 1.4;
        train.speedMs = 15;
      }
      stepSingleTrain(train, leaderPos, signals, dt);
      leaderPos = train.positionM;
    }
  }

  private evaluateQueueUrgency(playerSpeedKmh: number, dt: number): ITrailingTrafficStepResult {
    const queuedCount = this.trains.filter((t) => t.queuedAtSignal).length;
    this.urgeCooldownSec = Math.max(0, this.urgeCooldownSec - dt);
    if (queuedCount > 0 && playerSpeedKmh < 8) {
      this.delayUrgencySec += dt;
    } else {
      this.delayUrgencySec = Math.max(0, this.delayUrgencySec - dt * 1.5);
    }
    if (queuedCount > 0 && this.delayUrgencySec >= URGE_TRIGGER_SEC && this.urgeCooldownSec <= 0) {
      this.dispatcherUrgeCount += 1;
      this.urgeCooldownSec = URGE_COOLDOWN_SEC;
      return {
        dispatcherUrgeTriggeredNow: true,
        queuedCount,
        urgencyMessagePl: `Dyspozytor [R]: Za tobą na semaforach S1 stoi już ${queuedCount} skład(y)! Narasta opóźnienie na linii — ruszaj niezwłocznie.`,
        urgencyMessageEn: `Dispatcher [R]: ${queuedCount} trailing train(s) queued at red S1 signals behind you! Line delay rising — depart promptly.`,
      };
    }
    return { dispatcherUrgeTriggeredNow: false, queuedCount, urgencyMessagePl: null, urgencyMessageEn: null };
  }
}
