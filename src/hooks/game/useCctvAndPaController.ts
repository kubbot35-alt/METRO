import { useCallback, useMemo, useState } from 'react';
import type { CctvPreviewChannel, DoorSide, PaAnnouncementId } from '../../domain/types';
import { safeExitPointerLock } from '../../input/pointerLockGuard';
import { createCctvAndPaActions } from './cctvAndPaActions';
import type { IGameRuntimeRefs } from './types';

export interface ICctvAndPaState {
  readonly cctvPreviewOpen: boolean;
  readonly cctvChannel: CctvPreviewChannel;
  readonly paPanelOpen: boolean;
  readonly dispatchMapOpen: boolean;
  readonly tcmsPanelOpen: boolean;
  setCctvPreviewOpen: (open: boolean) => void;
  setPaPanelOpen: (open: boolean) => void;
  toggleCctvPreview: () => void;
  closeCctvPreview: () => void;
  selectCctvChannel: (channel: CctvPreviewChannel) => void;
  registerCctvCanvas: (canvas: HTMLCanvasElement | null) => void;
  handle3dMonitorClick: (side: DoorSide) => void;
  togglePaPanel: () => void;
  closePaPanel: () => void;
  triggerPaAnnouncement: (id: PaAnnouncementId) => void;
  toggleDispatchMap: () => void;
  closeDispatchMap: () => void;
  toggleTcmsPanel: () => void;
  closeTcmsPanel: () => void;
  resolveTcmsFault: (action: 'reset' | 'isolate') => void;
  resetPassengerEmergencyBrake: () => void;
  simulateTcmsFault: () => void;
}

export function useCctvAndPaController(
  refs: IGameRuntimeRefs,
  syncNow: () => void,
): ICctvAndPaState {
  const [cctvPreviewOpen, setCctvPreviewOpen] = useState<boolean>(false);
  const [cctvChannel, setCctvChannel] = useState<CctvPreviewChannel>('auto');
  const [paPanelOpen, setPaPanelOpen] = useState<boolean>(false);
  const [dispatchMapOpen, setDispatchMapOpen] = useState<boolean>(false);
  const [tcmsPanelOpen, setTcmsPanelOpen] = useState<boolean>(false);
  const actions = useMemo(
    () => createCctvAndPaActions(refs, setCctvPreviewOpen, setCctvChannel, setPaPanelOpen, syncNow),
    [refs, syncNow],
  );
  const toggleDispatchMap = useCallback((): void => {
    if (refs.sim.current.getSnapshot().phase !== 'playing') return;
    const next = !refs.dispatchMapOpenRef.current;
    (refs.dispatchMapOpenRef as { current: boolean }).current = next;
    if (next) {
      safeExitPointerLock();
      (refs.tcmsPanelOpenRef as { current: boolean }).current = false;
      setTcmsPanelOpen(false);
      refs.cctvPreviewOpenRef.current = false;
      setCctvPreviewOpen(false);
      (refs.cabRadioOpenRef as { current: boolean }).current = false;
    }
    setDispatchMapOpen(next);
  }, [refs]);
  const closeDispatchMap = useCallback((): void => {
    (refs.dispatchMapOpenRef as { current: boolean }).current = false;
    setDispatchMapOpen(false);
  }, [refs]);
  const toggleTcmsPanel = useCallback((): void => {
    if (refs.sim.current.getSnapshot().phase !== 'playing') return;
    const next = !refs.tcmsPanelOpenRef.current;
    (refs.tcmsPanelOpenRef as { current: boolean }).current = next;
    if (next) {
      safeExitPointerLock();
      (refs.dispatchMapOpenRef as { current: boolean }).current = false;
      setDispatchMapOpen(false);
      refs.cctvPreviewOpenRef.current = false;
      setCctvPreviewOpen(false);
      (refs.cabRadioOpenRef as { current: boolean }).current = false;
    }
    setTcmsPanelOpen(next);
  }, [refs]);
  const closeTcmsPanel = useCallback((): void => {
    (refs.tcmsPanelOpenRef as { current: boolean }).current = false;
    setTcmsPanelOpen(false);
  }, [refs]);
  const resolveTcmsFault = useCallback((action: 'reset' | 'isolate'): void => {
    refs.audio.current?.unlock();
    if (refs.sim.current.resolveTcmsFault?.(action)) syncNow();
  }, [refs, syncNow]);
  const resetPassengerEmergencyBrake = useCallback((): void => {
    refs.audio.current?.unlock();
    const res = refs.sim.current.resetPassengerEmergencyBrake?.();
    if (res?.started || res?.needsPaCheck) syncNow();
  }, [refs, syncNow]);
  const simulateTcmsFault = useCallback((): void => {
    refs.audio.current?.unlock();
    if (refs.sim.current.forceTriggerTcmsFault?.()) syncNow();
  }, [refs, syncNow]);
  return {
    cctvPreviewOpen, cctvChannel, paPanelOpen, dispatchMapOpen, tcmsPanelOpen,
    setCctvPreviewOpen, setPaPanelOpen, ...actions, toggleDispatchMap, closeDispatchMap,
    toggleTcmsPanel, closeTcmsPanel, resolveTcmsFault, resetPassengerEmergencyBrake, simulateTcmsFault,
  };
}
