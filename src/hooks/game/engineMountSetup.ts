import type { RefObject } from 'react';
import type { MetroAudioEngine } from '../../audio/metroAudioEngine';
import type { BrowserGamepadController } from '../../input/gamepadController';
import type { KeyboardInputController } from '../../input/keyboardInputController';
import { sanitizeKeyBindings } from '../../domain/keyBindings';
import type { MetroSceneRenderer } from '../../scene/metroSceneRenderer';
import type { IEngineMountCallbacks } from './useEngineMountEffect';
import type { IGameRuntimeRefs } from './types';

export function invokePauseToggle(refs: IGameRuntimeRefs, cb: IEngineMountCallbacks): void {
  if (refs.freeCamActiveRef.current) return cb.exitFreeCam();
  if (refs.replayActiveRef.current) return cb.exitReplay();
  if (refs.photoModeActiveRef.current) return cb.exitPhotoMode();
  if (refs.cabRadioOpenRef.current) return cb.closeCabRadio();
  if (refs.tcmsPanelOpenRef.current) return cb.closeTcmsPanel();
  if (refs.dispatchMapOpenRef.current) return cb.closeDispatchMap();
  if (refs.paPanelOpenRef.current) return cb.closePaPanel();
  if (refs.settingsOpenRef.current) return cb.closeSettings();
  if (refs.helpOpenRef.current) return cb.closeHelp();
  const phase = refs.sim.current.getSnapshot().phase;
  if (phase === 'playing') cb.pauseGame();
  else if (phase === 'paused') cb.resumeGame();
}

export function configureRendererAndAudio(
  container: HTMLDivElement,
  refs: IGameRuntimeRefs,
  cbRef: RefObject<IEngineMountCallbacks>,
  renderer: MetroSceneRenderer,
  audio: MetroAudioEngine,
): void {
  const s = refs.settingsRef.current;
  refs.sim.current.setSop2InterventionEnabled?.(s.sop2InterventionEnabled);
  refs.sim.current.setCaShpEnabled?.(s.caShpEnabled !== false);
  refs.sim.current.setOperationalEventsMode?.(s.operationalEventsMode ?? 'realistic');
  renderer.applySettings?.(s);
  renderer.setOnCctvMonitorClick?.((side) => cbRef.current.handle3dMonitorClick(side));
  renderer.setOnCabControlHover?.((tooltip) => cbRef.current.setCabHoverTooltip(tooltip));
  renderer.setOnCabControlClick?.((controlId) => cbRef.current.handle3dCabControlClick(controlId));
  renderer.setOnMcbBreakerClick?.((id) => cbRef.current.toggleMcbBreaker(id));
  renderer.setOnWalkAroundInteract?.((id) => cbRef.current.interactWalkAround(id));
  renderer.setOnMuseumHotspotSelect?.((id) => cbRef.current.selectMuseumHotspot?.(id));
  renderer.setOnMuseumOrbitDelta?.((yaw, pitch, zoom) => cbRef.current.orbitMuseumByDelta?.(yaw, pitch, zoom));
  renderer.setCctvPreviewState?.(refs.cctvPreviewOpenRef.current, refs.cctvChannelRef.current, refs.cctvCanvasRef.current);
  audio.setAudioSettings?.(s.masterVolume, s.trainVolume, s.voiceVolume, s.alertsVolume);
  audio.setAudio4MixerSettings?.(s);
  renderer.mount(container);
  renderer.setCabDecorConfig?.(refs.services.cabDecor.load());
  const initialSnap = refs.sim.current.getSnapshot();
  renderer.update(initialSnap, 0);
  renderer.render();
  document.body.dataset.state = initialSnap.phase;
}

export function attachGamepad(
  cbRef: RefObject<IEngineMountCallbacks>,
  gamepad: BrowserGamepadController,
  toastTimerRef: RefObject<number | null>,
): void {
  gamepad.attach({
    onStatusChanged: (status, justConnected) => {
      cbRef.current.setGamepadStatus(status);
      if (!justConnected || !status.connected) return;
      cbRef.current.setGamepadToast({ name: status.name, brand: status.brand });
      if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
      (toastTimerRef as { current: number | null }).current = window.setTimeout(() => cbRef.current.setGamepadToast(null), 4200);
    },
  });
}

export function attachKeyboard(
  refs: IGameRuntimeRefs,
  cbRef: RefObject<IEngineMountCallbacks>,
  input: KeyboardInputController,
): void {
  input.setKeyBindings(sanitizeKeyBindings(refs.settingsRef.current.keyBindings));
  input.attach({
    onStartRequested: () => cbRef.current.startGame(),
    onHudModeCycle: () => cbRef.current.cycleHudMode(),
    onHelpToggle: () => cbRef.current.toggleHelp(),
    onPhotoModeToggle: () => cbRef.current.togglePhotoMode(),
    onFreeCamToggle: () => cbRef.current.toggleFreeCam(),
    onReplayToggle: () => cbRef.current.toggleReplay(),
    onReplayTogglePlay: () => cbRef.current.toggleReplayPlay(),
    onReplaySeekStep: (dir) => cbRef.current.stepReplaySeek(dir),
    onReplayRailfanPreset: () => cbRef.current.setReplayCameraPreset?.('railfan'),
    onRailfanCameraToggle: () => cbRef.current.toggleRailfanCamera?.(),
    onCctvPreviewToggle: () => cbRef.current.toggleCctvPreview(),
    onPaPanelToggle: () => cbRef.current.togglePaPanel(),
    onCabRadioToggle: () => cbRef.current.toggleCabRadioFromKey(),
    onWalkAroundOrCzuwak: () => cbRef.current.handleWalkAroundOrCzuwakKey(),
    onWalkAroundInteract: () => cbRef.current.interactWalkAround(),
    onWalkAroundExit: () => cbRef.current.exitWalkAround(),
    onFlashlightToggle: () => cbRef.current.toggleFlashlight?.(),
    onDispatchMapToggle: () => cbRef.current.toggleDispatchMap(),
    onSwitchCabRequested: () => {
      const snap = refs.sim.current.getSnapshot();
      if (snap.turnaround.phase === 'ready_to_switch') cbRef.current.advanceTurnaroundProcedure();
      else cbRef.current.toggleTcmsPanel();
    },
    onColdDarkStep: (step) => {
      const cd = refs.sim.current.getSnapshot().coldDark;
      if (cd.enabled && cd.activeStep !== 'done') {
        cbRef.current.triggerColdDarkStep(step);
        return;
      }
      const digitMap: Record<import('../../domain/types').ColdDarkStepId, 1 | 2 | 3 | 4> = {
        battery: 1,
        third_rail: 2,
        brake_test: 3,
        reverser_sip: 4,
      };
      refs.sim.current.selectCameraPreset?.(digitMap[step]);
    },
    onCameraPresetSelect: (digit) => {
      refs.sim.current.selectCameraPreset?.(digit);
    },
    onPauseToggle: () => invokePauseToggle(refs, cbRef.current),
    onMuteToggle: () => cbRef.current.toggleMute(),
    onRestartRequested: () => { if (refs.sim.current.getSnapshot().phase !== 'title') cbRef.current.restartGame(); },
    onFirstInteraction: () => refs.audio.current?.unlock(),
  });
}
