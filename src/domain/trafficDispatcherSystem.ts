import {
  DISPATCH_TRAIN_MODELS,
  buildInitialDispatcherSignals,
  buildInitialDispatcherTrains,
  createDispatcherIncident,
  evaluateDispatcherGrade,
  isTrainBlockedOnTrack,
  mapSignalsToSnapshot,
  mapTrainsToSnapshot,
  type IMutableDispatcherSignal,
  type IMutableDispatcherTrain,
} from './trafficDispatcherHelpers';
import {
  DISPATCHER_INCIDENT_BONUS_PTS,
  DISPATCHER_SHIFT_DURATION_SEC,
  type DispatcherTimeScale,
  type DispatcherTrackDirection,
  type IDispatcherIncident,
  type ITrafficDispatcherController,
  type ITrafficDispatcherState,
} from './trafficDispatcherTypes';
import type { IMetroLineSpec, IStationSpec, TrainModelId } from './types';

export class TrafficDispatcherSystem implements ITrafficDispatcherController {
  private active = false;
  private line: IMetroLineSpec | null = null;
  private totalDistanceM = 12000;
  private elapsedSec = 0;
  private timeScale: DispatcherTimeScale = 1;
  private flowPercent = 94;
  private flowSamplesSum = 94;
  private flowSamplesCount = 1;
  private passengersCarried = 0;
  private trainsDispatchedCount = 0;
  private incidentsResolvedCount = 0;
  private forwardCooldownSec = 0;
  private reverseCooldownSec = 0;
  private nextTrainSeq = 1;
  private nextIncidentId = 1;
  private incidentTimerSec = 22;
  private trains: IMutableDispatcherTrain[] = [];
  private signals: IMutableDispatcherSignal[] = [];
  private activeIncident: IDispatcherIncident | null = null;
  private shiftCompleted = false;
  private score = 400;

  public reset(line: IMetroLineSpec): void {
    this.line = line;
    this.totalDistanceM = Math.max(1000, line.stations[line.stations.length - 1]?.distanceM ?? 10000);
    this.elapsedSec = 0; this.timeScale = 1; this.flowPercent = 94; this.flowSamplesSum = 94; this.flowSamplesCount = 1;
    this.passengersCarried = 240; this.trainsDispatchedCount = 4; this.incidentsResolvedCount = 0;
    this.forwardCooldownSec = 0; this.reverseCooldownSec = 0; this.nextTrainSeq = 5; this.incidentTimerSec = 20;
    this.activeIncident = null; this.shiftCompleted = false; this.score = 450;
    this.signals = buildInitialDispatcherSignals(line.stations);
    this.trains = buildInitialDispatcherTrains(this.totalDistanceM);
  }

  public setActive(active: boolean, line: IMetroLineSpec): void { this.active = active; this.reset(line); }
  public setTimeScale(scale: DispatcherTimeScale): void { this.timeScale = scale; }
  public finishShiftNow(): void { if (this.active) { this.elapsedSec = DISPATCHER_SHIFT_DURATION_SEC; this.shiftCompleted = true; } }

  public dispatchTrain(direction: DispatcherTrackDirection, modelId?: TrainModelId): boolean {
    if (!this.active || this.shiftCompleted) return false;
    if ((direction === 'forward' && this.forwardCooldownSec > 0) || (direction === 'reverse' && this.reverseCooldownSec > 0)) return false;
    const startPos = direction === 'forward' ? 20 : this.totalDistanceM - 20;
    if (this.trains.some((t) => t.direction === direction && Math.abs(t.positionM - startPos) < this.totalDistanceM * 0.11)) return false;
    const chosenModel = modelId ?? DISPATCH_TRAIN_MODELS[this.nextTrainSeq % DISPATCH_TRAIN_MODELS.length];
    const seq = this.nextTrainSeq++;
    this.trains.push({
      id: `dt_${seq}`, code: `${direction === 'forward' ? 'T1' : 'T2'}-${String(seq).padStart(2, '0')}`,
      modelId: chosenModel, direction, positionM: startPos, speedKmh: 42,
      heldByDispatcher: false, stoppedAtSignal: false, dwellingAtStationCode: null,
      dwellRemainingSec: 0, lastServedStationIdx: -1, passengersOnBoard: 85,
    });
    if (direction === 'forward') this.forwardCooldownSec = 14; else this.reverseCooldownSec = 14;
    this.trainsDispatchedCount += 1; this.score += 65;
    return true;
  }

  public toggleSignalAspect(signalId: number): boolean {
    const sig = this.signals.find((s) => s.id === signalId);
    if (!sig) return false;
    sig.manualRedOverride = !sig.manualRedOverride;
    return true;
  }

  public toggleTrainHold(trainId: string): boolean {
    const train = this.trains.find((t) => t.id === trainId);
    if (!train) return false;
    train.heldByDispatcher = !train.heldByDispatcher;
    return true;
  }

  public resolveActiveIncident(): boolean {
    if (!this.activeIncident) return false;
    if (this.activeIncident.signalId !== null) {
      const sig = this.signals.find((s) => s.id === this.activeIncident?.signalId);
      if (sig) sig.manualRedOverride = false;
    }
    this.activeIncident = null; this.incidentsResolvedCount += 1;
    this.score += DISPATCHER_INCIDENT_BONUS_PTS;
    this.flowPercent = Math.min(100, this.flowPercent + 7);
    return true;
  }

  public step(dtSec: number): { readonly incidentTriggeredNow: boolean; readonly shiftCompletedNow: boolean } {
    if (!this.active || this.shiftCompleted) return { incidentTriggeredNow: false, shiftCompletedNow: false };
    const simDt = Math.max(0, Math.min(dtSec, 0.1)) * this.timeScale;
    this.elapsedSec = Math.min(DISPATCHER_SHIFT_DURATION_SEC, this.elapsedSec + simDt);
    this.forwardCooldownSec = Math.max(0, this.forwardCooldownSec - simDt);
    this.reverseCooldownSec = Math.max(0, this.reverseCooldownSec - simDt);
    this.stepTrains(simDt);
    const incidentTriggeredNow = this.stepIncidents(simDt);
    this.updateFlowMetrics(simDt);
    if (this.elapsedSec >= DISPATCHER_SHIFT_DURATION_SEC) {
      this.shiftCompleted = true;
      return { incidentTriggeredNow, shiftCompletedNow: true };
    }
    return { incidentTriggeredNow, shiftCompletedNow: false };
  }

  public getState(): ITrafficDispatcherState {
    const line = this.line;
    const avgFlow = Math.round(this.flowSamplesSum / Math.max(1, this.flowSamplesCount));
    return {
      active: this.active, lineId: line?.id ?? 'M1', lineBadge: line?.badgeCode ?? line?.id ?? 'M1',
      lineName: line?.name ?? 'Linia M1', lineColorCss: line?.cssColor ?? '#2563eb',
      totalDistanceM: this.totalDistanceM, elapsedShiftSec: Math.round(this.elapsedSec),
      remainingShiftSec: Math.max(0, Math.ceil(DISPATCHER_SHIFT_DURATION_SEC - this.elapsedSec)),
      timeScale: this.timeScale, flowPercent: Math.round(this.flowPercent), averageFlowPercent: avgFlow,
      passengersCarried: this.passengersCarried, trainsDispatchedCount: this.trainsDispatchedCount,
      incidentsResolvedCount: this.incidentsResolvedCount, headwayRegularityPercent: this.computeHeadwayRegularity(),
      forwardDispatchCooldownSec: Math.ceil(this.forwardCooldownSec),
      reverseDispatchCooldownSec: Math.ceil(this.reverseCooldownSec),
      trains: mapTrainsToSnapshot(this.trains, this.totalDistanceM),
      signals: mapSignalsToSnapshot(this.signals, this.totalDistanceM),
      activeIncident: this.activeIncident, shiftCompleted: this.shiftCompleted,
      evaluatedGrade: evaluateDispatcherGrade(avgFlow, this.passengersCarried), score: Math.round(this.score),
    };
  }

  private stepTrains(simDt: number): void {
    const stations = this.line?.stations ?? [];
    const scaleMPerSec = Math.max(18, this.totalDistanceM / 115);
    const remaining: IMutableDispatcherTrain[] = [];
    for (const t of this.trains) {
      if (t.heldByDispatcher) { t.speedKmh = 0; remaining.push(t); continue; }
      if (t.dwellRemainingSec > 0) {
        t.dwellRemainingSec = Math.max(0, t.dwellRemainingSec - simDt); t.speedKmh = 0;
        if (t.dwellRemainingSec <= 0) t.dwellingAtStationCode = null;
        remaining.push(t); continue;
      }
      if (isTrainBlockedOnTrack(t, this.trains, this.signals, this.totalDistanceM)) {
        t.stoppedAtSignal = true; t.speedKmh = 0; remaining.push(t); continue;
      }
      t.stoppedAtSignal = false; t.speedKmh = t.modelId === 'seria81' ? 56 : 64;
      t.positionM += (t.direction === 'forward' ? 1 : -1) * scaleMPerSec * simDt;
      this.checkStationStop(t, stations);
      if (t.positionM >= 0 && t.positionM <= this.totalDistanceM) remaining.push(t);
      else { this.passengersCarried += 65; this.score += 90; }
    }
    this.trains = remaining;
  }

  private checkStationStop(t: IMutableDispatcherTrain, stations: readonly IStationSpec[]): void {
    for (let i = 0; i < stations.length; i += 1) {
      if (i === t.lastServedStationIdx || Math.abs(stations[i].distanceM - t.positionM) > this.totalDistanceM * 0.018) continue;
      t.lastServedStationIdx = i; t.dwellingAtStationCode = stations[i].code; t.dwellRemainingSec = 4.5; t.speedKmh = 0;
      const boarded = 38 + ((i * 11) % 35);
      t.passengersOnBoard += boarded; this.passengersCarried += boarded; this.score += 35;
      return;
    }
  }

  private stepIncidents(simDt: number): boolean {
    if (this.activeIncident) return false;
    this.incidentTimerSec -= simDt;
    if (this.incidentTimerSec > 0) return false;
    this.incidentTimerSec = 28;
    this.activeIncident = createDispatcherIncident(this.nextIncidentId++, this.line?.stations ?? [], this.signals);
    return true;
  }

  private updateFlowMetrics(simDt: number): void {
    const stoppedCount = this.trains.filter((t) => t.stoppedAtSignal || t.heldByDispatcher).length;
    const targetFlow = Math.max(35, Math.min(100, this.computeHeadwayRegularity() - (this.activeIncident ? 14 : 0) - stoppedCount * 5));
    this.flowPercent += (targetFlow - this.flowPercent) * Math.min(1, simDt * 0.35);
    this.flowSamplesSum += this.flowPercent; this.flowSamplesCount += 1;
  }

  private computeHeadwayRegularity(): number {
    return this.trains.length === 0 ? 55 : this.trains.length >= 3 && this.trains.length <= 7 ? 96 : this.trains.length < 3 ? 78 : 84;
  }
}
