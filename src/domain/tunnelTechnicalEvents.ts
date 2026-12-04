import type { ITrackworkZone } from './types';

export const TRACKWORK_BHP_BONUS_PTS = 120;
export const POWER_OUTAGE_DURATION_SEC = 3.6;
export const POWER_OUTAGE_PROBABILITY = 0.1;

export interface IPowerOutageState {
  readonly active: boolean;
  readonly remainingSec: number;
  readonly durationSec: number;
  readonly voltageV: number;
  readonly emergencyLightingActive: boolean;
  readonly outagesCount: number;
}

export interface ITunnelTechnicalStepContext {
  readonly enabled: boolean;
  readonly positionM: number;
  readonly speedKmh: number;
  readonly doorsOpen: boolean;
  readonly hornActive: boolean;
  readonly outdoorBlend: number;
  readonly stationIndex: number;
  readonly distanceToStationM: number;
  readonly trackworkZones: readonly ITrackworkZone[];
  readonly dtSec: number;
  readonly powerOutageScale?: number;
}

export interface ITunnelTechnicalStepResult {
  readonly trackworkBhpBonusAwarded: boolean;
  readonly trackworkBhpZoneId: number | null;
  readonly trackworkBhpPoints: number;
  readonly powerOutageTriggeredNow: boolean;
  readonly powerRestoredNow: boolean;
}

export interface ITunnelTechnicalEventsController {
  reset(): void;
  forceTriggerPowerOutage(durationSec?: number): boolean;
  step(ctx: ITunnelTechnicalStepContext): ITunnelTechnicalStepResult;
  getPowerOutageState(): IPowerOutageState;
}

interface IZoneTrackingRecord {
  hornSounded: boolean;
  maxSpeedKmh: number;
  rewarded: boolean;
  failed: boolean;
}

const IDLE_STEP_RESULT: ITunnelTechnicalStepResult = {
  trackworkBhpBonusAwarded: false,
  trackworkBhpZoneId: null,
  trackworkBhpPoints: 0,
  powerOutageTriggeredNow: false,
  powerRestoredNow: false,
};

export class TunnelTechnicalEventsSystem implements ITunnelTechnicalEventsController {
  private readonly rng: () => number;
  private readonly zoneRecords = new Map<number, IZoneTrackingRecord>();
  private readonly rolledSegments = new Set<number>();
  private outageActive = false;
  private outageRemainingSec = 0;
  private outageDurationSec = POWER_OUTAGE_DURATION_SEC;
  private outagesCount = 0;

  public constructor(rng: () => number = Math.random) {
    this.rng = rng;
  }

  public reset(): void {
    this.zoneRecords.clear();
    this.rolledSegments.clear();
    this.outageActive = false;
    this.outageRemainingSec = 0;
    this.outageDurationSec = POWER_OUTAGE_DURATION_SEC;
    this.outagesCount = 0;
  }

  public forceTriggerPowerOutage(durationSec = POWER_OUTAGE_DURATION_SEC): boolean {
    if (this.outageActive) return false;
    const clamped = Math.max(1.5, Math.min(8.0, durationSec));
    this.outageActive = true;
    this.outageDurationSec = clamped;
    this.outageRemainingSec = clamped;
    this.outagesCount += 1;
    return true;
  }

  public step(ctx: ITunnelTechnicalStepContext): ITunnelTechnicalStepResult {
    if (!ctx.enabled) {
      if (this.outageActive) {
        this.outageActive = false;
        this.outageRemainingSec = 0;
      }
      return IDLE_STEP_RESULT;
    }
    const bhpZoneId = this.evaluateTrackworkBhp(ctx);
    const outageStep = this.evaluatePowerOutage(ctx);
    return {
      trackworkBhpBonusAwarded: bhpZoneId !== null,
      trackworkBhpZoneId: bhpZoneId,
      trackworkBhpPoints: bhpZoneId !== null ? TRACKWORK_BHP_BONUS_PTS : 0,
      powerOutageTriggeredNow: outageStep.triggeredNow,
      powerRestoredNow: outageStep.restoredNow,
    };
  }

  public getPowerOutageState(): IPowerOutageState {
    return {
      active: this.outageActive,
      remainingSec: Number(this.outageRemainingSec.toFixed(2)),
      durationSec: this.outageDurationSec,
      voltageV: this.outageActive ? 0 : 750,
      emergencyLightingActive: this.outageActive,
      outagesCount: this.outagesCount,
    };
  }

  private evaluateTrackworkBhp(ctx: ITunnelTechnicalStepContext): number | null {
    for (let i = 0; i < ctx.trackworkZones.length; i += 1) {
      const zone = ctx.trackworkZones[i];
      const rec = this.getOrCreateZoneRecord(zone.id);
      if (rec.rewarded || rec.failed) continue;
      if (ctx.hornActive && ctx.positionM >= zone.startM - 150 && ctx.positionM <= zone.endM) {
        rec.hornSounded = true;
      }
      if (ctx.positionM >= zone.startM && ctx.positionM <= zone.endM) {
        rec.maxSpeedKmh = Math.max(rec.maxSpeedKmh, ctx.speedKmh);
        if (rec.maxSpeedKmh > zone.limitKmh + 1.5) rec.failed = true;
      }
      if (!rec.failed && rec.hornSounded && ctx.positionM >= zone.startM + 20 && ctx.speedKmh <= zone.limitKmh + 1.5) {
        rec.rewarded = true;
        return zone.id;
      }
    }
    return null;
  }

  private evaluatePowerOutage(ctx: ITunnelTechnicalStepContext): {
    readonly triggeredNow: boolean;
    readonly restoredNow: boolean;
  } {
    if (this.outageActive) {
      this.outageRemainingSec = Math.max(0, this.outageRemainingSec - ctx.dtSec);
      if (this.outageRemainingSec <= 0) {
        this.outageActive = false;
        return { triggeredNow: false, restoredNow: true };
      }
      return { triggeredNow: false, restoredNow: false };
    }
    const inTunnelCruise =
      !ctx.doorsOpen &&
      ctx.outdoorBlend < 0.08 &&
      ctx.positionM > 140 &&
      ctx.distanceToStationM > 125 &&
      ctx.distanceToStationM < 360 &&
      ctx.speedKmh >= 22;
    if (!inTunnelCruise || this.rolledSegments.has(ctx.stationIndex) || this.outagesCount >= 1) {
      return { triggeredNow: false, restoredNow: false };
    }
    this.rolledSegments.add(ctx.stationIndex);
    const scale = ctx.powerOutageScale ?? 1.0;
    if (scale > 0 && this.rng() < POWER_OUTAGE_PROBABILITY * scale) {
      this.forceTriggerPowerOutage(POWER_OUTAGE_DURATION_SEC);
      return { triggeredNow: true, restoredNow: false };
    }
    return { triggeredNow: false, restoredNow: false };
  }

  private getOrCreateZoneRecord(zoneId: number): IZoneTrackingRecord {
    const existing = this.zoneRecords.get(zoneId);
    if (existing) return existing;
    const created: IZoneTrackingRecord = { hornSounded: false, maxSpeedKmh: 0, rewarded: false, failed: false };
    this.zoneRecords.set(zoneId, created);
    return created;
  }
}
