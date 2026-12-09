import type { ISimulationSnapshot } from '../../engine/core';
import {
  applyReplayFrameToSnapshot,
  REPLAY_MAX_FRAMES,
  REPLAY_SAMPLE_INTERVAL_SEC,
  REPLAY_WINDOW_SEC,
  type IReplayBufferController,
  type IReplayFrame,
  type IReplayPlaybackState,
  type ReplayCameraPreset,
  type ReplaySpeedMultiplier,
} from './replayBufferTypes';

export {
  applyReplayFrameToSnapshot,
  REPLAY_MAX_FRAMES,
  REPLAY_SAMPLE_INTERVAL_SEC,
  REPLAY_WINDOW_SEC,
  type IReplayBufferController,
  type IReplayFrame,
  type IReplayPlaybackState,
  type ReplayCameraPreset,
  type ReplaySpeedMultiplier,
};

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function captureFrameFromSnapshot(s: ISimulationSnapshot): IReplayFrame {
  return {
    timeSec: s.elapsedTimeSec, positionM: s.kinematics.positionM,
    speedMs: s.kinematics.speedMs, speedKmh: s.kinematics.speedKmh,
    throttle: s.kinematics.throttle, serviceBrake: s.kinematics.serviceBrake,
    emergencyBrake: s.kinematics.emergencyBrake, leverTarget: s.leverTarget,
    openDoorSide: s.openDoorSide, doorState: s.doorState,
    headlightMode: s.headlightMode, cabLightOn: s.cabLightOn, sunVisorDown: s.sunVisorDown,
    wiperPhaseRad: s.weather.wiperPhaseRad, sparkIntensity: s.lightingEffects.sparkIntensity,
    sparkSide: s.lightingEffects.sparkSide, sparkEventId: s.lightingEffects.sparkEventId,
    wheelSlipActive: s.weather.wheelSlipActive, stationIndex: s.currentStation.stationIndex,
    oncomingActive: s.oncomingTrain.active, oncomingPosM: s.oncomingTrain.positionM,
    oncomingDoorsOpen: s.oncomingTrain.doorsOpen, oncomingDoorSide: s.oncomingTrain.doorSide,
    oncomingHeadlightsOn: s.oncomingTrain.headlightsOn,
    leadingActive: s.leadingTrain.active, leadingPosM: s.leadingTrain.positionM,
    leadingDoorsOpen: s.leadingTrain.doorsOpen, leadingDoorSide: s.leadingTrain.doorSide,
    leadingHeadlightsOn: s.leadingTrain.headlightsOn,
  };
}

function interpolateFrames(a: IReplayFrame, b: IReplayFrame, t: number): IReplayFrame {
  if (t <= 0.001) return a;
  if (t >= 0.999) return b;
  const pick = t < 0.5 ? a : b;
  return {
    ...pick,
    timeSec: lerp(a.timeSec, b.timeSec, t),
    positionM: lerp(a.positionM, b.positionM, t),
    speedMs: lerp(a.speedMs, b.speedMs, t),
    speedKmh: lerp(a.speedKmh, b.speedKmh, t),
    throttle: lerp(a.throttle, b.throttle, t),
    serviceBrake: lerp(a.serviceBrake, b.serviceBrake, t),
    leverTarget: lerp(a.leverTarget, b.leverTarget, t),
    oncomingPosM: a.oncomingActive && b.oncomingActive ? lerp(a.oncomingPosM, b.oncomingPosM, t) : pick.oncomingPosM,
    leadingPosM: a.leadingActive && b.leadingActive ? lerp(a.leadingPosM, b.leadingPosM, t) : pick.leadingPosM,
  };
}

export class ReplayBufferSystem implements IReplayBufferController {
  private readonly frames: IReplayFrame[] = [];
  private lastSampleTimeSec = -999;
  private active = false;
  private playing = false;
  private speedMultiplier: ReplaySpeedMultiplier = 1;
  private cursorSec = 0;
  private cameraPreset: ReplayCameraPreset = 'exterior';

  public clear(): void {
    this.frames.length = 0;
    this.lastSampleTimeSec = -999;
    this.active = false;
    this.playing = false;
    this.cursorSec = 0;
  }

  public record(snapshot: ISimulationSnapshot): void {
    if (this.active || snapshot.phase !== 'playing') return;
    if (snapshot.elapsedTimeSec - this.lastSampleTimeSec < REPLAY_SAMPLE_INTERVAL_SEC && this.frames.length > 0) return;
    this.lastSampleTimeSec = snapshot.elapsedTimeSec;
    this.frames.push(captureFrameFromSnapshot(snapshot));
    const cutoffTime = snapshot.elapsedTimeSec - REPLAY_WINDOW_SEC;
    while (this.frames.length > REPLAY_MAX_FRAMES || (this.frames.length > 2 && this.frames[0].timeSec < cutoffTime)) {
      this.frames.shift();
    }
  }

  public startReplay(): boolean {
    if (this.frames.length < 2) return false;
    this.active = true;
    this.playing = true;
    this.cursorSec = 0;
    return true;
  }

  public stopReplay(): void { this.active = false; this.playing = false; }
  public togglePlay(): boolean { this.playing = !this.playing; return this.playing; }
  public setSpeedMultiplier(speed: ReplaySpeedMultiplier): void { this.speedMultiplier = speed; }
  public setCameraPreset(preset: ReplayCameraPreset): void { this.cameraPreset = preset; }

  public seekProgress(progress01: number): IReplayFrame | null {
    const dur = this.getDurationSec();
    this.cursorSec = Math.max(0, Math.min(dur, progress01 * dur));
    return this.sampleAtCursor();
  }

  public stepPlayback(dtSec: number): IReplayFrame | null {
    if (!this.active || this.frames.length === 0) return null;
    const dur = this.getDurationSec();
    if (this.playing && dur > 0) {
      this.cursorSec += Math.max(0, dtSec) * this.speedMultiplier;
      if (this.cursorSec >= dur) this.cursorSec = 0;
    }
    return this.sampleAtCursor();
  }

  public getState(): IReplayPlaybackState {
    return {
      active: this.active, playing: this.playing, speedMultiplier: this.speedMultiplier,
      cursorSec: this.cursorSec, durationSec: this.getDurationSec(),
      frameCount: this.frames.length, cameraPreset: this.cameraPreset,
      activeFrame: this.active ? this.sampleAtCursor() : null,
    };
  }

  private getDurationSec(): number {
    if (this.frames.length < 2) return 0;
    return Math.max(0.1, this.frames[this.frames.length - 1].timeSec - this.frames[0].timeSec);
  }

  private sampleAtCursor(): IReplayFrame | null {
    if (this.frames.length === 0) return null;
    if (this.frames.length === 1) return this.frames[0];
    const targetTime = this.frames[0].timeSec + this.cursorSec;
    for (let i = 0; i < this.frames.length - 1; i += 1) {
      const a = this.frames[i];
      const b = this.frames[i + 1];
      if (targetTime <= b.timeSec) {
        const span = Math.max(1e-4, b.timeSec - a.timeSec);
        return interpolateFrames(a, b, Math.max(0, Math.min(1, (targetTime - a.timeSec) / span)));
      }
    }
    return this.frames[this.frames.length - 1];
  }
}
