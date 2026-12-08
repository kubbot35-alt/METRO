import type { CabControlId } from '../../domain/cabControlsCatalog';
import { compileCustomLineSpec } from '../../domain/customLines';
import { getRankForXp } from '../../domain/driverProfile';
import type { PassengerSeatId } from '../../domain/passengerViewModel';
import { getMetroLineSpec, METRO_LINE_M1 } from '../../domain/routeData';
import { compileRouteVariant } from '../../domain/routeVariant';
import type { DispatcherTimeScale, DispatcherTrackDirection } from '../../domain/trafficDispatcherTypes';
import { isCustomLiveryId } from '../../domain/customLiveryTypes';
import { isLiverySelectable, type SelectedLiveryMap } from '../../domain/trainLiveryCatalog';
import type {
  ChallengeId, ColdDarkStepId, GameModeId, IMetroLineSpec, MetroLineId,
  RouteDirection, TimeOfDayId, TrainLiveryId, TrainModelId, WeatherModeId,
} from '../../domain/types';
import type { IGameRuntimeRefs } from './types';

export interface IGameplayActionDeps {
  readonly refs: IGameRuntimeRefs;
  readonly syncNow: () => void;
  readonly setBaseLineSpec: (line: IMetroLineSpec) => void;
  readonly setRouteDirection: (dir: RouteDirection) => void;
  readonly setStartStationIndex: (idx: number) => void;
  readonly setSelectedLiveries: (map: SelectedLiveryMap) => void;
  readonly setDailyShiftActive?: (active: boolean) => void;
  readonly togglePaPanel?: () => void;
  readonly toggleWalkAround?: () => void;
}

function resolveEffectiveLivery(refs: IGameRuntimeRefs, modelId: TrainModelId, mode: GameModeId): TrainLiveryId {
  const desired = refs.selectedLiveriesRef.current[modelId] ?? 'default';
  const profile = refs.services.driverProfile.load();
  const rankId = getRankForXp(profile.xp).id;
  return isLiverySelectable(desired, modelId, rankId, mode, profile.licensedTrains ?? []) ? desired : 'default';
}

function applyLiveryToSim(refs: IGameRuntimeRefs, modelId: TrainModelId, liveryId: TrainLiveryId): void {
  if (isCustomLiveryId(liveryId)) {
    refs.sim.current.setCustomLiveryConfig?.(refs.services.customLiveries.load()[modelId][liveryId]);
    return;
  }
  refs.sim.current.setTrainLivery?.(liveryId);
}

export function createRouteVariantApplicator(deps: IGameplayActionDeps) {
  return (baseLine: IMetroLineSpec, direction: RouteDirection, startIdx: number): void => {
    deps.refs.services.wtpLive.cancelActiveRequests();
    const compiled = compileRouteVariant(baseLine, direction, startIdx);
    deps.refs.baseLineRef.current = baseLine;
    deps.refs.routeDirectionRef.current = direction;
    deps.refs.startStationIndexRef.current = compiled.startStationIndex ?? 0;
    deps.setBaseLineSpec(baseLine);
    deps.setRouteDirection(direction);
    deps.setStartStationIndex(compiled.startStationIndex ?? 0);
    deps.refs.sim.current.setMetroLineSpec?.(compiled);
    deps.syncNow();
  };
}

function clearDailyFlag(refs: IGameRuntimeRefs, setDailyShiftActive?: (v: boolean) => void): void {
  refs.dailyShiftActiveRef.current = false;
  setDailyShiftActive?.(false);
}

function createModeSelectionActions({ refs, syncNow, setDailyShiftActive }: IGameplayActionDeps) {
  return {
    selectGameMode: (mode: GameModeId): void => {
      clearDailyFlag(refs, setDailyShiftActive);
      refs.sim.current.setGameMode(mode);
      const modelId = refs.sim.current.getSnapshot().trainModel.id;
      applyLiveryToSim(refs, modelId, resolveEffectiveLivery(refs, modelId, mode));
      syncNow();
    },
    selectChallenge: (id: ChallengeId): void => { clearDailyFlag(refs, setDailyShiftActive); refs.sim.current.setChallenge?.(id); syncNow(); },
    selectWeatherMode: (mode: WeatherModeId): void => { clearDailyFlag(refs, setDailyShiftActive); refs.sim.current.setWeatherMode?.(mode); syncNow(); },
    selectTimeOfDay: (timeOfDayId: TimeOfDayId): void => { clearDailyFlag(refs, setDailyShiftActive); refs.sim.current.setTimeOfDay(timeOfDayId); syncNow(); },
  };
}

function createTrainAndLiveryActions(deps: IGameplayActionDeps) {
  const { refs, syncNow } = deps;
  return {
    selectTrainModel: (modelId: TrainModelId): void => {
      refs.sim.current.setTrainModel(modelId);
      const mode = refs.sim.current.getSnapshot().gameMode;
      applyLiveryToSim(refs, modelId, resolveEffectiveLivery(refs, modelId, mode));
      syncNow();
    },
    selectTrainLivery: (liveryId: TrainLiveryId): void => {
      const snap = refs.sim.current.getSnapshot();
      const profile = refs.services.driverProfile.load();
      const rankId = getRankForXp(profile.xp).id;
      if (!isLiverySelectable(liveryId, snap.trainModel.id, rankId, snap.gameMode, profile.licensedTrains ?? [])) return;
      const updated = refs.services.liveries.saveForTrain(snap.trainModel.id, liveryId);
      refs.selectedLiveriesRef.current = updated;
      deps.setSelectedLiveries(updated);
      applyLiveryToSim(refs, snap.trainModel.id, liveryId);
      syncNow();
    },
  };
}

function createCabInputActions(refs: IGameRuntimeRefs) {
  return {
    toggleDoors: (): void => refs.input.current?.triggerDoorToggle(),
    toggleDoorsLeft: (): void => refs.input.current?.triggerDoorLeftToggle(),
    toggleDoorsRight: (): void => refs.input.current?.triggerDoorRightToggle(),
    toggleWipers: (): void => refs.input.current?.triggerWipersToggle(),
    acknowledgeCzuwak: (): void => refs.input.current?.triggerCzuwakAck(),
    acknowledgeRadio: (): void => refs.input.current?.triggerRadioAck(),
    cycleCamera: (): void => refs.input.current?.triggerCameraCycle(),
    triggerEmergencyBrake: (): void => refs.input.current?.triggerEmergencyBrake(),
    setHornActive: (active: boolean): void => refs.input.current?.setVirtualHorn(active),
    setSanderActive: (active: boolean): void => refs.input.current?.setVirtualSander?.(active),
    setManualLeverAxis: (axis: number | null): void => refs.input.current?.setVirtualLeverAxis(axis),
  };
}

function createOccDispatcherActions(refs: IGameRuntimeRefs, syncNow: () => void) {
  return {
    dispatchTrafficTrain: (direction: DispatcherTrackDirection): void => { refs.audio.current?.unlock(); refs.sim.current.dispatchTrafficTrain?.(direction); syncNow(); },
    dispatchReserveFromStp: (modelId?: TrainModelId): void => { refs.audio.current?.unlock(); refs.sim.current.dispatchReserveFromStp?.(modelId); syncNow(); },
    toggleDispatcherSignal: (signalId: number): void => { refs.audio.current?.unlock(); refs.sim.current.toggleDispatcherSignal?.(signalId); syncNow(); },
    authorizeDispatcherSignalSz: (signalId: number): void => { refs.audio.current?.unlock(); refs.sim.current.authorizeDispatcherSignalSz?.(signalId); syncNow(); },
    toggleDispatcherSwitch: (switchId: string): void => { refs.audio.current?.unlock(); refs.sim.current.toggleDispatcherSwitch?.(switchId); syncNow(); },
    toggleDispatcherTrainHold: (trainId: string): void => { refs.audio.current?.unlock(); refs.sim.current.toggleDispatcherTrainHold?.(trainId); syncNow(); },
    divertDispatcherTrainToSiding: (trainId: string): void => { refs.audio.current?.unlock(); refs.sim.current.divertDispatcherTrainToSiding?.(trainId); syncNow(); },
    routeDispatcherTrainViaConnector: (trainId: string): void => { refs.audio.current?.unlock(); refs.sim.current.routeDispatcherTrainViaConnector?.(trainId); syncNow(); },
    jumpInDispatcherTrain: (trainId: string): void => { refs.audio.current?.unlock(); refs.input.current?.clearHeld(); refs.sim.current.jumpInDispatcherTrain?.(trainId); syncNow(); },
    returnToOccDispatcher: (): void => { refs.audio.current?.unlock(); refs.input.current?.clearHeld(); refs.sim.current.returnToOccDispatcher?.(); syncNow(); },
    resolveDispatcherIncident: (): void => { refs.audio.current?.unlock(); refs.sim.current.resolveDispatcherIncident?.(); syncNow(); },
    setDispatcherTimeScale: (scale: DispatcherTimeScale): void => { refs.sim.current.setDispatcherTimeScale?.(scale); syncNow(); },
    finishDispatcherShift: (): void => { refs.audio.current?.unlock(); refs.sim.current.finishDispatcherShift?.(); syncNow(); },
  };
}

function createCabSystemActions(refs: IGameRuntimeRefs, syncNow: () => void) {
  return {
    toggleHeadlights: (): void => { refs.audio.current?.unlock(); refs.sim.current.cycleHeadlightMode?.(); syncNow(); },
    toggleCabLight: (): void => { refs.audio.current?.unlock(); refs.sim.current.toggleCabLight?.(); syncNow(); },
    toggleSunVisor: (): void => { refs.audio.current?.unlock(); refs.sim.current.toggleSunVisor?.(); syncNow(); },
    toggleAto: (): void => { refs.audio.current?.unlock(); refs.sim.current.toggleAto?.(); syncNow(); },
    adjustCruiseTargetKmh: (deltaKmh: number): void => { refs.audio.current?.unlock(); refs.sim.current.adjustCruiseTargetKmh?.(deltaKmh); syncNow(); },
    setCruiseTargetKmh: (targetKmh: number): void => { refs.audio.current?.unlock(); refs.sim.current.setCruiseTargetKmh?.(targetKmh); syncNow(); },
    coupleRescueTrain: (): void => { refs.audio.current?.unlock(); refs.sim.current.coupleRescueTrain?.(); syncNow(); },
    ...createOccDispatcherActions(refs, syncNow),
    confirmLiveDispatchOrder: (): void => { refs.audio.current?.unlock(); refs.sim.current.confirmLiveDispatchOrder?.(); syncNow(); },
    enterShortTurnSiding: (): void => { refs.audio.current?.unlock(); refs.input.current?.clearHeld(); refs.sim.current.enterShortTurnSiding?.(); syncNow(); },
    toggleNightGrinder: (): void => { refs.audio.current?.unlock(); refs.sim.current.toggleNightGrinder?.(); syncNow(); },
    closeWsBreaker: (): void => { refs.audio.current?.unlock(); refs.sim.current.closeWsBreaker?.(); syncNow(); },
    toggleLeanOutMirrorView: (): void => { refs.audio.current?.unlock(); refs.sim.current.toggleLeanOutMirrorView?.(); syncNow(); },
    toggleMcbBreaker: (id: import('../../domain/equipmentCabinetSystem').McbCircuitId): void => {
      refs.audio.current?.unlock();
      refs.sim.current.toggleMcbBreaker?.(id);
      syncNow();
    },
    toggleCabinetView: (): void => {
      refs.audio.current?.unlock();
      refs.sim.current.toggleCabinetView?.();
      syncNow();
    },
    toggleTcmsCarIsolation: (carNumber: number, kind: import('../../domain/tcmsSystem').TcmsCarIsolationKind): void => {
      refs.audio.current?.unlock();
      refs.sim.current.toggleTcmsCarIsolation?.(carNumber, kind);
      syncNow();
    },
    toggleCouplerCamera: (): void => {
      refs.audio.current?.unlock();
      refs.sim.current.toggleCouplerCamera?.();
      syncNow();
    },
    boardHandoverCab: (): void => {
      refs.audio.current?.unlock();
      refs.sim.current.boardHandoverCab?.();
      syncNow();
    },
    signHandoverLogbook: (): void => {
      refs.audio.current?.unlock();
      refs.sim.current.signHandoverLogbook?.();
      syncNow();
    },
    triggerHermeticGateTest: (): void => {
      refs.audio.current?.unlock();
      refs.sim.current.triggerHermeticGateTest?.();
      syncNow();
    },
  };
}

function createObserverAndDepotActions(deps: IGameplayActionDeps) {
  const { refs, syncNow } = deps;
  const triggerColdDarkStep = (step: ColdDarkStepId): void => {
    refs.audio.current?.unlock();
    refs.sim.current.triggerColdDarkStep?.(step);
    syncNow();
  };
  return {
    setDepotHallStart: (enabled: boolean): void => { refs.sim.current.setDepotHallStart?.(enabled); syncNow(); },
    setColdDarkStart: (enabled: boolean): void => { refs.sim.current.setColdDarkStart?.(enabled); syncNow(); },
    setStartupMode: (mode: import('../../domain/crewHandoverSystem').StartupModeId): void => { refs.sim.current.setStartupMode?.(mode); syncNow(); },
    setLiveWarsawClock: (enabled: boolean): void => { refs.sim.current.setLiveWarsawClock?.(enabled); syncNow(); },
    triggerColdDarkStep,
    setPassengerSeat: (seatId: PassengerSeatId): void => { refs.sim.current.setPassengerSeat?.(seatId); syncNow(); },
    setPassengerCarIndex: (carIndex: number): void => { refs.sim.current.setPassengerCarIndex?.(carIndex); syncNow(); },
    selectTrainspottingSpot: (spotIndex: number): void => { refs.sim.current.setTrainspottingSpotIndex?.(spotIndex); syncNow(); },
    stepTrainspottingWalk: (deltaM: number): void => { refs.sim.current.stepTrainspottingWalk?.(deltaM); syncNow(); },
    handle3dCabControlClick: (controlId: CabControlId): void => {
      refs.audio.current?.unlock();
      if (controlId === 'cd_battery') triggerColdDarkStep('battery');
      else if (controlId === 'cd_third_rail') triggerColdDarkStep('third_rail');
      else if (controlId === 'cd_brake_test') triggerColdDarkStep('brake_test');
      else if (controlId === 'cd_reverser_sip') triggerColdDarkStep('reverser_sip');
      else if (controlId === 'doors_left') refs.input.current?.triggerDoorLeftToggle();
      else if (controlId === 'doors_right') refs.input.current?.triggerDoorRightToggle();
      else if (controlId === 'lights') { refs.sim.current.cycleHeadlightMode?.(); syncNow(); }
      else if (controlId === 'cab_light') { refs.sim.current.toggleCabLight?.(); syncNow(); }
      else if (controlId === 'sun_visor') { refs.sim.current.toggleSunVisor?.(); syncNow(); }
      else if (controlId === 'e_timetable') { refs.renderer.current?.cycleTimetablePage?.(); syncNow(); }
      else if (controlId === 'wipers') refs.input.current?.triggerWipersToggle();
      else if (controlId === 'czuwak') refs.input.current?.triggerCzuwakAck();
      else if (controlId === 'emergency') refs.input.current?.triggerEmergencyBrake();
      else if (controlId === 'intercom') deps.togglePaPanel?.();
      else if (controlId === 'cab_door') deps.toggleWalkAround?.();
      else if (controlId === 'sander') refs.input.current?.triggerSanderPulse?.();
      else if (controlId === 'ws_breaker') { refs.sim.current.closeWsBreaker?.(); syncNow(); }
      else if (controlId === 'horn') {
        refs.input.current?.setVirtualHorn(true);
        window.setTimeout(() => refs.input.current?.setVirtualHorn(false), 420);
      }
    },
  };
}

export function createGameplayQuickActions(deps: IGameplayActionDeps) {
  const { refs, syncNow } = deps;
  const applyRouteVariant = createRouteVariantApplicator(deps);
  return {
    applyRouteVariant,
    selectMetroLine: (lineId: MetroLineId): void => {
      const isBuiltIn = lineId === 'M1' || lineId === 'M2' || lineId === 'M3' || lineId === 'M1_M2' || lineId === 'M2_M3' || lineId === 'MUSEUM_NIGHT';
      const custom = isBuiltIn ? null : refs.customLinesRef.current.find((i) => i.id === lineId);
      const defaultStartIdx = lineId === 'M1_M2' ? 11 : 0;
      applyRouteVariant(isBuiltIn ? getMetroLineSpec(lineId) : custom ? compileCustomLineSpec(custom) : METRO_LINE_M1, 'normal', defaultStartIdx);
    },
    selectRouteDirection: (dir: RouteDirection): void => applyRouteVariant(refs.baseLineRef.current, dir, 0),
    selectStartStation: (idx: number): void => applyRouteVariant(refs.baseLineRef.current, refs.routeDirectionRef.current, idx),
    triggerSandboxOncomingTrain: (): void => { refs.sim.current.triggerSandboxOncomingTrain(); syncNow(); },
    cycleSandboxNextSignal: (): void => { refs.sim.current.cycleSandboxNextSignal(); syncNow(); },
    ...createModeSelectionActions(deps),
    ...createTrainAndLiveryActions(deps),
    ...createCabInputActions(refs),
    ...createCabSystemActions(refs, syncNow),
    ...createObserverAndDepotActions(deps),
  };
}
