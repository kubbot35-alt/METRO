import {
  DEPOT_HALL_EXIT_GATE_M,
  DEPOT_WASH_END_M,
  DEPOT_WASH_START_M,
} from '../tracks/depotHallTrackMath';

export const DEPOT_WASH_OPTIMAL_MIN_KMH = 1.5;
export const DEPOT_WASH_OPTIMAL_MAX_KMH = 5.5;
export const DEPOT_WASH_ABORT_SPEED_KMH = 8.0;
export const DEPOT_LATHE_ZONE_START_M = -104;
export const DEPOT_LATHE_ZONE_END_M = -84;
export const DEPOT_LATHE_TARGET_POS_M = -94;
export const DEPOT_LATHE_TARGET_M = DEPOT_LATHE_TARGET_POS_M;
export const DEPOT_LATHE_ALIGNMENT_TOLERANCE_M = 2.2;
export const DEPOT_LATHE_CYCLE_DURATION_SEC = 4.5;
export const DEPOT_LATHE_REPROFILE_BONUS_PTS = 180;

export type WashCyclePhase = 'idle' | 'washing' | 'completed' | 'aborted_overspeed';
export type WashSpeedIndicator = 'green_ok' | 'amber_slow' | 'red_abort';

export interface IDepotLatheAndWashState {
  readonly hallGateOpen: boolean;
  readonly hallGateProgress01: number;
  readonly washGateOpen: boolean;
  readonly washGateProgress01: number;
  readonly warningBeaconActive: boolean;
  readonly gateMotorActive: boolean;
  readonly washCyclePhase: WashCyclePhase;
  readonly washSpeedIndicator: WashSpeedIndicator;
  readonly brushContact01: number;
  readonly brushSpinRad: number;
  readonly windshieldFoamMist01: number;
  readonly inLatheZone: boolean;
  readonly inLatheAlignmentZone: boolean;
  readonly latheOffsetM: number;
  readonly latheActive: boolean;
  readonly latheProgress01: number;
  readonly latheSparksActive: boolean;
  readonly latheCompletedCount: number;
  readonly wheelConditionPct: number;
  readonly wheelFlatSeverity01: number;
  readonly wheelFlatThumpHz: number;
}

export interface IDepotLatheAndWashStepInput {
  readonly positionM: number;
  readonly speedKmh: number;
  readonly hornActive: boolean;
  readonly wipersOn: boolean;
  readonly wheelSlideActive: boolean;
  readonly wheelSlideIntensity: number;
  readonly hasSurfaceStart: boolean;
  readonly depotEnabled: boolean;
  readonly dtSec: number;
}

export interface IDepotLatheAndWashStepResult {
  readonly gateMotorTriggeredNow: boolean;
  readonly washAbortedOverspeedNow: boolean;
  readonly washCompletedNow: boolean;
  readonly latheCompletedNow: boolean;
  readonly wheelFlatThumpPulseNow: boolean;
  readonly dirtReductionDeltaPct: number;
}

export interface IDepotLatheAndWashController {
  reset(initialWheelConditionPct?: number, startHallGateOpen?: boolean): void;
  setWheelConditionPct(pct: number): void;
  requestOpenGatesViaRadio(): boolean;
  startWheelReprofiling(speedKmh: number, positionM: number): {
    readonly started: boolean;
    readonly messagePl: string;
    readonly messageEn: string;
  };
  step(input: IDepotLatheAndWashStepInput): IDepotLatheAndWashStepResult;
  getState(): IDepotLatheAndWashState;
}

function clamp01(val: number): number {
  return Math.max(0, Math.min(1, val));
}

export class DepotLatheAndWashSystem implements IDepotLatheAndWashController {
  private hallGateOpen = false;
  private hallGateProgress01 = 0;
  private washGateOpen = false;
  private washGateProgress01 = 0;
  private washCyclePhase: WashCyclePhase = 'idle';
  private washSpeedIndicator: WashSpeedIndicator = 'green_ok';
  private brushContact01 = 0;
  private brushSpinRad = 0;
  private windshieldFoamMist01 = 0;
  private inLatheZone = false;
  private inLatheAlignmentZone = false;
  private latheOffsetM = 0;
  private latheActive = false;
  private latheProgress01 = 0;
  private latheCompletedCount = 0;
  private wheelConditionPct = 96;
  private thumpAccumulator = 0;

  public reset(initialWheelConditionPct = 96, startHallGateOpen = false): void {
    this.hallGateOpen = startHallGateOpen;
    this.hallGateProgress01 = startHallGateOpen ? 1 : 0;
    this.washGateOpen = startHallGateOpen;
    this.washGateProgress01 = startHallGateOpen ? 1 : 0;
    this.washCyclePhase = 'idle';
    this.washSpeedIndicator = 'green_ok';
    this.brushContact01 = 0;
    this.brushSpinRad = 0;
    this.windshieldFoamMist01 = 0;
    this.inLatheZone = false;
    this.inLatheAlignmentZone = false;
    this.latheOffsetM = 0;
    this.latheActive = false;
    this.latheProgress01 = 0;
    this.wheelConditionPct = Math.max(25, Math.min(100, initialWheelConditionPct));
    this.thumpAccumulator = 0;
  }

  public setWheelConditionPct(pct: number): void {
    this.wheelConditionPct = Math.max(20, Math.min(100, Math.round(pct * 10) / 10));
  }

  public requestOpenGatesViaRadio(): boolean {
    const changed = !this.hallGateOpen || !this.washGateOpen;
    this.hallGateOpen = true;
    this.washGateOpen = true;
    return changed;
  }

  public startWheelReprofiling(speedKmh: number, positionM: number) {
    if (this.latheActive) {
      return { started: false, messagePl: 'Tokarka podtorowa już pracuje!', messageEn: 'Underfloor wheel lathe is already running!' };
    }
    if (speedKmh > 0.35) {
      return { started: false, messagePl: 'Zatrzymaj skład (0 km/h) na stanowisku tokarki podtorowej!', messageEn: 'Stop train (0 km/h) on the underfloor wheel lathe pit!' };
    }
    const offset = Math.abs(positionM - DEPOT_LATHE_TARGET_POS_M);
    if (offset > DEPOT_LATHE_ALIGNMENT_TOLERANCE_M + 4.5) {
      return {
        started: false,
        messagePl: `Ustaw wózek na znaczniku tokarki podtorowej (${DEPOT_LATHE_TARGET_POS_M} m, błąd ${offset.toFixed(1)} m)!`,
        messageEn: `Align bogie with the underfloor wheel lathe marker (${DEPOT_LATHE_TARGET_POS_M} m, offset ${offset.toFixed(1)} m)!`,
      };
    }
    this.latheActive = true;
    this.latheProgress01 = 0;
    return {
      started: true,
      messagePl: 'Tokarka podtorowa uruchomiona — trwa przetaczanie obręczy kół i usuwanie płaskich miejsc...',
      messageEn: 'Underfloor wheel lathe started — reprofiling wheel rims and removing wheel flats...',
    };
  }

  public step(input: IDepotLatheAndWashStepInput): IDepotLatheAndWashStepResult {
    const dt = Math.max(0, Math.min(input.dtSec, 0.05));
    const gateTriggered = this.updateGates(input, dt);
    const washRes = this.updateWashCycle(input, dt);
    const latheDone = this.updateLatheCycle(input, dt);
    const thumpNow = this.updateWheelFlats(input, dt);
    return {
      gateMotorTriggeredNow: gateTriggered,
      washAbortedOverspeedNow: washRes.abortedNow,
      washCompletedNow: washRes.completedNow,
      latheCompletedNow: latheDone,
      wheelFlatThumpPulseNow: thumpNow,
      dirtReductionDeltaPct: washRes.dirtDeltaPct,
    };
  }

  private updateGates(input: IDepotLatheAndWashStepInput, dt: number): boolean {
    let triggeredNow = false;
    if (input.depotEnabled && input.hasSurfaceStart) {
      const departingHall = input.speedKmh > 0.25 && input.positionM < DEPOT_HALL_EXIT_GATE_M + 10;
      const approachingHallGate = input.positionM > DEPOT_HALL_EXIT_GATE_M - 58;
      if (!this.hallGateOpen && (input.hornActive || departingHall || approachingHallGate)) {
        this.hallGateOpen = true;
        triggeredNow = true;
      }
      const approachingWashGate = input.positionM > DEPOT_WASH_START_M - 48;
      const departingTowardWash = input.speedKmh > 0.25 && input.positionM > DEPOT_HALL_EXIT_GATE_M - 42 && input.positionM < DEPOT_WASH_START_M + 10;
      if (!this.washGateOpen && (input.hornActive || approachingWashGate || departingTowardWash)) {
        this.washGateOpen = true;
        triggeredNow = true;
      }
    }
    if (input.positionM > DEPOT_HALL_EXIT_GATE_M - 16 && !this.hallGateOpen) this.hallGateOpen = true;
    if (input.positionM > DEPOT_WASH_START_M - 14 && !this.washGateOpen) this.washGateOpen = true;
    const rate = dt * 0.65;
    this.hallGateProgress01 = clamp01(this.hallGateProgress01 + (this.hallGateOpen ? rate : -rate));
    this.washGateProgress01 = clamp01(this.washGateProgress01 + (this.washGateOpen ? rate : -rate));
    return triggeredNow;
  }

  private updateWashCycle(input: IDepotLatheAndWashStepInput, dt: number) {
    const inWash = input.depotEnabled && input.hasSurfaceStart && input.positionM >= DEPOT_WASH_START_M && input.positionM <= DEPOT_WASH_END_M;
    let abortedNow = false;
    let completedNow = false;
    let dirtDeltaPct = 0;
    if (inWash) {
      if (input.speedKmh > DEPOT_WASH_ABORT_SPEED_KMH) {
        if (this.washCyclePhase !== 'aborted_overspeed') {
          this.washCyclePhase = 'aborted_overspeed';
          abortedNow = true;
        }
        this.washSpeedIndicator = 'red_abort';
        this.brushContact01 = clamp01(this.brushContact01 - dt * 2.5);
      } else if (this.washCyclePhase !== 'aborted_overspeed') {
        this.washCyclePhase = 'washing';
        const optimal = input.speedKmh >= DEPOT_WASH_OPTIMAL_MIN_KMH && input.speedKmh <= DEPOT_WASH_OPTIMAL_MAX_KMH;
        this.washSpeedIndicator = optimal ? 'green_ok' : 'amber_slow';
        this.brushContact01 = clamp01(this.brushContact01 + dt * 1.8);
        this.brushSpinRad = (this.brushSpinRad + dt * (optimal ? 9.5 : 4.5)) % (Math.PI * 2);
        if (input.speedKmh > 0.4) {
          dirtDeltaPct = (optimal ? 34 : 16) * dt;
          if (!input.wipersOn) this.windshieldFoamMist01 = clamp01(this.windshieldFoamMist01 + dt * 0.38);
        }
      }
    } else {
      if (this.washCyclePhase === 'washing' && input.positionM > DEPOT_WASH_END_M) {
        this.washCyclePhase = 'completed';
        completedNow = true;
      }
      this.brushContact01 = clamp01(this.brushContact01 - dt * 1.6);
    }
    if (input.wipersOn || !inWash) {
      this.windshieldFoamMist01 = clamp01(this.windshieldFoamMist01 - dt * (input.wipersOn ? 0.85 : 0.22));
    }
    return { abortedNow, completedNow, dirtDeltaPct };
  }

  private updateLatheCycle(input: IDepotLatheAndWashStepInput, dt: number): boolean {
    this.inLatheZone = input.depotEnabled && input.hasSurfaceStart && input.positionM >= DEPOT_LATHE_ZONE_START_M && input.positionM <= DEPOT_LATHE_ZONE_END_M;
    this.latheOffsetM = Number((input.positionM - DEPOT_LATHE_TARGET_POS_M).toFixed(2));
    this.inLatheAlignmentZone = this.inLatheZone && Math.abs(this.latheOffsetM) <= DEPOT_LATHE_ALIGNMENT_TOLERANCE_M;
    if (!this.latheActive) return false;
    if (input.speedKmh > 0.6) {
      this.latheActive = false;
      this.latheProgress01 = 0;
      return false;
    }
    this.latheProgress01 = clamp01(this.latheProgress01 + dt / DEPOT_LATHE_CYCLE_DURATION_SEC);
    this.wheelConditionPct = Math.min(100, Number((this.wheelConditionPct + dt * 12).toFixed(1)));
    if (this.latheProgress01 >= 1) {
      this.latheActive = false;
      this.wheelConditionPct = 100;
      this.latheCompletedCount += 1;
      return true;
    }
    return false;
  }

  private updateWheelFlats(input: IDepotLatheAndWashStepInput, dt: number): boolean {
    if (input.wheelSlideActive && input.speedKmh > 6) {
      const wear = dt * (1.4 + input.wheelSlideIntensity * 2.8);
      this.wheelConditionPct = Math.max(25, Number((this.wheelConditionPct - wear).toFixed(2)));
    }
    const sev = clamp01((100 - this.wheelConditionPct) / 100);
    if (sev < 0.08 || input.speedKmh < 3) return false;
    const freqHz = Math.min(14, Math.max(1.2, input.speedKmh * 0.16));
    this.thumpAccumulator += dt * freqHz;
    if (this.thumpAccumulator >= 1) {
      this.thumpAccumulator -= 1;
      return true;
    }
    return false;
  }

  public getState(): IDepotLatheAndWashState {
    const sev = Number(clamp01((100 - this.wheelConditionPct) / 100).toFixed(3));
    const gateMoving =
      (this.hallGateProgress01 > 0.01 && this.hallGateProgress01 < 0.99) ||
      (this.washGateProgress01 > 0.01 && this.washGateProgress01 < 0.99);
    return {
      hallGateOpen: this.hallGateOpen,
      hallGateProgress01: Number(this.hallGateProgress01.toFixed(3)),
      washGateOpen: this.washGateOpen,
      washGateProgress01: Number(this.washGateProgress01.toFixed(3)),
      warningBeaconActive: gateMoving || this.washCyclePhase === 'washing' || this.latheActive,
      gateMotorActive: gateMoving,
      washCyclePhase: this.washCyclePhase,
      washSpeedIndicator: this.washSpeedIndicator,
      brushContact01: Number(this.brushContact01.toFixed(3)),
      brushSpinRad: Number(this.brushSpinRad.toFixed(3)),
      windshieldFoamMist01: Number(this.windshieldFoamMist01.toFixed(3)),
      inLatheZone: this.inLatheZone,
      inLatheAlignmentZone: this.inLatheAlignmentZone,
      latheOffsetM: this.latheOffsetM,
      latheActive: this.latheActive,
      latheProgress01: Number(this.latheProgress01.toFixed(3)),
      latheSparksActive: this.latheActive && this.latheProgress01 > 0.05 && this.latheProgress01 < 0.96,
      latheCompletedCount: this.latheCompletedCount,
      wheelConditionPct: this.wheelConditionPct,
      wheelFlatSeverity01: sev,
      wheelFlatThumpHz: sev >= 0.08 ? 4.5 : 0,
    };
  }
}
