import type { IFreeCamDroneState } from '../../domain/freeCamDroneController';
import { applyReplayFrameToSnapshot, type IReplayPlaybackState } from '../../domain/replayBufferSystem';
import type { IPhotoMoveInput, ISimulationSnapshot } from '../../domain/types';
import type { IGameRuntimeRefs } from './types';

const EMPTY_DRONE_MOVE: IPhotoMoveInput = {
  forward: false, backward: false, left: false, right: false, up: false, down: false, boost: false,
};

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
  refs.audio.current?.silence();
  const frame = refs.replaySystem.current.stepPlayback(dt);
  const state = refs.replaySystem.current.getState();
  const baseSnap = refs.sim.current.getSnapshot();
  const effectiveSnap = frame ? applyReplayFrameToSnapshot(baseSnap, frame, state.cameraPreset) : baseSnap;
  stepActiveFreeCamDrone(refs, effectiveSnap, dt, setFreeCamState);
  refs.renderer.current?.update(effectiveSnap, dt);
  refs.renderer.current?.render();
  if (syncHud || !state.playing) setReplayState?.(state);
}
