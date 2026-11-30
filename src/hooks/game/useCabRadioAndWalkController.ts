import { useCallback, useState } from 'react';
import type { CabRadioActionId, CabRadioChannelId } from '../../domain/cabRadioCatalog';
import type { WalkInteractableId } from '../../domain/walkAroundTypes';
import type { IGameRuntimeRefs } from './types';

export interface ICabRadioAndWalkController {
  readonly cabRadioOpen: boolean;
  toggleCabRadio: () => void;
  toggleCabRadioFromKey: () => void;
  closeCabRadio: () => void;
  selectCabRadioChannel: (channel: CabRadioChannelId) => void;
  transmitCabRadio: (actionId: CabRadioActionId) => void;
  toggleWalkAround: () => void;
  exitWalkAround: () => void;
  interactWalkAround: (target?: WalkInteractableId) => void;
  handleWalkAroundOrCzuwakKey: () => void;
}

function syncWalkAroundBodyFlag(active: boolean): void {
  if (typeof document !== 'undefined') {
    document.body.dataset.walkAround = active ? '1' : '0';
  }
}

export function useCabRadioAndWalkController(
  refs: IGameRuntimeRefs,
  syncNow: () => void,
  onServiceBoardInteract?: () => void,
): ICabRadioAndWalkController {
  const [cabRadioOpen, setCabRadioOpen] = useState<boolean>(false);

  const toggleCabRadio = useCallback((): void => {
    if (refs.sim.current.getSnapshot().phase !== 'playing') return;
    refs.audio.current?.unlock();
    const next = !refs.cabRadioOpenRef.current;
    (refs.cabRadioOpenRef as { current: boolean }).current = next;
    setCabRadioOpen(next);
  }, [refs]);

  const toggleCabRadioFromKey = useCallback((): void => {
    const snap = refs.sim.current.getSnapshot();
    if (snap.phase !== 'playing') return;
    if (snap.radio.active && !refs.cabRadioOpenRef.current) {
      refs.input.current?.triggerRadioAck();
      return;
    }
    toggleCabRadio();
  }, [refs, toggleCabRadio]);

  const closeCabRadio = useCallback((): void => {
    (refs.cabRadioOpenRef as { current: boolean }).current = false;
    setCabRadioOpen(false);
  }, [refs]);

  const selectCabRadioChannel = useCallback((channel: CabRadioChannelId): void => {
    refs.audio.current?.unlock();
    if (refs.sim.current.setCabRadioChannel?.(channel)) syncNow();
  }, [refs, syncNow]);

  const transmitCabRadio = useCallback((actionId: CabRadioActionId): void => {
    refs.audio.current?.unlock();
    if (refs.sim.current.transmitCabRadio?.(actionId)) syncNow();
  }, [refs, syncNow]);

  const toggleWalkAround = useCallback((): void => {
    refs.audio.current?.unlock();
    if (refs.sim.current.toggleWalkAround?.()) {
      const next = Boolean(refs.sim.current.getSnapshot().walkAround?.active);
      syncWalkAroundBodyFlag(next);
      refs.input.current?.clearHeld();
      syncNow();
    }
  }, [refs, syncNow]);

  const exitWalkAround = useCallback((): void => {
    if (refs.sim.current.exitWalkAround?.()) {
      syncWalkAroundBodyFlag(false);
      refs.input.current?.clearHeld();
      syncNow();
    }
  }, [refs, syncNow]);

  const interactWalkAround = useCallback((target?: WalkInteractableId): void => {
    refs.audio.current?.unlock();
    const res = refs.sim.current.interactWalkAround?.(target);
    if (res && res.action !== 'none') {
      if (res.action === 'service_board') {
        onServiceBoardInteract?.();
      }
      syncWalkAroundBodyFlag(Boolean(refs.sim.current.getSnapshot().walkAround?.active));
      syncNow();
    }
  }, [onServiceBoardInteract, refs, syncNow]);

  const handleWalkAroundOrCzuwakKey = useCallback((): void => {
    const snap = refs.sim.current.getSnapshot();
    if (snap.czuwak.active || snap.czuwak.buzzerActive) {
      refs.input.current?.triggerCzuwakAck();
      return;
    }
    toggleWalkAround();
  }, [refs, toggleWalkAround]);

  return {
    cabRadioOpen, toggleCabRadio, toggleCabRadioFromKey, closeCabRadio,
    selectCabRadioChannel, transmitCabRadio, toggleWalkAround, exitWalkAround,
    interactWalkAround, handleWalkAroundOrCzuwakKey,
  };
}
