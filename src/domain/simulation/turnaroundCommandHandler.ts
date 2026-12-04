import { createInitialKinematics } from '../trainPhysics';
import type { IMetroLineSpec, TurnaroundProcedureActionId } from '../types';
import type { IModeRulesCoordinator } from './modeRulesCoordinator';
import type { ISimulationState, ISimulationSystems } from './simulationContracts';
import { getActiveBoardingDurationSec } from './simulationHelpers';

export function executeEnterTurnaroundSiding(state: ISimulationState, sys: ISimulationSystems): boolean {
  if (!sys.turnaround.enterSiding()) {
    return false;
  }
  state.phase = 'playing';
  state.atoEnabled = false;
  state.atoStatus = 'off';
  state.atpActive = false;
  state.doorState = 'closed';
  state.openDoorSide = null;
  state.kinematics = { ...state.kinematics, emergencyBrake: false, serviceBrake: 0, throttle: 0 };
  sys.feedback.push('Tor odstawczy: jedź powoli (max 20 km/h) przed kozioł oporowy', 0, 'neutral');
  return true;
}

export function executeEnterDirectTerminusTurnaround(state: ISimulationState, sys: ISimulationSystems): boolean {
  if (!(sys.turnaround.enterDirectTerminusTurnaround?.() ?? false)) {
    return false;
  }
  state.phase = 'playing';
  state.atoEnabled = false;
  state.atoStatus = 'off';
  state.atpActive = false;
  state.doorState = 'closed';
  state.openDoorSide = null;
  state.kinematics = { ...state.kinematics, speedMs: 0, speedKmh: 0, throttle: 0, serviceBrake: 1, emergencyBrake: false, netAccelerationMs2: 0 };
  sys.turnaround.syncProcedureKinematics?.(0, 0);
  sys.feedback.push('Zawracanie przy peronie końcowym: wykonaj 3-etapową procedurę zmiany kabiny', 0, 'neutral');
  return true;
}

export function executeEnterTechnicalSidingFinish(state: ISimulationState, sys: ISimulationSystems): boolean {
  if (!(sys.turnaround.enterTechnicalSidingFinish?.() ?? false)) {
    return false;
  }
  state.phase = 'playing';
  state.atoEnabled = false;
  state.atoStatus = 'off';
  state.atpActive = false;
  state.doorState = 'closed';
  state.openDoorSide = null;
  state.kinematics = { ...state.kinematics, emergencyBrake: false, serviceBrake: 0, throttle: 0 };
  sys.feedback.push('Zjazd techniczny na tor odstawczy (max 20 km/h) — zatrzymaj w strefie wyznaczonej', 0, 'neutral');
  return true;
}

export function executeBeginCabSwitch(state: ISimulationState, sys: ISimulationSystems): boolean {
  if (!sys.turnaround.beginCabSwitch()) {
    return false;
  }
  state.kinematics = {
    ...state.kinematics, speedMs: 0, speedKmh: 0, throttle: 0, serviceBrake: 1, emergencyBrake: false, netAccelerationMs2: 0,
  };
  state.pendingCabSwitchChime = true;
  return true;
}

export function executeTurnaroundProcedureAction(
  state: ISimulationState,
  sys: ISimulationSystems,
  action: TurnaroundProcedureActionId,
): boolean {
  sys.turnaround.syncProcedureKinematics?.(state.leverTarget, state.kinematics.speedKmh);
  const res = sys.turnaround.performProcedureAction?.(action);
  if (!res) return false;
  if (res.bonusPoints > 0) state.score += res.bonusPoints;
  if (res.startedCabSwitch) {
    state.kinematics = {
      ...state.kinematics, speedMs: 0, speedKmh: 0, throttle: 0, serviceBrake: 1, emergencyBrake: false, netAccelerationMs2: 0,
    };
    state.pendingCabSwitchChime = true;
  }
  if (res.feedbackPl) {
    sys.feedback.push(res.feedbackPl, res.bonusPoints, res.applied ? 'success' : 'warning');
  }
  return res.applied;
}

export function executeAdvanceTurnaroundProcedure(state: ISimulationState, sys: ISimulationSystems): boolean {
  sys.turnaround.syncProcedureKinematics?.(state.leverTarget, state.kinematics.speedKmh);
  const res = sys.turnaround.advanceProcedureStep?.();
  if (!res) return executeBeginCabSwitch(state, sys);
  if (res.bonusPoints > 0) state.score += res.bonusPoints;
  if (res.startedCabSwitch) {
    state.kinematics = {
      ...state.kinematics, speedMs: 0, speedKmh: 0, throttle: 0, serviceBrake: 1, emergencyBrake: false, netAccelerationMs2: 0,
    };
    state.pendingCabSwitchChime = true;
  }
  if (res.feedbackPl) {
    sys.feedback.push(res.feedbackPl, res.bonusPoints, res.applied ? 'success' : 'warning');
  }
  return res.applied;
}

function resetTrainLegState(state: ISimulationState, prevClockSec: number): void {
  state.activeScheduleStartClockSec = prevClockSec;
  state.legElapsedTimeSec = 0;
  state.kinematics = createInitialKinematics();
  state.doorState = 'closed';
  state.openDoorSide = null;
  state.boardingTimerSec = 0;
  state.boardingCompleted = false;
  state.stopAwarded = false;
  state.currentStationBoardedCount = 0;
  state.lastJointIndex = 0;
  state.atpActive = false;
  state.activeCautionLimitKmh = null;
  state.stationSplits = [];
}

export function executeCompleteCabSwitch(
  state: ISimulationState,
  sys: ISimulationSystems,
  modeRules: IModeRulesCoordinator,
  reversedLine: IMetroLineSpec,
): boolean {
  const prevClockSec = sys.schedule.getSnapshot(state.stationIndex, state.kinematics.positionM, state.legElapsedTimeSec).currentClockSec;
  state.priorLegsTotalStations += state.stations.length;
  state.fullShiftTurnaroundDone = true;
  sys.turnaround.finishLegSwap(state.kinematics.positionM);
  modeRules.applyLineSpec(state, sys, reversedLine, { hasSurfaceStart: false, tunnelPortalDistanceM: null });
  resetTrainLegState(state, prevClockSec);
  sys.schedule.configure?.(prevClockSec, getActiveBoardingDurationSec(state));
  modeRules.applyActiveModeOverrides(state, sys);
  state.phase = 'playing';
  sys.feedback.push('Zmieniono kabinę — wjedź na peron kursu powrotnego', 0, 'success');
  return true;
}

export function executeConfirmLiveDispatchOrder(state: ISimulationState, sys: ISimulationSystems): boolean {
  const res = sys.liveDispatcher.confirmActiveOrder();
  if (!res.confirmedNow) return false;
  if (res.authorizeSignalId !== null) {
    sys.signals.authorizeSubstituteSignal?.(res.authorizeSignalId);
  }
  if (res.scoreDelta !== 0) {
    state.score = Math.max(0, state.score + res.scoreDelta);
  }
  if (res.feedbackPl) {
    sys.feedback.push(res.feedbackPl, res.scoreDelta, 'success');
  }
  state.pendingLiveDispatchAckChime = true;
  state.pendingRadioSquelch = true;
  return true;
}

export function executeEnterShortTurnSiding(state: ISimulationState, sys: ISimulationSystems): boolean {
  const ord = sys.liveDispatcher.getState();
  if (!ord.active || ord.kind !== 'short_turn' || !ord.readyForShortTurnSiding || ord.stationIndex === null) {
    return false;
  }
  const st = state.stations[ord.stationIndex];
  if (!st || !(sys.turnaround.enterShortTurnSiding?.(st.distanceM) ?? false)) {
    return false;
  }
  state.phase = 'playing';
  state.atoEnabled = false;
  state.atoStatus = 'off';
  state.atpActive = false;
  state.doorState = 'closed';
  state.openDoorSide = null;
  state.kinematics = { ...state.kinematics, emergencyBrake: false, serviceBrake: 0, throttle: 0 };
  const res = sys.liveDispatcher.completeShortTurnSidingEntered();
  if (res.scoreDelta !== 0) state.score = Math.max(0, state.score + res.scoreDelta);
  sys.feedback.push(res.feedbackPl, res.scoreDelta, 'success');
  state.pendingRadioSquelch = true;
  return true;
}
