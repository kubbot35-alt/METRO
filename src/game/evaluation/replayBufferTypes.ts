import type { ISimulationSnapshot } from '../../engine/core';
import type { DoorSide, DoorState, HeadlightMode } from '../../engine/types';

export const REPLAY_WINDOW_SEC = 30;
export const REPLAY_SAMPLE_INTERVAL_SEC = 0.1;
export const REPLAY_MAX_FRAMES = 305;

export type ReplaySpeedMultiplier = 0.25 | 0.5 | 1;
export type ReplayCameraPreset = 'cab' | 'station' | 'exterior' | 'cinematic' | 'railfan';

export interface IReplayFrame {
  readonly timeSec: number;
  readonly positionM: number;
  readonly speedMs: number;
  readonly speedKmh: number;
  readonly throttle: number;
  readonly serviceBrake: number;
  readonly emergencyBrake: boolean;
  readonly leverTarget: number;
  readonly openDoorSide: DoorSide | null;
  readonly doorState: DoorState;
  readonly headlightMode: HeadlightMode;
  readonly cabLightOn: boolean;
  readonly sunVisorDown?: boolean;
  readonly wiperPhaseRad: number;
  readonly sparkIntensity: number;
  readonly sparkSide: DoorSide;
  readonly sparkEventId: number;
  readonly wheelSlipActive: boolean;
  readonly stationIndex: number;
  readonly oncomingActive: boolean;
  readonly oncomingPosM: number;
  readonly oncomingDoorsOpen: boolean;
  readonly oncomingDoorSide: DoorSide | null;
  readonly oncomingHeadlightsOn: boolean;
  readonly leadingActive: boolean;
  readonly leadingPosM: number;
  readonly leadingDoorsOpen: boolean;
  readonly leadingDoorSide: DoorSide | null;
  readonly leadingHeadlightsOn: boolean;
}

export interface IReplayPlaybackState {
  readonly active: boolean;
  readonly playing: boolean;
  readonly speedMultiplier: ReplaySpeedMultiplier;
  readonly cursorSec: number;
  readonly durationSec: number;
  readonly frameCount: number;
  readonly cameraPreset: ReplayCameraPreset;
  readonly activeFrame: IReplayFrame | null;
}

export interface IReplayBufferController {
  record(snapshot: ISimulationSnapshot): void;
  clear(): void;
  startReplay(): boolean;
  stopReplay(): void;
  togglePlay(): boolean;
  setSpeedMultiplier(speed: ReplaySpeedMultiplier): void;
  seekProgress(progress01: number): IReplayFrame | null;
  setCameraPreset(preset: ReplayCameraPreset): void;
  stepPlayback(dtSec: number): IReplayFrame | null;
  getState(): IReplayPlaybackState;
}

export function applyReplayFrameToSnapshot(
  base: ISimulationSnapshot,
  frame: IReplayFrame,
  cameraModeOverride?: ReplayCameraPreset,
): ISimulationSnapshot {
  return {
    ...base,
    elapsedTimeSec: frame.timeSec,
    cameraMode: cameraModeOverride ?? base.cameraMode,
    kinematics: {
      ...base.kinematics, positionM: frame.positionM, speedMs: frame.speedMs, speedKmh: frame.speedKmh,
      throttle: frame.throttle, serviceBrake: frame.serviceBrake, emergencyBrake: frame.emergencyBrake,
    },
    leverTarget: frame.leverTarget, openDoorSide: frame.openDoorSide, doorState: frame.doorState,
    headlightMode: frame.headlightMode, headlightsOn: frame.headlightMode !== 'off', cabLightOn: frame.cabLightOn,
    sunVisorDown: frame.sunVisorDown ?? false,
    weather: { ...base.weather, wiperPhaseRad: frame.wiperPhaseRad, wheelSlipActive: frame.wheelSlipActive },
    lightingEffects: { ...base.lightingEffects, sparkIntensity: frame.sparkIntensity, sparkSide: frame.sparkSide, sparkEventId: frame.sparkEventId },
    oncomingTrain: { ...base.oncomingTrain, active: frame.oncomingActive, positionM: frame.oncomingPosM, doorsOpen: frame.oncomingDoorsOpen, doorSide: frame.oncomingDoorSide, headlightsOn: frame.oncomingHeadlightsOn },
    leadingTrain: { ...base.leadingTrain, active: frame.leadingActive, positionM: frame.leadingPosM, doorsOpen: frame.leadingDoorsOpen, doorSide: frame.leadingDoorSide, headlightsOn: frame.leadingHeadlightsOn },
  };
}
