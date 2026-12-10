import {
  getBusRouteCatalog,
  LINE_175_STOPS,
  LINE_179_STOPS,
  type BusLineId,
  type IBusStopSpec,
  type IRoadTrafficSignalState,
} from '../routes';
import type {
  BusTurnSignal,
  IBusAiPedestrianState,
  IBusAiVehicleState,
  IBusOnDemandRequest,
} from './busPhysicsTypes';

const AI_CAR_PALETTE = [0x38bdf8, 0xe2e8f0, 0x94a3b8, 0xf87171, 0x34d399, 0xa78bfa] as const;

export function createInitialBusAiVehicles(): readonly IBusAiVehicleState[] {
  const list: IBusAiVehicleState[] = [];
  for (let i = 0; i < 20; i += 1) {
    const isOncoming = i % 2 === 1;
    const isMzaBus = i % 5 === 0;
    list.push({
      id: `bus_ai_veh_${i}`,
      kind: isMzaBus ? 'mza_bus' : 'car',
      sM: 180 + i * 165,
      laneOffsetM: isOncoming ? -2.4 : 0.4,
      direction: isOncoming ? -1 : 1,
      speedKmh: isMzaBus ? 36 : 44,
      colorHex: isMzaBus ? 0xf5c71a : AI_CAR_PALETTE[i % AI_CAR_PALETTE.length],
      braking: false,
      yieldedToBusBlinker: false,
    });
  }
  return list;
}

export function createInitialBusAiPedestrians(): readonly IBusAiPedestrianState[] {
  const crossings = [240, 410, 780, 1160, 1555, 1940, 2320, 2710, 3085, 3420];
  return crossings.map((sM, idx) => ({
    id: `bus_ped_${idx}`,
    crossingM: sM,
    lateralOffsetM: idx % 2 === 0 ? 4.3 : -4.3,
    inCrosswalk: false,
  }));
}

export function buildOnDemandRequestsMap(): ReadonlyMap<string, IBusOnDemandRequest> {
  const map = new Map<string, IBusOnDemandRequest>();
  for (const stop of [...LINE_175_STOPS, ...LINE_179_STOPS]) {
    if (!stop.isOnDemand) {
      map.set(stop.id, {
        stopId: stop.id,
        cabinStopBellPressed: false,
        passengerWavingAtStop: false,
        mustStop: true,
      });
    } else {
      map.set(stop.id, {
        stopId: stop.id,
        cabinStopBellPressed: true,
        passengerWavingAtStop: true,
        mustStop: true,
      });
    }
  }
  return map;
}

export function resolveCurrentOnDemandState(
  nextStop: IBusStopSpec,
  distanceToStopM: number,
  requests: ReadonlyMap<string, IBusOnDemandRequest>,
): IBusOnDemandRequest {
  const req = requests.get(nextStop.id);
  if (!req || !nextStop.isOnDemand) {
    return {
      stopId: nextStop.id,
      cabinStopBellPressed: false,
      passengerWavingAtStop: false,
      mustStop: true,
    };
  }
  const visibleAhead = distanceToStopM <= 185 && distanceToStopM >= -12;
  return {
    stopId: nextStop.id,
    cabinStopBellPressed: visibleAhead && req.cabinStopBellPressed,
    passengerWavingAtStop: visibleAhead && req.passengerWavingAtStop,
    mustStop: req.mustStop,
  };
}

export function stepBusAiTrafficAndPedestrians(
  vehicles: readonly IBusAiVehicleState[],
  pedestrians: readonly IBusAiPedestrianState[],
  busSM: number,
  busLateralM: number,
  busTurnSignal: BusTurnSignal,
  signals: readonly IRoadTrafficSignalState[],
  dtSec: number,
  lineId: BusLineId = '175',
  rushDensityMultiplier = 1.0,
): {
  readonly vehicles: readonly IBusAiVehicleState[];
  readonly pedestrians: readonly IBusAiPedestrianState[];
  readonly blinkerYieldTriggered: boolean;
} {
  let blinkerYieldTriggered = false;
  const busPullingOutFromBay = busLateralM > 1.8 && busTurnSignal === 'left';
  const maxRouteM = getBusRouteCatalog(lineId).totalDistanceM;
  const rushSpeedFactor = rushDensityMultiplier > 1.25 ? 0.72 : rushDensityMultiplier < 0.7 ? 1.18 : 1.0;

  const nextPedestrians = pedestrians.map((ped, idx) => {
    const dist = ped.crossingM - busSM;
    const inCrosswalk = dist > 10 && dist < 52 && idx % 3 === 0;
    const targetLat = inCrosswalk ? 1.2 : idx % 2 === 0 ? 4.3 : -4.3;
    const nextLat = ped.lateralOffsetM + (targetLat - ped.lateralOffsetM) * Math.min(1, dtSec * 2.0);
    return {
      ...ped,
      lateralOffsetM: Number(nextLat.toFixed(2)),
      inCrosswalk: Math.abs(nextLat) < 3.1,
    };
  });

  const nextVehicles = vehicles.map((veh, idx) => {
    const cruiseSpeed = (veh.kind === 'mza_bus' ? 36 : 44) * rushSpeedFactor;
    let targetSpeed = cruiseSpeed;
    let yielded = veh.yieldedToBusBlinker;
    let mustBrake = false;

    if (veh.direction === 1) {
      // 1. Yield to player MZA bus exiting stop bay with left blinker [Q]
      const distBehindBus = busSM - veh.sM;
      if (busPullingOutFromBay && distBehindBus > 2 && distBehindBus < 46) {
        targetSpeed = 0;
        mustBrake = true;
        if (!yielded) {
          yielded = true;
          blinkerYieldTriggered = true;
        }
      } else if (distBehindBus > 0 && distBehindBus < 30 && Math.abs(veh.laneOffsetM - busLateralM) < 2.25) {
        // Safe progressive following distance behind player bus
        targetSpeed = distBehindBus < 18 ? 0 : Math.min(targetSpeed, (distBehindBus - 16) * 2.2);
        mustBrake = true;
      }

      // 2. Stop smoothly at red / yellow traffic signals
      for (const sig of signals) {
        const dSig = sig.spec.distanceM - veh.sM;
        if (dSig > 1 && dSig < 28 && (sig.phase === 'red' || sig.phase === 'yellow')) {
          targetSpeed = 0;
          mustBrake = true;
        }
      }

      // 3. Yield to pedestrians currently inside crosswalk
      for (const ped of nextPedestrians) {
        if (!ped.inCrosswalk) continue;
        const dPed = ped.crossingM - veh.sM;
        if (dPed > 2 && dPed < 24) {
          targetSpeed = 0;
          mustBrake = true;
        }
      }
    }

    // 4. Maintain safe following gap behind other AI vehicles in the same lane & direction
    for (let j = 0; j < vehicles.length; j += 1) {
      if (j === idx) continue;
      const other = vehicles[j];
      if (other.direction !== veh.direction || Math.abs(other.laneOffsetM - veh.laneOffsetM) > 1.4) continue;
      const gap = veh.direction === 1 ? other.sM - veh.sM : veh.sM - other.sM;
      const minGap = other.kind === 'mza_bus' || veh.kind === 'mza_bus' ? 24 : 16;
      if (gap > 0 && gap < minGap + 12) {
        if (gap < minGap) {
          targetSpeed = 0;
          mustBrake = true;
        } else {
          targetSpeed = Math.min(targetSpeed, other.speedKmh);
          if (targetSpeed < veh.speedKmh - 2) mustBrake = true;
        }
      }
    }

    const rate = targetSpeed < veh.speedKmh ? 4.8 : 2.6;
    const nextSpeed = Math.max(
      0,
      veh.speedKmh + (targetSpeed - veh.speedKmh) * Math.min(1, dtSec * rate),
    );
    let nextS = veh.sM + veh.direction * (nextSpeed / 3.6) * dtSec;
    if (nextS > maxRouteM - 30) nextS = 90;
    if (nextS < 50) nextS = maxRouteM - 60;

    return {
      ...veh,
      sM: Number(nextS.toFixed(2)),
      speedKmh: Number(nextSpeed.toFixed(1)),
      braking: mustBrake || targetSpeed < veh.speedKmh - 2.5 || nextSpeed < 1.5,
      yieldedToBusBlinker: yielded,
    };
  });

  return {
    vehicles: nextVehicles,
    pedestrians: nextPedestrians,
    blinkerYieldTriggered,
  };
}
