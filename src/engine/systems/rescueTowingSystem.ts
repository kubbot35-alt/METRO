import type { IStationSpec } from '../types/stationTypes';
import type { TrainModelId } from '../types/trainTypes';

export type RescueTowingPhase =
  | 'inactive'
  | 'approaching'
  | 'ready_to_couple'
  | 'coupled_towing'
  | 'completed';

export type RescueScenarioVariant = 'tunnel_m1' | 'vistula_m2';

export const RESCUE_CONSIST_LENGTH_M = 118;
export const RESCUE_APPROACH_ZONE_M = 100;
export const RESCUE_FINAL_ZONE_M = 15;
export const RESCUE_APPROACH_LIMIT_KMH = 10;
export const RESCUE_FINAL_LIMIT_KMH = 5;
export const RESCUE_SWEET_SPOT_MIN_KMH = 1;
export const RESCUE_SWEET_SPOT_MAX_KMH = 3;
export const RESCUE_SAFE_IMPACT_KMH = 5;
export const RESCUE_TOWING_LIMIT_KMH = 30;
export const RESCUE_COUPLE_BONUS_PTS = 200;
export const RESCUE_DAMAGE_PENALTY_PTS = -250;
export const RESCUE_COMPLETION_BONUS_PTS = 450;

export interface IRescueTowingState {
  readonly active: boolean;
  readonly variant: RescueScenarioVariant;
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
  readonly totalConsistCars: number;
  readonly couplerCameraActive: boolean;
  readonly pneumaticHoseConnected: boolean;
  readonly tcmsCouplingConfirmed: boolean;
  readonly sweetSpotMinKmh: number;
  readonly sweetSpotMaxKmh: number;
  readonly safeImpactMaxKmh: number;
}

export interface IRescueTowingStepResult {
  readonly clampedPositionM: number | null;
  readonly couplerDamagedNow: boolean;
  readonly readyToCoupleNow: boolean;
  readonly completedNow: boolean;
}

export interface IRescueTowingController {
  reset(): void;
  configure(
    active: boolean,
    stations: readonly IStationSpec[],
    startPositionM?: number,
    variant?: RescueScenarioVariant,
  ): void;
  step(playerPositionM: number, speedKmh: number): IRescueTowingStepResult;
  coupleConsist(playerPositionM: number, speedKmh: number): boolean;
  toggleCouplerCamera(): boolean;
  setCouplerCamera(active: boolean): void;
  getState(playerPositionM: number): IRescueTowingState;
}

export class RescueTowingSystem implements IRescueTowingController {
  private active = false;
  private variant: RescueScenarioVariant = 'tunnel_m1';
  private phase: RescueTowingPhase = 'inactive';
  private disabledModelId: TrainModelId = 'seria81';
  private disabledRearM = 360;
  private targetStationIdx = 2;
  private targetStationName = 'Imielin';
  private targetDistanceM = 1700;
  private couplerDamaged = false;
  private damageCount = 0;
  private couplerCameraActive = false;
  private pneumaticHoseConnected = false;
  private tcmsCouplingConfirmed = false;

  public reset(): void {
    this.couplerCameraActive = false;
    this.pneumaticHoseConnected = false;
    this.tcmsCouplingConfirmed = false;
    if (!this.active) {
      this.phase = 'inactive';
      return;
    }
    this.phase = 'approaching';
    this.couplerDamaged = false;
    this.damageCount = 0;
  }

  public configure(
    active: boolean,
    stations: readonly IStationSpec[],
    startPositionM = 0,
    variant: RescueScenarioVariant = 'tunnel_m1',
  ): void {
    this.active = active;
    this.variant = variant;
    this.couplerDamaged = false;
    this.damageCount = 0;
    this.couplerCameraActive = false;
    this.pneumaticHoseConnected = false;
    this.tcmsCouplingConfirmed = false;

    if (!active || stations.length < 2) {
      this.phase = 'inactive';
      return;
    }

    this.phase = 'approaching';

    if (variant === 'vistula_m2') {
      const stadionIdx = stations.findIndex((st) => st.name.includes('Stadion Narodowy'));
      const cnkIdx = stations.findIndex((st) => st.name.includes('Centrum Nauki Kopernik'));
      const baseIdx = stadionIdx >= 0 ? stadionIdx : 0;
      const nextIdx = cnkIdx >= 0 ? cnkIdx : Math.min(stations.length - 1, baseIdx + 1);
      const stA = stations[baseIdx] ?? stations[0];
      const stB = stations[nextIdx] ?? stations[1] ?? stA;
      const underRiverM = Math.round(stA.distanceM + (stB.distanceM - stA.distanceM) * 0.52);
      this.disabledRearM = Math.max(startPositionM + 180, underRiverM);
      const targetIdx = Math.min(stations.length - 1, Math.max(nextIdx + 1, baseIdx + 2));
      const targetSt = stations[targetIdx] ?? stB;
      this.targetStationIdx = targetIdx;
      this.targetStationName = targetSt.name;
      this.targetDistanceM = targetSt.distanceM;
      this.disabledModelId = 'inspiro';
      return;
    }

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

  public toggleCouplerCamera(): boolean {
    if (!this.active) {
      this.couplerCameraActive = false;
      return false;
    }
    this.couplerCameraActive = !this.couplerCameraActive;
    return this.couplerCameraActive;
  }

  public setCouplerCamera(active: boolean): void {
    this.couplerCameraActive = this.active && active;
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
    this.pneumaticHoseConnected = true;
    this.tcmsCouplingConfirmed = true;
    return true;
  }

  public getState(playerPositionM: number): IRescueTowingState {
    const coupled = this.phase === 'coupled_towing' || this.phase === 'completed';
    const rearM = coupled ? playerPositionM + 1.2 : this.disabledRearM;
    const distToCoupler = coupled ? 0 : Math.max(0, rearM - 1.2 - playerPositionM);
    const leadFrontM = coupled ? rearM + RESCUE_CONSIST_LENGTH_M : playerPositionM;
    const distToTarget = Math.max(0, this.targetDistanceM - leadFrontM);
    return {
      active: this.active,
      variant: this.variant,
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
      canCoupleNow:
        this.active &&
        !coupled &&
        (this.phase === 'ready_to_couple' || (distToCoupler <= 3.3 && distToCoupler >= 0)),
      coupled,
      couplerDamaged: this.couplerDamaged,
      damageCount: this.damageCount,
      massMultiplier: coupled ? 2.0 : 1.0,
      totalConsistCars: coupled ? 12 : 6,
      couplerCameraActive: this.couplerCameraActive,
      pneumaticHoseConnected: this.pneumaticHoseConnected,
      tcmsCouplingConfirmed: this.tcmsCouplingConfirmed,
      sweetSpotMinKmh: RESCUE_SWEET_SPOT_MIN_KMH,
      sweetSpotMaxKmh: RESCUE_SWEET_SPOT_MAX_KMH,
      safeImpactMaxKmh: RESCUE_SAFE_IMPACT_KMH,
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
    if (dist <= 2.4 && speedKmh <= RESCUE_SWEET_SPOT_MAX_KMH && this.phase === 'approaching') {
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
      this.couplerCameraActive = false;
      return { clampedPositionM: null, couplerDamagedNow: false, readyToCoupleNow: false, completedNow: true };
    }
    return { clampedPositionM: null, couplerDamagedNow: false, readyToCoupleNow: false, completedNow: false };
  }
}
