import { DEPOT_LATHE_REPROFILE_BONUS_PTS } from '../depotLatheAndWashSystem';
import type { IntercomCallTopicId } from '../passengerIntercomAndEvacuationSystem';
import { LINE_M1_STATIONS, LINE_M2_STATIONS, getMetroLineSpec } from '../routeData';
import type { ISimulationState, ISimulationSystems } from './simulationContracts';
import { buildStationProgress } from './simulationHelpers';

export interface IDepotEvacPassengerStepOutput {
  readonly wheelFlatThumpPulse: boolean;
  readonly depotGateMotorHum: boolean;
  readonly latheCuttingActive: boolean;
  readonly passengerIntercomRing: boolean;
}

export function stepDepotEvacPassengerSubsystems(
  state: ISimulationState,
  sys: ISimulationSystems,
  dtSec: number,
  _outdoorBlend: number,
): IDepotEvacPassengerStepOutput {
  const posM = state.kinematics.positionM;
  const speedKmh = state.kinematics.speedKmh;
  const weather = sys.weather.getState();
  const depotEnabled =
    state.depotHallStart ||
    (state.gameMode === 'full_shift' && state.line.hasSurfaceStart) ||
    (state.gameMode === 'challenge' && state.challengeId === 'depot_shunting');

  const latheStep = sys.depotLatheWash.step({
    positionM: posM,
    speedKmh,
    hasSurfaceStart: state.alignment.hasSurfaceStart,
    depotEnabled,
    hornActive: state.hornActive,
    wipersOn: weather.wipersOn,
    wheelSlideActive: weather.wheelSlipKind === 'slide',
    wheelSlideIntensity: weather.wheelSlipIntensity ?? 0,
    dtSec,
  });

  syncLatheAndWashSideEffects(state, sys, latheStep);

  const progress = buildStationProgress(state);
  const parkingSecured =
    speedKmh <= 0.35 &&
    (state.kinematics.serviceBrake >= 0.05 || state.kinematics.emergencyBrake || state.leverTarget <= 0.01);

  const evacStep = sys.intercomEvac.step(speedKmh, parkingSecured, dtSec);
  if (evacStep.completedNow) {
    sys.feedback.push(
      'Ewakuacja pasażerów w tunelu zakończona bezpiecznie (+300 pkt)!',
      evacStep.bonusPoints,
      'success',
    );
    state.score = Math.max(0, state.score + evacStep.bonusPoints);
  }

  sys.passengerFreeRoam.step({
    gameModeActive: state.gameMode === 'passenger',
    lineId: state.line.id,
    stationIndex: state.stationIndex,
    stations: state.stations,
    distanceToTargetM: progress.distanceToTargetM,
    speedKmh,
    doorState: state.doorState,
    oncomingDoorsOpen: sys.traffic.getState().doorsOpen,
    leadingDoorsOpen: sys.leadingTrain.getState().doorsOpen,
    seatId: state.passengerSeatId,
    carIndex: state.passengerCarIndex,
    trainModelId: state.trainModel.id,
    dtSec,
  });

  const latheState = sys.depotLatheWash.getState();
  return {
    wheelFlatThumpPulse: latheStep.wheelFlatThumpPulseNow,
    depotGateMotorHum: latheState.gateMotorActive || latheStep.gateMotorTriggeredNow,
    latheCuttingActive: latheState.latheActive,
    passengerIntercomRing: false,
  };
}

function syncLatheAndWashSideEffects(
  state: ISimulationState,
  sys: ISimulationSystems,
  latheStep: ReturnType<ISimulationSystems['depotLatheWash']['step']>,
): void {
  const latheState = sys.depotLatheWash.getState();
  sys.fleetMaintenance.updateWheelCondition?.(state.trainModel.id, latheState.wheelConditionPct);
  if (latheStep.dirtReductionDeltaPct > 0) {
    sys.fleetMaintenance.applyCleanlinessBonus?.(state.trainModel.id, latheStep.dirtReductionDeltaPct);
  }
  if (latheStep.washAbortedOverspeedNow) {
    sys.feedback.push(
      'Przekroczono 8 km/h w myjni 3D — cykl mycia przerwany awaryjnie (-30 pkt)!',
      -30,
      'warning',
    );
    state.score = Math.max(0, state.score - 30);
  } else if (latheStep.washCompletedNow) {
    sys.feedback.push('Myjnia automatyczna 3D: cykl ukończony — czystość nadwozia 100% (+60 pkt)!', 60, 'success');
    state.score += 60;
  }
  if (latheStep.latheCompletedNow) {
    sys.feedback.push(
      `Tokarka podtorowa: przetaczanie obręczy kół ukończone (100% gładkości, +${DEPOT_LATHE_REPROFILE_BONUS_PTS} pkt)!`,
      DEPOT_LATHE_REPROFILE_BONUS_PTS,
      'success',
    );
    state.score += DEPOT_LATHE_REPROFILE_BONUS_PTS;
  }
}

export function executeStartWheelReprofiling(state: ISimulationState, sys: ISimulationSystems): boolean {
  const res = sys.depotLatheWash.startWheelReprofiling(state.kinematics.speedKmh, state.kinematics.positionM);
  sys.feedback.push(res.messagePl, 0, res.started ? 'success' : 'warning');
  return res.started;
}

export function executeRequestOpenDepotGates(state: ISimulationState, sys: ISimulationSystems): boolean {
  const opened = sys.depotLatheWash.requestOpenGatesViaRadio();
  state.pendingRadioSquelch = true;
  sys.feedback.push(
    opened
      ? 'Kanał 3 (Zajezdnia STP): Bramy segmentowe hali i myjni 3D podnoszą się...'
      : 'Kanał 3 (Zajezdnia STP): Bramy segmentowe są już otwarte.',
    0,
    'success',
  );
  return opened;
}

export function executeTriggerPassengerIntercomCall(
  _state: ISimulationState,
  sys: ISimulationSystems,
  topic?: IntercomCallTopicId,
  carNumber?: number,
): boolean {
  const ok = sys.intercomEvac.triggerIntercomCall(topic, carNumber);
  if (ok) {
    const ic = sys.intercomEvac.getIntercomState();
    sys.feedback.push(
      `PILNE WEZWANIE INTERKOMU (Wagon #${ic.carNumber}) — wybierz odpowiedź na pulpicie lub w Radiu [R]!`,
      0,
      'warning',
    );
  }
  return ok;
}

export function executeSelectPassengerIntercomChoice(
  state: ISimulationState,
  sys: ISimulationSystems,
  choiceIndex: 0 | 1 | 2,
): boolean {
  const res = sys.intercomEvac.selectIntercomChoice(choiceIndex);
  if (!res.accepted) return false;
  state.score = Math.max(0, state.score + res.pointsDelta);
  state.pendingRadioSquelch = true;
  sys.feedback.push(res.feedbackPl, res.pointsDelta, res.pointsDelta >= 0 ? 'success' : 'warning');
  return true;
}

export function executeStartTunnelEvacuationCrisis(_state: ISimulationState, sys: ISimulationSystems): boolean {
  const ok = sys.intercomEvac.startTunnelEvacuationCrisis();
  if (ok) {
    sys.feedback.push(
      'KRYZYS W TUNELU: Protokół Ewakuacji Pasażerów aktywny! Krok 1: Zatrzymaj skład (0 km/h), włącz oświetlenie awaryjne i komunikat PA [R]!',
      0,
      'danger',
    );
  }
  return ok;
}

export function executeToggleEmergencyTunnelLights(_state: ISimulationState, sys: ISimulationSystems): boolean {
  const on = sys.intercomEvac.toggleEmergencyTunnelLights();
  sys.feedback.push(
    on ? 'Oświetlenie awaryjne tunelu i składu: WŁĄCZONE' : 'Oświetlenie awaryjne: WYŁĄCZONE',
    0,
    on ? 'success' : 'neutral',
  );
  return on;
}

export function executeDeployTunnelEvacuationRamp(state: ISimulationState, sys: ISimulationSystems): boolean {
  const res = sys.intercomEvac.deployEvacuationRamp();
  if (!res.deployed) {
    state.score = Math.max(0, state.score - 60);
    sys.feedback.push(res.messagePl, -60, 'danger');
    return false;
  }
  sys.feedback.push(res.messagePl, 100, 'success');
  state.score += 100;
  return true;
}

export function executeCompleteSwietokrzyskaFootTransfer(
  state: ISimulationState,
  sys: ISimulationSystems,
  applyLineFn: (line: import('../types').IMetroLineSpec) => void,
): boolean {
  const res = sys.passengerFreeRoam.completeSwietokrzyskaFootTransfer(LINE_M1_STATIONS, LINE_M2_STATIONS);
  if (!res.transferred) {
    sys.feedback.push(res.feedbackPl, 0, 'warning');
    return false;
  }
  const nextLine = getMetroLineSpec(res.targetLineId);
  applyLineFn(nextLine);
  state.stationIndex = res.targetStationIndex;
  const targetStation = nextLine.stations[res.targetStationIndex] ?? nextLine.stations[0];
  state.kinematics = {
    ...state.kinematics,
    positionM: targetStation.distanceM,
    speedMs: 0,
    speedKmh: 0,
  };
  state.doorState = 'open';
  state.openDoorSide = 'left';
  sys.feedback.push(res.feedbackPl, 40, 'success');
  state.score += 40;
  return true;
}

/**
 * Transfers the active player session between lines M1 and M2 at Świętokrzyska
 * while preserving score, elapsed session time, weather, time of day, and consist readiness.
 *
 * @param state - Mutable simulation state container.
 * @param sys - Simulation subsystems container.
 * @param applyLineFn - Coordinator callback that swaps line stations, signals, and alignment.
 * @returns `true` when the line switch succeeded, `false` otherwise.
 */
export function executeSwietokrzyskaHubLineTransfer(
  state: ISimulationState,
  sys: ISimulationSystems,
  applyLineFn: (line: import('../types').IMetroLineSpec) => void,
): boolean {
  const badge = (state.line.badgeCode ?? state.line.id).toUpperCase();
  const isM1 = badge === 'M1' || state.line.id === 'M1';
  const isM2 = badge === 'M2' || state.line.id === 'M2';
  if (!isM1 && !isM2) return false;

  const targetLineId = isM1 ? 'M2' : 'M1';
  const nextLine = getMetroLineSpec(targetLineId);
  const targetStationIndex = nextLine.stations.findIndex((s) => {
    const n = s.name.toLowerCase();
    return n.includes('świętokrzyska') || n.includes('swietokrzyska');
  });
  const safeIdx = targetStationIndex >= 0 ? targetStationIndex : 0;
  const targetStation = nextLine.stations[safeIdx] ?? nextLine.stations[0];

  applyLineFn(nextLine);
  state.stationIndex = safeIdx;
  state.kinematics = {
    ...state.kinematics,
    positionM: targetStation.distanceM,
    speedMs: 0,
    speedKmh: 0,
    netAccelerationMs2: 0,
    throttle: 0,
    serviceBrake: 0.35,
    emergencyBrake: false,
  };
  state.leverTarget = 0;
  state.doorState = 'open';
  state.openDoorSide = 'left';
  state.boardingTimerSec = 0;
  state.boardingCompleted = false;
  state.stopAwarded = true;
  if (sys.lighting.getState().headlightMode === 'off') {
    sys.lighting.setHeadlightMode('low');
  }
  state.atoEnabled = false;
  state.atoStatus = 'off';
  sys.coldDark.setEnabled(false);

  if (state.gameMode === 'passenger') {
    sys.passengerFreeRoam.completeSwietokrzyskaFootTransfer(LINE_M1_STATIONS, LINE_M2_STATIONS);
  }

  state.score += 50;
  const messagePl =
    targetLineId === 'M2'
      ? 'Przesiadka na Świętokrzyskiej: Linia M2 (C11 · Bemowo / Bródno) — skład gotowy do odjazdu (+50 pkt)!'
      : 'Przesiadka na Świętokrzyskiej: Linia M1 (A14 · Kabaty / Młociny) — skład gotowy do odjazdu (+50 pkt)!';
  sys.feedback.push(messagePl, 50, 'success');
  return true;
}
