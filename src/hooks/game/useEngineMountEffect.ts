import { useEffect, useRef, useState, type RefObject } from 'react';
import { MetroAudioEngine } from '../../audio/metroAudioEngine';
import { WebSpeechAnnouncer } from '../../audio/speechAnnouncer';
import type { CabControlId, ICabHoverTooltip } from '../../domain/cabControlsCatalog';
import type { ColdDarkStepId, DoorSide, IGamepadStatus } from '../../domain/types';
import type { WalkInteractableId } from '../../domain/walkAroundTypes';
import { BrowserGamepadController } from '../../input/gamepadController';
import { KeyboardInputController } from '../../input/keyboardInputController';
import { MetroSceneRenderer } from '../../scene/metroSceneRenderer';
import { cancelBrowserSpeechSynthesis, sharedAudioBus } from '../../core/audio/audioBus';
import { safeExitPointerLock } from '../../input/pointerLockGuard';
import { attachGamepad, attachKeyboard, configureRendererAndAudio, invokePauseToggle } from './engineMountSetup';
import { SimulationFrameRunner, type IFrameRunnerCallbacks } from './simulationFrameRunner';
import type { IGamepadToastState, IGameRuntimeRefs } from './types';

export interface IEngineMountCallbacks extends Omit<IFrameRunnerCallbacks, 'handlePauseToggle'> {
  readonly onPreloaderStage?: (stageIndex: number, done: boolean) => void;
  readonly setGamepadStatus: (status: IGamepadStatus) => void;
  readonly setGamepadToast: (toast: IGamepadToastState | null) => void;
  readonly startGame: () => void;
  readonly cycleHudMode: () => void;
  readonly toggleHelp: () => void;
  readonly togglePhotoMode: () => void;
  readonly toggleFreeCam: () => void;
  readonly exitFreeCam: () => void;
  readonly toggleReplay: () => void;
  readonly exitReplay: () => void;
  readonly toggleReplayPlay: () => void;
  readonly stepReplaySeek: (dir: -1 | 1) => void;
  readonly setReplayCameraPreset?: (preset: import('../../domain/replayBufferTypes').ReplayCameraPreset) => void;
  readonly toggleRailfanCamera?: () => void;
  readonly toggleCctvPreview: () => void;
  readonly togglePaPanel: () => void;
  readonly toggleCabRadioFromKey: () => void;
  readonly closeCabRadio: () => void;
  readonly handleWalkAroundOrCzuwakKey: () => void;
  readonly exitWalkAround: () => void;
  readonly interactWalkAround: (target?: WalkInteractableId) => void;
  readonly toggleDispatchMap: () => void;
  readonly closeDispatchMap: () => void;
  readonly toggleTcmsPanel: () => void;
  readonly closeTcmsPanel: () => void;
  readonly triggerCabSwitch: () => void;
  readonly advanceTurnaroundProcedure: () => void;
  readonly toggleMute: () => void;
  readonly restartGame: () => void;
  readonly pauseGame: () => void;
  readonly resumeGame: () => void;
  readonly exitPhotoMode: () => void;
  readonly closePaPanel: () => void;
  readonly closeSettings: () => void;
  readonly closeHelp: () => void;
  readonly handle3dMonitorClick: (side: DoorSide) => void;
  readonly setCabHoverTooltip: (tooltip: ICabHoverTooltip | null) => void;
  readonly handle3dCabControlClick: (controlId: CabControlId) => void;
  readonly toggleMcbBreaker: (id: import('../../domain/equipmentCabinetSystem').McbCircuitId) => void;
  readonly triggerColdDarkStep: (step: ColdDarkStepId) => void;
  readonly toggleFlashlight?: () => void;
  readonly selectMuseumHotspot?: (id: import('../../domain/museumXrayCatalog').MuseumHotspotId) => void;
  readonly orbitMuseumByDelta?: (yawDelta: number, pitchDelta: number, zoomDelta: number) => void;
}

function createDynamicRunnerCallbacks(refs: IGameRuntimeRefs, cbRef: RefObject<IEngineMountCallbacks>): IFrameRunnerCallbacks {
  return {
    setFps: (v) => cbRef.current.setFps(v),
    setSnapshot: (v) => cbRef.current.setSnapshot(v),
    setPhotoState: (v) => cbRef.current.setPhotoState(v),
    setRouteDirection: (v) => cbRef.current.setRouteDirection(v),
    setStartStationIndex: (v) => cbRef.current.setStartStationIndex(v),
    setActiveGhostRecord: (v) => cbRef.current.setActiveGhostRecord(v),
    setDriverProfile: (v) => cbRef.current.setDriverProfile(v),
    setLastCourseXpReward: (v) => cbRef.current.setLastCourseXpReward(v),
    setLeaderboard: (v) => cbRef.current.setLeaderboard(v),
    setIsNewRecord: (v) => cbRef.current.setIsNewRecord(v),
    setUnlockedAchievements: (v) => cbRef.current.setUnlockedAchievements(v),
    setAchievementToast: (v) => cbRef.current.setAchievementToast(v),
    setDailyShiftState: (v) => cbRef.current.setDailyShiftState?.(v),
    setWeeklyRosterState: (v) => cbRef.current.setWeeklyRosterState?.(v),
    setLastTachographRecord: (v) => cbRef.current.setLastTachographRecord?.(v),
    setReplayState: (v) => cbRef.current.setReplayState?.(v),
    setFreeCamState: (v) => cbRef.current.setFreeCamState?.(v),
    reloadDailyContractsFromStorage: () => cbRef.current.reloadDailyContractsFromStorage?.(),
    handlePauseToggle: () => invokePauseToggle(refs, cbRef.current),
  };
}

function toRuntimeError(err: unknown): Error {
  return err instanceof Error ? err : new Error(String(err || 'Unknown engine runtime error'));
}

function startEngineLoop(
  renderer: MetroSceneRenderer,
  runner: SimulationFrameRunner,
  onFatalError: (err: Error) => void,
): () => void {
  let active = true;
  let frameHandle = 0;
  let consecutiveErrors = 0;
  const tick = (): void => {
    if (!active) return;
    try {
      runner.step(performance.now());
      consecutiveErrors = 0;
    } catch (err) {
      consecutiveErrors += 1;
      console.error('[Metro Warszawa] Frame step error:', err);
      if (consecutiveErrors >= 3) {
        active = false;
        onFatalError(toRuntimeError(err));
        return;
      }
    }
    frameHandle = renderer.scheduleNextFrame(tick);
  };
  frameHandle = renderer.scheduleNextFrame(tick);
  return () => { active = false; renderer.cancelScheduledFrame(frameHandle); };
}

function createAndStoreSubsystems(refs: IGameRuntimeRefs) {
  const renderer = new MetroSceneRenderer();
  const audio = new MetroAudioEngine();
  const speech = new WebSpeechAnnouncer();
  const input = new KeyboardInputController();
  const gamepad = new BrowserGamepadController();
  (refs.renderer as { current: MetroSceneRenderer }).current = renderer;
  (refs.audio as { current: MetroAudioEngine }).current = audio;
  (refs.speech as { current: WebSpeechAnnouncer }).current = speech;
  (refs.input as { current: KeyboardInputController }).current = input;
  (refs.gamepad as { current: BrowserGamepadController }).current = gamepad;
  return { renderer, audio, speech, input, gamepad };
}

function attachEngineSubsystems(
  container: HTMLDivElement,
  refs: IGameRuntimeRefs,
  cbRef: RefObject<IEngineMountCallbacks>,
  toastTimerRef: RefObject<number | null>,
  onFatalError: (err: Error) => void,
): () => void {
  let disposed = false;
  let stopLoop: (() => void) | null = null;
  let rafId = 0;
  let timerId = 0;
  const { renderer, audio, speech, input, gamepad } = createAndStoreSubsystems(refs);
  sharedAudioBus.registerActiveEndpoint('metro-audio', audio);
  cbRef.current.onPreloaderStage?.(0, false);
  rafId = window.requestAnimationFrame(() => {
    if (disposed) return;
    try {
      cbRef.current.onPreloaderStage?.(1, false);
      configureRendererAndAudio(container, refs, cbRef, renderer, audio);
      cbRef.current.onPreloaderStage?.(2, false);
      timerId = window.setTimeout(() => {
        if (disposed) return;
        try {
          cbRef.current.onPreloaderStage?.(3, false);
          attachGamepad(cbRef, gamepad, toastTimerRef);
          attachKeyboard(refs, cbRef, input);
          const runner = new SimulationFrameRunner(refs, createDynamicRunnerCallbacks(refs, cbRef));
          stopLoop = startEngineLoop(renderer, runner, onFatalError);
          cbRef.current.onPreloaderStage?.(4, true);
        } catch (err) {
          onFatalError(toRuntimeError(err));
        }
      }, 24);
    } catch (err) {
      onFatalError(toRuntimeError(err));
    }
  });
  return () => {
    disposed = true;
    window.cancelAnimationFrame(rafId);
    window.clearTimeout(timerId);
    stopLoop?.();
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    if (refs.hudToastTimerRef.current !== null) window.clearTimeout(refs.hudToastTimerRef.current);
    safeExitPointerLock();
    cancelBrowserSpeechSynthesis();
    sharedAudioBus.unregisterActiveEndpoint('metro-audio');
    gamepad.detach(); input.detach(); speech.dispose(); audio.dispose(); renderer.dispose();
    (refs.renderer as { current: MetroSceneRenderer | null }).current = null;
    (refs.audio as { current: MetroAudioEngine | null }).current = null;
    (refs.speech as { current: WebSpeechAnnouncer | null }).current = null;
    (refs.input as { current: KeyboardInputController | null }).current = null;
    (refs.gamepad as { current: BrowserGamepadController | null }).current = null;
  };
}

export function useEngineMountEffect(
  mountRef: RefObject<HTMLDivElement | null>,
  refs: IGameRuntimeRefs,
  callbacksRef: RefObject<IEngineMountCallbacks>,
): void {
  const toastTimerRef = useRef<number | null>(null);
  const [fatalError, setFatalError] = useState<Error | null>(null);
  if (fatalError) {
    throw fatalError;
  }
  useEffect(() => {
    const container = mountRef.current;
    if (!container) return undefined;
    return attachEngineSubsystems(container, refs, callbacksRef, toastTimerRef, setFatalError);
  }, [callbacksRef, mountRef, refs]);
}
