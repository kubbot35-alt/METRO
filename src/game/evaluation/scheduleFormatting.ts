import { BOARDING_DURATION_SEC } from '../../engine/stations';
import { getStationPlatformSide } from '../../engine/tracks';
import type {
  IScheduleSnapshot,
  IStationSpec,
  ITimetableStationEntry,
  PunctualityStatus,
  TimetableEntryStatus,
} from '../../engine/types';

export interface IDepartureRecordResult {
  readonly deviationSec: number;
  readonly earlySec: number;
}

export interface IScheduleController {
  configure?(startClockSec: number, boardingDurationSec: number): void;
  setStations?(stations: readonly IStationSpec[]): void;
  addAuthorizedHoldSec?(sec: number): void;
  reset(): void;
  recordStationArrival(stationIndex: number, elapsedSec: number): number;
  recordStationDeparture?(stationIndex: number, elapsedSec: number, skipped?: boolean): IDepartureRecordResult;
  getSnapshot(stationIndex: number, positionM: number, elapsedSec: number, liveClockSec?: number): IScheduleSnapshot;
}

export interface IMutableStationTiming {
  actualArrivalSec: number | null;
  actualDepartureSec: number | null;
  arrivalDevSec: number | null;
  departureDevSec: number | null;
  earlyDepartureSec: number;
  status: TimetableEntryStatus;
}

export const BASE_START_CLOCK_SEC = 8 * 3600;
export const FIRST_LEG_TRAVEL_SEC = 48;
export const SUBSEQUENT_LEG_TOTAL_SEC = 54;
export const DWELL_ALLOWANCE_SEC = BOARDING_DURATION_SEC + 3;
export const EARLY_DEPARTURE_GRACE_SEC = 2.0;

export function classifyPunctuality(deviationSec: number): PunctualityStatus {
  if (deviationSec > 30) {
    return 'heavy-delay';
  }
  if (deviationSec > 10) {
    return 'slight-delay';
  }
  return 'on-time';
}

export function formatClockTime(totalSec: number): string {
  const wrapped = ((Math.floor(totalSec) % 86400) + 86400) % 86400;
  const hrs = Math.floor(wrapped / 3600);
  const mins = Math.floor((wrapped % 3600) / 60);
  const secs = wrapped % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatDeviationTime(deviationSec: number): string {
  const rounded = Math.round(deviationSec);
  const sign = rounded > 0 ? '+' : rounded < 0 ? '-' : '';
  const abs = Math.abs(rounded);
  const mins = Math.floor(abs / 60);
  const secs = abs % 60;
  return `${sign}${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function buildTimetableStationEntries(
  stations: readonly IStationSpec[],
  stationRecords: readonly IMutableStationTiming[],
  arrivalTargetsSec: readonly number[],
  departureTargetsSec: readonly number[],
  startClockSec: number,
  dwellAllowanceSec: number,
): ITimetableStationEntry[] {
  return stations.map((st, idx) => {
    const rec = stationRecords[idx];
    const arrSec = arrivalTargetsSec[idx] ?? FIRST_LEG_TRAVEL_SEC;
    const depSec = departureTargetsSec[idx] ?? arrSec + dwellAllowanceSec;
    return {
      stationId: st.id,
      stationIndex: idx,
      stationName: st.name,
      stationCode: st.code,
      platformSide: getStationPlatformSide(st),
      distanceM: st.distanceM,
      plannedArrivalClockSec: startClockSec + arrSec,
      plannedDepartureClockSec: startClockSec + depSec,
      actualArrivalClockSec: rec?.actualArrivalSec != null ? startClockSec + rec.actualArrivalSec : null,
      actualDepartureClockSec: rec?.actualDepartureSec != null ? startClockSec + rec.actualDepartureSec : null,
      arrivalDeviationSec: rec?.arrivalDevSec ?? null,
      departureDeviationSec: rec?.departureDevSec ?? null,
      earlyDepartureSec: rec?.earlyDepartureSec ?? 0,
      status: rec?.status ?? 'upcoming',
    };
  });
}
