import { useCallback, useEffect, useMemo, useRef, useState, type RefObject } from 'react';
import { createGameplayQuickActions } from '../../hooks/game/gameplayActionsFactory';
import { createHudAndDailyActions } from '../../hooks/game/hudAndDailyActions';
import { createSessionLifecycleActions } from '../../hooks/game/sessionActionsFactory';
import type { IGamepadToastState, IMetroGameController } from '../../hooks/game/types';
import { useCabRadioAndWalkController } from '../../hooks/game/useCabRadioAndWalkController';
import { useCctvAndPaController } from '../../hooks/game/useCctvAndPaController';
import { useDailyContractsAndMuseumController } from '../../hooks/game/useDailyContractsAndMuseumController';
import { useDepotEvacCompanionController } from '../../hooks/game/useDepotEvacCompanionController';
import { useEngineMountEffect, type IEngineMountCallbacks } from '../../hooks/game/useEngineMountEffect';
import { useGameRuntimeState } from '../../hooks/game/useGameRuntimeState';
import { useLiveryAndMaintenanceController } from '../../hooks/game/useLiveryAndMaintenanceController';
import { useOverlayModalsController } from '../../hooks/game/useOverlayModalsController';
import { usePhotoModeController } from '../../hooks/game/usePhotoModeController';
import { useReplayAndDroneController } from '../../hooks/game/useReplayAndDroneController';
import { useRosterAndDecorController } from '../../hooks/game/useRosterAndDecorController';
import { useSwietokrzyskaTransferController } from '../../hooks/game/useSwietokrzyskaTransferController';
import { useWtpLiveController } from '../../hooks/game/useWtpLiveController';
import { buildMountCallbacks, buildTelemetrySnapshotFields } from './metroGameWiring';

export type { IGamepadToastState, IMetroGameController };

function useSyncNow(state: ReturnType<typeof useGameRuntimeState>): () => void {
  const { refs, setSnapshot, setActiveGhostRecord } = state;
  return useCallback((): void => {
    const next = refs.sim.current.getSnapshot();
    document.body.dataset.state = next.phase;
    setSnapshot(next);
    setActiveGhostRecord(refs.services.ghostRecords.getRecordForLine(next.line.id));
    if (refs.renderer.current) {
      refs.renderer.current.update(next, 0);
      refs.renderer.current.render();
    }
  }, [refs, setActiveGhostRecord, setSnapshot]);
}

export function useMetroGame(mountRef: RefObject<HTMLDivElement | null>): IMetroGameController {
  const state = useGameRuntimeState();
  const syncNow = useSyncNow(state);
  const liveryMaint = useLiveryAndMaintenanceController({
    refs: state.refs, syncNow, setSelectedLiveries: state.setSelectedLiveries,
    setDriverProfile: state.setDriverProfile, setHudToastText: state.setHudToastText,
  });
  const cctvPa = useCctvAndPaController(state.refs, syncNow);
  const radioWalk = useCabRadioAndWalkController(state.refs, syncNow, () => {
    liveryMaint.performFleetTechnicalService();
  });
  const photo = usePhotoModeController(state.refs, state.setSnapshot, syncNow);
  const replay = useReplayAndDroneController(state.refs, state.setSnapshot, syncNow);
  const gameplay = useMemo(() => createGameplayQuickActions({ ...state, syncNow, togglePaPanel: cctvPa.togglePaPanel, toggleWalkAround: radioWalk.toggleWalkAround }), [cctvPa.togglePaPanel, radioWalk.toggleWalkAround, state, syncNow]);
  const contractsMuseumRef = useRef<ReturnType<typeof useDailyContractsAndMuseumController> | null>(null);
  const modals = useOverlayModalsController({
    ...state, applyRouteVariant: gameplay.applyRouteVariant,
    onReloadFleetAndLiveries: liveryMaint.reloadFleetAndLiveriesFromStorage,
    onReloadRosterAndDecor: () => {
      state.setWeeklyRosterState(state.refs.services.weeklyRoster.loadState());
      const decor = state.refs.services.cabDecor.load();
      state.setCabDecor(decor);
      state.refs.renderer.current?.setCabDecorConfig?.(decor);
      contractsMuseumRef.current?.reloadDailyContractsFromStorage();
    },
  });
  const session = useMemo(
    () => createSessionLifecycleActions({
      ...state,
      syncNow,
      ...cctvPa,
      setSettingsOpen: modals.setSettingsOpen,
      closeCabRadio: radioWalk.closeCabRadio,
      closeDispatchMap: cctvPa.closeDispatchMap,
      closeTcmsPanel: cctvPa.closeTcmsPanel,
      exitPhotoMode: photo.exitPhotoMode,
    }),
    [cctvPa, modals.setSettingsOpen, photo.exitPhotoMode, radioWalk.closeCabRadio, state, syncNow],
  );
  const contractsMuseum = useDailyContractsAndMuseumController({
    refs: state.refs, snapshot: state.snapshot, syncNow,
    setDriverProfile: state.setDriverProfile, setDailyShiftActive: state.setDailyShiftActive,
    applyRouteVariant: gameplay.applyRouteVariant, selectTrainModel: gameplay.selectTrainModel, startGame: session.startGame,
  });
  contractsMuseumRef.current = contractsMuseum;
  const hudAndDaily = useMemo(
    () => createHudAndDailyActions({
      ...state, syncNow, updateSettings: modals.updateSettings,
      applyRouteVariant: gameplay.applyRouteVariant, selectTrainModel: gameplay.selectTrainModel,
      startGame: session.startGame, startAcademy: session.startAcademy,
      startPassengerAto: session.startPassengerAto, openLineBuilder: modals.openLineBuilder,
      startStationDutyPatrol: contractsMuseum.startStationDutyPatrol,
    }),
    [contractsMuseum.startStationDutyPatrol, gameplay.applyRouteVariant, gameplay.selectTrainModel, modals.openLineBuilder, modals.updateSettings, session.startAcademy, session.startGame, session.startPassengerAto, state, syncNow],
  );
  const rosterDecor = useRosterAndDecorController({
    refs: state.refs, syncNow, cabDecor: state.cabDecor, setCabDecor: state.setCabDecor,
    weeklyRosterState: state.weeklyRosterState, setWeeklyRosterState: state.setWeeklyRosterState,
    dynamicTimeRate: state.dynamicTimeRate, setDynamicTimeRate: state.setDynamicTimeRate,
    setDailyShiftActive: state.setDailyShiftActive, applyRouteVariant: gameplay.applyRouteVariant,
    selectTrainModel: gameplay.selectTrainModel, startGame: session.startGame,
  });
  const wtpLive = useWtpLiveController(state.refs, syncNow);
  const depotEvacCompanion = useDepotEvacCompanionController({
    refs: state.refs, snapshot: state.snapshot, syncNow,
    reloadFleetAndLiveriesFromStorage: liveryMaint.reloadFleetAndLiveriesFromStorage,
  });
  const swietokrzyskaTransfer = useSwietokrzyskaTransferController({
    refs: state.refs,
    syncNow,
    setBaseLineSpec: state.setBaseLineSpec,
    setRouteDirection: state.setRouteDirection,
    setStartStationIndex: state.setStartStationIndex,
  });
  const [preloaderStage, setPreloaderStage] = useState<number>(0);
  const [preloaderVisible, setPreloaderVisible] = useState<boolean>(true);
  const preloaderTimerRef = useRef<number | null>(null);
  const handlePreloaderStage = useCallback((stageIndex: number, done: boolean): void => {
    setPreloaderStage(stageIndex);
    if (done) {
      if (preloaderTimerRef.current !== null) window.clearTimeout(preloaderTimerRef.current);
      preloaderTimerRef.current = window.setTimeout(() => {
        preloaderTimerRef.current = null;
        setPreloaderVisible(false);
      }, 180);
    }
  }, []);
  useEffect(() => () => {
    if (preloaderTimerRef.current !== null) window.clearTimeout(preloaderTimerRef.current);
  }, []);
  const toggleRailfanCamera = useCallback((): void => {
    state.refs.audio.current?.unlock();
    if (state.refs.sim.current.getSnapshot().phase !== 'playing') return;
    state.refs.sim.current.toggleRailfanCamera?.();
    syncNow();
  }, [state.refs, syncNow]);
  const mountCbRef = useRef<IEngineMountCallbacks>(null!);
  mountCbRef.current = buildMountCallbacks(state, cctvPa, radioWalk, modals, photo, replay, session, gameplay, contractsMuseum, hudAndDaily.cycleHudMode, handlePreloaderStage, toggleRailfanCamera);
  useEngineMountEffect(mountRef, state.refs, mountCbRef);
  return { ...buildTelemetrySnapshotFields(state, replay), preloaderStage, preloaderVisible, ...wtpLive, ...contractsMuseum, ...depotEvacCompanion, ...swietokrzyskaTransfer, ...liveryMaint, ...rosterDecor, ...cctvPa, ...radioWalk, ...modals, ...photo, ...replay, ...session, ...gameplay, ...hudAndDaily };
}
