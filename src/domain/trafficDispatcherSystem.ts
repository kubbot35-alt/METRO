import {
  DISPATCH_TRAIN_MODELS,
  buildInitialDispatcherSignals,
  buildInitialDispatcherSwitches,
  buildInitialDispatcherTrains,
  createDispatcherIncident,
  evaluateDispatcherGrade,
  isTrainBlockedOnTrack,
  mapSignalsToSnapshot,
  mapSwitchesToSnapshot,
  mapTrainsToSnapshot,
  type IMutableDispatcherSignal,
  type IMutableDispatcherSwitch,
  type IMutableDispatcherTrain,
} from './trafficDispatcherHelpers';
import {
  DISPATCHER_INCIDENT_BONUS_PTS,
  DISPATCHER_SHIFT_DURATION_SEC,
  type DispatcherTimeScale,
  type DispatcherTrackDirection,
  type IDispatcherIncident,
  type IOccJumpInDescriptor,
  type ITrafficDispatcherController,
  type ITrafficDispatcherState,
} from './trafficDispatcherTypes';
import { AiDeadlockWatchdog, type IAiDeadlockWatchdog } from './aiDeadlockWatchdog';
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
  private nextTrainSeq = 7;
  private nextIncidentId = 1;
  private incidentTimerSec = 22;
  private reserveStpCount = 3;
  private jumpedInTrainId: string | null = null;
  private trains: IMutableDispatcherTrain[] = [];
  private signals: IMutableDispatcherSignal[] = [];
  private switches: IMutableDispatcherSwitch[] = [];
  private activeIncident: IDispatcherIncident | null = null;
  private shiftCompleted = false;
  private score = 450;
  private readonly deadlockWatchdog: IAiDeadlockWatchdog = new AiDeadlockWatchdog({
    recoveryTimeoutSec: 26,
    minSafeDistanceFromPlayerM: 0,
  });

  public reset(line: IMetroLineSpec): void {
    this.line = line;
    this.totalDistanceM = Math.max(1000, line.stations[line.stations.length - 1]?.distanceM ?? 10000);
    this.elapsedSec = 0; this.timeScale = 1; this.flowPercent = 94; this.flowSamplesSum = 94; this.flowSamplesCount = 1;
    this.passengersCarried = 280; this.trainsDispatchedCount = 6; this.incidentsResolvedCount = 0;
    this.forwardCooldownSec = 0; this.reverseCooldownSec = 0; this.nextTrainSeq = 7; this.incidentTimerSec = 20;
    this.reserveStpCount = 3; this.jumpedInTrainId = null; this.activeIncident = null; this.shiftCompleted = false; this.score = 450;
    this.signals = buildInitialDispatcherSignals(line.stations);
    this.switches = buildInitialDispatcherSwitches();
    this.trains = buildInitialDispatcherTrains(this.totalDistanceM);
    this.deadlockWatchdog.reset();
  }

  public setActive(active: boolean, line: IMetroLineSpec): void { this.active = active; this.reset(line); }
  public setTimeScale(scale: DispatcherTimeScale): void { this.timeScale = scale; }
  public finishShiftNow(): void { if (this.active) { this.elapsedSec = DISPATCHER_SHIFT_DURATION_SEC; this.shiftCompleted = true; } }

  public dispatchTrain(direction: DispatcherTrackDirection, modelId?: TrainModelId): boolean {
    if (!this.active || this.shiftCompleted) return false;
    if ((direction === 'forward' && this.forwardCooldownSec > 0) || (direction === 'reverse' && this.reverseCooldownSec > 0)) return false;
    const startPos = direction === 'forward' ? 20 : this.totalDistanceM - 20;
    if (this.trains.some((t) => t.branch === 'M1' && t.direction === direction && Math.abs(t.positionM - startPos) < this.totalDistanceM * 0.1)) return false;
    const chosenModel = modelId ?? DISPATCH_TRAIN_MODELS[this.nextTrainSeq % DISPATCH_TRAIN_MODELS.length];
    const seq = this.nextTrainSeq++;
    this.trains.push({
      id: `dt_${seq}`, code: `${direction === 'forward' ? 'M1' : 'M1R'}-${String(seq).padStart(2, '0')}`,
      modelId: chosenModel, direction, positionM: startPos, speedKmh: 42,
      heldByDispatcher: false, stoppedAtSignal: false, dwellingAtStationCode: null,
      dwellRemainingSec: 0, lastServedStationIdx: -1, passengersOnBoard: 95,
      delaySec: 0, branch: 'M1', szAuthorized: false, divertedToSiding: false, playerControlled: false,
    });
    if (direction === 'forward') this.forwardCooldownSec = 12; else this.reverseCooldownSec = 12;
    this.trainsDispatchedCount += 1; this.score += 65;
    return true;
  }

  public dispatchReserveFromStp(modelId: TrainModelId = 'alstom'): boolean {
    if (!this.active || this.shiftCompleted || this.reserveStpCount <= 0) return false;
    const sw = this.switches.find((s) => s.id === 'sw_stp');
    if (sw) sw.diverted = true;
    const seq = this.nextTrainSeq++;
    this.reserveStpCount -= 1;
    this.trains.push({
      id: `dt_${seq}`, code: `STP-${String(seq).padStart(2, '0')}`,
      modelId, direction: 'forward', positionM: 35, speedKmh: 28,
      heldByDispatcher: false, stoppedAtSignal: false, dwellingAtStationCode: null,
      dwellRemainingSec: 0, lastServedStationIdx: -1, passengersOnBoard: 40,
      delaySec: 0, branch: 'M1', szAuthorized: false, divertedToSiding: false, playerControlled: false,
    });
    this.trainsDispatchedCount += 1;
    this.score += 85;
    return true;
  }

  public toggleSignalAspect(signalId: number): boolean {
    const sig = this.signals.find((s) => s.id === signalId);
    if (!sig) return false;
    sig.manualRedOverride = !sig.manualRedOverride;
    if (!sig.manualRedOverride) sig.szAuthorized = false;
    return true;
  }

  public authorizeSignalSz(signalId: number): boolean {
    const sig = this.signals.find((s) => s.id === signalId);
    if (!sig || !sig.manualRedOverride) return false;
    sig.szAuthorized = !sig.szAuthorized;
    if (sig.szAuthorized) this.score += 40;
    return true;
  }

  public toggleSwitch(switchId: string): boolean {
    const sw = this.switches.find((s) => s.id === switchId);
    if (!sw) return false;
    sw.diverted = !sw.diverted;
    return true;
  }

  public toggleTrainHold(trainId: string): boolean {
    const train = this.trains.find((t) => t.id === trainId);
    if (!train) return false;
    train.heldByDispatcher = !train.heldByDispatcher;
    return true;
  }

  public divertTrainToSiding(trainId: string): boolean {
    const train = this.trains.find((t) => t.id === trainId);
    if (!train) return false;
    const sw = this.switches.find((s) => s.id === 'sw_siding');
    if (train.divertedToSiding) {
      train.divertedToSiding = false;
      train.branch = 'M1';
      train.heldByDispatcher = false;
      if (sw) sw.diverted = false;
      return true;
    }
    train.divertedToSiding = true;
    train.branch = 'siding';
    train.speedKmh = 0;
    if (sw) sw.diverted = true;
    this.score += 45;
    return true;
  }

  public routeTrainViaConnector(trainId: string): boolean {
    const train = this.trains.find((t) => t.id === trainId);
    if (!train) return false;
    const sw = this.switches.find((s) => s.id === 'sw_conn');
    if (sw) sw.diverted = true;
    train.divertedToSiding = false;
    train.branch = train.branch === 'connector' ? 'M2' : 'connector';
    train.speedKmh = 20;
    train.heldByDispatcher = false;
    this.score += 70;
    return true;
  }

  public beginJumpIn(trainId: string): IOccJumpInDescriptor | null {
    const train = this.trains.find((t) => t.id === trainId);
    if (!train) return null;
    this.trains.forEach((t) => { t.playerControlled = false; });
    train.playerControlled = true;
    this.jumpedInTrainId = train.id;
    const targetLineId =
      train.branch === 'M3'
        ? 'M3'
        : train.branch === 'M2'
          ? 'M2'
          : train.branch === 'connector'
            ? 'M1_M2'
            : (this.line?.id ?? 'M1');
    return {
      trainId: train.id, code: train.code, modelId: train.modelId, lineId: targetLineId,
      direction: train.direction, positionM: train.positionM, speedKmh: train.speedKmh,
      passengersOnBoard: train.passengersOnBoard, branch: train.branch,
    };
  }

  public returnFromJumpIn(positionM: number, speedKmh: number): boolean {
    if (!this.jumpedInTrainId) return false;
    const train = this.trains.find((t) => t.id === this.jumpedInTrainId);
    if (train) {
      train.positionM = Math.max(0, Math.min(this.totalDistanceM, positionM));
      train.speedKmh = Math.max(0, Math.min(90, speedKmh));
      train.playerControlled = false;
      train.heldByDispatcher = false;
    }
    this.jumpedInTrainId = null;
    return true;
  }

  public resolveActiveIncident(): boolean {
    if (!this.activeIncident) return false;
    if (this.activeIncident.signalId !== null) {
      const sig = this.signals.find((s) => s.id === this.activeIncident?.signalId);
      if (sig) { sig.manualRedOverride = false; sig.szAuthorized = false; }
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
      switches: mapSwitchesToSnapshot(this.switches),
      reserveStpCount: this.reserveStpCount,
      jumpedInTrainId: this.jumpedInTrainId,
      connectorBusy: this.trains.some((t) => t.branch === 'connector'),
      activeIncident: this.activeIncident, shiftCompleted: this.shiftCompleted,
      evaluatedGrade: evaluateDispatcherGrade(avgFlow, this.passengersCarried), score: Math.round(this.score),
    };
  }

  private stepTrains(simDt: number): void {
    const stations = this.line?.stations ?? [];
    const scaleMPerSec = Math.max(18, this.totalDistanceM / 115);
    const remaining: IMutableDispatcherTrain[] = [];
    for (const t of this.trains) {
      if (t.playerControlled) { remaining.push(t); continue; }
      if (t.heldByDispatcher || t.divertedToSiding) { t.speedKmh = 0; t.delaySec += simDt * 0.4; remaining.push(t); continue; }
      if (t.dwellRemainingSec > 0) {
        t.dwellRemainingSec = Math.max(0, t.dwellRemainingSec - simDt); t.speedKmh = 0;
        if (t.dwellRemainingSec <= 0) t.dwellingAtStationCode = null;
        remaining.push(t); continue;
      }
      const block = isTrainBlockedOnTrack(t, this.trains, this.signals, this.totalDistanceM);
      if (block.blocked) {
        if (this.tryRecoverBlockedTrain(t, simDt, scaleMPerSec)) {
          if (t.positionM >= 0 && t.positionM <= this.totalDistanceM) remaining.push(t);
          else { this.passengersCarried += 65; this.score += 90; this.deadlockWatchdog.clear(t.id); }
          continue;
        }
        t.stoppedAtSignal = true; t.szAuthorized = false; t.speedKmh = 0; t.delaySec += simDt * 0.55; remaining.push(t); continue;
      }
      this.deadlockWatchdog.clear(t.id);
      t.stoppedAtSignal = false;
      t.szAuthorized = block.viaSz;
      t.speedKmh = block.viaSz ? 20 : t.branch === 'connector' ? 20 : t.modelId === 'seria81' ? 56 : t.modelId === 'alstom' ? 60 : 64;
      const moveScale = block.viaSz || t.branch === 'connector' ? 0.45 : 1.0;
      t.positionM += (t.direction === 'forward' ? 1 : -1) * scaleMPerSec * moveScale * simDt;
      t.delaySec = Math.max(-15, t.delaySec - simDt * 0.12);
      if (t.branch === 'M1') this.checkStationStop(t, stations);
      if (t.positionM >= 0 && t.positionM <= this.totalDistanceM) remaining.push(t);
      else { this.passengersCarried += 65; this.score += 90; this.deadlockWatchdog.clear(t.id); }
    }
    this.trains = remaining;
  }

  private tryRecoverBlockedTrain(t: IMutableDispatcherTrain, simDt: number, scaleMPerSec: number): boolean {
    const recovered = this.deadlockWatchdog.step(t.id, {
      active: true,
      speedKmh: t.speedKmh,
      isDwelling: false,
      isPlayerControlled: t.playerControlled,
      isManuallyHeld: t.heldByDispatcher || t.divertedToSiding,
      distanceToPlayerM: 999,
      dtSec: simDt,
    });
    if (!recovered) return false;
    t.stoppedAtSignal = false;
    t.szAuthorized = true;
    t.speedKmh = 20;
    t.positionM += (t.direction === 'forward' ? 1 : -1) * scaleMPerSec * 0.45 * simDt;
    return true;
  }

  private checkStationStop(t: IMutableDispatcherTrain, stations: readonly IStationSpec[]): void {
    for (let i = 0; i < stations.length; i += 1) {
      if (i === t.lastServedStationIdx || Math.abs(stations[i].distanceM - t.positionM) > this.totalDistanceM * 0.018) continue;
      t.lastServedStationIdx = i; t.dwellingAtStationCode = stations[i].code; t.dwellRemainingSec = 4.2; t.speedKmh = 0;
      const boarded = 38 + ((i * 11) % 35);
      t.passengersOnBoard = Math.min(340, t.passengersOnBoard + boarded); this.passengersCarried += boarded; this.score += 35;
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
    return this.trains.length === 0 ? 55 : this.trains.length >= 3 && this.trains.length <= 9 ? 96 : this.trains.length < 3 ? 78 : 84;
  }
}
