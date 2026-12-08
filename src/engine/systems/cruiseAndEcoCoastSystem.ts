import type { DoorState } from '../types/stationTypes';
import type { TrainModelId } from '../types/trainTypes';

export const VSET_MIN_KMH = 15;
export const VSET_MAX_KMH = 80;
export const VSET_STEP_KMH = 5;

export interface ICruiseControlState {
  readonly supported: boolean;
  readonly active: boolean;
  readonly targetKmh: number;
  readonly effectiveTargetKmh: number;
  readonly holdingMode: 'off' | 'traction' | 'coast' | 'regen_brake';
  readonly commandedAxis: number;
}

export interface IEcoCoastAdvisorState {
  readonly coastRecommended: boolean;
  readonly coastingActiveNow: boolean;
  readonly optimalCoastDistanceM: number;
  readonly estimatedSavingPercent: number;
  readonly gradeAssistPermille: number;
  readonly statusLabelPl: string;
  readonly statusLabelEn: string;
}

export interface ICruiseStepQuery {
  readonly trainModelId: TrainModelId;
  readonly speedKmh: number;
  readonly gradeFraction: number;
  readonly sop2CeilingKmh: number;
  readonly doorState: DoorState;
  readonly emergencyBrakeActive: boolean;
  readonly inDeadZone: boolean;
  readonly atoEnabled: boolean;
}

export interface IEcoCoastQuery {
  readonly speedKmh: number;
  readonly distanceToStationM: number;
  readonly gradeFraction: number;
  readonly consistMassTons: number;
  readonly powerNotch: number;
  readonly brakeNotch: number;
  readonly inStopZone: boolean;
  readonly boarded: boolean;
}

export function isCruiseControlSupported(modelId: TrainModelId): boolean {
  return modelId === 'varsovia' || modelId === 'inspiro' || modelId === 'alstom';
}

export function computeCruiseControlAxis(
  targetKmh: number,
  query: ICruiseStepQuery,
): { readonly axis: number; readonly mode: 'off' | 'traction' | 'coast' | 'regen_brake'; readonly effectiveTargetKmh: number } {
  const effectiveTargetKmh = Math.max(VSET_MIN_KMH, Math.min(targetKmh, query.sop2CeilingKmh));
  if (query.inDeadZone) {
    return { axis: 0, mode: 'coast', effectiveTargetKmh };
  }
  const errorKmh = effectiveTargetKmh - query.speedKmh;
  const gradeComp = Math.max(-0.55, Math.min(0.55, query.gradeFraction * 12.5));
  const rawAxis = Math.max(-1, Math.min(1, errorKmh * 0.24 + gradeComp));
  if (Math.abs(errorKmh) <= 0.35 && Math.abs(gradeComp) < 0.08) {
    return { axis: 0, mode: 'coast', effectiveTargetKmh };
  }
  if (rawAxis < -0.04) {
    return { axis: Number(rawAxis.toFixed(3)), mode: 'regen_brake', effectiveTargetKmh };
  }
  if (rawAxis > 0.04) {
    return { axis: Number(rawAxis.toFixed(3)), mode: 'traction', effectiveTargetKmh };
  }
  return { axis: 0, mode: 'coast', effectiveTargetKmh };
}

export function evaluateEcoCoastAdvisor(query: IEcoCoastQuery): IEcoCoastAdvisorState {
  const gradePermille = Math.round(query.gradeFraction * 1000);
  const speedMs = Math.max(0, query.speedKmh / 3.6);
  const massFactor = Math.max(0.85, Math.min(1.25, query.consistMassTons / 156));
  const kineticReachM = ((speedMs * speedMs) / (2 * 0.62)) * massFactor;
  const slopeBonusM = -gradePermille * 3.4;
  const optimalCoastDistanceM = Math.round(Math.max(135, Math.min(390, kineticReachM + slopeBonusM + 95)));
  const distM = query.distanceToStationM;
  const inWindow =
    !query.boarded &&
    !query.inStopZone &&
    query.speedKmh >= 24 &&
    distM > 68 &&
    distM <= optimalCoastDistanceM;
  const coastingActiveNow = inWindow && query.powerNotch === 0 && query.brakeNotch === 0;
  const saving = inWindow ? Math.min(28, Math.max(9, Math.round(14 - gradePermille * 0.35))) : 0;
  return {
    coastRecommended: inWindow,
    coastingActiveNow,
    optimalCoastDistanceM,
    estimatedSavingPercent: saving,
    gradeAssistPermille: gradePermille,
    statusLabelPl: coastingActiveNow ? 'WYBIEG AKTYWNY · EKO+' : inWindow ? 'WYBIEG — ZERUJ NASTAWNIK' : 'TRYB TRAKCJI',
    statusLabelEn: coastingActiveNow ? 'COASTING ACTIVE · ECO+' : inWindow ? 'COAST — ZERO THROTTLE' : 'TRACTION MODE',
  };
}

export class CruiseControlSystem {
  private targetKmh = 0;

  public adjustTarget(deltaKmh: number, modelId: TrainModelId, currentSpeedKmh = 0): ICruiseControlState {
    if (!isCruiseControlSupported(modelId)) {
      this.targetKmh = 0;
      return this.getSnapshot(modelId, currentSpeedKmh, 80);
    }
    if (this.targetKmh === 0 && deltaKmh > 0) {
      const snapped = Math.round(Math.max(VSET_MIN_KMH, currentSpeedKmh) / VSET_STEP_KMH) * VSET_STEP_KMH;
      this.targetKmh = Math.max(VSET_MIN_KMH, Math.min(VSET_MAX_KMH, snapped));
    } else {
      const next = this.targetKmh + deltaKmh;
      this.targetKmh = next < VSET_MIN_KMH ? 0 : Math.min(VSET_MAX_KMH, next);
    }
    return this.getSnapshot(modelId, currentSpeedKmh, 80);
  }

  public setTarget(targetKmh: number, modelId: TrainModelId, currentSpeedKmh = 0): ICruiseControlState {
    if (!isCruiseControlSupported(modelId) || targetKmh < VSET_MIN_KMH) {
      this.targetKmh = 0;
    } else {
      const snapped = Math.round(targetKmh / VSET_STEP_KMH) * VSET_STEP_KMH;
      this.targetKmh = Math.max(VSET_MIN_KMH, Math.min(VSET_MAX_KMH, snapped));
    }
    return this.getSnapshot(modelId, currentSpeedKmh, 80);
  }

  public reset(): void {
    this.targetKmh = 0;
  }

  public step(query: ICruiseStepQuery): ICruiseControlState {
    const supported = isCruiseControlSupported(query.trainModelId);
    if (!supported || query.emergencyBrakeActive || query.doorState === 'open') {
      if (!supported || query.emergencyBrakeActive) this.targetKmh = 0;
      return { supported, active: false, targetKmh: this.targetKmh, effectiveTargetKmh: 0, holdingMode: 'off', commandedAxis: 0 };
    }
    if (this.targetKmh < VSET_MIN_KMH || query.atoEnabled) {
      return { supported, active: false, targetKmh: this.targetKmh, effectiveTargetKmh: this.targetKmh, holdingMode: 'off', commandedAxis: 0 };
    }
    const res = computeCruiseControlAxis(this.targetKmh, query);
    return {
      supported,
      active: true,
      targetKmh: this.targetKmh,
      effectiveTargetKmh: res.effectiveTargetKmh,
      holdingMode: res.mode,
      commandedAxis: res.axis,
    };
  }

  public getSnapshot(modelId: TrainModelId, speedKmh: number, sop2CeilingKmh: number): ICruiseControlState {
    return this.step({
      trainModelId: modelId,
      speedKmh,
      gradeFraction: 0,
      sop2CeilingKmh,
      doorState: 'closed',
      emergencyBrakeActive: false,
      inDeadZone: false,
      atoEnabled: false,
    });
  }
}
