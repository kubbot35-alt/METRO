import type {
  DoorState,
  GameModeId,
  ILiveDispatchOrderState,
  ISemaphoreProgress,
  IStationSpec,
  LiveDispatchOrderKind,
  OperationalEventsMode,
} from './types';

export interface ILiveDispatchStepContext {
  readonly enabled: boolean;
  readonly gameMode: GameModeId;
  readonly opMode: OperationalEventsMode;
  readonly positionM: number;
  readonly speedKmh: number;
  readonly stationIndex: number;
  readonly stations: readonly IStationSpec[];
  readonly distanceToTargetM: number;
  readonly doorState: DoorState;
  readonly boardingCompleted: boolean;
  readonly turnaroundPhase: string;
  readonly turnaroundLegsCompleted: number;
  readonly nextSignal: ISemaphoreProgress | null;
  readonly dtSec: number;
}

export interface ILiveDispatchStepResult {
  readonly triggeredNow: boolean;
  readonly completedNow: boolean;
  readonly violatedNow: boolean;
  readonly authorizeSignalId: number | null;
  readonly holdTickSec: number;
  readonly scoreDelta: number;
  readonly feedbackPl: string | null;
}

export interface ILiveDispatchOrderController {
  reset(): void;
  confirmActiveOrder(): { readonly confirmedNow: boolean; readonly authorizeSignalId: number | null; readonly scoreDelta: number; readonly feedbackPl: string | null };
  completeShortTurnSidingEntered(): { readonly scoreDelta: number; readonly feedbackPl: string };
  forceTriggerOrder(kind: LiveDispatchOrderKind, stationIndex: number, stationName: string, signal?: ISemaphoreProgress | null): boolean;
  step(ctx: ILiveDispatchStepContext): ILiveDispatchStepResult;
  getState(): ILiveDispatchOrderState;
}

const SHORT_TURN_STATIONS = new Set(['Wilanowska', 'Plac Wilsona', 'Rondo ONZ', 'Dworzec Wileński', 'Politechnika']);
const HOLD_DURATION_SEC = 32;
const HOLD_COMPLETE_BONUS = 60;
const HOLD_VIOLATION_PENALTY = -35;
const SZ_CONFIRM_BONUS = 45;
const SZ_PASS_BONUS = 40;
const SHORT_TURN_BONUS = 120;
const SHORT_TURN_MISS_PENALTY = -40;

export class LiveDispatcherOrderSystem implements ILiveDispatchOrderController {
  private active = false;
  private orderId = 0;
  private kind: LiveDispatchOrderKind | null = null;
  private confirmed = false;
  private stationIndex: number | null = null;
  private stationName = '';
  private signalId: number | null = null;
  private signalDesignation = '';
  private signalDistanceM = 0;
  private holdTotalSec = 0;
  private holdRemainingSec = 0;
  private readyForShortTurnSiding = false;
  private messagePl = '';
  private messageEn = '';
  private completedCount = 0;
  private violatedCount = 0;
  private cooldownSec = 28;
  private holdTriggered = false;
  private shortTurnTriggered = false;
  private szTriggeredForSignalIds = new Set<number>();

  public reset(): void {
    this.active = false;
    this.kind = null;
    this.confirmed = false;
    this.stationIndex = null;
    this.stationName = '';
    this.signalId = null;
    this.signalDesignation = '';
    this.signalDistanceM = 0;
    this.holdTotalSec = 0;
    this.holdRemainingSec = 0;
    this.readyForShortTurnSiding = false;
    this.messagePl = '';
    this.messageEn = '';
    this.completedCount = 0;
    this.violatedCount = 0;
    this.cooldownSec = 25;
    this.holdTriggered = false;
    this.shortTurnTriggered = false;
    this.szTriggeredForSignalIds.clear();
  }

  public confirmActiveOrder(): { readonly confirmedNow: boolean; readonly authorizeSignalId: number | null; readonly scoreDelta: number; readonly feedbackPl: string | null } {
    if (!this.active || this.confirmed) {
      return { confirmedNow: false, authorizeSignalId: null, scoreDelta: 0, feedbackPl: null };
    }
    this.confirmed = true;
    if (this.kind === 'substitute_sz' && this.signalId !== null) {
      return {
        confirmedNow: true,
        authorizeSignalId: this.signalId,
        scoreDelta: SZ_CONFIRM_BONUS,
        feedbackPl: `Sygnał zastępczy Sz podany na ${this.signalDesignation} — przejazd dozwolony ≤ 20 km/h (+${SZ_CONFIRM_BONUS} pkt)`,
      };
    }
    if (this.kind === 'station_hold') {
      return {
        confirmedNow: true,
        authorizeSignalId: null,
        scoreDelta: 15,
        feedbackPl: `Dyspozytor: potwierdzono postój wyrównawczy na stacji ${this.stationName} (+15 pkt)`,
      };
    }
    return {
      confirmedNow: true,
      authorizeSignalId: null,
      scoreDelta: 20,
      feedbackPl: `Dyspozytor: przyjęto zlecenie zawracania skróconego na stacji ${this.stationName} (+20 pkt)`,
    };
  }

  public completeShortTurnSidingEntered(): { readonly scoreDelta: number; readonly feedbackPl: string } {
    const stName = this.stationName;
    this.clearActive(true);
    return {
      scoreDelta: SHORT_TURN_BONUS,
      feedbackPl: `Zjazd skrócony na tor odstawczy przy ${stName} — jedź ≤ 20 km/h (+${SHORT_TURN_BONUS} pkt)`,
    };
  }

  public forceTriggerOrder(
    kind: LiveDispatchOrderKind,
    stationIndex: number,
    stationName: string,
    signal?: ISemaphoreProgress | null,
  ): boolean {
    if (this.active) return false;
    if (kind === 'station_hold') {
      this.activateStationHold(stationIndex, stationName);
      return true;
    }
    if (kind === 'short_turn') {
      this.activateShortTurn(stationIndex, stationName);
      return true;
    }
    if (kind === 'substitute_sz' && signal) {
      this.activateSubstituteSz(signal);
      return true;
    }
    return false;
  }

  public step(ctx: ILiveDispatchStepContext): ILiveDispatchStepResult {
    const idle: ILiveDispatchStepResult = {
      triggeredNow: false, completedNow: false, violatedNow: false,
      authorizeSignalId: null, holdTickSec: 0, scoreDelta: 0, feedbackPl: null,
    };
    if (!ctx.enabled || ctx.opMode === 'off' || ctx.turnaroundPhase !== 'inactive') {
      return idle;
    }
    if (this.active) {
      return this.stepActiveOrder(ctx);
    }
    this.cooldownSec = Math.max(0, this.cooldownSec - Math.max(0, ctx.dtSec));
    if (this.cooldownSec > 0) return idle;
    return this.tryTriggerOrganicOrder(ctx);
  }

  public getState(): ILiveDispatchOrderState {
    return {
      active: this.active,
      orderId: this.orderId,
      kind: this.kind,
      confirmed: this.confirmed,
      stationIndex: this.stationIndex,
      stationName: this.stationName,
      signalId: this.signalId,
      signalDesignation: this.signalDesignation,
      holdTotalSec: this.holdTotalSec,
      holdRemainingSec: Number(this.holdRemainingSec.toFixed(1)),
      readyForShortTurnSiding: this.readyForShortTurnSiding,
      messagePl: this.messagePl,
      messageEn: this.messageEn,
      completedCount: this.completedCount,
      violatedCount: this.violatedCount,
    };
  }

  private stepActiveOrder(ctx: ILiveDispatchStepContext): ILiveDispatchStepResult {
    if (this.kind === 'station_hold') return this.stepStationHold(ctx);
    if (this.kind === 'short_turn') return this.stepShortTurn(ctx);
    if (this.kind === 'substitute_sz') return this.stepSubstituteSz(ctx);
    return { triggeredNow: false, completedNow: false, violatedNow: false, authorizeSignalId: null, holdTickSec: 0, scoreDelta: 0, feedbackPl: null };
  }

  private stepStationHold(ctx: ILiveDispatchStepContext): ILiveDispatchStepResult {
    const st = this.stationIndex !== null ? ctx.stations[this.stationIndex] : undefined;
    const movedAway = ctx.speedKmh > 2.2 || (st && Math.abs(ctx.positionM - st.distanceM) > st.stopZoneHalfWidthM + 8);
    if (movedAway && this.holdRemainingSec > 0.5) {
      const name = this.stationName;
      this.clearActive(false);
      return {
        triggeredNow: false, completedNow: false, violatedNow: true, authorizeSignalId: null, holdTickSec: 0,
        scoreDelta: HOLD_VIOLATION_PENALTY,
        feedbackPl: `Odjazd ze stacji ${name} przed końcem wstrzymania dyspozytora! (${HOLD_VIOLATION_PENALTY} pkt)`,
      };
    }
    const tick = Math.min(this.holdRemainingSec, Math.max(0, ctx.dtSec));
    this.holdRemainingSec = Math.max(0, this.holdRemainingSec - tick);
    if (this.holdRemainingSec <= 0.01) {
      const name = this.stationName;
      this.clearActive(true);
      return {
        triggeredNow: false, completedNow: true, violatedNow: false, authorizeSignalId: null, holdTickSec: tick,
        scoreDelta: HOLD_COMPLETE_BONUS,
        feedbackPl: `Dyspozytor: Odstęp na stacji ${name} wyrównany — można odjeżdżać (+${HOLD_COMPLETE_BONUS} pkt)`,
      };
    }
    return { triggeredNow: false, completedNow: false, violatedNow: false, authorizeSignalId: null, holdTickSec: tick, scoreDelta: 0, feedbackPl: null };
  }

  private stepShortTurn(ctx: ILiveDispatchStepContext): ILiveDispatchStepResult {
    const st = this.stationIndex !== null ? ctx.stations[this.stationIndex] : undefined;
    if (!st) {
      this.clearActive(false);
      return { triggeredNow: false, completedNow: false, violatedNow: false, authorizeSignalId: null, holdTickSec: 0, scoreDelta: 0, feedbackPl: null };
    }
    const atStationStop = Math.abs(ctx.positionM - st.distanceM) <= st.stopZoneHalfWidthM && ctx.speedKmh <= 0.35;
    if (atStationStop && ctx.boardingCompleted) {
      this.readyForShortTurnSiding = true;
    }
    if (ctx.positionM > st.distanceM + st.stopZoneHalfWidthM + 16) {
      const name = this.stationName;
      this.clearActive(false);
      return {
        triggeredNow: false, completedNow: false, violatedNow: true, authorizeSignalId: null, holdTickSec: 0,
        scoreDelta: SHORT_TURN_MISS_PENALTY,
        feedbackPl: `Minięto rozjazd zawracania na stacji ${name} bez wykonania zlecenia (${SHORT_TURN_MISS_PENALTY} pkt)`,
      };
    }
    return { triggeredNow: false, completedNow: false, violatedNow: false, authorizeSignalId: null, holdTickSec: 0, scoreDelta: 0, feedbackPl: null };
  }

  private stepSubstituteSz(ctx: ILiveDispatchStepContext): ILiveDispatchStepResult {
    if (ctx.positionM > this.signalDistanceM + 10) {
      if (this.confirmed && ctx.speedKmh <= 22.5) {
        const desig = this.signalDesignation;
        this.clearActive(true);
        return {
          triggeredNow: false, completedNow: true, violatedNow: false, authorizeSignalId: null, holdTickSec: 0,
          scoreDelta: SZ_PASS_BONUS,
          feedbackPl: `Bezpieczny przejazd na sygnał zastępczy Sz (${desig}) ≤ 20 km/h (+${SZ_PASS_BONUS} pkt)`,
        };
      }
      this.clearActive(false);
      return {
        triggeredNow: false, completedNow: false, violatedNow: true, authorizeSignalId: null, holdTickSec: 0,
        scoreDelta: -25,
        feedbackPl: 'Przekroczono 20 km/h lub brak potwierdzenia sygnału zastępczego Sz!',
      };
    }
    return { triggeredNow: false, completedNow: false, violatedNow: false, authorizeSignalId: null, holdTickSec: 0, scoreDelta: 0, feedbackPl: null };
  }

  private tryTriggerOrganicOrder(ctx: ILiveDispatchStepContext): ILiveDispatchStepResult {
    const ns = ctx.nextSignal;
    if (
      ns && ns.signal.aspect === 'red' && !ns.signal.substituteAuthorized && !ns.signal.violated
      && ns.distanceAheadM >= 8 && ns.distanceAheadM <= 140 && ctx.speedKmh <= 22
      && !this.szTriggeredForSignalIds.has(ns.signal.id)
      && (ctx.opMode === 'frequent' || (ctx.opMode === 'realistic' && ns.signal.id % 2 === 1) || ns.signal.id % 3 === 0)
    ) {
      this.activateSubstituteSz(ns);
      return {
        triggeredNow: true, completedNow: false, violatedNow: false, authorizeSignalId: null, holdTickSec: 0, scoreDelta: 0,
        feedbackPl: this.messagePl,
      };
    }
    const st = ctx.stations[ctx.stationIndex];
    if (
      !this.holdTriggered && st && ctx.stationIndex >= 1 && ctx.stationIndex < ctx.stations.length - 1
      && ctx.doorState === 'open' && ctx.boardingCompleted && ctx.speedKmh <= 0.35
      && Math.abs(ctx.positionM - st.distanceM) <= st.stopZoneHalfWidthM
      && (ctx.opMode === 'frequent' || ctx.stationIndex % 2 === 1)
    ) {
      this.holdTriggered = true;
      this.activateStationHold(ctx.stationIndex, st.name);
      return {
        triggeredNow: true, completedNow: false, violatedNow: false, authorizeSignalId: null, holdTickSec: 0, scoreDelta: 0,
        feedbackPl: this.messagePl,
      };
    }
    if (
      !this.shortTurnTriggered && ctx.gameMode === 'duty' && ctx.turnaroundLegsCompleted === 0
      && st && ctx.stationIndex >= 2 && ctx.stationIndex <= ctx.stations.length - 3
      && ctx.distanceToTargetM >= 160 && ctx.distanceToTargetM <= 420
      && (SHORT_TURN_STATIONS.has(st.name) || (ctx.opMode === 'frequent' && ctx.stationIndex === Math.floor(ctx.stations.length / 2)))
    ) {
      this.shortTurnTriggered = true;
      this.activateShortTurn(ctx.stationIndex, st.name);
      return {
        triggeredNow: true, completedNow: false, violatedNow: false, authorizeSignalId: null, holdTickSec: 0, scoreDelta: 0,
        feedbackPl: this.messagePl,
      };
    }
    return { triggeredNow: false, completedNow: false, violatedNow: false, authorizeSignalId: null, holdTickSec: 0, scoreDelta: 0, feedbackPl: null };
  }

  private activateStationHold(stationIndex: number, stationName: string): void {
    this.active = true;
    this.orderId += 1;
    this.kind = 'station_hold';
    this.confirmed = false;
    this.stationIndex = stationIndex;
    this.stationName = stationName;
    this.signalId = null;
    this.signalDesignation = '';
    this.holdTotalSec = HOLD_DURATION_SEC;
    this.holdRemainingSec = HOLD_DURATION_SEC;
    this.readyForShortTurnSiding = false;
    this.messagePl = `Dyspozytor: Wstrzymaj odjazd ze stacji ${stationName} (${HOLD_DURATION_SEC}s) — kontrola odstępu! Potwierdź [R]`;
    this.messageEn = `Dispatcher: Hold departure at ${stationName} (${HOLD_DURATION_SEC}s) — headway control! Confirm [R]`;
  }

  private activateShortTurn(stationIndex: number, stationName: string): void {
    this.active = true;
    this.orderId += 1;
    this.kind = 'short_turn';
    this.confirmed = false;
    this.stationIndex = stationIndex;
    this.stationName = stationName;
    this.signalId = null;
    this.signalDesignation = '';
    this.holdTotalSec = 0;
    this.holdRemainingSec = 0;
    this.readyForShortTurnSiding = false;
    this.messagePl = `Dyspozytor: Skrócenie biegu! Po wysadzeniu pasażerów na ${stationName} wjedź na tor odstawczy (≤20 km/h) [R]`;
    this.messageEn = `Dispatcher: Short-turn order! After unloading at ${stationName}, enter pocket siding (≤20 km/h) [R]`;
  }

  private activateSubstituteSz(ns: ISemaphoreProgress): void {
    this.active = true;
    this.orderId += 1;
    this.kind = 'substitute_sz';
    this.confirmed = false;
    this.stationIndex = null;
    this.stationName = '';
    this.signalId = ns.signal.id;
    this.signalDesignation = ns.signal.designation ?? `S${ns.signal.id}`;
    this.signalDistanceM = ns.signal.distanceM;
    this.szTriggeredForSignalIds.add(ns.signal.id);
    this.holdTotalSec = 0;
    this.holdRemainingSec = 0;
    this.readyForShortTurnSiding = false;
    this.messagePl = `Dyspozytor: Awaria semafora ${this.signalDesignation} (S1) — potwierdź [R], aby podać sygnał zastępczy Sz (≤ 20 km/h)`;
    this.messageEn = `Dispatcher: Signal ${this.signalDesignation} failure (S1) — confirm [R] for Substitute Signal Sz (≤ 20 km/h)`;
  }

  private clearActive(completed: boolean): void {
    if (completed) this.completedCount += 1;
    else this.violatedCount += 1;
    this.active = false;
    this.kind = null;
    this.confirmed = false;
    this.readyForShortTurnSiding = false;
    this.cooldownSec = 32;
  }
}
