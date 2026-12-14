import type { ITramSbSignalState, TramLineId } from '../routes/tramRouteTypes';
import { getTramStreetCorridorBounds, wrapAiRoadVehiclePositionM } from '../scene/tramZoneIsolationSpec';
import type { IAiPedestrianCrossingState, IAiRoadVehicleState } from './tramPhysicsTypes';

const AI_VEHICLE_COLORS: readonly number[] = [
  0xd61f2c, 0xf5c71a, 0x38bdf8, 0xe2e8f0, 0x475569, 0x22c55e, 0xf97316,
];

const CROSSWALK_DISTANCES_M: readonly number[] = [
  580, 740, 1175, 1340, 1645, 1890, 2150, 2610, 2890, 3115, 3380,
];

export function createInitialAiVehicles(lineId: TramLineId = '9'): readonly IAiRoadVehicleState[] {
  const { streetStartM, streetEndM } = getTramStreetCorridorBounds(lineId);
  const minS = streetStartM + 18;
  const maxS = streetEndM - 18;
  const span = Math.max(200, maxS - minS);
  const vehicles: IAiRoadVehicleState[] = [];
  for (let i = 0; i < 20; i += 1) {
    const isBus = i % 5 === 0;
    const dir: 1 | -1 = i % 2 === 0 ? 1 : -1;
    const laneOffsetM = dir === 1 ? (isBus ? 8.8 : 7.2) : (isBus ? -8.8 : -7.2);
    const sM = Number((minS + ((i + 0.5) / 20) * span).toFixed(2));
    vehicles.push({
      id: `ai_veh_${i}`,
      kind: isBus ? 'bus' : 'car',
      sM,
      laneOffsetM,
      direction: dir,
      speedKmh: isBus ? 38 : 48,
      colorHex: isBus ? 0xf5c71a : AI_VEHICLE_COLORS[i % AI_VEHICLE_COLORS.length],
      blockingTrack: i === 4 || i === 12,
      yieldedToBell: false,
      braking: false,
    });
  }
  return vehicles;
}

export function createInitialAiPedestrians(): readonly IAiPedestrianCrossingState[] {
  return CROSSWALK_DISTANCES_M.map((distM, idx) => ({
    id: `ai_ped_${idx}`,
    crossingM: distM,
    lateralOffsetM: idx % 2 === 0 ? 2.4 : -2.4,
    encroachingTrack: idx % 3 === 1,
    yieldedToBell: false,
  }));
}

function shouldStopAtJunction(sM: number, dir: 1 | -1, signals: readonly ITramSbSignalState[]): boolean {
  for (const sig of signals) {
    if (!sig.roadTrafficRed) continue;
    const dist = dir === 1 ? sig.spec.distanceM - sM : sM - sig.spec.distanceM;
    if (dist > 0 && dist < 24) return true;
  }
  return false;
}

export function stepAiTrafficAndPedestrians(
  vehicles: readonly IAiRoadVehicleState[],
  pedestrians: readonly IAiPedestrianCrossingState[],
  tramPositionM: number,
  bellActive: boolean,
  signals: readonly ITramSbSignalState[],
  dtSec: number,
  rushDensityMultiplier = 1.0,
  lineId: TramLineId = '9',
): {
  readonly vehicles: readonly IAiRoadVehicleState[];
  readonly pedestrians: readonly IAiPedestrianCrossingState[];
  readonly bellClearedHazard: boolean;
  readonly activeHazardKind: 'pedestrian' | 'vehicle' | null;
} {
  let bellClearedHazard = false;
  let activeHazardKind: 'pedestrian' | 'vehicle' | null = null;
  const rushSpeedFactor = rushDensityMultiplier > 1.25 ? 0.72 : rushDensityMultiplier < 0.6 ? 1.2 : 1.0;

  const nextVehicles = vehicles.map((v, idx) => {
    const distAhead = v.sM - tramPositionM;
    const inBellRange = distAhead >= 6 && distAhead <= 95;
    const yielded = v.yieldedToBell || (bellActive && inBellRange && v.blockingTrack);
    if (bellActive && inBellRange && v.blockingTrack && !v.yieldedToBell) {
      bellClearedHazard = true;
    }
    const blocking = v.blockingTrack && !yielded && distAhead > 4 && distAhead < 85;
    if (blocking) activeHazardKind = 'vehicle';

    const redStop = shouldStopAtJunction(v.sM, v.direction, signals);
    let targetSpeed = redStop || blocking ? 0 : Math.round((v.kind === 'bus' ? 38 : 48) * rushSpeedFactor);
    let mustBrake = redStop || blocking;

    // Safe following gap behind other same-lane AI vehicles
    for (let j = 0; j < vehicles.length; j += 1) {
      if (j === idx) continue;
      const other = vehicles[j];
      if (other.direction !== v.direction || Math.abs(other.laneOffsetM - v.laneOffsetM) > 1.6) continue;
      const gap = v.direction === 1 ? other.sM - v.sM : v.sM - other.sM;
      const minGap = other.kind === 'bus' || v.kind === 'bus' ? 24 : 16;
      if (gap > 0 && gap < minGap + 10) {
        if (gap < minGap) {
          targetSpeed = 0;
          mustBrake = true;
        } else {
          targetSpeed = Math.min(targetSpeed, other.speedKmh);
          if (targetSpeed < v.speedKmh - 2) mustBrake = true;
        }
      }
    }

    const rate = targetSpeed < v.speedKmh ? 4.5 : 2.8;
    const nextSpeed = Math.max(0, v.speedKmh + (targetSpeed - v.speedKmh) * Math.min(1, dtSec * rate));
    const rawNextS = v.sM + v.direction * (nextSpeed / 3.6) * dtSec;
    const nextS = wrapAiRoadVehiclePositionM(rawNextS, v.direction, lineId);
    const laneBase = v.kind === 'bus' ? 8.8 : 7.2;
    const targetLane = blocking ? (v.direction === 1 ? 1.85 : -1.85) : (v.direction === 1 ? laneBase : -laneBase);
    const laneOffsetM = Number((v.laneOffsetM + (targetLane - v.laneOffsetM) * Math.min(1, dtSec * 3.5)).toFixed(2));

    return {
      ...v,
      sM: nextS,
      speedKmh: Number(nextSpeed.toFixed(1)),
      laneOffsetM,
      yieldedToBell: yielded,
      braking: mustBrake || targetSpeed < v.speedKmh - 2.5 || nextSpeed < 1.5,
    };
  });

  const nextPedestrians = pedestrians.map((p) => {
    const distAhead = p.crossingM - tramPositionM;
    const inBellRange = distAhead >= 5 && distAhead <= 85;
    const yielded = p.yieldedToBell || (bellActive && inBellRange && p.encroachingTrack);
    if (bellActive && inBellRange && p.encroachingTrack && !p.yieldedToBell) {
      bellClearedHazard = true;
    }
    const encroaching = p.encroachingTrack && !yielded && distAhead > 3 && distAhead < 75;
    if (encroaching) activeHazardKind = 'pedestrian';
    const targetLat = encroaching ? 1.65 : (p.lateralOffsetM >= 0 ? 4.2 : -4.2);
    const lateralOffsetM = Number((p.lateralOffsetM + (targetLat - p.lateralOffsetM) * Math.min(1, dtSec * 4)).toFixed(2));
    return { ...p, lateralOffsetM, yieldedToBell: yielded };
  });

  return { vehicles: nextVehicles, pedestrians: nextPedestrians, bellClearedHazard, activeHazardKind };
}
