import type { IFreeCamDroneState } from '../../domain/freeCamDroneController';
import { RailfanCameraDirector } from '../../domain/railfanCameraDirector';
import { applyReplayFrameToSnapshot, type IReplayPlaybackState } from '../../domain/replayBufferSystem';
import { createIdleAudioEvents } from '../../domain/simulation/simulationHelpers';
import type { IPhotoMoveInput, ISimulationSnapshot } from '../../domain/types';
import type { IGameRuntimeRefs } from './types';

const EMPTY_DRONE_MOVE: IPhotoMoveInput = {
  forward: false, backward: false, left: false, right: false, up: false, down: false, boost: false,
};

const replayRailfanDirector = new RailfanCameraDirector();

export function stepActiveFreeCamDrone(
  refs: IGameRuntimeRefs,
  snap: ISimulationSnapshot,
  dt: number,
  setFreeCamState?: (s: IFreeCamDroneState) => void,
): void {
  if (!refs.freeCamActiveRef.current) {
    refs.renderer.current?.setFreeCamPose?.(null);
    return;
  }
  const move = refs.input.current?.getDroneMoveInput?.() ?? EMPTY_DRONE_MOVE;
  const prev = refs.freeCamController.current.getState();
  const next = refs.freeCamController.current.stepMovement(move, dt);
  refs.renderer.current?.setFreeCamPose?.(next, snap);
  if (next.x !== prev.x || next.y !== prev.y || next.z !== prev.z || next.boostActive !== prev.boostActive) {
    setFreeCamState?.(next);
  }
}

export function stepReplayPlaybackFrame(
  refs: IGameRuntimeRefs,
  dt: number,
  setReplayState?: (s: IReplayPlaybackState) => void,
  setFreeCamState?: (s: IFreeCamDroneState) => void,
  syncHud = false,
): void {
  const frame = refs.replaySystem.current.stepPlayback(dt);
  const state = refs.replaySystem.current.getState();
  const baseSnap = refs.sim.current.getSnapshot();
  let effectiveSnap = frame ? applyReplayFrameToSnapshot(baseSnap, frame, state.cameraPreset) : baseSnap;
  if (state.cameraPreset === 'railfan') {
    const anchorInput = {
      trainNoseZ: effectiveSnap.kinematics.positionM,
      travelDirection: 1 as const,
      speedMs: effectiveSnap.kinematics.speedMs * state.speedMultiplier,
      stations: effectiveSnap.stations,
      consistLengthM: effectiveSnap.rescueTowing.coupled ? 236 : 118,
    };
    const rfState = replayRailfanDirector.getState().active
      ? replayRailfanDirector.update(anchorInput)
      : replayRailfanDirector.activate(anchorInput);
    effectiveSnap = { ...effectiveSnap, phase: 'playing', railfanCamera: rfState };
    if (state.playing) {
      refs.audio.current?.update(effectiveSnap, createIdleAudioEvents());
    } else {
      refs.audio.current?.silence();
    }
  } else {
    if (replayRailfanDirector.getState().active) replayRailfanDirector.deactivate();
    refs.audio.current?.silence();
  }
  stepActiveFreeCamDrone(refs, effectiveSnap, dt, setFreeCamState);
  refs.renderer.current?.update(effectiveSnap, dt);
  refs.renderer.current?.render();
  if (syncHud || !state.playing) setReplayState?.(state);
}
