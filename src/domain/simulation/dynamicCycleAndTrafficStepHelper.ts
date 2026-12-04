import {
  advanceDynamicClockSec,
  computeCityRhythmForClockSec,
  type IDynamicCycleState,
} from '../dynamicCycleSystem';
import type { ISimulationState, ISimulationSystems } from './simulationContracts';

export interface IDynamicTrafficStepOutcome {
  readonly trailingUrgeRadioTriggered: boolean;
}

export function resolveLiveDynamicClockSec(state: ISimulationState): number {
  const baseStart = state.activeScheduleStartClockSec ?? state.timeOfDay.startClockSec;
  return advanceDynamicClockSec(baseStart, state.elapsedTimeSec, state.dynamicTimeRate);
}

export function buildDynamicCycleState(state: ISimulationState): IDynamicCycleState {
  const liveClockSec = resolveLiveDynamicClockSec(state);
  return {
    timeRate: state.dynamicTimeRate,
    liveClockSec,
    rhythm: computeCityRhythmForClockSec(liveClockSec),
  };
}

export function stepTrailingTrafficQueue(
  state: ISimulationState,
  sys: ISimulationSystems,
  dtSec: number,
): IDynamicTrafficStepOutcome {
  const cycle = buildDynamicCycleState(state);
  const enabled =
    state.gameMode === 'duty' ||
    state.gameMode === 'full_shift' ||
    state.gameMode === 'sandbox' ||
    state.gameMode === 'challenge' ||
    state.gameMode === 'exam';
  const res = sys.trailingTraffic.step({
    enabled,
    playerPositionM: state.kinematics.positionM,
    playerSpeedKmh: state.kinematics.speedKmh,
    signals: sys.signals.getSignals(),
    targetHeadwaySec: cycle.rhythm.targetHeadwaySec,
    dtSec,
  });
  let trailingUrgeRadioTriggered = false;
  if (res.dispatcherUrgeTriggeredNow && res.urgencyMessagePl) {
    trailingUrgeRadioTriggered = Boolean(
      sys.radio.forceTriggerDispatch?.(res.urgencyMessagePl, 18, 'headway'),
    );
    sys.feedback.push(res.urgencyMessagePl, 0, 'warning');
  }
  return { trailingUrgeRadioTriggered };
}
