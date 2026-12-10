import { useCallback, useState } from 'react';
import type { CabRadioActionId, CabRadioChannelId } from '../../domain/cabRadioCatalog';
import {
  issueMetroTicket,
  type IPurchasedMetroTicket,
  type TicketOfferId,
  type TicketPaymentMethod,
} from '../../domain/ticketMachineCatalog';
import type { WalkInteractableId } from '../../domain/walkAroundTypes';
import { safeExitPointerLock } from '../../input/pointerLockGuard';
import type { IGameRuntimeRefs } from './types';

export interface ICabRadioAndWalkController {
  readonly cabRadioOpen: boolean;
  readonly ticketMachineOpen: boolean;
  readonly activeMetroTicket: IPurchasedMetroTicket | null;
  toggleCabRadio: () => void;
  toggleCabRadioFromKey: () => void;
  closeCabRadio: () => void;
  openTicketMachine: () => void;
  closeTicketMachine: () => void;
  purchaseMetroTicket: (offerId: TicketOfferId, payment: TicketPaymentMethod) => IPurchasedMetroTicket;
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
  const [ticketMachineOpen, setTicketMachineOpen] = useState<boolean>(false);
  const [activeMetroTicket, setActiveMetroTicket] = useState<IPurchasedMetroTicket | null>(null);

  const openTicketMachine = useCallback((): void => {
    refs.audio.current?.unlock();
    safeExitPointerLock();
    refs.input.current?.clearHeld();
    setTicketMachineOpen(true);
  }, [refs]);

  const closeTicketMachine = useCallback((): void => {
    setTicketMachineOpen(false);
  }, []);

  const purchaseMetroTicket = useCallback((offerId: TicketOfferId, payment: TicketPaymentMethod): IPurchasedMetroTicket => {
    const snap = refs.sim.current.getSnapshot();
    const posM = snap.kinematics.positionM;
    const nearest = snap.stations.reduce(
      (best, st) => (Math.abs(st.distanceM - posM) < Math.abs(best.distanceM - posM) ? st : best),
      snap.currentStation.station,
    );
    const stationName = snap.stationDuty?.active ? snap.stationDuty.stationName : nearest.name;
    const clockMin = Math.floor(snap.schedule.currentClockSec / 60);
    const ticket = issueMetroTicket(offerId, payment, stationName, clockMin, Date.now());
    setActiveMetroTicket(ticket);
    refs.sim.current.grantWalkAroundFareTicket?.(ticket.namePl);
    syncNow();
    return ticket;
  }, [refs, syncNow]);

  const toggleCabRadio = useCallback((): void => {
    if (refs.sim.current.getSnapshot().phase !== 'playing') return;
    refs.audio.current?.unlock();
    const next = !refs.cabRadioOpenRef.current;
    (refs.cabRadioOpenRef as { current: boolean }).current = next;
    if (next) {
      safeExitPointerLock();
      (refs.dispatchMapOpenRef as { current: boolean }).current = false;
      (refs.tcmsPanelOpenRef as { current: boolean }).current = false;
      refs.cctvPreviewOpenRef.current = false;
    }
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
    refs.sim.current.toggleWalkAround?.();
    const next = Boolean(refs.sim.current.getSnapshot().walkAround?.active);
    syncWalkAroundBodyFlag(next);
    if (!next) setTicketMachineOpen(false);
    if (next) refs.input.current?.clearHeld();
    syncNow();
  }, [refs, syncNow]);

  const exitWalkAround = useCallback((): void => {
    if (refs.sim.current.exitWalkAround?.()) {
      syncWalkAroundBodyFlag(false);
      setTicketMachineOpen(false);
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
      } else if (res.action === 'ticket_machine') {
        openTicketMachine();
      }
      syncWalkAroundBodyFlag(Boolean(refs.sim.current.getSnapshot().walkAround?.active));
      syncNow();
    }
  }, [onServiceBoardInteract, openTicketMachine, refs, syncNow]);

  const handleWalkAroundOrCzuwakKey = useCallback((): void => {
    const snap = refs.sim.current.getSnapshot();
    if (snap.czuwak.active || snap.czuwak.buzzerActive) {
      refs.input.current?.triggerCzuwakAck();
      return;
    }
    toggleWalkAround();
  }, [refs, toggleWalkAround]);

  return {
    cabRadioOpen, ticketMachineOpen, activeMetroTicket,
    toggleCabRadio, toggleCabRadioFromKey, closeCabRadio,
    openTicketMachine, closeTicketMachine, purchaseMetroTicket,
    selectCabRadioChannel, transmitCabRadio, toggleWalkAround, exitWalkAround,
    interactWalkAround, handleWalkAroundOrCzuwakKey,
  };
}
