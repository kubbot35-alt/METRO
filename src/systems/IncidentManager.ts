import { sharedCareerManager } from './CareerManager';

/**
 * Supported duty incident categories triggered during a transit run.
 */
export type IncidentKind = 'blocked_doors' | 'occ_speed_limit' | 'sensor_fault';

/**
 * Sub-step progression for resolving a blocked door incident.
 */
export type BlockedDoorsStage = 'needs_reopen' | 'needs_close';

/**
 * Outcome categories recorded in the OCC 2.0 operations log.
 */
export type OccIncidentLogEventType = 'triggered' | 'resolved' | 'violated';

/**
 * Blocked door incident state requiring a full open-then-close cycle.
 */
export interface IBlockedDoorsIncidentState {
  readonly id: string;
  readonly kind: 'blocked_doors';
  readonly stage: BlockedDoorsStage;
  readonly lineCode: string;
  readonly stopName: string;
  readonly titlePl: string;
  readonly titleEn: string;
  readonly instructionPl: string;
  readonly instructionEn: string;
  readonly startedElapsedSec: number;
  readonly xpReward: number;
}

/**
 * Temporary OCC 30 km/h speed limit incident over a 300 m zone.
 */
export interface IOccSpeedLimitIncidentState {
  readonly id: string;
  readonly kind: 'occ_speed_limit';
  readonly lineCode: string;
  readonly speedLimitKmh: 30;
  readonly totalDistanceM: 300;
  readonly remainingDistanceM: number;
  readonly speedViolated: boolean;
  readonly maxObservedKmh: number;
  readonly titlePl: string;
  readonly titleEn: string;
  readonly instructionPl: string;
  readonly instructionEn: string;
  readonly startedElapsedSec: number;
  readonly xpReward: number;
}

/**
 * Minor dashboard/TCMS sensor fault requiring manual reset via HUD button or [R].
 */
export interface ISensorFaultIncidentState {
  readonly id: string;
  readonly kind: 'sensor_fault';
  readonly lineCode: string;
  readonly faultCode: string;
  readonly titlePl: string;
  readonly titleEn: string;
  readonly instructionPl: string;
  readonly instructionEn: string;
  readonly startedElapsedSec: number;
  readonly xpReward: number;
}

/**
 * Discriminated union representing the currently active duty incident.
 */
export type IActiveIncidentState =
  | IBlockedDoorsIncidentState
  | IOccSpeedLimitIncidentState
  | ISensorFaultIncidentState;

/**
 * Structured operations entry appended to the OCC 2.0 incident log.
 */
export interface IOccIncidentLogEntry {
  readonly id: string;
  readonly timestampLabel: string;
  readonly kind: IncidentKind;
  readonly eventType: OccIncidentLogEventType;
  readonly lineCode: string;
  readonly messagePl: string;
  readonly messageEn: string;
  readonly xpAwarded: number;
}

/**
 * Transient confirmation notice emitted after an incident finishes.
 */
export interface IIncidentResolutionNotice {
  readonly id: string;
  readonly kind: IncidentKind;
  readonly success: boolean;
  readonly xpAwarded: number;
  readonly messagePl: string;
  readonly messageEn: string;
}

/**
 * Per-tick vehicle telemetry consumed by {@link IncidentManager.update}.
 */
export interface IIncidentTelemetrySample {
  readonly dtSec: number;
  readonly elapsedSec: number;
  readonly distanceKmDelta: number;
  readonly speedKmh: number;
  readonly anyDoorOpen: boolean;
  readonly atStopOrStation: boolean;
  readonly stopName: string;
  readonly lineCode: string;
  readonly enabled: boolean;
}

/**
 * Immutable UI snapshot exposed by {@link IncidentManager}.
 */
export interface IIncidentManagerSnapshot {
  readonly activeIncident: IActiveIncidentState | null;
  readonly lastResolution: IIncidentResolutionNotice | null;
  readonly occLogs: readonly IOccIncidentLogEntry[];
  readonly triggeredCount: number;
  readonly resolvedCleanCount: number;
}

/**
 * Configuration and dependency hooks for constructing an {@link IncidentManager}.
 */
export interface IIncidentManagerConfig {
  readonly maxIncidentsPerCourse?: number;
  readonly minFirstDelaySec?: number;
  readonly cooldownSec?: number;
  readonly minDistanceKm?: number;
  readonly occSpeedZoneLengthM?: 300;
  readonly randomFn?: () => number;
  readonly nowClockLabelFn?: () => string;
  readonly onXpAwarded?: (bonusXp: number) => void;
}

const DEFAULT_MAX_INCIDENTS_PER_COURSE = 2;
const DEFAULT_MIN_FIRST_DELAY_SEC = 40;
const DEFAULT_COOLDOWN_SEC = 95;
const DEFAULT_MIN_DISTANCE_KM = 0.25;
const OCC_SPEED_LIMIT_KMH = 30 as const;
const OCC_SPEED_TOLERANCE_KMH = 2.5;
const OCC_ZONE_DISTANCE_M = 300 as const;
const MAX_OCC_LOG_ENTRIES = 24;
const RESOLUTION_NOTICE_DURATION_SEC = 5.5;

const XP_REWARDS: Readonly<Record<IncidentKind, number>> = {
  blocked_doors: 25,
  occ_speed_limit: 35,
  sensor_fault: 20,
};

function defaultClockLabel(): string {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

function buildBlockedDoorsIncident(
  id: string,
  lineCode: string,
  stopName: string,
  elapsedSec: number,
): IBlockedDoorsIncidentState {
  const safeStop = stopName.trim() || 'Stacja / Przystanek';
  return {
    id,
    kind: 'blocked_doors',
    stage: 'needs_reopen',
    lineCode,
    stopName: safeStop,
    titlePl: `Zablokowane drzwi · ${safeStop}`,
    titleEn: `Blocked Doors · ${safeStop}`,
    instructionPl: 'Drzwi nie domknęły się prawidłowo — otwórz i zamknij drzwi ponownie [D].',
    instructionEn: 'Doors failed to latch cleanly — open and close doors again [D].',
    startedElapsedSec: elapsedSec,
    xpReward: XP_REWARDS.blocked_doors,
  };
}

function buildOccSpeedLimitIncident(
  id: string,
  lineCode: string,
  elapsedSec: number,
  remainingDistanceM: number = OCC_ZONE_DISTANCE_M,
): IOccSpeedLimitIncidentState {
  return {
    id,
    kind: 'occ_speed_limit',
    lineCode,
    speedLimitKmh: OCC_SPEED_LIMIT_KMH,
    totalDistanceM: OCC_ZONE_DISTANCE_M,
    remainingDistanceM,
    speedViolated: false,
    maxObservedKmh: 0,
    titlePl: 'Ograniczenie prędkości z OCC: max 30 km/h',
    titleEn: 'OCC Speed Restriction: max 30 km/h',
    instructionPl: `Prace na trasie — utrzymuj ≤ 30 km/h przez ${Math.ceil(remainingDistanceM)} m.`,
    instructionEn: `Track / road works — keep ≤ 30 km/h for ${Math.ceil(remainingDistanceM)} m.`,
    startedElapsedSec: elapsedSec,
    xpReward: XP_REWARDS.occ_speed_limit,
  };
}

function buildSensorFaultIncident(
  id: string,
  lineCode: string,
  elapsedSec: number,
  seq: number,
): ISensorFaultIncidentState {
  const faultCode = seq % 2 === 0 ? 'TCMS-OS-12' : 'TCMS-DRZ-04';
  return {
    id,
    kind: 'sensor_fault',
    lineCode,
    faultCode,
    titlePl: `Drobny błąd czujnika (${faultCode})`,
    titleEn: `Minor Sensor Fault (${faultCode})`,
    instructionPl: 'Ostrzeżenie pulpitu TCMS — wykonaj reset przyciskiem w HUD lub klawiszem [R].',
    instructionEn: 'Dashboard TCMS warning — reset via HUD button or [R] key.',
    startedElapsedSec: elapsedSec,
    xpReward: XP_REWARDS.sensor_fault,
  };
}

/**
 * Isolated duty-incident coordinator managing rare operational events (max 1–2 per course),
 * OCC 2.0 dispatch logging, and {@link CareerManager} XP bonuses without modifying vehicle physics or audio.
 */
export class IncidentManager {
  private readonly maxIncidentsCap: number;
  private readonly minFirstDelaySec: number;
  private readonly cooldownSec: number;
  private readonly minDistanceKm: number;
  private readonly randomFn: () => number;
  private readonly nowClockLabelFn: () => string;
  private readonly onXpAwarded: (bonusXp: number) => void;

  private activeIncident: IActiveIncidentState | null = null;
  private lastResolution: IIncidentResolutionNotice | null = null;
  private resolutionNoticeTtlSec = 0;
  private occLogs: IOccIncidentLogEntry[] = [];
  private triggeredCount = 0;
  private resolvedCleanCount = 0;
  private courseIncidentTarget = 1;
  private courseDistanceKm = 0;
  private nextEligibleElapsedSec = DEFAULT_MIN_FIRST_DELAY_SEC;
  private triggerCheckAccumSec = 0;
  private prevAnyDoorOpen = false;
  private lastLineCode = 'M1';
  private lastElapsedSec = 0;
  private lastOccurredKind: IncidentKind | null = null;
  private lastBroadcastedOccMeterBucket = -1;
  private seqCounter = 0;
  private readonly listeners = new Set<(snapshot: IIncidentManagerSnapshot) => void>();

  /**
   * @param config Optional timing, PRNG, clock, and XP reward callbacks.
   */
  public constructor(config: IIncidentManagerConfig = {}) {
    this.maxIncidentsCap = Math.max(1, Math.min(2, config.maxIncidentsPerCourse ?? DEFAULT_MAX_INCIDENTS_PER_COURSE));
    this.minFirstDelaySec = Math.max(0, config.minFirstDelaySec ?? DEFAULT_MIN_FIRST_DELAY_SEC);
    this.cooldownSec = Math.max(10, config.cooldownSec ?? DEFAULT_COOLDOWN_SEC);
    this.minDistanceKm = Math.max(0, config.minDistanceKm ?? DEFAULT_MIN_DISTANCE_KM);
    this.randomFn = config.randomFn ?? Math.random;
    this.nowClockLabelFn = config.nowClockLabelFn ?? defaultClockLabel;
    this.onXpAwarded =
      config.onXpAwarded ?? ((bonusXp: number) => {
        sharedCareerManager.recordIncidentResolved(bonusXp);
      });
  }

  /**
   * Returns the current readonly state snapshot for HUD and OCC views.
   *
   * @returns Immutable {@link IIncidentManagerSnapshot}.
   */
  public getSnapshot(): IIncidentManagerSnapshot {
    return {
      activeIncident: this.activeIncident,
      lastResolution: this.lastResolution,
      occLogs: this.occLogs,
      triggeredCount: this.triggeredCount,
      resolvedCleanCount: this.resolvedCleanCount,
    };
  }

  /**
   * Returns the accumulated OCC 2.0 incident log entries (newest first).
   *
   * @returns Readonly list of {@link IOccIncidentLogEntry}.
   */
  public getOccLogs(): readonly IOccIncidentLogEntry[] {
    return this.occLogs;
  }

  /**
   * Subscribes a listener notified when incidents trigger, update stage/zone progress, or resolve.
   *
   * @param listener Callback invoked with the updated {@link IIncidentManagerSnapshot}.
   * @returns Unsubscribe function.
   */
  public subscribe(listener: (snapshot: IIncidentManagerSnapshot) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const snap = this.getSnapshot();
    for (const listener of this.listeners) {
      listener(snap);
    }
  }

  /**
   * Resets per-course incident counters and schedules a rare 1–2 incident allowance for the run.
   *
   * @param enabled Whether the "Zdarzenia losowe" setting is currently active.
   * @param lineCode Line code label used in OCC 2.0 dispatch log messages.
   */
  public beginCourse(enabled: boolean, lineCode = 'M1'): void {
    this.activeIncident = null;
    this.lastResolution = null;
    this.resolutionNoticeTtlSec = 0;
    this.triggeredCount = 0;
    this.resolvedCleanCount = 0;
    this.courseDistanceKm = 0;
    this.triggerCheckAccumSec = 0;
    this.prevAnyDoorOpen = false;
    this.lastLineCode = lineCode;
    this.lastElapsedSec = 0;
    this.lastOccurredKind = null;
    this.lastBroadcastedOccMeterBucket = -1;
    const rawTarget = this.randomFn() < 0.55 ? 2 : 1;
    this.courseIncidentTarget = enabled ? Math.min(this.maxIncidentsCap, rawTarget) : 0;
    this.nextEligibleElapsedSec = this.minFirstDelaySec + this.randomFn() * 35;
    this.emit();
  }

  /**
   * Clears all OCC 2.0 log entries and active incident state.
   */
  public clearAllLogsAndState(): void {
    this.activeIncident = null;
    this.lastResolution = null;
    this.resolutionNoticeTtlSec = 0;
    this.occLogs = [];
    this.emit();
  }

  /**
   * Dismisses the transient post-resolution notice banner early.
   */
  public clearResolutionNotice(): void {
    if (!this.lastResolution) return;
    this.lastResolution = null;
    this.resolutionNoticeTtlSec = 0;
    this.emit();
  }

  private appendOccLog(entry: Omit<IOccIncidentLogEntry, 'id' | 'timestampLabel'>): void {
    this.seqCounter += 1;
    const nextEntry: IOccIncidentLogEntry = {
      ...entry,
      id: `occ-log-${this.seqCounter}`,
      timestampLabel: this.nowClockLabelFn(),
    };
    this.occLogs = [nextEntry, ...this.occLogs].slice(0, MAX_OCC_LOG_ENTRIES);
  }

  /**
   * Immediately activates a specific incident type (used internally by the scheduler and deterministic verification).
   *
   * @param kind Incident category to start.
   * @param context Optional line, stop, and elapsed time metadata.
   * @returns Newly created {@link IActiveIncidentState}.
   */
  public triggerIncident(
    kind: IncidentKind,
    context?: {
      readonly lineCode?: string;
      readonly stopName?: string;
      readonly elapsedSec?: number;
    },
  ): IActiveIncidentState {
    this.seqCounter += 1;
    const lineCode = context?.lineCode ?? this.lastLineCode;
    const elapsedSec = context?.elapsedSec ?? this.lastElapsedSec;
    const stopName = context?.stopName ?? 'Centrum';
    const id = `inc-${kind}-${this.seqCounter}`;

    let created: IActiveIncidentState;
    switch (kind) {
      case 'blocked_doors':
        created = buildBlockedDoorsIncident(id, lineCode, stopName, elapsedSec);
        this.appendOccLog({
          kind,
          eventType: 'triggered',
          lineCode,
          xpAwarded: 0,
          messagePl: `[${lineCode}] Zgłoszono zablokowane drzwi (${created.stopName}) — wymagane ponowne otwarcie i zamknięcie`,
          messageEn: `[${lineCode}] Blocked doors reported (${created.stopName}) — re-open and close cycle required`,
        });
        break;
      case 'occ_speed_limit':
        created = buildOccSpeedLimitIncident(id, lineCode, elapsedSec, OCC_ZONE_DISTANCE_M);
        this.lastBroadcastedOccMeterBucket = OCC_ZONE_DISTANCE_M;
        this.appendOccLog({
          kind,
          eventType: 'triggered',
          lineCode,
          xpAwarded: 0,
          messagePl: `[${lineCode}] OCC wprowadza ograniczenie 30 km/h na odcinku 300 m (prace torowe / utrudnienia)`,
          messageEn: `[${lineCode}] OCC enforces temporary 30 km/h limit over 300 m section`,
        });
        break;
      case 'sensor_fault':
        created = buildSensorFaultIncident(id, lineCode, elapsedSec, this.seqCounter);
        this.appendOccLog({
          kind,
          eventType: 'triggered',
          lineCode,
          xpAwarded: 0,
          messagePl: `[${lineCode}] Wykryto błąd czujnika ${created.faultCode} (TCMS) — wymagany reset pulpitu [R]`,
          messageEn: `[${lineCode}] Sensor warning ${created.faultCode} (TCMS) — cab reset [R] required`,
        });
        break;
      default: {
        const exhaustive: never = kind;
        throw new Error(`Unsupported incident kind: ${String(exhaustive)}`);
      }
    }

    this.activeIncident = created;
    this.lastResolution = null;
    this.resolutionNoticeTtlSec = 0;
    this.triggeredCount += 1;
    this.lastOccurredKind = kind;
    this.nextEligibleElapsedSec = elapsedSec + this.cooldownSec;
    this.emit();
    return created;
  }

  /**
   * Resets an active `sensor_fault` incident (via HUD Reset button or `[R]` shortcut) and awards XP.
   *
   * @returns `true` if a sensor fault was active and reset; `false` otherwise.
   */
  public resetSensorFault(): boolean {
    if (!this.activeIncident || this.activeIncident.kind !== 'sensor_fault') {
      return false;
    }
    const fault = this.activeIncident;
    this.activeIncident = null;
    this.resolvedCleanCount += 1;
    this.onXpAwarded(fault.xpReward);
    this.seqCounter += 1;
    this.lastResolution = {
      id: `res-${this.seqCounter}`,
      kind: 'sensor_fault',
      success: true,
      xpAwarded: fault.xpReward,
      messagePl: `Czujnik ${fault.faultCode} zresetowany (+${fault.xpReward} XP)`,
      messageEn: `Sensor ${fault.faultCode} reset cleanly (+${fault.xpReward} XP)`,
    };
    this.resolutionNoticeTtlSec = RESOLUTION_NOTICE_DURATION_SEC;
    this.appendOccLog({
      kind: 'sensor_fault',
      eventType: 'resolved',
      lineCode: fault.lineCode,
      xpAwarded: fault.xpReward,
      messagePl: `[${fault.lineCode}] Reset czujnika ${fault.faultCode} potwierdzony (+${fault.xpReward} XP)`,
      messageEn: `[${fault.lineCode}] Sensor ${fault.faultCode} reset confirmed (+${fault.xpReward} XP)`,
    });
    this.emit();
    return true;
  }

  /**
   * Returns whether pressing `[R]` should currently reset a sensor fault instead of triggering default radio actions.
   *
   * @returns `true` when an active `sensor_fault` awaits reset.
   */
  public hasPendingSensorReset(): boolean {
    return this.activeIncident?.kind === 'sensor_fault';
  }

  /**
   * Advances incident timers, monitors resolution conditions for active incidents,
   * and evaluates rare scheduling opportunities when enabled.
   *
   * @param sample Current frame telemetry sample.
   */
  public update(sample: IIncidentTelemetrySample): void {
    const safeDt = Number.isFinite(sample.dtSec) && sample.dtSec > 0 ? Math.min(0.25, sample.dtSec) : 0;
    this.lastLineCode = sample.lineCode;
    this.lastElapsedSec = sample.elapsedSec;
    this.courseDistanceKm += Math.max(0, Number.isFinite(sample.distanceKmDelta) ? sample.distanceKmDelta : 0);

    let stateChanged = false;

    if (this.lastResolution) {
      this.resolutionNoticeTtlSec = Math.max(0, this.resolutionNoticeTtlSec - safeDt);
      if (this.resolutionNoticeTtlSec <= 0) {
        this.lastResolution = null;
        stateChanged = true;
      }
    }

    const doorClosedNow = this.prevAnyDoorOpen && !sample.anyDoorOpen;
    this.prevAnyDoorOpen = sample.anyDoorOpen;

    if (!sample.enabled) {
      if (this.activeIncident) {
        this.activeIncident = null;
        stateChanged = true;
      }
      if (stateChanged) this.emit();
      return;
    }

    if (this.activeIncident) {
      const resolvedOrMutated = this.stepActiveIncident(this.activeIncident, sample, safeDt);
      if (resolvedOrMutated) {
        this.emit();
      } else if (stateChanged) {
        this.emit();
      }
      return;
    }

    if (this.triggeredCount < this.courseIncidentTarget && sample.elapsedSec >= this.nextEligibleElapsedSec) {
      if (doorClosedNow && sample.atStopOrStation && this.lastOccurredKind !== 'blocked_doors') {
        if (this.randomFn() < 0.38) {
          this.triggerIncident('blocked_doors', {
            lineCode: sample.lineCode,
            stopName: sample.stopName,
            elapsedSec: sample.elapsedSec,
          });
          return;
        }
      }

      if (Math.abs(sample.speedKmh) >= 18 && this.courseDistanceKm >= this.minDistanceKm) {
        this.triggerCheckAccumSec += safeDt;
        if (this.triggerCheckAccumSec >= 1) {
          this.triggerCheckAccumSec -= 1;
          if (this.randomFn() < 0.045) {
            const candidate: IncidentKind =
              this.lastOccurredKind === 'occ_speed_limit'
                ? 'sensor_fault'
                : this.lastOccurredKind === 'sensor_fault'
                  ? 'occ_speed_limit'
                  : this.randomFn() < 0.5
                    ? 'occ_speed_limit'
                    : 'sensor_fault';
            this.triggerIncident(candidate, {
              lineCode: sample.lineCode,
              stopName: sample.stopName,
              elapsedSec: sample.elapsedSec,
            });
            return;
          }
        }
      }
    }

    if (stateChanged) {
      this.emit();
    }
  }

  private stepActiveIncident(
    incident: IActiveIncidentState,
    sample: IIncidentTelemetrySample,
    dtSec: number,
  ): boolean {
    if (incident.kind === 'blocked_doors') {
      if (incident.stage === 'needs_reopen' && sample.anyDoorOpen) {
        this.activeIncident = {
          ...incident,
          stage: 'needs_close',
          instructionPl: 'Drzwi otwarte — zamknij drzwi ponownie [D], aby zablokować obwód bezpieczeństwa.',
          instructionEn: 'Doors opened — close doors again [D] to clear the door interlock.',
        };
        return true;
      }
      if (incident.stage === 'needs_close' && !sample.anyDoorOpen) {
        this.activeIncident = null;
        this.resolvedCleanCount += 1;
        this.onXpAwarded(incident.xpReward);
        this.seqCounter += 1;
        this.lastResolution = {
          id: `res-${this.seqCounter}`,
          kind: 'blocked_doors',
          success: true,
          xpAwarded: incident.xpReward,
          messagePl: `Drzwi odblokowane poprawnie (+${incident.xpReward} XP)`,
          messageEn: `Blocked doors cleared cleanly (+${incident.xpReward} XP)`,
        };
        this.resolutionNoticeTtlSec = RESOLUTION_NOTICE_DURATION_SEC;
        this.appendOccLog({
          kind: 'blocked_doors',
          eventType: 'resolved',
          lineCode: incident.lineCode,
          xpAwarded: incident.xpReward,
          messagePl: `[${incident.lineCode}] Obwód drzwi przywrócony na ${incident.stopName} (+${incident.xpReward} XP)`,
          messageEn: `[${incident.lineCode}] Door interlock restored at ${incident.stopName} (+${incident.xpReward} XP)`,
        });
        return true;
      }
      return false;
    }

    if (incident.kind === 'occ_speed_limit') {
      const absSpeed = Math.abs(sample.speedKmh);
      const kmDeltaM = sample.distanceKmDelta > 0
        ? sample.distanceKmDelta * 1000
        : (absSpeed / 3.6) * dtSec;
      const nextRemainingM = Math.max(0, incident.remainingDistanceM - Math.max(0, kmDeltaM));
      const nowViolated = incident.speedViolated || absSpeed > incident.speedLimitKmh + OCC_SPEED_TOLERANCE_KMH;
      const maxObservedKmh = Math.max(incident.maxObservedKmh, absSpeed);

      if (nextRemainingM <= 0) {
        this.activeIncident = null;
        const awarded = nowViolated ? 0 : incident.xpReward;
        if (!nowViolated) {
          this.resolvedCleanCount += 1;
          this.onXpAwarded(awarded);
        }
        this.seqCounter += 1;
        this.lastResolution = {
          id: `res-${this.seqCounter}`,
          kind: 'occ_speed_limit',
          success: !nowViolated,
          xpAwarded: awarded,
          messagePl: nowViolated
            ? `Koniec strefy OCC 30 km/h — przekroczono limit (${Math.round(maxObservedKmh)} km/h, 0 XP)`
            : `Strefa OCC 30 km/h pokonana wzorowo (+${awarded} XP)`,
          messageEn: nowViolated
            ? `OCC 30 km/h zone ended — limit exceeded (${Math.round(maxObservedKmh)} km/h, 0 XP)`
            : `OCC 30 km/h zone cleared cleanly (+${awarded} XP)`,
        };
        this.resolutionNoticeTtlSec = RESOLUTION_NOTICE_DURATION_SEC;
        this.appendOccLog({
          kind: 'occ_speed_limit',
          eventType: nowViolated ? 'violated' : 'resolved',
          lineCode: incident.lineCode,
          xpAwarded: awarded,
          messagePl: nowViolated
            ? `[${incident.lineCode}] Naruszono limit OCC 30 km/h (szczyt ${Math.round(maxObservedKmh)} km/h)`
            : `[${incident.lineCode}] Odcinek OCC 30 km/h przejechany bezpiecznie (+${awarded} XP)`,
          messageEn: nowViolated
            ? `[${incident.lineCode}] OCC 30 km/h restriction violated (peak ${Math.round(maxObservedKmh)} km/h)`
            : `[${incident.lineCode}] OCC 30 km/h section completed safely (+${awarded} XP)`,
        });
        return true;
      }

      const meterBucket = Math.ceil(nextRemainingM / 5) * 5;
      const violationChanged = nowViolated !== incident.speedViolated;
      this.activeIncident = {
        ...incident,
        remainingDistanceM: nextRemainingM,
        speedViolated: nowViolated,
        maxObservedKmh,
        instructionPl: nowViolated
          ? `ZWOLNIJ ≤ 30 km/h! Pozostało ${Math.ceil(nextRemainingM)} m (limit naruszony)`
          : `Prace na trasie — utrzymuj ≤ 30 km/h przez ${Math.ceil(nextRemainingM)} m`,
        instructionEn: nowViolated
          ? `SLOW DOWN ≤ 30 km/h! ${Math.ceil(nextRemainingM)} m left (limit exceeded)`
          : `Track / road works — keep ≤ 30 km/h for ${Math.ceil(nextRemainingM)} m`,
      };
      if (violationChanged || meterBucket !== this.lastBroadcastedOccMeterBucket) {
        this.lastBroadcastedOccMeterBucket = meterBucket;
        return true;
      }
      return false;
    }

    return false;
  }
}

/**
 * Shared singleton instance synchronized across active vehicle HUDs and OCC 2.0 logs.
 */
export const sharedIncidentManager = new IncidentManager();
