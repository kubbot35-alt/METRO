import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CompanionBroadcastService,
  type CompanionRemoteCommand,
} from '../../domain/companionBroadcastService';
import type { ISimulationSnapshot } from '../../domain/types';
import type { IGameRuntimeRefs } from './types';

export interface IDepotEvacCompanionController {
  readonly companionPreviewOpen: boolean;
  readonly openCompanionPreview: () => void;
  readonly closeCompanionPreview: () => void;
  readonly startWheelReprofiling: () => void;
  readonly requestOpenDepotGates: () => void;
  readonly triggerPassengerIntercomCall: () => void;
  readonly selectPassengerIntercomChoice: (choiceIndex: 0 | 1 | 2) => void;
  readonly startTunnelEvacuationCrisis: () => void;
  readonly toggleEmergencyTunnelLights: () => void;
  readonly deployTunnelEvacuationRamp: () => void;
  readonly togglePassengerSitByWindow: () => void;
  readonly togglePassengerBoardOrAlight: () => void;
  readonly completeSwietokrzyskaFootTransfer: () => void;
}

export interface IDepotEvacCompanionDeps {
  readonly refs: IGameRuntimeRefs;
  readonly snapshot: ISimulationSnapshot;
  readonly syncNow: () => void;
  readonly reloadFleetAndLiveriesFromStorage: () => void;
}

export function useDepotEvacCompanionController(
  deps: IDepotEvacCompanionDeps,
): IDepotEvacCompanionController {
  const { refs, snapshot, syncNow, reloadFleetAndLiveriesFromStorage } = deps;
  const [companionPreviewOpen, setCompanionPreviewOpen] = useState<boolean>(false);
  const serviceRef = useRef<CompanionBroadcastService | null>(null);

  const startWheelReprofiling = useCallback((): void => {
    refs.audio.current?.unlock();
    const ok = refs.sim.current.startWheelReprofiling?.() ?? false;
    if (ok) {
      reloadFleetAndLiveriesFromStorage();
    }
    syncNow();
  }, [refs, reloadFleetAndLiveriesFromStorage, syncNow]);

  const requestOpenDepotGates = useCallback((): void => {
    refs.audio.current?.unlock();
    refs.sim.current.requestOpenDepotGates?.();
    syncNow();
  }, [refs, syncNow]);

  const triggerPassengerIntercomCall = useCallback((): void => {
    refs.audio.current?.unlock();
    refs.sim.current.triggerPassengerIntercomCall?.();
    syncNow();
  }, [refs, syncNow]);

  const selectPassengerIntercomChoice = useCallback(
    (choiceIndex: 0 | 1 | 2): void => {
      refs.audio.current?.unlock();
      refs.sim.current.selectPassengerIntercomChoice?.(choiceIndex);
      syncNow();
    },
    [refs, syncNow],
  );

  const startTunnelEvacuationCrisis = useCallback((): void => {
    refs.audio.current?.unlock();
    refs.sim.current.startTunnelEvacuationCrisis?.();
    syncNow();
  }, [refs, syncNow]);

  const toggleEmergencyTunnelLights = useCallback((): void => {
    refs.audio.current?.unlock();
    refs.sim.current.toggleEmergencyTunnelLights?.();
    syncNow();
  }, [refs, syncNow]);

  const deployTunnelEvacuationRamp = useCallback((): void => {
    refs.audio.current?.unlock();
    refs.sim.current.deployTunnelEvacuationRamp?.();
    syncNow();
  }, [refs, syncNow]);

  const togglePassengerSitByWindow = useCallback((): void => {
    refs.audio.current?.unlock();
    refs.sim.current.togglePassengerSitByWindow?.();
    syncNow();
  }, [refs, syncNow]);

  const togglePassengerBoardOrAlight = useCallback((): void => {
    refs.audio.current?.unlock();
    refs.sim.current.togglePassengerBoardOrAlight?.();
    syncNow();
  }, [refs, syncNow]);

  const completeSwietokrzyskaFootTransfer = useCallback((): void => {
    refs.audio.current?.unlock();
    refs.sim.current.completeSwietokrzyskaFootTransfer?.();
    syncNow();
  }, [refs, syncNow]);

  useEffect(() => {
    const svc = new CompanionBroadcastService();
    serviceRef.current = svc;

    const unsubscribe = svc.onRemoteCommand((cmd: CompanionRemoteCommand) => {
      refs.audio.current?.unlock();
      if (cmd.kind === 'toggle_car_isolation') {
        refs.sim.current.toggleTcmsCarIsolation?.(cmd.carNumber, cmd.isolationKind);
      } else if (cmd.kind === 'close_ws_breaker') {
        refs.sim.current.closeWsBreaker?.();
      } else if (cmd.kind === 'resolve_tcms_fault') {
        refs.sim.current.resolveTcmsFault?.(cmd.action);
      } else if (cmd.kind === 'set_cab_radio_channel') {
        refs.sim.current.setCabRadioChannel?.(cmd.channel);
      } else if (cmd.kind === 'transmit_cab_radio') {
        refs.sim.current.transmitCabRadio?.(cmd.actionId);
      } else if (cmd.kind === 'select_intercom_choice') {
        refs.sim.current.selectPassengerIntercomChoice?.(cmd.choiceIndex);
      } else if (cmd.kind === 'deploy_evac_ramp') {
        refs.sim.current.deployTunnelEvacuationRamp?.();
      } else if (cmd.kind === 'toggle_emergency_tunnel_lights') {
        refs.sim.current.toggleEmergencyTunnelLights?.();
      } else if (cmd.kind === 'start_wheel_reprofiling') {
        refs.sim.current.startWheelReprofiling?.();
      } else if (cmd.kind === 'open_depot_gates') {
        refs.sim.current.requestOpenDepotGates?.();
      }
      syncNow();
    });

    return () => {
      unsubscribe();
      svc.close();
      serviceRef.current = null;
    };
  }, [refs, syncNow]);

  useEffect(() => {
    const svc = serviceRef.current;
    if (!svc) return;
    svc.publishIfDue(snapshot, performance.now());
  }, [snapshot]);

  return {
    companionPreviewOpen,
    openCompanionPreview: useCallback(() => setCompanionPreviewOpen(true), []),
    closeCompanionPreview: useCallback(() => setCompanionPreviewOpen(false), []),
    startWheelReprofiling,
    requestOpenDepotGates,
    triggerPassengerIntercomCall,
    selectPassengerIntercomChoice,
    startTunnelEvacuationCrisis,
    toggleEmergencyTunnelLights,
    deployTunnelEvacuationRamp,
    togglePassengerSitByWindow,
    togglePassengerBoardOrAlight,
    completeSwietokrzyskaFootTransfer,
  };
}
