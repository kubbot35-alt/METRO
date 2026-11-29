import { evaluateChallengeOutcome } from '../challengeCatalog';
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
  state.kinematics = {
    ...state.kinematics,
    emergencyBrake: false,
    serviceBrake: 0,
  };
  sys.feedback.push(
    'Skład sprzęgnięty! Masa zestawu 2x — holuj do stacji docelowej (limit 30 km/h)',
    RESCUE_COUPLE_BONUS_PTS,
    'success',
  );
  return true;
}

export function stepRescueTowingSubstep(
  state: ISimulationState,
  sys: ISimulationSystems,
): IRescueSubstepAudio {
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
      'Zbyt szybkie uderzenie (>6 km/h)! Uszkodzono sprzęg Scharfenberga',
      'danger',
    );
  } else if (res.readyToCoupleNow) {
    sys.feedback.push(
      'Zatrzask mechaniczny Scharfenberga gotowy — naciśnij [G], aby sprzęgnąć skład',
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
