import { evaluateChallengeOutcome } from '../challengeCatalog';
import { CONNECTOR_CLEAR_BONUS_PTS, resolveConnectorZoneSpan } from '../connectorRouteSpec';
import {
  RESCUE_COMPLETION_BONUS_PTS,
  RESCUE_COUPLE_BONUS_PTS,
  RESCUE_DAMAGE_PENALTY_PTS,
} from '../rescueTowingSystem';
import type { IAudioEvents } from '../types';
import type { ISimulationState, ISimulationSystems } from './simulationContracts';
import {
  applyPenalty,
  computeEffectiveSpeedLimit,
  createIdleAudioEvents,
  getActiveChallenge,
} from './simulationHelpers';

export interface IRescueSubstepAudio {
  readonly couplerLatchClank: boolean;
  readonly couplerDamageThud: boolean;
  readonly connectorRadioTriggered?: boolean;
}

export function stepDispatcherMode(
  state: ISimulationState,
  sys: ISimulationSystems,
  dt: number,
): IAudioEvents {
  const stepRes = sys.trafficDispatcher.step(dt);
  const disp = sys.trafficDispatcher.getState();
  state.score = disp.score;
  state.passengersCarried = disp.passengersCarried;
  state.stationsServed = disp.trainsDispatchedCount;
  if (stepRes.shiftCompletedNow || disp.shiftCompleted) {
    state.phase = 'gameover';
  }
  return {
    ...createIdleAudioEvents(),
    radioDispatchTriggered: stepRes.incidentTriggeredNow,
  };
}

export function executeCoupleRescueTrain(
  state: ISimulationState,
  sys: ISimulationSystems,
): boolean {
  const coupled = sys.rescueTowing.coupleConsist(
    state.kinematics.positionM,
    state.kinematics.speedKmh,
  );
  if (!coupled) {
    return false;
  }
  state.score += RESCUE_COUPLE_BONUS_PTS;
  state.pendingCouplerClank = true;
  state.pendingPneumaticCouplerHiss = true;
  sys.rescueTowing.setCouplerCamera(false);
  state.kinematics = {
    ...state.kinematics,
    emergencyBrake: false,
    serviceBrake: 0,
  };
  sys.feedback.push(
    'Sprzęg Scharfenberga zapięty (12 wagonów · TCMS OK)! Masa 2x — holuj do stacji docelowej (limit 30 km/h)',
    RESCUE_COUPLE_BONUS_PTS,
    'success',
  );
  return true;
}

function evaluateConnectorTransition(
  state: ISimulationState,
  sys: ISimulationSystems,
  prevPosM: number,
): boolean {
  const span = resolveConnectorZoneSpan(state.line.id, state.stations);
  if (!span) return false;
  const posM = state.kinematics.positionM;
  const entryTriggerM = span.startM - 25;
  let radioTriggered = false;
  if (prevPosM < entryTriggerM && posM >= entryTriggerM) {
    radioTriggered = Boolean(
      sys.radio.forceTriggerDispatch?.(
        'Dyspozytor: Zgoda na wjazd na łącznicę techniczną M1 → M2 za stacją Świętokrzyska. Zwrotnica przełożona, tarcza manewrowa Ms2 (biała) — limit SOP-2 20 km/h, potwierdź [R].',
        18,
        'inspection',
      ),
    );
    sys.feedback.push('Uwaga: wjazd na łącznicę techniczną M1 → M2 (limit SOP-2 20 km/h)', 0, 'warning');
  }
  if (prevPosM < span.endM && posM >= span.endM) {
    state.score += CONNECTOR_CLEAR_BONUS_PTS;
    sys.feedback.push(
      'Łącznica M1 → M2 pokonana bezpiecznie! Włączono się do ruchu na linii M2 (+250 pkt, bonus XP)',
      CONNECTOR_CLEAR_BONUS_PTS,
      'success',
    );
  }
  return radioTriggered;
}

export function stepRescueTowingSubstep(
  state: ISimulationState,
  sys: ISimulationSystems,
  prevPosM = state.kinematics.positionM,
): IRescueSubstepAudio {
  const connectorRadioTriggered = evaluateConnectorTransition(state, sys, prevPosM);
  const pendingClank = state.pendingCouplerClank;
  state.pendingCouplerClank = false;
  const res = sys.rescueTowing.step(state.kinematics.positionM, state.kinematics.speedKmh);
  if (res.clampedPositionM !== null) {
    state.kinematics = {
      ...state.kinematics,
      positionM: res.clampedPositionM,
      speedMs: 0,
      speedKmh: 0,
      throttle: 0,
      emergencyBrake: res.couplerDamagedNow || state.kinematics.emergencyBrake,
    };
  }
  if (res.couplerDamagedNow) {
    applyPenalty(
      state,
      sys,
      RESCUE_DAMAGE_PENALTY_PTS,
      'Zbyt szybkie uderzenie (>5 km/h)! Uszkodzono sprzęg Scharfenberga',
      'danger',
    );
  } else if (res.readyToCoupleNow) {
    sys.feedback.push(
      'Zatrzask mechaniczny Scharfenberga w zasięgu — użyj Kamery [8] i naciśnij [G], aby sprzęgnąć 12 wagonów',
      0,
      'neutral',
    );
  }
  if (res.completedNow) {
    finalizeRescueTowingCompletion(state, sys);
  }
  return {
    couplerLatchClank: pendingClank,
    couplerDamageThud: res.couplerDamagedNow,
    connectorRadioTriggered,
  };
}

function finalizeRescueTowingCompletion(
  state: ISimulationState,
  sys: ISimulationSystems,
): void {
  state.score += RESCUE_COMPLETION_BONUS_PTS;
  state.stationsServed = state.stations.length;
  sys.feedback.push(
    'Misja zakończona: Uszkodzony skład bezpiecznie odholowany na stację!',
    RESCUE_COMPLETION_BONUS_PTS,
    'success',
  );
  const challenge = getActiveChallenge(state);
  if (challenge) {
    const rescueState = sys.rescueTowing.getState(state.kinematics.positionM);
    const sched = sys.schedule.getSnapshot(state.stationIndex, state.kinematics.positionM, state.legElapsedTimeSec);
    const night = sys.nightInspection.getState();
    state.challengeOutcome = evaluateChallengeOutcome({
      challenge,
      stationsServed: state.stationsServed,
      stationsMissed: state.stationsMissed,
      totalStations: state.stations.length,
      averageDeviationSec: sched.averageDeviationSec,
      finalDeviationSec: sched.deviationSec,
      redSignalViolations: state.redSignalViolations,
      overspeedViolations: state.overspeedViolations,
      czuwakViolations: state.czuwakViolations,
      nightCrewTotal: night.totalCount,
      nightCrewPassed: night.passedCount,
      nightCrewViolated: night.violatedCount,
      rescueCoupled: rescueState.coupled,
      rescueCompleted: true,
      rescueDamageCount: rescueState.damageCount,
    });
  }
  sys.tachograph.recordFinalSample(
    state.elapsedTimeSec,
    state.kinematics.positionM,
    state.kinematics.speedKmh,
    computeEffectiveSpeedLimit(state, sys),
  );
  state.phase = 'gameover';
}
