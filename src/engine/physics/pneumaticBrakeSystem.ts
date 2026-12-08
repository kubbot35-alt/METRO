import type { TrainModelId } from '../types/trainTypes';
import { clampNumber } from '../types/units';

export type CompressorType = 'piston' | 'screw';

export interface IPneumaticState {
  readonly mainReservoirBar: number;
  readonly brakePipeBar: number;
  readonly brakeCylinderBar: number;
  readonly compressorActive: boolean;
  readonly compressorType: CompressorType;
  readonly compressorCurrentA: number;
  readonly springBrakeLocked: boolean;
  readonly mcbCompressorOn: boolean;
  readonly airDryerPurgeTimer: number;
  readonly brakeExhaustIntensity: number;
}

export interface IPneumaticStepInput {
  readonly dt: number;
  readonly modelId: TrainModelId;
  readonly serviceBrake: number;
  readonly emergencyBrake: boolean;
  readonly doorStateChanged: boolean;
  readonly mcbCompressorOn: boolean;
  readonly highVoltageAvailable: boolean;
  readonly speedKmh: number;
}

export interface IPneumaticStepResult {
  readonly state: IPneumaticState;
  readonly airDryerPurgeNow: boolean;
  readonly brakeReleaseHissNow: boolean;
  readonly springBrakeLockChanged: boolean;
}

export interface IPneumaticBrakeController {
  reset(modelId: TrainModelId): IPneumaticState;
  step(input: IPneumaticStepInput): IPneumaticStepResult;
  getState(): IPneumaticState;
  setReservoirBar(bar: number): void;
}

const RESERVOIR_MAX_BAR = 10.0;
const RESERVOIR_CUT_IN_BAR = 8.2;
const RESERVOIR_FAILSAFE_LOCK_BAR = 5.5;
const RESERVOIR_FAILSAFE_RELEASE_BAR = 7.0;
const BRAKE_PIPE_NOMINAL_BAR = 5.0;
const BRAKE_CYLINDER_MAX_BAR = 3.8;

function resolveCompressorType(modelId: TrainModelId): CompressorType {
  return modelId === 'seria81' ? 'piston' : 'screw';
}

function computeTargetBrakePipe(serviceBrake: number, emergencyBrake: boolean): number {
  if (emergencyBrake) return 0;
  return clampNumber(BRAKE_PIPE_NOMINAL_BAR - serviceBrake * 1.65, 3.35, BRAKE_PIPE_NOMINAL_BAR);
}

function computeTargetCylinderBar(
  serviceBrake: number,
  emergencyBrake: boolean,
  springBrakeLocked: boolean,
  reservoirBar: number,
): number {
  if (springBrakeLocked) return BRAKE_CYLINDER_MAX_BAR;
  const maxAvailable = Math.min(BRAKE_CYLINDER_MAX_BAR, Math.max(0, reservoirBar * 0.55));
  if (emergencyBrake) return maxAvailable;
  return clampNumber(serviceBrake * BRAKE_CYLINDER_MAX_BAR, 0, maxAvailable);
}

function createInitialPneumaticState(modelId: TrainModelId): IPneumaticState {
  return {
    mainReservoirBar: 9.2,
    brakePipeBar: BRAKE_PIPE_NOMINAL_BAR,
    brakeCylinderBar: 0,
    compressorActive: false,
    compressorType: resolveCompressorType(modelId),
    compressorCurrentA: 0,
    springBrakeLocked: false,
    mcbCompressorOn: true,
    airDryerPurgeTimer: 0,
    brakeExhaustIntensity: 0,
  };
}

function moveTowards(current: number, target: number, maxDelta: number): number {
  if (Math.abs(target - current) <= maxDelta) return target;
  return current + Math.sign(target - current) * maxDelta;
}

function resolveSpringBrakeLock(wasLocked: boolean, reservoirBar: number, mcbOn: boolean): boolean {
  if (reservoirBar < RESERVOIR_FAILSAFE_LOCK_BAR) return true;
  if (wasLocked) return !(mcbOn && reservoirBar >= RESERVOIR_FAILSAFE_RELEASE_BAR);
  return false;
}

function computeAirConsumption(
  prev: IPneumaticState,
  nextPipe: number,
  nextCyl: number,
  input: IPneumaticStepInput,
): number {
  const doorLoss = input.doorStateChanged ? 0.22 : 0;
  const pipeRechargeLoss = Math.max(0, nextPipe - prev.brakePipeBar) * 0.24;
  const cylFillLoss = Math.max(0, nextCyl - prev.brakeCylinderBar) * 0.28;
  const mcbOffLeak = input.mcbCompressorOn ? 0.004 : 0.045;
  const brakeHoldLeak = input.serviceBrake > 0.05 || input.emergencyBrake ? 0.028 : 0;
  return doorLoss + pipeRechargeLoss + cylFillLoss + (mcbOffLeak + brakeHoldLeak) * input.dt;
}

function stepCompressor(
  prev: IPneumaticState,
  canRun: boolean,
  dt: number,
  type: CompressorType,
): { active: boolean; purgeNow: boolean; fillBar: number } {
  if (!canRun) return { active: false, purgeNow: false, fillBar: 0 };
  const shouldStart = prev.mainReservoirBar < RESERVOIR_CUT_IN_BAR;
  const active = prev.compressorActive ? prev.mainReservoirBar < RESERVOIR_MAX_BAR : shouldStart;
  if (!active) return { active: false, purgeNow: false, fillBar: 0 };
  const fillRate = type === 'piston' ? 0.34 : 0.42;
  const fillBar = fillRate * dt;
  const hitMax = prev.mainReservoirBar + fillBar >= RESERVOIR_MAX_BAR;
  return { active: !hitMax, purgeNow: hitMax, fillBar };
}

function buildNextState(
  mainReservoirBar: number,
  brakePipeBar: number,
  brakeCylinderBar: number,
  compressorActive: boolean,
  compressorType: CompressorType,
  springBrakeLocked: boolean,
  mcbCompressorOn: boolean,
  airDryerPurgeTimer: number,
  brakeExhaustIntensity: number,
): IPneumaticState {
  const compressorCurrentA = compressorActive ? (compressorType === 'piston' ? 38 : 26) : 0;
  return {
    mainReservoirBar: Number(mainReservoirBar.toFixed(2)),
    brakePipeBar: Number(brakePipeBar.toFixed(2)),
    brakeCylinderBar: Number(brakeCylinderBar.toFixed(2)),
    compressorActive,
    compressorType,
    compressorCurrentA,
    springBrakeLocked,
    mcbCompressorOn,
    airDryerPurgeTimer,
    brakeExhaustIntensity,
  };
}

export class PneumaticBrakeSystem implements IPneumaticBrakeController {
  private state: IPneumaticState = createInitialPneumaticState('inspiro');

  public reset(modelId: TrainModelId): IPneumaticState {
    this.state = createInitialPneumaticState(modelId);
    return this.state;
  }

  public getState(): IPneumaticState {
    return this.state;
  }

  public setReservoirBar(bar: number): void {
    this.state = { ...this.state, mainReservoirBar: clampNumber(bar, 0, RESERVOIR_MAX_BAR) };
  }

  public step(input: IPneumaticStepInput): IPneumaticStepResult {
    const dt = clampNumber(input.dt, 0, 0.25);
    const prev = this.state;
    const compressorType = resolveCompressorType(input.modelId);
    const canRunCompressor = input.mcbCompressorOn && input.highVoltageAvailable;
    const targetPipe = computeTargetBrakePipe(input.serviceBrake, input.emergencyBrake);
    const pipeRate = input.emergencyBrake ? 4.5 : targetPipe < prev.brakePipeBar ? 1.8 : 1.4;
    const nextPipe = moveTowards(prev.brakePipeBar, targetPipe, pipeRate * dt);
    const nextLock = resolveSpringBrakeLock(prev.springBrakeLocked, prev.mainReservoirBar, input.mcbCompressorOn);
    const targetCyl = computeTargetCylinderBar(
      input.serviceBrake,
      input.emergencyBrake,
      nextLock,
      prev.mainReservoirBar,
    );
    const nextCyl = moveTowards(prev.brakeCylinderBar, targetCyl, 2.8 * dt);
    const airUsed = computeAirConsumption(prev, nextPipe, nextCyl, input);
    const { active, purgeNow, fillBar } = stepCompressor(prev, canRunCompressor, dt, compressorType);
    const nextReservoir = clampNumber(prev.mainReservoirBar - airUsed + fillBar, 0, RESERVOIR_MAX_BAR);
    const finalLock = resolveSpringBrakeLock(nextLock, nextReservoir, input.mcbCompressorOn);
    const releaseDelta = prev.brakeCylinderBar - nextCyl;
    const brakeReleaseHissNow =
      releaseDelta > 0.14 * dt && prev.brakeCylinderBar > 0.35 && nextCyl < prev.brakeCylinderBar;
    this.state = buildNextState(
      nextReservoir,
      nextPipe,
      nextCyl,
      active,
      compressorType,
      finalLock,
      input.mcbCompressorOn,
      purgeNow ? 1.2 : Math.max(0, prev.airDryerPurgeTimer - dt),
      brakeReleaseHissNow
        ? clampNumber(releaseDelta / Math.max(0.01, dt), 0.2, 1)
        : Math.max(0, prev.brakeExhaustIntensity - dt * 2.5),
    );
    return {
      state: this.state,
      airDryerPurgeNow: purgeNow,
      brakeReleaseHissNow,
      springBrakeLockChanged: finalLock !== prev.springBrakeLocked,
    };
  }
}
