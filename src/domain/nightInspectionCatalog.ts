import { getStationPlatformSide } from './trackGeometry';
import type {
  DoorSide,
  INightCrewCheckpoint,
  INightGrindingZone,
  INightInspectionState,
  IStationSpec,
  NightCrewStatus,
} from './types';

export type NightCrewViolationReason = 'speed' | 'horn' | 'both' | null;

export interface INightInspectionStepResult {
  readonly clearedCheckpoint: INightCrewCheckpoint | null;
  readonly violatedCheckpoint: INightCrewCheckpoint | null;
  readonly violationReason: NightCrewViolationReason;
  readonly completedGrindingZone?: INightGrindingZone | null;
  readonly pointsDelta: number;
  readonly radioConfirmText: string | null;
}

export interface INightInspectionController {
  setStations(stations: readonly IStationSpec[]): void;
  setActive(active: boolean): void;
  reset(): void;
  toggleGrinder?(): boolean;
  setGrinderEnabled?(enabled: boolean): void;
  step(positionM: number, speedKmh: number, hornActive: boolean, dtSec?: number): INightInspectionStepResult;
  getState(): INightInspectionState;
}

export const NIGHT_CREW_MAX_SPEED_KMH = 20;
export const NIGHT_WORK_TRAIN_MAX_SPEED_KMH = 40;
export const NIGHT_GRINDING_MAX_SPEED_KMH = 30;
export const NIGHT_CREW_SAFE_BONUS_PTS = 120;
export const NIGHT_CREW_VIOLATION_PENALTY_PTS = -90;
export const NIGHT_GRINDING_ZONE_BONUS_PTS = 150;

export interface IMutableCrewCheckpoint {
  readonly id: number;
  readonly distanceM: number;
  readonly side: DoorSide;
  readonly locationKind: 'tunnel' | 'station';
  readonly locationLabel: string;
  status: NightCrewStatus;
  hornSounded: boolean;
  maxPassSpeedKmh: number;
}

export interface IMutableGrindingZone {
  readonly id: number;
  readonly startM: number;
  readonly endM: number;
  readonly locationLabel: string;
  progress01: number;
  completed: boolean;
}

export function buildNightCrewCheckpoints(
  stations: readonly IStationSpec[],
  rng: () => number,
): IMutableCrewCheckpoint[] {
  const result: IMutableCrewCheckpoint[] = [];
  let nextId = 1;
  let lastDistM = 0;
  for (let i = 0; i < stations.length; i += 1) {
    const prevDist = i === 0 ? 0 : stations[i - 1].distanceM;
    const tunnelCrew = tryBuildTunnelCheckpoint(stations[i], prevDist, lastDistM, nextId, rng);
    if (tunnelCrew) {
      result.push(tunnelCrew);
      nextId += 1;
      lastDistM = tunnelCrew.distanceM;
    }
    const stationCrew = tryBuildStationCheckpoint(stations[i], i, stations.length, lastDistM, nextId, rng);
    if (stationCrew) {
      result.push(stationCrew);
      nextId += 1;
      lastDistM = stationCrew.distanceM;
    }
  }
  return result;
}

export function buildNightGrindingZones(
  stations: readonly IStationSpec[],
): IMutableGrindingZone[] {
  const zones: IMutableGrindingZone[] = [];
  let nextId = 1;
  for (let i = 0; i < stations.length && zones.length < 4; i += 1) {
    const prevDist = i === 0 ? 0 : stations[i - 1].distanceM;
    const segLen = stations[i].distanceM - prevDist;
    if (segLen < 380) continue;
    if (i > 0 && i % 2 === 1 && zones.length >= 2) continue;
    const startM = Math.round(prevDist + segLen * 0.22);
    const endM = Math.round(Math.min(stations[i].distanceM - 95, startM + 135));
    if (endM - startM < 85 || startM < 110) continue;
    const prevName = i === 0 ? 'STP Kabaty' : stations[i - 1].name;
    zones.push({
      id: nextId,
      startM,
      endM,
      locationLabel: `${prevName} → ${stations[i].name}`,
      progress01: 0,
      completed: false,
    });
    nextId += 1;
  }
  return zones;
}

function tryBuildTunnelCheckpoint(
  station: IStationSpec,
  prevDist: number,
  lastDistM: number,
  id: number,
  rng: () => number,
): IMutableCrewCheckpoint | null {
  const segmentLen = station.distanceM - prevDist;
  if (segmentLen < 340) return null;
  const tunnelDistM = Math.round(prevDist + segmentLen * (0.42 + rng() * 0.18));
  if (tunnelDistM < 190 || tunnelDistM - lastDistM < 200) return null;
  return {
    id, distanceM: tunnelDistM, side: rng() < 0.5 ? 'left' : 'right',
    locationKind: 'tunnel', locationLabel: `Tunel przed ${station.name}`,
    status: 'upcoming', hornSounded: false, maxPassSpeedKmh: 0,
  };
}

function tryBuildStationCheckpoint(
  station: IStationSpec,
  idx: number,
  total: number,
  lastDistM: number,
  id: number,
  rng: () => number,
): IMutableCrewCheckpoint | null {
  const placeAtStation = idx % 2 === 0 || rng() < 0.45;
  const stationCrewDistM = Math.round(station.distanceM - 28);
  if (!placeAtStation || stationCrewDistM < 160 || stationCrewDistM - lastDistM < 190 || idx >= total - 1) {
    return null;
  }
  return {
    id, distanceM: stationCrewDistM, side: getStationPlatformSide(station),
    locationKind: 'station', locationLabel: `Stacja ${station.name}`,
    status: 'upcoming', hornSounded: false, maxPassSpeedKmh: 0,
  };
}
