import type {
  ITachographEventMark,
  ITachographSample,
  ITachographSnapshot,
  ITachographStationMark,
  ITachographViolationMark,
  TachographEventKind,
  TachographViolationKind,
} from '../../domain/types';

export interface ITachographRecorder {
  reset(): void;
  recordStep(
    elapsedTimeSec: number,
    distanceM: number,
    speedKmh: number,
    speedLimitKmh: number,
  ): void;
  recordStationStop(
    elapsedTimeSec: number,
    distanceM: number,
    stationCode: string,
    stationName: string,
  ): void;
  recordViolation(
    elapsedTimeSec: number,
    distanceM: number,
    speedKmh: number,
    kind: TachographViolationKind,
  ): void;
  recordEvent?(
    elapsedTimeSec: number,
    distanceM: number,
    speedKmh: number,
    kind: TachographEventKind,
    labelPl?: string,
    labelEn?: string,
  ): void;
  recordFinalSample(
    elapsedTimeSec: number,
    distanceM: number,
    speedKmh: number,
    speedLimitKmh: number,
  ): void;
  getSnapshot(): ITachographSnapshot;
}

const SAMPLE_INTERVAL_SEC = 1.0;

const EVENT_DEBOUNCE_SEC: Readonly<Record<TachographEventKind, number>> = {
  perfect_stop: 0,
  emergency_brake: 2.0,
  overspeed: 2.5,
  red_signal: 2.0,
  czuwak: 2.0,
  wheel_slip: 3.5,
  horn_rp1: 3.5,
  regen_brake: 5.0,
};

export class TachographRecorder implements ITachographRecorder {
  private samples: ITachographSample[] = [];
  private stationMarks: ITachographStationMark[] = [];
  private violationMarks: ITachographViolationMark[] = [];
  private eventMarks: ITachographEventMark[] = [];
  private lastEventTimeByKind: Partial<Record<TachographEventKind, number>> = {};
  private nextSampleTimeSec = 0;
  private maxSpeedKmh = 0;
  private lastDurationSec = 0;
  private lastDistanceM = 0;

  public reset(): void {
    this.samples = [];
    this.stationMarks = [];
    this.violationMarks = [];
    this.eventMarks = [];
    this.lastEventTimeByKind = {};
    this.nextSampleTimeSec = 0;
    this.maxSpeedKmh = 0;
    this.lastDurationSec = 0;
    this.lastDistanceM = 0;
  }

  public recordStep(
    elapsedTimeSec: number,
    distanceM: number,
    speedKmh: number,
    speedLimitKmh: number,
  ): void {
    this.lastDurationSec = Math.max(this.lastDurationSec, elapsedTimeSec);
    this.lastDistanceM = Math.max(this.lastDistanceM, distanceM);
    if (speedKmh > this.maxSpeedKmh) this.maxSpeedKmh = speedKmh;
    if (this.samples.length === 0 || elapsedTimeSec >= this.nextSampleTimeSec) {
      this.samples.push({
        timeSec: Number(elapsedTimeSec.toFixed(1)),
        distanceM: Math.round(distanceM),
        speedKmh: Number(speedKmh.toFixed(1)),
        speedLimitKmh: Math.round(speedLimitKmh),
      });
      this.nextSampleTimeSec = Math.floor(elapsedTimeSec / SAMPLE_INTERVAL_SEC + 1) * SAMPLE_INTERVAL_SEC;
    }
  }

  public recordStationStop(
    elapsedTimeSec: number,
    distanceM: number,
    stationCode: string,
    stationName: string,
  ): void {
    this.stationMarks.push({
      timeSec: Number(elapsedTimeSec.toFixed(1)),
      distanceM: Math.round(distanceM),
      stationCode,
      stationName,
    });
  }

  public recordViolation(
    elapsedTimeSec: number,
    distanceM: number,
    speedKmh: number,
    kind: TachographViolationKind,
  ): void {
    this.violationMarks.push({
      timeSec: Number(elapsedTimeSec.toFixed(1)),
      distanceM: Math.round(distanceM),
      speedKmh: Number(speedKmh.toFixed(1)),
      kind,
    });
    this.recordEvent(elapsedTimeSec, distanceM, speedKmh, kind);
  }

  public recordEvent(
    elapsedTimeSec: number,
    distanceM: number,
    speedKmh: number,
    kind: TachographEventKind,
    labelPl?: string,
    labelEn?: string,
  ): void {
    const minGap = EVENT_DEBOUNCE_SEC[kind] ?? 2.0;
    const prevTime = this.lastEventTimeByKind[kind];
    if (prevTime !== undefined && elapsedTimeSec - prevTime < minGap) return;
    this.lastEventTimeByKind[kind] = elapsedTimeSec;
    this.eventMarks.push({
      timeSec: Number(elapsedTimeSec.toFixed(1)),
      distanceM: Math.round(distanceM),
      speedKmh: Number(speedKmh.toFixed(1)),
      kind,
      labelPl,
      labelEn,
    });
  }

  public recordFinalSample(
    elapsedTimeSec: number,
    distanceM: number,
    speedKmh: number,
    speedLimitKmh: number,
  ): void {
    this.lastDurationSec = Math.max(this.lastDurationSec, elapsedTimeSec);
    this.lastDistanceM = Math.max(this.lastDistanceM, distanceM);
    const last = this.samples[this.samples.length - 1];
    if (!last || elapsedTimeSec - last.timeSec >= 0.2) {
      this.samples.push({
        timeSec: Number(elapsedTimeSec.toFixed(1)),
        distanceM: Math.round(distanceM),
        speedKmh: Number(speedKmh.toFixed(1)),
        speedLimitKmh: Math.round(speedLimitKmh),
      });
    }
  }

  public getSnapshot(): ITachographSnapshot {
    return {
      samples: this.samples.slice(),
      stationMarks: this.stationMarks.slice(),
      violationMarks: this.violationMarks.slice(),
      eventMarks: this.eventMarks.slice(),
      maxSpeedKmh: Number(this.maxSpeedKmh.toFixed(1)),
      totalDurationSec: Number(this.lastDurationSec.toFixed(1)),
      totalDistanceM: Math.round(this.lastDistanceM),
    };
  }
}
