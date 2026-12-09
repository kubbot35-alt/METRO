import { getBusRouteCatalog } from './line179Catalog';
import type {
  BusLineId,
  IRoadTrafficSignalSpec,
  IRoadTrafficSignalState,
  RoadTrafficLightPhase,
} from './busRouteTypes';

export function evaluateRoadSignalSpec(
  spec: IRoadTrafficSignalSpec,
  elapsedSec: number,
): IRoadTrafficSignalState {
  const period = Math.max(16, spec.cyclePeriodSec);
  const localT = ((elapsedSec + spec.greenOffsetSec) % period + period) % period;
  const greenEnd = Math.min(period - 8, spec.greenDurationSec);
  const yellowEnd = greenEnd + 3.0;
  const redEnd = period - 2.0;

  let phase: RoadTrafficLightPhase = 'red';
  let remainingPhaseSec = 0;

  if (localT < greenEnd) {
    phase = 'green';
    remainingPhaseSec = greenEnd - localT;
  } else if (localT < yellowEnd) {
    phase = 'yellow';
    remainingPhaseSec = yellowEnd - localT;
  } else if (localT < redEnd) {
    phase = 'red';
    remainingPhaseSec = redEnd - localT;
  } else {
    phase = 'red_yellow';
    remainingPhaseSec = period - localT;
  }

  return {
    spec,
    phase,
    s2ArrowActive: spec.hasGreenArrowS2 && phase === 'red',
    remainingPhaseSec: Number(remainingPhaseSec.toFixed(1)),
  };
}

export function evaluateAllRoadSignals(
  elapsedSec: number,
  lineId: BusLineId = '175',
): readonly IRoadTrafficSignalState[] {
  return getBusRouteCatalog(lineId).trafficSignals.map((spec) =>
    evaluateRoadSignalSpec(spec, elapsedSec),
  );
}

export function findNextRoadSignal(
  sM: number,
  signals: readonly IRoadTrafficSignalState[],
  routeDirection: 1 | -1 = 1,
): IRoadTrafficSignalState | null {
  if (routeDirection === -1) {
    for (let i = signals.length - 1; i >= 0; i -= 1) {
      if (signals[i].spec.distanceM <= sM + 2) {
        return signals[i];
      }
    }
    return null;
  }
  for (const sig of signals) {
    if (sig.spec.distanceM >= sM - 2) {
      return sig;
    }
  }
  return null;
}
