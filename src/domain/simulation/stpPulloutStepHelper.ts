import { getMetroLineSpec } from '../../engine/stations';
import { RUSH_HOUR_SPEC } from '../../engine/systems/timeOfDayCatalog';
import type { IControlInput } from '../types';
import type { StpPulloutActionId } from '../stpKabatyPulloutScenario';
import { executeColdDarkStepTrigger } from './coldDarkStepHelper';
import type { IModeRulesCoordinator } from './modeRulesCoordinator';
import type { ISimulationState, ISimulationSystems } from './simulationContracts';

export function startStpKabatyPulloutSession(
  state: ISimulationState,
  sys: ISimulationSystems,
  modeRules: IModeRulesCoordinator,
  resetRunFn: (s: ISimulationState) => void,
  resetSubsystemsFn: (s: ISimulationState, sy: ISimulationSystems) => void,
): void {
  modeRules.applyLineSpec(state, sys, getMetroLineSpec('M1'));
  state.gameMode = 'duty';
  state.startupMode = 'cold_dark';
  state.coldDarkStart = true;
  state.depotHallStart = true;
  state.timeOfDay = RUSH_HOUR_SPEC;
  state.timeOfDayConfigured = true;
  state.activeStoryScenarioId = null;
  resetRunFn(state);
  resetSubsystemsFn(state, sys);
  modeRules.applyActiveModeOverrides(state, sys);
  sys.coldDark.reset(true);
  sys.lighting.setHeadlightMode('off');
  sys.stpPullout.start();
  sys.signals.setShuntingExitAspect?.('red');
  state.phase = 'playing';
  sys.feedback.push(
    'Poranny wyjazd z STP Kabaty: uruchom baterię [1], 750V [2], test hamulca [3] i czuwaka [C].',
    0,
    'neutral',
  );
}

export function triggerStpPulloutActionCommand(
  state: ISimulationState,
  sys: ISimulationSystems,
  action: StpPulloutActionId,
): boolean {
  if (!sys.stpPullout.isActive()) return false;
  const cd = sys.coldDark.getState();
  if (action === 'battery_converter') {
    if (!cd.batteryOn) return executeColdDarkStepTrigger(state, sys, 'battery');
    return executeColdDarkStepTrigger(state, sys, 'third_rail');
  }
  if (action === 'brake_test') return executeColdDarkStepTrigger(state, sys, 'brake_test');
  if (action === 'czuwak_test') {
    const ok = sys.stpPullout.markCzuwakTested();
    if (ok) sys.feedback.push('Test czuwaka CA/SHP zaliczony — włącz światła [L] i nawrotnik [4].', 0, 'success');
    return ok;
  }
  if (action === 'reverser_lights') {
    if (sys.lighting.getState().headlightMode === 'off') sys.lighting.setHeadlightMode('low');
    return executeColdDarkStepTrigger(state, sys, 'reverser_sip');
  }
  return handleMs2ClearanceRequest(state, sys);
}

function handleMs2ClearanceRequest(state: ISimulationState, sys: ISimulationSystems): boolean {
  const cd = sys.coldDark.getState();
  const pullout = sys.stpPullout.getState();
  const headlightsOn = sys.lighting.getState().headlightMode !== 'off';
  const ready = cd.bootComplete && cd.thirdRail750vOn && cd.brakeTestDone && pullout.czuwakTested && cd.reverserForward && headlightsOn;
  if (!ready) {
    sys.feedback.push('Dyżurny STP: Najpierw zakończ baterię [1], 750V [2], hamulec [3], czuwak [C], światła [L] i [4].', 0, 'warning');
    return false;
  }
  const cleared = sys.stpPullout.requestMs2Clearance(true);
  if (cleared) {
    sys.signals.setShuntingExitAspect?.('green');
    state.pendingColdDarkReadyChime = true;
    sys.feedback.push('Dyżurny STP: Podano Ms2 na tarczy Tm1! Wyjedź na tunel A1 Kabaty (≤ 20 km/h).', 0, 'success');
  }
  return cleared;
}

export function stepStpKabatyPulloutSubstep(
  state: ISimulationState,
  sys: ISimulationSystems,
  eff: IControlInput,
  dtSec: number,
): void {
  if (!sys.stpPullout.isActive()) return;
  const cd = sys.coldDark.getState();
  const headlightsOn = sys.lighting.getState().headlightMode !== 'off';
  const res = sys.stpPullout.step({
    dtSec,
    batteryOn: cd.batteryOn,
    bootComplete: cd.bootComplete,
    thirdRail750vOn: cd.thirdRail750vOn,
    brakeTestDone: cd.brakeTestDone,
    reverserForward: cd.reverserForward,
    sipBoardSet: cd.sipBoardSet,
    headlightsOn,
    czuwakPressedNow: Boolean(eff.acknowledgeCzuwakPressed),
    distanceM: state.kinematics.positionM,
    speedKmh: state.kinematics.speedKmh,
    atStationZero: state.stationIndex === 0,
    doorsOpen: state.doorState === 'open',
  });
  sys.signals.setShuntingExitAspect?.(res.shouldClearMs2Now ? 'green' : 'red');
  if (res.justClearedMs2) {
    sys.feedback.push('Tarcza manewrowa Tm1 podała Ms2 (2 białe)! Wyjazd z hali ≤ 20 km/h.', 0, 'success');
  }
  if (res.justEnteredPortal) {
    sys.feedback.push('Wjazd w tunel dolotowy M1 — podstaw skład przy wskaźniku W4 na stacji A1 Kabaty.', 0, 'neutral');
  }
  if (res.justCompletedPullout && res.awardPoints > 0) {
    state.score += res.awardPoints;
    sys.feedback.push('Wyjazd z STP Kabaty zakończony wzorowo! Kontynuuj służbę na linii M1.', res.awardPoints, 'success');
  }
}
