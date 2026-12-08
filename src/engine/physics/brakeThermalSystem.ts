import type { IBrakeThermalState } from '../types/trackTypes';
import type { TrainModelId } from '../types/trainTypes';

export interface IBrakeThermalStepInput {
  readonly trainModelId: TrainModelId;
  readonly speedMs: number;
  readonly serviceBrake: number;
  readonly emergencyBrake: boolean;
  readonly effectiveMassKg: number;
  readonly maxServiceBrakeForceN: number;
  readonly emergencyBrakeForceN: number;
  readonly inVistulaDip: boolean;
  readonly dtSec: number;
}

export interface IBrakeThermalController {
  reset(): void;
  step(input: IBrakeThermalStepInput): IBrakeThermalState;
  getState(): IBrakeThermalState;
}

const AMBIENT_DISC_TEMP_C = 38;
const MAX_DISC_TEMP_C = 480;
const WARNING_TEMP_C = 240;
const OVERHEAT_TEMP_C = 340;
const THERMAL_HEAT_CAPACITY_J_PER_C = 92000;

function computeRegenAbsorption(
  trainModelId: TrainModelId,
  speedMs: number,
  serviceBrake: number,
  emergencyBrake: boolean,
): number {
  if (emergencyBrake || speedMs < 2.2 || serviceBrake <= 0.02) return 0;
  const maxRegen = trainModelId === 'seria81' ? 0.34 : trainModelId === 'alstom' ? 0.62 : 0.7;
  const loadDrop = serviceBrake > 0.72 ? (serviceBrake - 0.72) * 0.9 : 0;
  return Math.max(0.15, maxRegen - loadDrop);
}

function computeThermalFade(tempC: number): number {
  if (tempC <= OVERHEAT_TEMP_C) return 1.0;
  const excessRatio = Math.min(1, (tempC - OVERHEAT_TEMP_C) / (MAX_DISC_TEMP_C - OVERHEAT_TEMP_C));
  return Number((1.0 - excessRatio * 0.18).toFixed(3));
}

export class BrakeThermalSystem implements IBrakeThermalController {
  private discTempC = AMBIENT_DISC_TEMP_C;
  private regenSharePercent = 0;
  private inVistulaDip = false;

  public reset(): void {
    this.discTempC = AMBIENT_DISC_TEMP_C;
    this.regenSharePercent = 0;
    this.inVistulaDip = false;
  }

  public step(input: IBrakeThermalStepInput): IBrakeThermalState {
    const dt = Math.max(0, Math.min(input.dtSec, 0.05));
    this.inVistulaDip = input.inVistulaDip;
    const brakeForceN = input.emergencyBrake
      ? input.emergencyBrakeForceN
      : Math.max(0, input.serviceBrake) * input.maxServiceBrakeForceN;
    const regenFrac = computeRegenAbsorption(
      input.trainModelId,
      input.speedMs,
      input.serviceBrake,
      input.emergencyBrake,
    );
    this.regenSharePercent = brakeForceN > 100 && input.speedMs > 0.5 ? Math.round(regenFrac * 100) : 0;
    const frictionPowerW = brakeForceN * Math.max(0, input.speedMs) * (1 - regenFrac);
    const massFactor = Math.max(0.85, Math.min(1.65, input.effectiveMassKg / 185000));
    const heatDeltaC = ((frictionPowerW * massFactor) / THERMAL_HEAT_CAPACITY_J_PER_C) * dt;
    const airflowCoeff = 0.018 + Math.min(28, input.speedMs) * 0.0022;
    const coolDeltaC = (this.discTempC - AMBIENT_DISC_TEMP_C) * airflowCoeff * dt;
    this.discTempC = Math.max(
      AMBIENT_DISC_TEMP_C,
      Math.min(MAX_DISC_TEMP_C, this.discTempC + heatDeltaC - coolDeltaC),
    );
    return this.getState();
  }

  public getState(): IBrakeThermalState {
    return {
      discTempC: Math.round(this.discTempC),
      warningActive: this.discTempC >= WARNING_TEMP_C,
      overheatActive: this.discTempC >= OVERHEAT_TEMP_C,
      thermalFadeMultiplier: computeThermalFade(this.discTempC),
      regenSharePercent: this.regenSharePercent,
      inVistulaDip: this.inVistulaDip,
    };
  }
}
