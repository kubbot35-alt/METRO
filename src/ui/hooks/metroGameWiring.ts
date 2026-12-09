import { computeGhostDelta, getDailyShiftAssignment } from '../../game';
import type { IEngineMountCallbacks } from '../../hooks/game/useEngineMountEffect';
import type { useCabRadioAndWalkController } from '../../hooks/game/useCabRadioAndWalkController';
import type { useCctvAndPaController } from '../../hooks/game/useCctvAndPaController';
import type { useDailyContractsAndMuseumController } from '../../hooks/game/useDailyContractsAndMuseumController';
import type { useGameRuntimeState } from '../../hooks/game/useGameRuntimeState';
import type { useOverlayModalsController } from '../../hooks/game/useOverlayModalsController';
import type { usePhotoModeController } from '../../hooks/game/usePhotoModeController';
import type { useReplayAndDroneController } from '../../hooks/game/useReplayAndDroneController';
import type { useViewportAndTouch } from '../../hooks/game/useViewportAndTouch';
import type { createGameplayQuickActions } from '../../hooks/game/gameplayActionsFactory';
import type { createSessionLifecycleActions } from '../../hooks/game/sessionActionsFactory';

export function buildSetterCallbacks(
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

export function buildMountCallbacks(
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

export function buildTelemetrySnapshotFields(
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
