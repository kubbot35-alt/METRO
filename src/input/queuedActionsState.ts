import { DEFAULT_KEY_BINDINGS, type IKeyBindingsMap } from '../domain/keyBindings';
import type { IInputActionCallbacks } from './types';

export type QueuedInputAction =
  | 'doorToggle'
  | 'doorLeft'
  | 'doorRight'
  | 'emergencyBrake'
  | 'headlights'
  | 'cabLight'
  | 'sunVisor'
  | 'wipers'
  | 'czuwak'
  | 'radio'
  | 'camera'
  | 'ato'
  | 'cruiseUp'
  | 'cruiseDown'
  | 'coupleConsist'
  | 'cabinetView'
  | 'couplerCamera'
  | 'railfanCamera';

function resolveBoundDirectAction(code: string, b: IKeyBindingsMap): QueuedInputAction | null {
  if (code === b.doorLeft) return 'doorLeft';
  if (code === b.doorRight) return 'doorRight';
  if (code === b.emergencyBrake) return 'emergencyBrake';
  if (code === b.headlights) return 'headlights';
  if (code === b.wipers) return 'wipers';
  if (code === b.camera) return 'camera';
  if (code === 'KeyZ') return 'doorToggle';
  if (code === 'KeyK') return 'cabLight';
  if (code === 'KeyG') return 'coupleConsist';
  return null;
}

function dispatchContextualKey(
  code: string,
  shiftKey: boolean,
  activeRun: boolean,
  queued: Set<QueuedInputAction>,
  callbacks: IInputActionCallbacks | null,
  bindings: IKeyBindingsMap,
): boolean {
  if (code === bindings.radio) {
    if (shiftKey && code === 'KeyR') callbacks?.onRestartRequested();
    else if (activeRun && callbacks?.onCabRadioToggle) callbacks.onCabRadioToggle();
    else queued.add('radio');
    return true;
  }
  if (code === 'KeyR' && shiftKey) {
    callbacks?.onRestartRequested();
    return true;
  }
  if (code === 'KeyM') {
    if (shiftKey || !activeRun) callbacks?.onMuteToggle();
    else callbacks?.onCctvPreviewToggle?.();
    return true;
  }
  if (!activeRun) return false;
  if (code === bindings.czuwak) {
    if (callbacks?.onWalkAroundOrCzuwak) callbacks.onWalkAroundOrCzuwak();
    else queued.add('czuwak');
    return true;
  }
  if (code === 'KeyF') callbacks?.onPhotoModeToggle?.();
  else if (code === 'Tab') callbacks?.onDispatchMapToggle?.();
  else if (code === 'KeyA') queued.add('ato');
  else if (code === 'BracketLeft') queued.add('cruiseDown');
  else if (code === 'BracketRight') queued.add('cruiseUp');
  else if (code === 'KeyI') callbacks?.onPaPanelToggle?.();
  else if (code === 'KeyT') callbacks?.onSwitchCabRequested?.();
  else if (code === 'Digit1') callbacks?.onColdDarkStep?.('battery');
  else if (code === 'Digit2') callbacks?.onColdDarkStep?.('third_rail');
  else if (code === 'Digit3') callbacks?.onColdDarkStep?.('brake_test');
  else if (code === 'Digit4') callbacks?.onColdDarkStep?.('reverser_sip');
  else if (code === 'Digit5') callbacks?.onCameraPresetSelect?.(5);
  else if (code === 'Digit6') callbacks?.onCameraPresetSelect?.(6);
  else if (code === 'Digit7') queued.add('cabinetView');
  else if (code === 'Digit8') queued.add('couplerCamera');
  else if (code === 'Digit9') {
    if (callbacks?.onRailfanCameraToggle) callbacks.onRailfanCameraToggle();
    else queued.add('railfanCamera');
  }
  else return false;
  return true;
}

export function dispatchOneShotKey(
  code: string,
  key: string,
  shiftKey: boolean,
  isTitle: boolean,
  isModalOpen: boolean,
  queued: Set<QueuedInputAction>,
  callbacks: IInputActionCallbacks | null,
  bindings: IKeyBindingsMap = DEFAULT_KEY_BINDINGS,
): void {
  if (code === 'KeyO') {
    queued.add(shiftKey ? 'doorToggle' : 'sunVisor');
    return;
  }
  const direct = resolveBoundDirectAction(code, bindings);
  if (direct) {
    queued.add(direct);
    return;
  }
  if (dispatchContextualKey(code, shiftKey, !isTitle && !isModalOpen, queued, callbacks, bindings)) {
    return;
  }
  if (code === 'F1') callbacks?.onHudModeCycle?.();
  else if (key === '?' || (code === 'KeyH' && !shiftKey)) callbacks?.onHelpToggle();
  else if (code === 'Escape' || (code === 'KeyP' && shiftKey)) callbacks?.onPauseToggle();
  else if (code === 'KeyU') callbacks?.onMuteToggle();
}
