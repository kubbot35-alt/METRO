import type { IStationSpec, TrainModelId } from './types';

export type RescueTowingPhase =
  | 'inactive'
  | 'approaching'
  | 'ready_to_couple'
  | 'coupled_towing'
  | 'completed';

export const RESCUE_CONSIST_LENGTH_M = 118;
export const RESCUE_APPROACH_ZONE_M = 100;
export const RESCUE_FINAL_ZONE_M = 15;
export const RESCUE_APPROACH_LIMIT_KMH = 10;
export const RESCUE_FINAL_LIMIT_KMH = 5;
export const RESCUE_SAFE_IMPACT_KMH = 6;
export const RESCUE_TOWING_LIMIT_KMH = 30;
export const RESCUE_COUPLE_BONUS_PTS = 200;
export const RESCUE_DAMAGE_PENALTY_PTS = -250;
export const RESCUE_COMPLETION_BONUS_PTS = 450;

export interface IRescueTowingState {
  readonly active: boolean;
  readonly phase: RescueTowingPhase;
  readonly disabledModelId: TrainModelId;
  readonly disabledRearPositionM: number;
  readonly disabledHeadPositionM: number;
  readonly distanceToCouplerM: number;
  readonly targetStationIndex: number;
  readonly targetStationName: string;
  readonly targetDistanceM: number;
  readonly distanceToTargetStationM: number;
  readonly activeSpeedLimitKmh: number | null;
  readonly canCoupleNow: boolean;
  readonly coupled: boolean;
  readonly couplerDamaged: boolean;
  readonly damageCount: number;
  readonly massMultiplier: number;
}

export interface IRescueTowingStepResult {
  readonly clampedPositionM: number | null;
  readonly couplerDamagedNow: boolean;
  readonly readyToCoupleNow: boolean;
  readonly completedNow: boolean;
}

export interface IRescueTowingController {
  reset(): void;
  configure(active: boolean, stations: readonly IStationSpec[], startPositionM?: number): void;
  step(playerPositionM: number, speedKmh: number): IRescueTowingStepResult;
  coupleConsist(playerPositionM: number, speedKmh: number): boolean;
  getState(playerPositionM: number): IRescueTowingState;
}

export class RescueTowingSystem implements IRescueTowingController {
  private active = false;
  private phase: RescueTowingPhase = 'inactive';
  private disabledModelId: TrainModelId = 'seria81';
  private disabledRearM = 360;
  private targetStationIdx = 2;
  private targetStationName = 'Imielin';
  private targetDistanceM = 1700;
  private couplerDamaged = false;
  private damageCount = 0;

  public reset(): void {
    if (!this.active) {
      this.phase = 'inactive';
      return;
    }
    this.phase = 'approaching';
    this.couplerDamaged = false;
    this.damageCount = 0;
  }

  public configure(active: boolean, stations: readonly IStationSpec[], startPositionM = 0): void {
    this.active = active;
    this.couplerDamaged = false;
    this.damageCount = 0;
    if (!active || stations.length < 2) {
      this.phase = 'inactive';
      return;
    }
    this.phase = 'approaching';
    const st0 = stations[0];
    const st1 = stations[1] ?? st0;
    const baseStart = Math.max(startPositionM, st0.distanceM);
    const span = Math.max(260, st1.distanceM - baseStart);
    this.disabledRearM = Math.round(baseStart + Math.min(340, span * 0.45));
    const targetIdx = Math.min(stations.length - 1, 2);
    const targetSt = stations[targetIdx] ?? st1;
    this.targetStationIdx = targetIdx;
    this.targetStationName = targetSt.name;
    this.targetDistanceM = targetSt.distanceM;
    this.disabledModelId = 'seria81';
  }

  public step(playerPositionM: number, speedKmh: number): IRescueTowingStepResult {
    if (!this.active || this.phase === 'inactive' || this.phase === 'completed') {
      return { clampedPositionM: null, couplerDamagedNow: false, readyToCoupleNow: false, completedNow: false };
    }
    if (this.phase === 'coupled_towing') {
      return this.stepCoupledTowing(playerPositionM, speedKmh);
    }
    return this.stepApproachAndContact(playerPositionM, speedKmh);
  }

  public coupleConsist(playerPositionM: number, speedKmh: number): boolean {
    if (!this.active || this.phase === 'coupled_towing' || this.phase === 'completed') {
      return false;
    }
    const dist = this.disabledRearM - playerPositionM;
    if ((this.phase !== 'ready_to_couple' && dist > 4.5) || speedKmh > RESCUE_SAFE_IMPACT_KMH) {
      return false;
    }
    this.phase = 'coupled_towing';
    this.couplerDamaged = false;
    this.disabledRearM = playerPositionM + 1.2;
    return true;
  }

  public getState(playerPositionM: number): IRescueTowingState {
    const coupled = this.phase === 'coupled_towing' || this.phase === 'completed';
    const rearM = coupled ? playerPositionM + 1.2 : this.disabledRearM;
    const distToCoupler = coupled ? 0 : Math.max(0, rearM - playerPositionM);
    const leadFrontM = coupled ? rearM + RESCUE_CONSIST_LENGTH_M : playerPositionM;
    const distToTarget = Math.max(0, this.targetDistanceM - leadFrontM);
    return {
      active: this.active,
      phase: this.phase,
      disabledModelId: this.disabledModelId,
      disabledRearPositionM: rearM,
      disabledHeadPositionM: rearM + RESCUE_CONSIST_LENGTH_M,
      distanceToCouplerM: Number(distToCoupler.toFixed(1)),
      targetStationIndex: this.targetStationIdx,
      targetStationName: this.targetStationName,
      targetDistanceM: this.targetDistanceM,
      distanceToTargetStationM: Math.round(distToTarget),
      activeSpeedLimitKmh: this.resolveSpeedLimit(distToCoupler),
      canCoupleNow: this.active && !coupled && (this.phase === 'ready_to_couple' || (distToCoupler <= 4.5 && distToCoupler >= 0)),
      coupled,
      couplerDamaged: this.couplerDamaged,
      damageCount: this.damageCount,
      massMultiplier: coupled ? 2.0 : 1.0,
    };
  }

  private resolveSpeedLimit(distToCouplerM: number): number | null {
    if (!this.active || this.phase === 'inactive') return null;
    if (this.phase === 'coupled_towing' || this.phase === 'completed') return RESCUE_TOWING_LIMIT_KMH;
    if (distToCouplerM <= RESCUE_FINAL_ZONE_M) return RESCUE_FINAL_LIMIT_KMH;
    if (distToCouplerM <= RESCUE_APPROACH_ZONE_M) return RESCUE_APPROACH_LIMIT_KMH;
    return null;
  }

  private stepApproachAndContact(playerPositionM: number, speedKmh: number): IRescueTowingStepResult {
    const contactM = this.disabledRearM - 1.2;
    const dist = contactM - playerPositionM;
    if (dist <= 0) {
      if (speedKmh > RESCUE_SAFE_IMPACT_KMH) {
        this.couplerDamaged = true;
        this.damageCount += 1;
        this.phase = 'ready_to_couple';
        return { clampedPositionM: contactM, couplerDamagedNow: true, readyToCoupleNow: false, completedNow: false };
      }
      const becameReady = this.phase !== 'ready_to_couple';
      this.phase = 'ready_to_couple';
      return { clampedPositionM: contactM, couplerDamagedNow: false, readyToCoupleNow: becameReady, completedNow: false };
    }
    if (dist <= 2.4 && speedKmh <= 1.2 && this.phase === 'approaching') {
      this.phase = 'ready_to_couple';
      return { clampedPositionM: null, couplerDamagedNow: false, readyToCoupleNow: true, completedNow: false };
    }
    return { clampedPositionM: null, couplerDamagedNow: false, readyToCoupleNow: false, completedNow: false };
  }

  private stepCoupledTowing(playerPositionM: number, speedKmh: number): IRescueTowingStepResult {
    this.disabledRearM = playerPositionM + 1.2;
    const pushedHeadM = this.disabledRearM + RESCUE_CONSIST_LENGTH_M;
    const distToTarget = this.targetDistanceM - pushedHeadM;
    if ((Math.abs(distToTarget) <= 22 && speedKmh <= 0.6) || distToTarget <= -12) {
      this.phase = 'completed';
      return { clampedPositionM: null, couplerDamagedNow: false, readyToCoupleNow: false, completedNow: true };
    }
    return { clampedPositionM: null, couplerDamagedNow: false, readyToCoupleNow: false, completedNow: false };
  }
}
