import { useCallback, useMemo, useRef, useState, type RefObject } from 'react';
import { getDailyShiftAssignment } from '../domain/dailyShiftSystem';
import { computeGhostDelta } from '../domain/ghostDelta';
import { createGameplayQuickActions } from './game/gameplayActionsFactory';
import { createHudAndDailyActions } from './game/hudAndDailyActions';
import { createSessionLifecycleActions } from './game/sessionActionsFactory';
import type { IGamepadToastState, IMetroGameController } from './game/types';
import { useCabRadioAndWalkController } from './game/useCabRadioAndWalkController';
import { useCctvAndPaController } from './game/useCctvAndPaController';
import { useEngineMountEffect, type IEngineMountCallbacks } from './game/useEngineMountEffect';
import { useGameRuntimeState } from './game/useGameRuntimeState';
import { useLiveryAndMaintenanceController } from './game/useLiveryAndMaintenanceController';
import { useOverlayModalsController } from './game/useOverlayModalsController';
import { usePhotoModeController } from './game/usePhotoModeController';
import { useReplayAndDroneController } from './game/useReplayAndDroneController';
import { useRosterAndDecorController } from './game/useRosterAndDecorController';
import { useViewportAndTouch } from './game/useViewportAndTouch';
import { useWtpLiveController } from './game/useWtpLiveController';
import { useDailyContractsAndMuseumController } from './game/useDailyContractsAndMuseumController';
import { useDepotEvacCompanionController } from './game/useDepotEvacCompanionController';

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

function buildSetterCallbacks(
  state: ReturnType<typeof useGameRuntimeState>,
  setPhotoState: ReturnType<typeof usePhotoModeController>['setPhotoState'],
  replay: ReturnType<typeof useReplayAndDroneController>,
) {
  return {
    setFps: state.setFps, setSnapshot: state.setSnapshot, setPhotoState,
    setReplayState: replay.setReplayState, setFreeCamState: replay.setFreeCamState,
    setRouteDirection: state.setRouteDirection, setStartStationIndex: state.setStartStationIndex,
    setActiveGhostRecord: state.setActiveGhostRecord, setDriverProfile: state.setDriverProfile,
    setLastCourseXpReward: state.setLastCourseXpReward, setLeaderboard: state.setLeaderboard,
    setIsNewRecord: state.setIsNewRecord, setUnlockedAchievements: state.setUnlockedAchievements,
    setAchievementToast: state.setAchievementToast, setGamepadStatus: state.setGamepadStatus,
    setGamepadToast: state.setGamepadToast, setDailyShiftState: state.setDailyShiftState,
    setWeeklyRosterState: state.setWeeklyRosterState,
    setLastTachographRecord: state.setLastTachographRecord,
  };
}

function buildMountCallbacks(
  state: ReturnType<typeof useGameRuntimeState>,
  cctvPa: ReturnType<typeof useCctvAndPaController>,
  radioWalk: ReturnType<typeof useCabRadioAndWalkController>,
  modals: ReturnType<typeof useOverlayModalsController>,
  photo: ReturnType<typeof usePhotoModeController>,
  replay: ReturnType<typeof useReplayAndDroneController>,
  session: ReturnType<typeof createSessionLifecycleActions>,
  gameplay: ReturnType<typeof createGameplayQuickActions>,
  contractsMuseum: ReturnType<typeof useDailyContractsAndMuseumController>,
  cycleHudMode: () => void,
  onPreloaderStage: (stageIndex: number, done: boolean) => void,
  toggleRailfanCamera: () => void,
): IEngineMountCallbacks {
  return {
    ...buildSetterCallbacks(state, photo.setPhotoState, replay),
    reloadDailyContractsFromStorage: contractsMuseum.reloadDailyContractsFromStorage,
    onPreloaderStage,
    startGame: session.startGame, cycleHudMode, toggleHelp: session.toggleHelp,
    togglePhotoMode: photo.togglePhotoMode, toggleFreeCam: replay.toggleFreeCam, exitFreeCam: replay.exitFreeCam,
    toggleReplay: replay.toggleReplay, exitReplay: replay.exitReplay, toggleReplayPlay: replay.toggleReplayPlay,
    stepReplaySeek: replay.stepReplaySeek, setReplayCameraPreset: replay.setReplayCameraPreset, toggleRailfanCamera, toggleCctvPreview: cctvPa.toggleCctvPreview,
    togglePaPanel: cctvPa.togglePaPanel, toggleCabRadioFromKey: radioWalk.toggleCabRadioFromKey,
    closeCabRadio: radioWalk.closeCabRadio, handleWalkAroundOrCzuwakKey: radioWalk.handleWalkAroundOrCzuwakKey,
    exitWalkAround: radioWalk.exitWalkAround, interactWalkAround: radioWalk.interactWalkAround,
    toggleFlashlight: contractsMuseum.toggleFlashlight,
    selectMuseumHotspot: contractsMuseum.selectMuseumHotspot,
    orbitMuseumByDelta: contractsMuseum.orbitMuseumByDelta,
    toggleDispatchMap: cctvPa.toggleDispatchMap,
    closeDispatchMap: cctvPa.closeDispatchMap, toggleTcmsPanel: cctvPa.toggleTcmsPanel,
    closeTcmsPanel: cctvPa.closeTcmsPanel, triggerCabSwitch: session.triggerCabSwitch,
    advanceTurnaroundProcedure: session.advanceTurnaroundProcedure,
    toggleMute: session.toggleMute, restartGame: session.restartGame, pauseGame: session.pauseGame,
    resumeGame: session.resumeGame, exitPhotoMode: photo.exitPhotoMode, closePaPanel: cctvPa.closePaPanel,
    closeSettings: modals.closeSettings, closeHelp: session.closeHelp, handle3dMonitorClick: cctvPa.handle3dMonitorClick,
    setCabHoverTooltip: state.setCabHoverTooltip, handle3dCabControlClick: gameplay.handle3dCabControlClick,
    toggleMcbBreaker: gameplay.toggleMcbBreaker,
    triggerColdDarkStep: gameplay.triggerColdDarkStep,
  };
}

function buildTelemetrySnapshotFields(
  state: ReturnType<typeof useGameRuntimeState>,
  viewport: ReturnType<typeof useViewportAndTouch>,
  replay: ReturnType<typeof useReplayAndDroneController>,
) {
  const { snapshot, selectedLiveries } = state;
  const ghostDelta = snapshot.gameMode === 'duty' || snapshot.gameMode === 'challenge'
    ? computeGhostDelta(snapshot.stationSplits, state.activeGhostRecord)
    : null;
  const selectedLiveryId = snapshot.trainModel.visual.liveryId ?? selectedLiveries[snapshot.trainModel.id] ?? 'default';
  return {
    snapshot, settings: state.settings, fps: state.fps, muted: state.muted, helpOpen: state.helpOpen,
    customLines: state.customLines, baseLineSpec: state.baseLineSpec, routeDirection: state.routeDirection,
    startStationIndex: state.startStationIndex, driverProfile: state.driverProfile,
    lastCourseXpReward: state.lastCourseXpReward, achievementCatalog: state.refs.services.achievements.getCatalog(),
    unlockedAchievements: state.unlockedAchievements, achievementToast: state.achievementToast,
    leaderboard: state.leaderboard, isNewRecord: state.isNewRecord, gamepadStatus: state.gamepadStatus,
    gamepadToast: state.gamepadToast, touchControlsActive: viewport.touchControlsActive,
    showPortraitHint: viewport.showPortraitHint, ghostDelta, selectedLiveryId,
    cabHoverTooltip: state.cabHoverTooltip, dismissPortraitHint: viewport.dismissPortraitHint,
    hudMode: state.settings.hudMode ?? 'full', hudToastText: state.hudToastText,
    dailyShiftAssignment: getDailyShiftAssignment(), dailyShiftState: state.dailyShiftState,
    dailyShiftActive: state.dailyShiftActive, lastTachographRecord: state.lastTachographRecord,
    replayState: replay.replayState, freeCamState: replay.freeCamState,
  };
}

export function useMetroGame(mountRef: RefObject<HTMLDivElement | null>): IMetroGameController {
  const state = useGameRuntimeState();
  const syncNow = useSyncNow(state);
  const viewport = useViewportAndTouch(state.settings);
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
    () => createSessionLifecycleActions({ ...state, syncNow, ...cctvPa, setSettingsOpen: modals.setSettingsOpen }),
    [cctvPa, modals.setSettingsOpen, state, syncNow],
  );
  const contractsMuseum = useDailyContractsAndMuseumController({
    refs: state.refs,
    snapshot: state.snapshot,
    syncNow,
    setDriverProfile: state.setDriverProfile,
    setDailyShiftActive: state.setDailyShiftActive,
    applyRouteVariant: gameplay.applyRouteVariant,
    selectTrainModel: gameplay.selectTrainModel,
    startGame: session.startGame,
  });
  const contractsMuseumRef = useRef(contractsMuseum);
  contractsMuseumRef.current = contractsMuseum;
  const hudAndDaily = useMemo(
    () => createHudAndDailyActions({
      ...state,
      syncNow,
      updateSettings: modals.updateSettings,
      applyRouteVariant: gameplay.applyRouteVariant,
      selectTrainModel: gameplay.selectTrainModel,
      startGame: session.startGame,
      startAcademy: session.startAcademy,
      startPassengerAto: session.startPassengerAto,
      openLineBuilder: modals.openLineBuilder,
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
    refs: state.refs,
    snapshot: state.snapshot,
    syncNow,
    reloadFleetAndLiveriesFromStorage: liveryMaint.reloadFleetAndLiveriesFromStorage,
  });
  const [preloaderStage, setPreloaderStage] = useState<number>(0);
  const [preloaderVisible, setPreloaderVisible] = useState<boolean>(true);
  const handlePreloaderStage = useCallback((stageIndex: number, done: boolean): void => {
    setPreloaderStage(stageIndex);
    if (done) {
      window.setTimeout(() => setPreloaderVisible(false), 180);
    }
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
  return { ...buildTelemetrySnapshotFields(state, viewport, replay), preloaderStage, preloaderVisible, ...wtpLive, ...contractsMuseum, ...depotEvacCompanion, ...liveryMaint, ...rosterDecor, ...cctvPa, ...radioWalk, ...modals, ...photo, ...replay, ...session, ...gameplay, ...hudAndDaily };
}
