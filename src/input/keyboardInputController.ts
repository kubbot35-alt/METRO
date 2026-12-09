import { DEFAULT_KEY_BINDINGS, sanitizeKeyBindings, type IKeyBindingsMap } from '../domain/keyBindings';
import type { IControlInput, IPhotoMoveInput } from '../domain/types';
import type { IWalkAroundMoveInput } from '../domain/walkAroundTypes';
import { isEditableKeyboardTarget } from './pointerLockGuard';
import { dispatchOneShotKey, type QueuedInputAction } from './queuedActionsState';
import type { IInputActionCallbacks, IInputController } from './types';

export class KeyboardInputController implements IInputController {
  private readonly heldKeys = new Set<string>();
  private readonly queuedActions = new Set<QueuedInputAction>();
  private callbacks: IInputActionCallbacks | null = null;
  private bindings: IKeyBindingsMap = { ...DEFAULT_KEY_BINDINGS };
  private virtualHornActive = false;
  private virtualSanderActive = false;
  private sanderPulseUntilMs = 0;
  private virtualLeverAxis: number | null = null;

  public setKeyBindings(next: IKeyBindingsMap): void {
    this.bindings = sanitizeKeyBindings(next);
  }

  public attach(callbacks: IInputActionCallbacks): void {
    this.callbacks = callbacks;
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('blur', this.handleWindowBlur);
    document.addEventListener('visibilitychange', this.handleVisibilityChange);
  }

  public detach(): void {
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('blur', this.handleWindowBlur);
    document.removeEventListener('visibilitychange', this.handleVisibilityChange);
    this.heldKeys.clear();
  }

  public getDroneMoveInput(): IPhotoMoveInput {
    return {
      forward: this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp'),
      backward: this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown'),
      left: this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft'),
      right: this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight'),
      up: this.heldKeys.has('KeyE'),
      down: this.heldKeys.has('KeyQ'),
      boost: this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight'),
    };
  }

  public getWalkAroundMoveInput(): IWalkAroundMoveInput {
    return {
      forward: this.heldKeys.has('KeyW') || this.heldKeys.has('ArrowUp'),
      backward: this.heldKeys.has('KeyS') || this.heldKeys.has('ArrowDown'),
      left: this.heldKeys.has('KeyA') || this.heldKeys.has('ArrowLeft'),
      right: this.heldKeys.has('KeyD') || this.heldKeys.has('ArrowRight'),
      sprint: this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight'),
    };
  }

  public sampleControlInput(): IControlInput {
    const isolated = typeof document !== 'undefined'
      && (document.body.dataset.freeCam === '1' || document.body.dataset.replayMode === '1' || document.body.dataset.walkAround === '1');
    const pulseActive = typeof performance !== 'undefined' && performance.now() < this.sanderPulseUntilMs;
    const b = this.bindings;
    const input: IControlInput = {
      throttleUp: !isolated && (this.heldKeys.has(b.throttleUp) || this.heldKeys.has('ArrowUp')),
      throttleDown: !isolated && (this.heldKeys.has(b.throttleDown) || this.heldKeys.has('ArrowDown')),
      serviceBrake: !isolated && this.heldKeys.has(b.serviceBrake),
      emergencyBrakePressed: !isolated && this.queuedActions.has('emergencyBrake'),
      toggleDoorsPressed: !isolated && this.queuedActions.has('doorToggle'),
      toggleDoorsLeftPressed: !isolated && this.queuedActions.has('doorLeft'),
      toggleDoorsRightPressed: !isolated && this.queuedActions.has('doorRight'),
      toggleHeadlightsPressed: !isolated && this.queuedActions.has('headlights'),
      toggleCabLightPressed: !isolated && this.queuedActions.has('cabLight'),
      toggleSunVisorPressed: !isolated && this.queuedActions.has('sunVisor'),
      toggleWipersPressed: !isolated && this.queuedActions.has('wipers'),
      acknowledgeCzuwakPressed: !isolated && this.queuedActions.has('czuwak'),
      acknowledgeRadioPressed: !isolated && this.queuedActions.has('radio'),
      cycleCameraPressed: !isolated && this.queuedActions.has('camera'),
      toggleAtoPressed: !isolated && this.queuedActions.has('ato'),
      cruiseUpPressed: !isolated && this.queuedActions.has('cruiseUp'),
      cruiseDownPressed: !isolated && this.queuedActions.has('cruiseDown'),
      coupleConsistPressed: !isolated && this.queuedActions.has('coupleConsist'),
      toggleCabinetViewPressed: !isolated && this.queuedActions.has('cabinetView'),
      toggleCouplerCameraPressed: !isolated && this.queuedActions.has('couplerCamera'),
      toggleRailfanCameraPressed: !isolated && this.queuedActions.has('railfanCamera'),
      sanderActive: !isolated && (this.heldKeys.has(b.sander) || this.virtualSanderActive || pulseActive),
      manualLeverAxis: isolated ? null : this.virtualLeverAxis,
      hornActive: !isolated && (
        this.virtualHornActive
        || this.heldKeys.has('KeyN')
        || (b.horn === 'KeyH'
          ? (this.heldKeys.has('KeyH') && (this.heldKeys.has('ShiftLeft') || this.heldKeys.has('ShiftRight')))
          : this.heldKeys.has(b.horn))
      ),
    };
    this.queuedActions.clear();
    return input;
  }

  public triggerDoorToggle(): void { this.queueAction('doorToggle'); }
  public triggerDoorLeftToggle(): void { this.queueAction('doorLeft'); }
  public triggerDoorRightToggle(): void { this.queueAction('doorRight'); }
  public triggerEmergencyBrake(): void { this.queueAction('emergencyBrake'); }
  public triggerHeadlightsToggle(): void { this.queueAction('headlights'); }
  public triggerCabLightToggle(): void { this.queueAction('cabLight'); }
  public triggerSunVisorToggle(): void { this.queueAction('sunVisor'); }
  public triggerWipersToggle(): void { this.queueAction('wipers'); }
  public triggerCzuwakAck(): void { this.queueAction('czuwak'); }
  public triggerRadioAck(): void { this.queueAction('radio'); }
  public triggerCameraCycle(): void { this.queueAction('camera'); }
  public triggerAtoToggle(): void { this.queueAction('ato'); }
  public triggerCoupleConsist(): void { this.queueAction('coupleConsist'); }

  public setVirtualHorn(active: boolean): void {
    if (active) this.callbacks?.onFirstInteraction();
    this.virtualHornActive = active;
  }

  public setVirtualSander(active: boolean): void {
    if (active) this.callbacks?.onFirstInteraction();
    this.virtualSanderActive = active;
  }

  public triggerSanderPulse(): void {
    this.callbacks?.onFirstInteraction();
    if (typeof performance !== 'undefined') this.sanderPulseUntilMs = performance.now() + 2400;
  }

  public setVirtualLeverAxis(axis: number | null): void {
    this.callbacks?.onFirstInteraction();
    this.virtualLeverAxis = axis === null ? null : Math.max(-1, Math.min(1, axis));
  }

  public clearHeld(): void {
    this.heldKeys.clear();
    this.queuedActions.clear();
    this.virtualHornActive = false;
    this.virtualSanderActive = false;
    this.sanderPulseUntilMs = 0;
    this.virtualLeverAxis = null;
  }

  private queueAction(action: QueuedInputAction): void { this.callbacks?.onFirstInteraction(); this.queuedActions.add(action); }

  private isInteractiveTarget(target: EventTarget | null): boolean {
    const tag = target instanceof HTMLElement ? target.tagName : '';
    return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'BUTTON';
  }

  private handleIsolatedOverlayKey(event: KeyboardEvent, isFreeCam: boolean, isReplay: boolean): boolean {
    if (isFreeCam) {
      if (!event.repeat && event.code === 'Escape') { this.callbacks?.onFreeCamToggle?.(); return true; }
      this.heldKeys.add(event.code);
      return true;
    }
    if (!isReplay) return false;
    if (!event.repeat && event.code === 'Escape') this.callbacks?.onReplayToggle?.();
    else if (!event.repeat && event.code === 'Space') { event.preventDefault(); this.callbacks?.onReplayTogglePlay?.(); }
    else if (!event.repeat && event.code === 'ArrowLeft') { event.preventDefault(); this.callbacks?.onReplaySeekStep?.(-1); }
    else if (!event.repeat && event.code === 'ArrowRight') { event.preventDefault(); this.callbacks?.onReplaySeekStep?.(1); }
    else if (!event.repeat && event.code === 'Digit9') { event.preventDefault(); this.callbacks?.onReplayRailfanPreset?.(); }
    return true;
  }

  private readonly handleKeyDown = (event: KeyboardEvent): void => {
    if (isEditableKeyboardTarget(event.target)) return;
    this.callbacks?.onFirstInteraction();
    const isTitle = document.body.dataset.state === 'title';
    const isModalOpen = document.body.dataset.modalOpen === '1';
    if (event.code === 'F1' || event.code === 'F10' || event.code === 'Space' || event.code === 'ArrowUp' || event.code === 'ArrowDown' || (event.code === 'Tab' && !isTitle && !isModalOpen)) event.preventDefault();
    if (!event.repeat && event.code === 'F8' && !isTitle && !isModalOpen) { event.preventDefault(); this.callbacks?.onFreeCamToggle?.(); return; }
    if (!event.repeat && event.code === 'F9' && !isTitle) { event.preventDefault(); this.callbacks?.onReplayToggle?.(); return; }
    if (!event.repeat && event.code === 'F10' && !isTitle && !isModalOpen) { event.preventDefault(); this.callbacks?.onPhotoModeToggle?.(); return; }
    if (this.handleIsolatedOverlayKey(event, document.body.dataset.freeCam === '1', document.body.dataset.replayMode === '1')) return;
    if (document.body.dataset.walkAround === '1' && !isModalOpen) {
      if (!event.repeat && (event.code === 'KeyC' || event.code === 'Escape')) { this.callbacks?.onWalkAroundExit?.(); return; }
      if (!event.repeat && event.code === 'KeyE') { this.callbacks?.onWalkAroundInteract?.(); return; }
      if (!event.repeat && event.code === 'KeyF') { this.callbacks?.onFlashlightToggle?.(); return; }
      if (!event.repeat && event.code === 'KeyR' && !event.shiftKey) { this.callbacks?.onCabRadioToggle?.(); return; }
      this.heldKeys.add(event.code);
      return;
    }
    if ([this.bindings.throttleUp, this.bindings.throttleDown, 'ArrowUp', 'ArrowDown', this.bindings.serviceBrake].includes(event.code)) this.virtualLeverAxis = null;
    if (document.body.dataset.photoMode === '1') { if (!event.repeat && (event.code === 'KeyF' || event.code === 'F10' || event.code === 'Escape')) this.callbacks?.onPhotoModeToggle?.(); return; }
    if (isTitle && !isModalOpen && !this.isInteractiveTarget(event.target) && (event.code === 'Enter' || event.code === 'Space')) { this.callbacks?.onStartRequested(); return; }
    if (!event.repeat) {
      if (event.code === this.bindings.serviceBrake && !isTitle && !isModalOpen) this.queuedActions.add('czuwak');
      dispatchOneShotKey(event.code, event.key, event.shiftKey, isTitle, isModalOpen, this.queuedActions, this.callbacks, this.bindings);
    }
    this.heldKeys.add(event.code);
  };

  private readonly handleKeyUp = (event: KeyboardEvent): void => { this.heldKeys.delete(event.code); };
  private readonly handlePointerDown = (): void => { this.callbacks?.onFirstInteraction(); };
  private readonly handleWindowBlur = (): void => { this.clearHeld(); };
  private readonly handleVisibilityChange = (): void => { if (document.hidden) this.clearHeld(); };
}
