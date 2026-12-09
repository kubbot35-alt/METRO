import type { ColdDarkStepId, IControlInput, IPhotoMoveInput } from '../domain/types';
import type { IWalkAroundMoveInput } from '../domain/walkAroundTypes';

export interface IInputActionCallbacks {
  readonly onStartRequested: () => void;
  readonly onPauseToggle: () => void;
  readonly onPhotoModeToggle?: () => void;
  readonly onFreeCamToggle?: () => void;
  readonly onReplayToggle?: () => void;
  readonly onReplayTogglePlay?: () => void;
  readonly onReplaySeekStep?: (dir: -1 | 1) => void;
  readonly onReplayRailfanPreset?: () => void;
  readonly onRailfanCameraToggle?: () => void;
  readonly onCctvPreviewToggle?: () => void;
  readonly onPaPanelToggle?: () => void;
  readonly onCabRadioToggle?: () => void;
  readonly onWalkAroundOrCzuwak?: () => void;
  readonly onWalkAroundInteract?: () => void;
  readonly onWalkAroundExit?: () => void;
  readonly onFlashlightToggle?: () => void;
  readonly onDispatchMapToggle?: () => void;
  readonly onSwitchCabRequested?: () => void;
  readonly onColdDarkStep?: (step: ColdDarkStepId) => void;
  readonly onCameraPresetSelect?: (digit: 1 | 2 | 3 | 4 | 5 | 6) => void;
  readonly onHudModeCycle?: () => void;
  readonly onHelpToggle: () => void;
  readonly onMuteToggle: () => void;
  readonly onRestartRequested: () => void;
  readonly onFirstInteraction: () => void;
}

export interface IInputController {
  attach(callbacks: IInputActionCallbacks): void;
  detach(): void;
  sampleControlInput(): IControlInput;
  getDroneMoveInput?(): IPhotoMoveInput;
  getWalkAroundMoveInput?(): IWalkAroundMoveInput;
  triggerDoorToggle(): void;
  triggerDoorLeftToggle(): void;
  triggerDoorRightToggle(): void;
  triggerEmergencyBrake(): void;
  triggerHeadlightsToggle(): void;
  triggerCabLightToggle(): void;
  triggerSunVisorToggle?(): void;
  triggerWipersToggle(): void;
  triggerCzuwakAck(): void;
  triggerRadioAck(): void;
  triggerCameraCycle(): void;
  triggerAtoToggle(): void;
  triggerCoupleConsist?(): void;
  setVirtualHorn(active: boolean): void;
  setVirtualSander?(active: boolean): void;
  triggerSanderPulse?(): void;
  setVirtualLeverAxis(axis: number | null): void;
  setKeyBindings?(bindings: import('../domain/keyBindings').IKeyBindingsMap): void;
  clearHeld(): void;
}
