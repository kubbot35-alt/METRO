import type { ISemaphoreState, SignalAspect } from '../types/systemTypes';
import {
  SEMAPHORE_DISTANCES_M,
  applyLeadingTrainBlockOverrides,
  buildSemaphoreDistances,
  isDistanceInsideStationPlatformZone,
  isPortalExitSignalStation,
  toSemaphoreSnapshot,
  type IMutableSemaphore,
  type IScriptedSignalConfig,
  type ISignalController,
  type ISignalStepResult,
} from './signalCatalog';
import {
  buildWarsawSemaphoreProfile,
  resolveWarsawSignalCode,
  type IWarsawPlacementContext,
} from './warsawSignalingCatalog';

export {
  SEMAPHORE_DISTANCES_M,
  buildSemaphoreDistances,
  isDistanceInsideStationPlatformZone,
  isPortalExitSignalStation,
  type IScriptedSignalConfig,
  type ISignalController,
  type ISignalStepResult,
};

const RED_PROBABILITY = 0.2;
const CAUTION_SPEED_LIMIT_KMH = 30;
const WAIT_MIN_SEC = 5.0;
const WAIT_MAX_SEC = 8.0;
const STOP_DETECT_RANGE_M = 95;
const STOPPED_KMH = 0.35;
const DEFAULT_CONTEXT: IWarsawPlacementContext = {
  hasSurfaceStart: false,
  tunnelPortalDistanceM: null,
  connectorSpan: null,
  sidingStartM: null,
  depotExitActive: false,
  rescueTowingActive: false,
};

export class TunnelSignalSystem implements ISignalController {
  private distances: readonly number[];
  private readonly rng: () => number;
  private redProbability = RED_PROBABILITY;
  private warsawCtx: IWarsawPlacementContext = DEFAULT_CONTEXT;
  private signals: IMutableSemaphore[] = [];
  private activeLimitKmh: number | null = null;

  public constructor(distances: readonly number[] = SEMAPHORE_DISTANCES_M, rng: () => number = Math.random) {
    this.distances = distances;
    this.rng = rng;
    this.reset();
  }

  public setDistances(distances: readonly number[]): void {
    this.distances = distances;
    this.reset();
  }

  public configureWarsawContext(ctx: IWarsawPlacementContext): void {
    this.warsawCtx = ctx;
    this.reset();
  }

  public setRedProbability(probability: number): void {
    this.redProbability = Math.max(0, Math.min(0.6, probability));
    this.reset();
  }

  public configureScriptedSignals(configs: readonly IScriptedSignalConfig[]): void {
    this.activeLimitKmh = null;
    this.distances = configs.map((c) => c.distanceM);
    this.signals = configs.map((cfg, idx) => ({
      id: idx + 1, distanceM: cfg.distanceM, aspect: cfg.aspect, baseAspect: cfg.aspect,
      blockOverride: null, waitRequiredSec: cfg.waitSec, waitElapsedSec: 0, violated: false, substituteAuthorized: false,
      profile: { ...buildWarsawSemaphoreProfile(idx, cfg.distanceM, this.warsawCtx), ...cfg.profile },
    }));
  }

  public cycleNextSignalAspect(positionM: number): SignalAspect | null {
    const next = this.findNextMutable(positionM);
    if (!next) return null;
    const nextAspect: SignalAspect = next.aspect === 'green' ? 'yellow' : next.aspect === 'yellow' ? 'red' : 'green';
    next.aspect = nextAspect; next.baseAspect = nextAspect;
    next.blockOverride = null; next.waitElapsedSec = 0; next.violated = false; next.substituteAuthorized = false;
    if (nextAspect === 'green') this.activeLimitKmh = null;
    return nextAspect;
  }

  public authorizeSubstituteSignal(signalId: number): boolean {
    const sig = this.signals.find((s) => s.id === signalId);
    if (!sig || sig.aspect !== 'red') return false;
    sig.substituteAuthorized = true;
    return true;
  }

  public setShuntingExitAspect(aspect: SignalAspect): void {
    for (let i = 0; i < this.signals.length; i += 1) {
      const sig = this.signals[i];
      if (!sig.profile.isShunting || sig.distanceM >= 0) continue;
      sig.aspect = aspect;
      sig.baseAspect = aspect;
      sig.waitElapsedSec = 0;
      sig.waitRequiredSec = aspect === 'red' ? 9999 : 6;
    }
  }

  public syncLeadingTrainBlocks(leadPosM: number | null, trainLengthM = 118, trailingPosM: number | null = null): void {
    applyLeadingTrainBlockOverrides(this.signals, leadPosM, trainLengthM, trailingPosM);
  }

  public reset(): void {
    this.activeLimitKmh = null;
    const baseDists = this.warsawCtx.depotExitActive && (this.distances[0] ?? 0) >= 0
      ? [-42, ...this.distances]
      : this.distances;
    this.signals = baseDists.map((distanceM, idx) => ({
      id: idx + 1, distanceM, aspect: 'green', baseAspect: 'green', blockOverride: null,
      waitRequiredSec: WAIT_MIN_SEC + this.rng() * (WAIT_MAX_SEC - WAIT_MIN_SEC),
      waitElapsedSec: 0, violated: false, substituteAuthorized: false,
      profile: buildWarsawSemaphoreProfile(idx, distanceM, this.warsawCtx),
    }));
    this.assignInitialAspects();
  }

  public step(prevPosM: number, nextPosM: number, speedKmh: number, dtSec: number): ISignalStepResult {
    const redSignalViolated = this.checkPassEvents(prevPosM, nextPosM);
    const { clearedToGreen, waitingRemaining } = this.updateRedClearance(nextPosM, speedKmh, dtSec);
    const approachLimit = this.resolveApproachLimitKmh(nextPosM);
    const activeCautionLimitKmh = this.activeLimitKmh !== null && approachLimit !== null
      ? Math.min(this.activeLimitKmh, approachLimit)
      : (this.activeLimitKmh ?? approachLimit);
    return { redSignalViolated, clearedToGreen, activeCautionLimitKmh, waitingAtRedRemainingSec: waitingRemaining };
  }

  public getSignals(): readonly ISemaphoreState[] { return this.signals.map(toSemaphoreSnapshot); }

  public getNextSignal(positionM: number): ISemaphoreState | null {
    const next = this.findNextMutable(positionM);
    return next ? toSemaphoreSnapshot(next) : null;
  }

  private resolveApproachLimitKmh(posM: number): number | null {
    const next = this.findNextMutable(posM);
    if (!next || next.distanceM - posM > 140) return null;
    const { code } = resolveWarsawSignalCode(next.aspect, next.profile, next.substituteAuthorized);
    if (code === 'Sz') return 20;
    if (code === 'S5') return CAUTION_SPEED_LIMIT_KMH;
    if (code === 'S10') return 40;
    if (code === 'S13' || code === 'Ms2') return 20;
    return null;
  }

  private assignInitialAspects(): void {
    for (let i = 0; i < this.signals.length; i += 1) {
      if (this.signals[i].profile.isShunting || this.signals[i].profile.turnoutLimitKmh === 20) continue;
      const prevWasRed = i > 0 && this.signals[i - 1].aspect === 'red';
      if (!prevWasRed && this.rng() < this.redProbability) {
        this.signals[i].aspect = 'red';
        this.signals[i].baseAspect = 'red';
        if (i > 0 && !this.signals[i - 1].profile.isShunting && this.signals[i - 1].profile.turnoutLimitKmh !== 20 && this.signals[i - 1].aspect === 'green') {
          this.signals[i - 1].aspect = 'yellow';
          this.signals[i - 1].baseAspect = 'yellow';
        }
      }
    }
  }

  private checkPassEvents(prevPosM: number, nextPosM: number): boolean {
    let violatedRed = false;
    for (let i = 0; i < this.signals.length; i += 1) {
      const sig = this.signals[i];
      if (prevPosM <= sig.distanceM && nextPosM > sig.distanceM && this.applySignalPassage(sig)) violatedRed = true;
    }
    return violatedRed;
  }

  private applySignalPassage(sig: IMutableSemaphore): boolean {
    if (sig.aspect === 'red' && sig.substituteAuthorized) {
      sig.substituteAuthorized = false;
      this.activeLimitKmh = 20;
      return false;
    }
    if (sig.aspect === 'red' && !sig.violated) {
      sig.violated = true;
      this.activeLimitKmh = null;
      return true;
    }
    const { code } = resolveWarsawSignalCode(sig.aspect, sig.profile);
    if (code === 'S5') this.activeLimitKmh = CAUTION_SPEED_LIMIT_KMH;
    else if (code === 'S10') this.activeLimitKmh = 40;
    else if (code === 'S13' || code === 'Ms2') this.activeLimitKmh = 20;
    else this.activeLimitKmh = null;
    return false;
  }

  private updateRedClearance(positionM: number, speedKmh: number, dtSec: number) {
    const next = this.findNextMutable(positionM);
    if (!next || next.aspect !== 'red' || next.blockOverride === 'red') return { clearedToGreen: false, waitingRemaining: null };
    const distAhead = next.distanceM - positionM;
    if (distAhead <= 0 || distAhead > STOP_DETECT_RANGE_M || speedKmh > STOPPED_KMH) return { clearedToGreen: false, waitingRemaining: null };
    next.waitElapsedSec += dtSec;
    if (next.waitElapsedSec >= next.waitRequiredSec) {
      next.aspect = 'green'; next.baseAspect = 'green'; this.activeLimitKmh = null;
      return { clearedToGreen: true, waitingRemaining: null };
    }
    return { clearedToGreen: false, waitingRemaining: Math.max(0, next.waitRequiredSec - next.waitElapsedSec) };
  }

  private findNextMutable(positionM: number): IMutableSemaphore | null {
    for (let i = 0; i < this.signals.length; i += 1) {
      if (this.signals[i].distanceM >= positionM) return this.signals[i];
    }
    return null;
  }
}
