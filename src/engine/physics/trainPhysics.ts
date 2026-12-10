import type {
  IControlInput,
  ITrainKinematics,
  ITrainPhysicsConfig,
  ITrainPhysicsModel,
} from '../types/physicsTypes';
import { clampNumber } from '../types/units';

export const DEFAULT_METRO_PHYSICS_CONFIG: ITrainPhysicsConfig = {
  massKg: 185000,
  maxTractionForceN: 245000,
  maxServiceBrakeForceN: 290000,
  emergencyBrakeForceN: 460000,
  rollingResistanceCoeff: 0.0022,
  aeroDragCoeff: 18.5,
  maxSpeedKmh: 95,
  throttleRatePerSec: 0.95,
  brakeRampPerSec: 1.8,
};

const GRAVITY_MS2 = 9.81;
const MS_TO_KMH = 3.6;

function rampTowards(current: number, target: number, maxDelta: number): number {
  return current < target ? Math.min(target, current + maxDelta) : Math.max(target, current - maxDelta);
}

export class MetroTrainPhysics implements ITrainPhysicsModel {
  private config: ITrainPhysicsConfig;

  public constructor(config: ITrainPhysicsConfig = DEFAULT_METRO_PHYSICS_CONFIG) {
    this.config = config;
  }

  public setConfig(config: ITrainPhysicsConfig): void {
    this.config = config;
  }

  public step(
    current: ITrainKinematics,
    input: IControlInput,
    doorsOpen: boolean,
    dtSec: number,
    gradeFraction = 0,
    tractionMultiplier = 1,
    brakeGripMultiplier = 1,
    massMultiplier = 1,
  ): ITrainKinematics {
    const dt = clampNumber(dtSec, 0.001, 0.05);
    const emergencyBrake = this.resolveEmergencyBrake(current, input);
    const serviceBrake = this.resolveServiceBrake(current.serviceBrake, input, dt);
    const throttle = this.resolveThrottle(current.throttle, input, doorsOpen, emergencyBrake, serviceBrake, dt);
    const netAccel = this.computeAcceleration(
      current.speedMs,
      throttle,
      serviceBrake,
      emergencyBrake,
      doorsOpen,
      gradeFraction,
      tractionMultiplier,
      brakeGripMultiplier,
      massMultiplier,
    );
    return this.integrateMotion(current, throttle, serviceBrake, emergencyBrake, netAccel, dt);
  }

  private resolveEmergencyBrake(current: ITrainKinematics, input: IControlInput): boolean {
    if (input.forceEmergencyBrake) return true;
    if (input.emergencyBrakePressed) return !current.emergencyBrake;
    const releasingWithPower =
      input.throttleUp ||
      (input.manualLeverAxis !== undefined && input.manualLeverAxis !== null && input.manualLeverAxis > 0.1);
    if (current.emergencyBrake && current.speedMs <= 0.05 && releasingWithPower) {
      return false;
    }
    return current.emergencyBrake;
  }

  private resolveServiceBrake(currentBrake: number, input: IControlInput, dt: number): number {
    const manualAxis = input.manualLeverAxis;
    let target = input.serviceBrake ? 1 : 0;
    if (manualAxis !== undefined && manualAxis !== null) {
      target = manualAxis < -0.05 ? clampNumber(-manualAxis, 0, 1) : 0;
    }
    // Quadratic response for brake lever for fine docking precision
    const effectiveTarget = target * target;
    const rate = effectiveTarget > currentBrake ? this.config.brakeRampPerSec : this.config.brakeRampPerSec * 1.8;
    return rampTowards(currentBrake, effectiveTarget, rate * dt);
  }

  private resolveThrottle(
    currentThrottle: number,
    input: IControlInput,
    doorsOpen: boolean,
    emergencyBrake: boolean,
    serviceBrake: number,
    dt: number,
  ): number {
    if (doorsOpen || emergencyBrake || serviceBrake > 0.1) {
      return Math.max(0, currentThrottle - this.config.throttleRatePerSec * 3.0 * dt);
    }
    const manualAxis = input.manualLeverAxis;
    if (manualAxis !== undefined && manualAxis !== null) {
      const target = manualAxis > 0.05 ? clampNumber(manualAxis, 0, 1) : 0;
      // Quadratic curve for smooth initial power application
      const effectiveTarget = target * target;
      return rampTowards(currentThrottle, effectiveTarget, this.config.throttleRatePerSec * 2.2 * dt);
    }
    let next = currentThrottle;
    if (input.throttleUp) next += this.config.throttleRatePerSec * dt;
    if (input.throttleDown) next -= this.config.throttleRatePerSec * dt;
    return clampNumber(next, 0, 1);
  }

  private computeAcceleration(
    speedMs: number,
    throttle: number,
    serviceBrake: number,
    emergencyBrake: boolean,
    doorsOpen: boolean,
    gradeFraction: number,
    tractionMultiplier: number,
    brakeGripMultiplier: number,
    massMultiplier: number,
  ): number {
    const effectiveMassKg = this.config.massKg * clampNumber(massMultiplier, 0.75, 2.6);
    const speedRatio = clampNumber(speedMs / (this.config.maxSpeedKmh / MS_TO_KMH), 0, 1);
    // Smooth low-speed traction curve for silky starting from 0 km/h
    const lowSpeedCurve = speedMs < 2.0 ? 0.65 + 0.35 * (speedMs / 2.0) : 1.0;
    const tractionCurve = (1 - 0.35 * speedRatio) * lowSpeedCurve;
    const tractionN =
      throttle * throttle * this.config.maxTractionForceN * tractionCurve * clampNumber(tractionMultiplier, 0, 1.5);
    const brakeScale = clampNumber(brakeGripMultiplier, 0.45, 1.2);
    const brakeN = emergencyBrake
      ? this.config.emergencyBrakeForceN * brakeScale
      : serviceBrake * this.config.maxServiceBrakeForceN * brakeScale;
    const resistanceN = this.computePassiveResistance(speedMs, effectiveMassKg);
    const holdingStopped = speedMs <= 0.02 && (doorsOpen || emergencyBrake || serviceBrake > 0.05);
    const sinAlpha = Math.sin(Math.atan(gradeFraction));
    const gravityN = holdingStopped ? 0 : -effectiveMassKg * GRAVITY_MS2 * sinAlpha;
    return (tractionN + gravityN - brakeN - resistanceN) / effectiveMassKg;
  }

  private computePassiveResistance(speedMs: number, effectiveMassKg: number): number {
    if (speedMs <= 0.001) return 0;
    const rollingN = effectiveMassKg * GRAVITY_MS2 * this.config.rollingResistanceCoeff;
    return rollingN + this.config.aeroDragCoeff * speedMs * speedMs;
  }

  private integrateMotion(
    current: ITrainKinematics,
    throttle: number,
    serviceBrake: number,
    emergencyBrake: boolean,
    netAccel: number,
    dt: number,
  ): ITrainKinematics {
    const maxSpeedMs = this.config.maxSpeedKmh / MS_TO_KMH;
    let nextSpeedMs = clampNumber(current.speedMs + netAccel * dt, 0, maxSpeedMs);
    const isStopping = throttle < 0.01 && (serviceBrake > 0.05 || emergencyBrake);
    if (isStopping && nextSpeedMs < 0.22) {
      // Smooth asymptotic glide to zero when docking at platform
      nextSpeedMs = nextSpeedMs * Math.max(0, 1 - 10 * dt);
      if (nextSpeedMs < 0.03) nextSpeedMs = 0;
    }
    const avgSpeedMs = (current.speedMs + nextSpeedMs) * 0.5;
    return {
      positionM: current.positionM + avgSpeedMs * dt,
      speedMs: nextSpeedMs,
      speedKmh: nextSpeedMs * MS_TO_KMH,
      throttle,
      serviceBrake,
      emergencyBrake,
      netAccelerationMs2: nextSpeedMs === 0 && netAccel < 0 ? 0 : netAccel,
    };
  }
}

export function createInitialKinematics(): ITrainKinematics {
  return {
    positionM: 0,
    speedMs: 0,
    speedKmh: 0,
    throttle: 0,
    serviceBrake: 0,
    emergencyBrake: false,
    netAccelerationMs2: 0,
  };
}
