import { useCallback, useEffect, useState } from 'react';
import type { IWtpConfig, IWtpLiveSnapshot } from '../../domain/wtp/wtpTypes';
import type { IGameRuntimeRefs } from './runtimeRefsTypes';

export interface IWtpLiveController {
  readonly wtpConfig: IWtpConfig;
  readonly wtpSnapshot: IWtpLiveSnapshot;
  readonly wtpTesting: boolean;
  readonly updateWtpConfig: (patch: Partial<IWtpConfig>) => void;
  readonly toggleWtpLiveEnabled: () => void;
  readonly testWtpConnection: () => Promise<void>;
}

export function useWtpLiveController(
  refs: IGameRuntimeRefs,
  syncNow: () => void,
): IWtpLiveController {
  const service = refs.services.wtpLive;
  const [wtpConfig, setWtpConfig] = useState<IWtpConfig>(() => service.getConfig());
  const [wtpSnapshot, setWtpSnapshot] = useState<IWtpLiveSnapshot>(() => service.getSnapshot());
  const [wtpTesting, setWtpTesting] = useState<boolean>(false);

  useEffect(() => {
    const pushSnapshotToSim = (snap: IWtpLiveSnapshot): void => {
      setWtpSnapshot(snap);
      refs.sim.current.setWtpLiveSnapshot?.(snap);
      syncNow();
    };
    refs.sim.current.setWtpLiveSnapshot?.(service.getSnapshot());
    const unsub = service.subscribe(pushSnapshotToSim);
    if (service.getConfig().enabled) {
      void service.syncNow(false);
    }
    return () => {
      unsub();
      service.dispose();
    };
  }, [refs, service, syncNow]);

  const updateWtpConfig = useCallback((patch: Partial<IWtpConfig>): void => {
    const next = service.updateConfig(patch);
    setWtpConfig(next);
  }, [service]);

  const toggleWtpLiveEnabled = useCallback((): void => {
    const current = service.getConfig();
    const next = service.updateConfig({ enabled: !current.enabled });
    setWtpConfig(next);
  }, [service]);

  const testWtpConnection = useCallback(async (): Promise<void> => {
    setWtpTesting(true);
    try {
      const cfg = service.getConfig();
      if (!cfg.enabled) {
        setWtpConfig(service.updateConfig({ enabled: true }));
      }
      await service.testConnection();
    } finally {
      setWtpTesting(false);
    }
  }, [service]);

  return {
    wtpConfig,
    wtpSnapshot,
    wtpTesting,
    updateWtpConfig,
    toggleWtpLiveEnabled,
    testWtpConnection,
  };
}
