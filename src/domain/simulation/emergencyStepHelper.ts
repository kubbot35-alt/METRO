import { applyPenalty, buildStationProgress, shouldSkipPassengerStations } from './simulationHelpers';
import type { ISimulationState, ISimulationSystems } from './simulationContracts';

export interface IEmergencyStepOutcome {
  readonly passengerBrakeAirHiss: boolean;
  readonly passengerBrakeResolvedChime: boolean;
  readonly radioTriggered: boolean;
}

export function stepEmergencyProcedures(
  state: ISimulationState,
  sys: ISimulationSystems,
  onAdvanceStation: () => void,
  dtSec: number,
): IEmergencyStepOutcome {
  const res = sys.emergencyProcedures.step({
    gameMode: state.gameMode,
    skipStations: shouldSkipPassengerStations(state),
    stations: state.stations,
    stationIndex: state.stationIndex,
    positionM: state.kinematics.positionM,
    speedKmh: state.kinematics.speedKmh,
    doorOpen: state.doorState === 'open',
    hasOtherFault: sys.tcms.getState().activeFault !== 'none' || sys.technicalEvents.getPowerOutageState().active,
    dtSec,
  });
  let radioTriggered = false;
  if (res.closedStationTriggeredNow && res.closedStationLabel) {
    const msg = `Dyspozytor: Alarm pożarowy na stacji ${res.closedStationLabel} — stacja wyłączona! Przejazd bez zatrzymania maks. 40 km/h (potwierdź [R]).`;
    radioTriggered = Boolean(sys.radio.forceTriggerDispatch?.(msg, 18, 'inspection'));
    sys.feedback.push(`Stacja ${res.closedStationLabel} wyłączona! Przejazd bez zatrzymania ≤ 40 km/h`, 0, 'warning');
  }
  if (res.closedStationPassedOk && res.closedStationLabel) {
    state.stationsServed += 1;
    state.score += res.bonusPoints;
    sys.feedback.push(`Stacja wyłączona (alarm): bezpieczny przejazd ≤40 km/h — ${res.closedStationLabel}`, res.bonusPoints, 'success');
    onAdvanceStation();
  } else if (res.closedStationSpeedViolation && res.closedStationLabel) {
    state.stationsMissed += 1;
    applyPenalty(state, sys, -40, `Przekroczono 40 km/h przy wyłączonej stacji ${res.closedStationLabel}!`, 'danger');
    onAdvanceStation();
  }
  if (res.passengerBrakeTriggeredNow) {
    state.kinematics = { ...state.kinematics, throttle: 0, emergencyBrake: true };
    sys.feedback.push('HAMULEC PASAŻERSKI POCIĄGNIĘTY! Sprawdź Interkom PA [I] i zresetuj pętlę w TCMS [T]', 0, 'danger');
  }
  if (res.passengerBrakeResolvedNow) {
    state.score += res.bonusPoints;
    state.kinematics = { ...state.kinematics, emergencyBrake: false };
    sys.feedback.push('Przewód główny 5.0 bar odbudowany! Pętla hamulca pasażerskiego zresetowana', res.bonusPoints, 'success');
  }
  const hissNow = state.pendingPassengerBrakeHiss || res.passengerBrakeTriggeredNow;
  const chimeNow = state.pendingPassengerBrakeResolvedChime || res.passengerBrakeResolvedNow;
  state.pendingPassengerBrakeHiss = false;
  state.pendingPassengerBrakeResolvedChime = false;
  return { passengerBrakeAirHiss: hissNow, passengerBrakeResolvedChime: chimeNow, radioTriggered };
}

export function isClosedCurrentStation(state: ISimulationState, sys: ISimulationSystems): boolean {
  const closedIdx = sys.emergencyProcedures.getState().closedStationIndex;
  return closedIdx !== null && closedIdx === state.stationIndex;
}

export function computeClosedStationSpeedCap(
  state: ISimulationState,
  sys: ISimulationSystems,
): number | null {
  const em = sys.emergencyProcedures.getState();
  if (em.closedStationIndex === null) return null;
  const st = state.stations[em.closedStationIndex];
  if (!st) return null;
  const posM = state.kinematics.positionM;
  const progress = buildStationProgress(state);
  if (progress.stationIndex === em.closedStationIndex && posM >= st.distanceM - 108 && posM <= st.distanceM + 26) {
    return em.closedStationLimitKmh;
  }
  return null;
}

export function executeResetPassengerBrake(_state: ISimulationState, sys: ISimulationSystems) {
  const res = sys.emergencyProcedures.startPassengerBrakeTcmsReset();
  if (res.messagePl) sys.feedback.push(res.messagePl, 0, res.started ? 'neutral' : 'warning');
  return res;
}

export function executeTriggerClosedStation(state: ISimulationState, sys: ISimulationSystems, stationIndex?: number): string | null {
  const label = sys.emergencyProcedures.forceTriggerClosedStation(state.stations, stationIndex);
  if (label) sys.feedback.push(`Stacja ${label} wyłączona! Przejazd bez zatrzymania ≤ 40 km/h`, 0, 'warning');
  return label;
}

export function executeTriggerPassengerBrake(state: ISimulationState, sys: ISimulationSystems): boolean {
  const ok = sys.emergencyProcedures.forceTriggerPassengerBrake();
  if (ok) {
    state.kinematics = { ...state.kinematics, throttle: 0, emergencyBrake: true };
    state.pendingPassengerBrakeHiss = true;
    sys.feedback.push('HAMULEC PASAŻERSKI POCIĄGNIĘTY! Sprawdź Interkom PA [I] i zresetuj pętlę w TCMS [T]', 0, 'danger');
  }
  return ok;
}

