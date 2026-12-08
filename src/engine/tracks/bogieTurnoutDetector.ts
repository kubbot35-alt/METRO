import type { ITurnoutSwitchState } from './turnoutSwitchSystem';

export type BogiePulseKind = 'front' | 'rear';

export interface IBogieTurnoutStepResult {
  readonly pulse: BogiePulseKind | null;
  readonly impulseY: number;
  readonly impulseRollRad: number;
}

export interface IBogieTurnoutDetector {
  reset(): void;
  step(
    prevPosM: number,
    nextPosM: number,
    speedKmh: number,
    switches: readonly ITurnoutSwitchState[],
    dtSec: number,
  ): IBogieTurnoutStepResult;
  getImpulse(): { readonly impulseY: number; readonly impulseRollRad: number };
}

const FRONT_BOGIE_OFFSET_M = -2.5;
const REAR_BOGIE_OFFSET_M = -13.5;
const SPRING_K = 145;
const SPRING_DAMPING = 14.5;

export class BogieTurnoutDetector implements IBogieTurnoutDetector {
  private dispY = 0;
  private velY = 0;
  private dispRoll = 0;
  private velRoll = 0;
  private cooldownSec = 0;

  public reset(): void {
    this.dispY = 0;
    this.velY = 0;
    this.dispRoll = 0;
    this.velRoll = 0;
    this.cooldownSec = 0;
  }

  public getImpulse(): { readonly impulseY: number; readonly impulseRollRad: number } {
    return {
      impulseY: Number(this.dispY.toFixed(5)),
      impulseRollRad: Number(this.dispRoll.toFixed(5)),
    };
  }

  public step(
    prevPosM: number,
    nextPosM: number,
    speedKmh: number,
    switches: readonly ITurnoutSwitchState[],
    dtSec: number,
  ): IBogieTurnoutStepResult {
    const dt = Math.max(0, Math.min(dtSec, 0.05));
    this.cooldownSec = Math.max(0, this.cooldownSec - dt);
    let pulse: BogiePulseKind | null = null;
    if (nextPosM > prevPosM && speedKmh >= 4) {
      pulse = this.detectCrossing(prevPosM, nextPosM, speedKmh, switches);
    }
    this.integrateSpring(dt);
    return {
      pulse,
      impulseY: Number(this.dispY.toFixed(5)),
      impulseRollRad: Number(this.dispRoll.toFixed(5)),
    };
  }

  private detectCrossing(
    prevPosM: number,
    nextPosM: number,
    speedKmh: number,
    switches: readonly ITurnoutSwitchState[],
  ): BogiePulseKind | null {
    const speedFactor = Math.min(1.25, Math.max(0.25, speedKmh / 42));
    for (let i = 0; i < switches.length; i += 1) {
      const sw = switches[i];
      const bladeFactor = sw.bladeProgress > 0.35 ? 1.0 : 0.72;
      const sideSign = sw.branchSide === 'left' ? -1 : 1;
      const hitFront =
        this.crossedPoint(prevPosM + FRONT_BOGIE_OFFSET_M, nextPosM + FRONT_BOGIE_OFFSET_M, sw.frogM) ||
        this.crossedPoint(prevPosM + FRONT_BOGIE_OFFSET_M, nextPosM + FRONT_BOGIE_OFFSET_M, sw.startM + 4);
      if (hitFront) {
        this.applyJolt(speedFactor * bladeFactor, sideSign, 1.0);
        if (this.cooldownSec <= 0) {
          this.cooldownSec = 0.08;
          return 'front';
        }
      }
      const hitRear =
        this.crossedPoint(prevPosM + REAR_BOGIE_OFFSET_M, nextPosM + REAR_BOGIE_OFFSET_M, sw.frogM) ||
        this.crossedPoint(prevPosM + REAR_BOGIE_OFFSET_M, nextPosM + REAR_BOGIE_OFFSET_M, sw.startM + 4);
      if (hitRear) {
        this.applyJolt(speedFactor * bladeFactor * 0.78, -sideSign, 0.75);
        if (this.cooldownSec <= 0) {
          this.cooldownSec = 0.08;
          return 'rear';
        }
      }
    }
    return null;
  }

  private crossedPoint(prevM: number, nextM: number, pointM: number): boolean {
    return prevM <= pointM && nextM > pointM;
  }

  private applyJolt(intensity: number, sideSign: number, pitchWeight: number): void {
    this.velY -= 0.16 * intensity * pitchWeight;
    this.velRoll += sideSign * 0.095 * intensity;
  }

  private integrateSpring(dt: number): void {
    if (dt <= 0) return;
    const accY = -SPRING_K * this.dispY - SPRING_DAMPING * this.velY;
    this.velY += accY * dt;
    this.dispY = Math.max(-0.045, Math.min(0.045, this.dispY + this.velY * dt));
    const accR = -SPRING_K * this.dispRoll - SPRING_DAMPING * this.velRoll;
    this.velRoll += accR * dt;
    this.dispRoll = Math.max(-0.032, Math.min(0.032, this.dispRoll + this.velRoll * dt));
  }
}
