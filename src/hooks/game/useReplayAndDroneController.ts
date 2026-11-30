import { useCallback, useEffect, useMemo, useState } from 'react';
import type { IFreeCamDroneState } from '../../domain/freeCamDroneController';
import {
  applyReplayFrameToSnapshot,
  type IReplayPlaybackState,
  type ReplayCameraPreset,
  type ReplaySpeedMultiplier,
} from '../../domain/replayBufferSystem';
import type { ISimulationSnapshot } from '../../domain/types';
import type { IGameRuntimeRefs } from './types';

export interface IReplayAndDroneController {
  readonly replayState: IReplayPlaybackState;
  readonly freeCamState: IFreeCamDroneState;
  setReplayState: (s: IReplayPlaybackState) => void;
  setFreeCamState: (s: IFreeCamDroneState) => void;
  toggleReplay: () => void;
  exitReplay: () => void;
  toggleReplayPlay: () => void;
  setReplaySpeed: (speed: ReplaySpeedMultiplier) => void;
  seekReplayProgress: (progress01: number) => void;
  stepReplaySeek: (dir: -1 | 1) => void;
  setReplayCameraPreset: (preset: ReplayCameraPreset) => void;
  toggleFreeCam: () => void;
  exitFreeCam: () => void;
}

function resolveCurrentEffectiveSnapshot(refs: IGameRuntimeRefs): ISimulationSnapshot {
  const base = refs.sim.current.getSnapshot();
  const rs = refs.replaySystem.current.getState();
  return rs.active && rs.activeFrame ? applyReplayFrameToSnapshot(base, rs.activeFrame, rs.cameraPreset) : base;
}

function attachDroneDragLook(
  refs: IGameRuntimeRefs,
  setFreeCamState: (s: IFreeCamDroneState) => void,
): () => void {
  const drag = { active: false, x: 0, y: 0 };
  const onDown = (e: PointerEvent): void => {
    if ((e.target as HTMLElement | null)?.closest('button,input,[data-testid="replay-player-bar"],[data-testid="freecam-hud-pill"]')) return;
    drag.active = true; drag.x = e.clientX; drag.y = e.clientY;
  };
  const onMove = (e: PointerEvent): void => {
    if (!drag.active) return;
    const next = refs.freeCamController.current.applyLookDelta(e.clientX - drag.x, e.clientY - drag.y);
    drag.x = e.clientX; drag.y = e.clientY;
    setFreeCamState(next);
    refs.renderer.current?.setFreeCamPose?.(next, resolveCurrentEffectiveSnapshot(refs));
  };
  const onUp = (): void => { drag.active = false; };
  window.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove);
  window.addEventListener('pointerup', onUp);
  window.addEventListener('blur', onUp);
  return () => {
    window.removeEventListener('pointerdown', onDown);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('blur', onUp);
  };
}

export function useReplayAndDroneController(
  refs: IGameRuntimeRefs,
  setSnapshot: (s: ISimulationSnapshot) => void,
  syncNow: () => void,
): IReplayAndDroneController {
  const [replayState, setReplayState] = useState<IReplayPlaybackState>(() => refs.replaySystem.current.getState());
  const [freeCamState, setFreeCamState] = useState<IFreeCamDroneState>(() => refs.freeCamController.current.getState());

  const exitFreeCam = useCallback((): void => {
    if (!refs.freeCamActiveRef.current) return;
    (refs.freeCamActiveRef as { current: boolean }).current = false;
    document.body.dataset.freeCam = '0';
    const next = refs.freeCamController.current.exit();
    setFreeCamState(next);
    refs.input.current?.clearHeld();
    refs.renderer.current?.setFreeCamPose?.(null);
    syncNow();
  }, [refs, syncNow]);

  const toggleFreeCam = useCallback((): void => {
    if (refs.freeCamActiveRef.current) return exitFreeCam();
    if (refs.photoModeActiveRef.current) return;
    const snap = resolveCurrentEffectiveSnapshot(refs);
    if (!refs.replayActiveRef.current && snap.phase !== 'playing') return;
    const anchor = refs.renderer.current?.getFreeCamAnchorPose?.(snap);
    if (!anchor) return;
    refs.input.current?.clearHeld();
    const entered = refs.freeCamController.current.enter(anchor.x, anchor.y, anchor.z, anchor.yaw, anchor.pitch);
    (refs.freeCamActiveRef as { current: boolean }).current = true;
    document.body.dataset.freeCam = '1';
    setFreeCamState(entered);
    refs.renderer.current?.setFreeCamPose?.(entered, snap);
    refs.renderer.current?.render();
  }, [exitFreeCam, refs]);

  const exitReplay = useCallback((): void => {
    if (!refs.replayActiveRef.current) return;
    if (refs.freeCamActiveRef.current) {
      (refs.freeCamActiveRef as { current: boolean }).current = false;
      document.body.dataset.freeCam = '0';
      setFreeCamState(refs.freeCamController.current.exit());
      refs.renderer.current?.setFreeCamPose?.(null);
    }
    (refs.replayActiveRef as { current: boolean }).current = false;
    document.body.dataset.replayMode = '0';
    refs.replaySystem.current.stopReplay();
    refs.input.current?.clearHeld();
    if (!refs.replayEnteredFromPausedRef.current && refs.sim.current.getSnapshot().phase === 'paused') {
      refs.sim.current.resume();
      refs.audio.current?.unlock();
    }
    setReplayState(refs.replaySystem.current.getState());
    syncNow();
  }, [refs, syncNow]);

  const toggleReplay = useCallback((): void => {
    if (refs.replayActiveRef.current) return exitReplay();
    const base = refs.sim.current.getSnapshot();
    if (refs.photoModeActiveRef.current || (base.phase !== 'playing' && base.phase !== 'paused')) return;
    if (!refs.replaySystem.current.startReplay()) return;
    (refs.replayEnteredFromPausedRef as { current: boolean }).current = base.phase === 'paused';
    if (base.phase === 'playing') refs.sim.current.pause();
    refs.audio.current?.silence();
    refs.speech.current?.stop();
    refs.input.current?.clearHeld();
    (refs.replayActiveRef as { current: boolean }).current = true;
    document.body.dataset.replayMode = '1';
    setReplayState(refs.replaySystem.current.getState());
    setSnapshot(refs.sim.current.getSnapshot());
  }, [exitReplay, refs, setSnapshot]);

  const playbackActions = useMemo(() => ({
    toggleReplayPlay: (): void => { refs.replaySystem.current.togglePlay(); setReplayState(refs.replaySystem.current.getState()); },
    setReplaySpeed: (speed: ReplaySpeedMultiplier): void => { refs.replaySystem.current.setSpeedMultiplier(speed); setReplayState(refs.replaySystem.current.getState()); },
    seekReplayProgress: (p: number): void => { refs.replaySystem.current.seekProgress(p); setReplayState(refs.replaySystem.current.getState()); },
    stepReplaySeek: (dir: -1 | 1): void => {
      const st = refs.replaySystem.current.getState();
      if (st.durationSec <= 0) return;
      refs.replaySystem.current.seekProgress((st.cursorSec + dir * 2.0) / st.durationSec);
      setReplayState(refs.replaySystem.current.getState());
    },
    setReplayCameraPreset: (preset: ReplayCameraPreset): void => {
      if (refs.freeCamActiveRef.current) exitFreeCam();
      refs.replaySystem.current.setCameraPreset(preset);
      setReplayState(refs.replaySystem.current.getState());
    },
  }), [exitFreeCam, refs]);

  useEffect(() => (freeCamState.active ? attachDroneDragLook(refs, setFreeCamState) : undefined), [freeCamState.active, refs]);

  return {
    replayState, freeCamState, setReplayState, setFreeCamState,
    toggleReplay, exitReplay, toggleFreeCam, exitFreeCam, ...playbackActions,
  };
}
