import { BOARDING_DURATION_SEC, LINE_M1_STATIONS } from '../../engine/stations';
import type {
  IScheduleSnapshot,
  IStationSpec,
} from '../../engine/types';
import {
  BASE_START_CLOCK_SEC,
  buildTimetableStationEntries,
  classifyPunctuality,
  DWELL_ALLOWANCE_SEC,
  EARLY_DEPARTURE_GRACE_SEC,
  FIRST_LEG_TRAVEL_SEC,
  formatClockTime,
  formatDeviationTime,
  SUBSEQUENT_LEG_TOTAL_SEC,
  type IDepartureRecordResult,
  type IMutableStationTiming,
  type IScheduleController,
} from './scheduleFormatting';

export {
  classifyPunctuality,
  formatClockTime,
  formatDeviationTime,
  type IDepartureRecordResult,
  type IScheduleController,
};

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
      accSec = idx === 0
        ? Math.round(FIRST_LEG_TRAVEL_SEC * scale)
        : accSec + Math.round((SUBSEQUENT_LEG_TOTAL_SEC - DWELL_ALLOWANCE_SEC) * scale) + dwellTotal;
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
      this.applyDepartureRecord(rec, elapsedSec, deviationSec, earlySec, skipped);
    }
    return { deviationSec, earlySec };
  }

  private applyDepartureRecord(
    rec: IMutableStationTiming,
    elapsedSec: number,
    deviationSec: number,
    earlySec: number,
    skipped: boolean,
  ): void {
    rec.actualDepartureSec = elapsedSec;
    rec.departureDevSec = deviationSec;
    rec.earlyDepartureSec = earlySec;
    if (skipped) {
      rec.status = 'skipped';
    } else if (earlySec > 0) {
      rec.status = 'departed_early';
      this.earlyDeparturesCount += 1;
    } else {
      rec.status = deviationSec > 10 ? 'departed_late' : 'departed_on_time';
    }
  }

  public getSnapshot(stationIndex: number, positionM: number, elapsedSec: number, liveClockSec?: number): IScheduleSnapshot {
    const targetArrival = this.getTargetArrivalSec(stationIndex) + this.authorizedHoldOffsetSec;
    const targetDeparture = this.getTargetDepartureSec(stationIndex) + this.authorizedHoldOffsetSec;
    const deviationSec = elapsedSec - this.authorizedHoldOffsetSec - this.computeExpectedElapsed(stationIndex, positionM);
    const avg =
      this.arrivalDeviations.length > 0
        ? this.arrivalDeviations.reduce((sum, v) => sum + v, 0) / this.arrivalDeviations.length
        : deviationSec;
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
      entries: buildTimetableStationEntries(
        this.stations,
        this.stationRecords,
        this.arrivalTargetsSec,
        this.departureTargetsSec,
        this.startClockSec,
        this.dwellAllowanceSec,
      ),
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
    if (!currentStation) return 0;
    const prevDistM = clamped > 0 ? this.stations[clamped - 1].distanceM : 0;
    const prevDepSec = clamped > 0 ? this.getTargetArrivalSec(clamped - 1) + this.dwellAllowanceSec : 0;
    const nextArrSec = this.getTargetArrivalSec(clamped);
    const spanM = Math.max(1, currentStation.distanceM - prevDistM);
    const progress = Math.max(0, Math.min(1, (positionM - prevDistM) / spanM));
    return prevDepSec + progress * (nextArrSec - prevDepSec);
  }
}
