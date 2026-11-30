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
  | 'coupleConsist';

const DIRECT_ACTION_MAP: Readonly<Record<string, QueuedInputAction>> = {
  KeyQ: 'doorLeft',
  KeyE: 'doorRight',
  KeyZ: 'doorToggle',
  KeyB: 'emergencyBrake',
  KeyL: 'headlights',
  KeyK: 'cabLight',
  KeyX: 'wipers',
  KeyV: 'camera',
  KeyG: 'coupleConsist',
};

function dispatchContextualKey(
  code: string,
  shiftKey: boolean,
  activeRun: boolean,
  queued: Set<QueuedInputAction>,
  callbacks: IInputActionCallbacks | null,
): boolean {
  if (code === 'KeyR') {
    if (shiftKey) callbacks?.onRestartRequested();
    else if (activeRun && callbacks?.onCabRadioToggle) callbacks.onCabRadioToggle();
    else queued.add('radio');
    return true;
  }
  if (code === 'KeyM') { if (shiftKey || !activeRun) callbacks?.onMuteToggle(); else callbacks?.onCctvPreviewToggle?.(); return true; }
  if (!activeRun) return false;
  if (code === 'KeyC') { if (callbacks?.onWalkAroundOrCzuwak) callbacks.onWalkAroundOrCzuwak(); else queued.add('czuwak'); }
  else if (code === 'KeyF') callbacks?.onPhotoModeToggle?.();
  else if (code === 'Tab') callbacks?.onDispatchMapToggle?.();
  else if (code === 'KeyA') queued.add('ato');
  else if (code === 'KeyI') callbacks?.onPaPanelToggle?.();
  else if (code === 'KeyT') callbacks?.onSwitchCabRequested?.();
  else if (code === 'Digit1') callbacks?.onColdDarkStep?.('battery');
  else if (code === 'Digit2') callbacks?.onColdDarkStep?.('third_rail');
  else if (code === 'Digit3') callbacks?.onColdDarkStep?.('brake_test');
  else if (code === 'Digit4') callbacks?.onColdDarkStep?.('reverser_sip');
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
): void {
  if (code === 'KeyO') {
    queued.add(shiftKey ? 'doorToggle' : 'sunVisor');
    return;
  }
  const direct = DIRECT_ACTION_MAP[code];
  if (direct) {
    queued.add(direct);
    return;
  }
  if (dispatchContextualKey(code, shiftKey, !isTitle && !isModalOpen, queued, callbacks)) {
    return;
  }
  if (code === 'F1') callbacks?.onHudModeCycle?.();
  else if (key === '?') callbacks?.onHelpToggle();
  else if (code === 'Escape' || (code === 'KeyP' && shiftKey)) callbacks?.onPauseToggle();
  else if (code === 'KeyU') callbacks?.onMuteToggle();
}
