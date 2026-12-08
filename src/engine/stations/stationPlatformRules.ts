import type { DoorSide, IStationSpec, PlatformLayout } from '../types/stationTypes';

export const STATION_HALL_START_OFFSET_M = 132;
export const STATION_HALL_END_OFFSET_M = 16;

export function getStationPlatformLayout(station: IStationSpec): PlatformLayout {
  return station.platformLayout ?? 'island';
}

export function getStationPlatformSide(station: IStationSpec): DoorSide {
  if (station.platformSide) {
    return station.platformSide;
  }
  return getStationPlatformLayout(station) === 'side' ? 'right' : 'left';
}

export function isWithinStationHall(
  distanceM: number,
  stations: readonly IStationSpec[],
): boolean {
  for (let i = 0; i < stations.length; i += 1) {
    const s = stations[i];
    if (
      distanceM >= s.distanceM - STATION_HALL_START_OFFSET_M &&
      distanceM <= s.distanceM + STATION_HALL_END_OFFSET_M
    ) {
      return true;
    }
  }
  return false;
}
