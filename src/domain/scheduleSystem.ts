import { BOARDING_DURATION_SEC, LINE_M1_STATIONS } from './routeData';
import { getStationPlatformSide } from './trackGeometry';
import type {
  IScheduleSnapshot,
  IStationSpec,
  ITimetableStationEntry,
  PunctualityStatus,
  TimetableEntryStatus,
} from './types';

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

const BASE_START_CLOCK_SEC = 8 * 3600;
const FIRST_LEG_TRAVEL_SEC = 48;
const SUBSEQUENT_LEG_TOTAL_SEC = 54;
const DWELL_ALLOWANCE_SEC = BOARDING_DURATION_SEC + 3;
const EARLY_DEPARTURE_GRACE_SEC = 2.0;

interface IMutableStationTiming {
  actualArrivalSec: number | null;
  actualDepartureSec: number | null;
  arrivalDevSec: number | null;
  departureDevSec: number | null;
  earlyDepartureSec: number;
  status: TimetableEntryStatus;
}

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

export class MetroScheduleController implements IScheduleController {
  private stations: readonly IStationSpec[];
  private startClockSec = BASE_START_CLOCK_SEC;
  private boardingDurationSec = BOARDING_DURATION_SEC;
  private dwellAllowanceSec = DWELL_ALLOWANCE_SEC;
  private arrivalTargetsSec: readonly number[] = [];
  private departureTargetsSec: readonly number[] = [];
  private arrivalDeviations: number[] = [];
  private stationRecords: IMutableStationTiming[] = [];
  private earlyDeparturesCount = 0;
  private authorizedHoldOffsetSec = 0;

  public constructor(stations: readonly IStationSpec[] = LINE_M1_STATIONS) {
    this.stations = stations;
    this.rebuildTargets(this.boardingDurationSec);
    this.reset();
  }

  public setStations(stations: readonly IStationSpec[]): void {
    this.stations = stations;
    this.rebuildTargets(this.boardingDurationSec);
    this.reset();
  }

  public configure(startClockSec: number, boardingDurationSec: number): void {
    this.startClockSec = startClockSec;
    this.boardingDurationSec = boardingDurationSec;
    this.dwellAllowanceSec = boardingDurationSec + 3;
    this.rebuildTargets(boardingDurationSec);
  }

  public addAuthorizedHoldSec(sec: number): void {
    this.authorizedHoldOffsetSec += Math.max(0, sec);
  }

  public reset(): void {
    this.arrivalDeviations = [];
    this.earlyDeparturesCount = 0;
    this.authorizedHoldOffsetSec = 0;
    this.stationRecords = this.stations.map(() => ({
      actualArrivalSec: null,
      actualDepartureSec: null,
      arrivalDevSec: null,
      departureDevSec: null,
      earlyDepartureSec: 0,
      status: 'upcoming',
    }));
  }

  private rebuildTargets(boardingDurationSec: number): void {
    const extraDwell = Math.max(0, boardingDurationSec - BOARDING_DURATION_SEC);
    const dwellTotal = DWELL_ALLOWANCE_SEC + extraDwell;
    const arrivals: number[] = [];
    const departures: number[] = [];
    let accSec = 0;
    for (let idx = 0; idx < this.stations.length; idx += 1) {
      const prevDist = idx > 0 ? this.stations[idx - 1].distanceM : 0;
      const legDist = Math.max(250, this.stations[idx].distanceM - prevDist);
      const scale = legDist / 600;
      if (idx === 0) {
        accSec = Math.round(FIRST_LEG_TRAVEL_SEC * scale);
      } else {
        const travel = Math.round((SUBSEQUENT_LEG_TOTAL_SEC - DWELL_ALLOWANCE_SEC) * scale);
        accSec += travel + dwellTotal;
      }
      arrivals.push(accSec);
      departures.push(accSec + dwellTotal);
    }
    this.arrivalTargetsSec = arrivals;
    this.departureTargetsSec = departures;
  }

  public recordStationArrival(stationIndex: number, elapsedSec: number): number {
    const target = this.getTargetArrivalSec(stationIndex) + this.authorizedHoldOffsetSec;
    const deviation = elapsedSec - target;
    this.arrivalDeviations.push(deviation);
    const rec = this.stationRecords[stationIndex];
    if (rec) {
      rec.actualArrivalSec = elapsedSec;
      rec.arrivalDevSec = deviation;
      rec.status = 'at_station';
    }
    return deviation;
  }

  public recordStationDeparture(
    stationIndex: number,
    elapsedSec: number,
    skipped = false,
  ): IDepartureRecordResult {
    const plannedDep = this.getTargetDepartureSec(stationIndex) + this.authorizedHoldOffsetSec;
    const deviationSec = elapsedSec - plannedDep;
    const rawEarly = plannedDep - elapsedSec;
    const earlySec = !skipped && rawEarly > EARLY_DEPARTURE_GRACE_SEC ? rawEarly : 0;
    const rec = this.stationRecords[stationIndex];
    if (rec) {
      rec.actualDepartureSec = elapsedSec;
      rec.departureDevSec = deviationSec;
      rec.earlyDepartureSec = earlySec;
      if (skipped) {
        rec.status = 'skipped';
      } else if (earlySec > 0) {
        rec.status = 'departed_early';
        this.earlyDeparturesCount += 1;
      } else if (deviationSec > 10) {
        rec.status = 'departed_late';
      } else {
        rec.status = 'departed_on_time';
      }
    }
    return { deviationSec, earlySec };
  }

  public getSnapshot(stationIndex: number, positionM: number, elapsedSec: number, liveClockSec?: number): IScheduleSnapshot {
    const targetArrival = this.getTargetArrivalSec(stationIndex) + this.authorizedHoldOffsetSec;
    const targetDeparture = this.getTargetDepartureSec(stationIndex) + this.authorizedHoldOffsetSec;
    const deviationSec = elapsedSec - this.authorizedHoldOffsetSec - this.computeExpectedElapsed(stationIndex, positionM);
    const avg =
      this.arrivalDeviations.length > 0
        ? this.arrivalDeviations.reduce((sum, v) => sum + v, 0) / this.arrivalDeviations.length
        : deviationSec;
    const entries: ITimetableStationEntry[] = this.stations.map((st, idx) => {
      const rec = this.stationRecords[idx];
      const arrSec = this.arrivalTargetsSec[idx] ?? FIRST_LEG_TRAVEL_SEC;
      const depSec = this.departureTargetsSec[idx] ?? arrSec + this.dwellAllowanceSec;
      return {
        stationId: st.id,
        stationIndex: idx,
        stationName: st.name,
        stationCode: st.code,
        platformSide: getStationPlatformSide(st),
        distanceM: st.distanceM,
        plannedArrivalClockSec: this.startClockSec + arrSec,
        plannedDepartureClockSec: this.startClockSec + depSec,
        actualArrivalClockSec: rec?.actualArrivalSec != null ? this.startClockSec + rec.actualArrivalSec : null,
        actualDepartureClockSec: rec?.actualDepartureSec != null ? this.startClockSec + rec.actualDepartureSec : null,
        arrivalDeviationSec: rec?.arrivalDevSec ?? null,
        departureDeviationSec: rec?.departureDevSec ?? null,
        earlyDepartureSec: rec?.earlyDepartureSec ?? 0,
        status: rec?.status ?? 'upcoming',
      };
    });
    return {
      currentClockSec: liveClockSec ?? this.startClockSec + elapsedSec,
      nextArrivalClockSec: this.startClockSec + targetArrival,
      nextDepartureClockSec: this.startClockSec + targetDeparture,
      deviationSec,
      status: classifyPunctuality(deviationSec),
      averageDeviationSec: avg,
      punctualitySamples: this.arrivalDeviations.length,
      punctualArrivalsCount: this.arrivalDeviations.filter((d) => d <= 10).length,
      earlyDeparturesCount: this.earlyDeparturesCount,
      entries,
    };
  }

  private getTargetArrivalSec(stationIndex: number): number {
    const clamped = Math.max(0, Math.min(stationIndex, this.arrivalTargetsSec.length - 1));
    return this.arrivalTargetsSec[clamped] ?? FIRST_LEG_TRAVEL_SEC;
  }

  private getTargetDepartureSec(stationIndex: number): number {
    const clamped = Math.max(0, Math.min(stationIndex, this.departureTargetsSec.length - 1));
    return this.departureTargetsSec[clamped] ?? FIRST_LEG_TRAVEL_SEC + this.dwellAllowanceSec;
  }

  private computeExpectedElapsed(stationIndex: number, positionM: number): number {
    const clamped = Math.max(0, Math.min(stationIndex, this.stations.length - 1));
    const currentStation = this.stations[clamped];
    if (!currentStation) {
      return 0;
    }
    const prevDistM = clamped > 0 ? this.stations[clamped - 1].distanceM : 0;
    const prevDepSec =
      clamped > 0 ? this.getTargetArrivalSec(clamped - 1) + this.dwellAllowanceSec : 0;
    const nextArrSec = this.getTargetArrivalSec(clamped);
    const spanM = Math.max(1, currentStation.distanceM - prevDistM);
    const progress = Math.max(0, Math.min(1, (positionM - prevDistM) / spanM));
    return prevDepSec + progress * (nextArrSec - prevDepSec);
  }
}
