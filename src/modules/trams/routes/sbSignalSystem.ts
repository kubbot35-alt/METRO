import { getTramRouteCatalog } from './line17Catalog';
import type {
  ITramSbSignalSpec,
  ITramSbSignalState,
  ITramTurnoutState,
  SbSignalAspect,
  TramLineId,
  TurnoutDirection,
} from './tramRouteTypes';

const BLINK_WARNING_SEC = 4.0;

export type RoadTrafficSignalAspect = 'green' | 'amber' | 'red';

/**
 * Synchronizes parallel Warsaw roadway traffic signals (R/Y/G) with the adjacent SB tram signal:
 * vertical/branch bar -> green road light; blinking caution bar -> amber; horizontal stop bar -> red.
 */
export function resolveParallelRoadSignalAspect(sbAspect: SbSignalAspect): RoadTrafficSignalAspect {
  if (sbAspect === 'stop') return 'red';
  if (sbAspect === 'attention_blinking') return 'amber';
  return 'green';
}

export function evaluateSbSignalState(spec: ITramSbSignalSpec, elapsedSec: number): ITramSbSignalState {
  const cycleTime = ((elapsedSec + spec.greenOffsetSec) % spec.cyclePeriodSec + spec.cyclePeriodSec) % spec.cyclePeriodSec;
  let aspect: SbSignalAspect = 'stop';
  let remainingPhaseSec = 0;

  if (cycleTime < spec.greenDurationSec - BLINK_WARNING_SEC) {
    aspect = spec.id.endsWith('_loop') ? 'go_right' : 'go_straight';
    remainingPhaseSec = spec.greenDurationSec - cycleTime;
  } else if (cycleTime < spec.greenDurationSec) {
    aspect = 'attention_blinking';
    remainingPhaseSec = spec.greenDurationSec - cycleTime;
  } else {
    aspect = 'stop';
    remainingPhaseSec = spec.cyclePeriodSec - cycleTime;
  }

  return {
    spec,
    aspect,
    remainingPhaseSec: Number(remainingPhaseSec.toFixed(1)),
    roadTrafficRed: aspect !== 'stop',
  };
}

export function evaluateAllSbSignals(elapsedSec: number, lineId: TramLineId = '9'): readonly ITramSbSignalState[] {
  const specs = getTramRouteCatalog(lineId).sbSignals;
  return specs.map((spec) => evaluateSbSignalState(spec, elapsedSec));
}

export function findNextSbSignal(
  positionM: number,
  signals: readonly ITramSbSignalState[],
  routeDirection: 1 | -1 = 1,
): ITramSbSignalState | null {
  if (routeDirection === -1) {
    for (let i = signals.length - 1; i >= 0; i -= 1) {
      if (signals[i].spec.distanceM <= positionM + 2) {
        return signals[i];
      }
    }
    return null;
  }
  for (const sig of signals) {
    if (sig.spec.distanceM >= positionM - 2) {
      return sig;
    }
  }
  return null;
}

export function createInitialTurnoutStates(lineId: TramLineId = '9'): readonly ITramTurnoutState[] {
  const specs = getTramRouteCatalog(lineId).turnouts;
  return specs.map((spec, idx) => ({
    spec,
    currentDirection: idx === specs.length - 1 ? 'straight' : spec.requiredDirection,
  }));
}

export function toggleNearestTurnoutAhead(
  positionM: number,
  turnouts: readonly ITramTurnoutState[],
  maxRangeM = 180,
  routeDirection: 1 | -1 = 1,
): { readonly updated: readonly ITramTurnoutState[]; readonly toggledId: string | null } {
  const target =
    routeDirection === -1
      ? [...turnouts]
          .reverse()
          .find((t) => t.spec.distanceM <= positionM + 4 && positionM - t.spec.distanceM <= maxRangeM) ??
        [...turnouts].reverse().find((t) => t.spec.distanceM <= positionM + 4) ??
        null
      : turnouts.find(
          (t) => t.spec.distanceM >= positionM - 4 && t.spec.distanceM - positionM <= maxRangeM,
        ) ??
        turnouts.find((t) => t.spec.distanceM >= positionM - 4) ??
        null;

  if (!target) {
    return { updated: turnouts, toggledId: null };
  }

  const nextDir: TurnoutDirection = target.currentDirection === 'straight' ? 'loop' : 'straight';
  const updated = turnouts.map((item) =>
    item.spec.id === target.spec.id ? { ...item, currentDirection: nextDir } : item,
  );
  return { updated, toggledId: target.spec.id };
}
