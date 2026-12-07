import type { CameraMode, TrainModelId } from './types';

export interface IIgbtHarmonicProfile {
  readonly fundamentalHz: number;
  readonly harmonicHz: number;
  readonly carrierHz: number;
  readonly fundamentalGain: number;
  readonly harmonicGain: number;
  readonly carrierGain: number;
  readonly regenSingingGain: number;
  readonly filterCutoffHz: number;
}

export interface ISeria81MotorProfile {
  readonly rumbleHz: number;
  readonly overtoneHz: number;
  readonly growlGain: number;
  readonly filterCutoffHz: number;
}

const INSPIRO_STEP_BREAKPOINTS: ReadonlyArray<readonly [number, number]> = [
  [3.5, 195],
  [8.0, 260],
  [13.5, 345],
  [19.5, 440],
  [25.5, 560],
];

const VARSOVIA_STEP_BREAKPOINTS: ReadonlyArray<readonly [number, number]> = [
  [4.0, 230],
  [9.5, 315],
  [15.5, 420],
  [22.0, 545],
  [28.0, 680],
];

/**
 * Iconic Alstom Metropolis 98B ONIX multi-stage inverter modulation:
 * deep space-like harmonic pitch stepping especially prominent across 10–35 km/h.
 */
const ALSTOM_ONIX_STEP_BREAKPOINTS: ReadonlyArray<readonly [number, number]> = [
  [4.5, 118],
  [10.0, 162],
  [15.5, 224],
  [21.5, 304],
  [28.0, 408],
  [35.0, 535],
];

function resolveIgbtStepFreq(speedKmh: number, table: ReadonlyArray<readonly [number, number]>): number {
  for (let i = 0; i < table.length; i += 1) {
    if (speedKmh <= table[i][0]) {
      const prevSpeed = i === 0 ? 0 : table[i - 1][0];
      const span = Math.max(0.5, table[i][0] - prevSpeed);
      const localT = Math.max(0, Math.min(1, (speedKmh - prevSpeed) / span));
      return table[i][1] * (0.94 + localT * 0.14);
    }
  }
  const top = table[table.length - 1];
  return top[1] + Math.max(0, speedKmh - top[0]) * 11.2;
}

export function computeIgbtHarmonicProfile(
  trainModelId: TrainModelId,
  speedKmh: number,
  throttle: number,
  serviceBrake: number,
): IIgbtHarmonicProfile {
  const safeSpeed = Math.max(0, speedKmh);
  const drive = Math.max(0, Math.min(1, throttle));
  const brake = Math.max(0, Math.min(1, serviceBrake));
  const isVarsovia = trainModelId === 'varsovia';
  const isAlstom = trainModelId === 'alstom';
  const table = isVarsovia
    ? VARSOVIA_STEP_BREAKPOINTS
    : isAlstom
      ? ALSTOM_ONIX_STEP_BREAKPOINTS
      : INSPIRO_STEP_BREAKPOINTS;
  const speedRatio = Math.min(1, safeSpeed / 82);
  const stepBase = resolveIgbtStepFreq(safeSpeed, table);
  const regenActive = brake > 0.06 && safeSpeed > 4.5;
  const regenIntensity = regenActive ? brake * Math.min(1, safeSpeed / 16) : 0;
  const activeEffort = Math.max(drive, regenIntensity * 0.92);
  const onixStageBoost = isAlstom && safeSpeed >= 9 && safeSpeed <= 36 ? 1.24 : 1.0;
  const fundamentalHz = isVarsovia
    ? 118 + speedRatio * 560
    : isAlstom
      ? 74 + speedRatio * 410 + (safeSpeed >= 10 && safeSpeed <= 35 ? Math.floor((safeSpeed - 10) / 5.5) * 18 : 0)
      : 96 + speedRatio * 470;
  const harmonicHz = regenActive
    ? stepBase * (isVarsovia ? 1.18 : isAlstom ? 1.14 : 1.08)
    : stepBase;
  const carrierHz = isVarsovia
    ? 1180 + speedRatio * 520
    : isAlstom
      ? 680 + speedRatio * 560
      : 880 + speedRatio * 410;
  const baseLevel = (safeSpeed > 0.4 || drive > 0.04) ? activeEffort : 0;
  return {
    fundamentalHz,
    harmonicHz,
    carrierHz,
    fundamentalGain: Math.min(0.115, baseLevel * (isVarsovia ? 0.072 : isAlstom ? 0.096 : 0.088)),
    harmonicGain: Math.min(0.095, baseLevel * (isVarsovia ? 0.065 : isAlstom ? 0.074 * onixStageBoost : 0.058)),
    carrierGain: Math.min(0.042, baseLevel * (isAlstom && safeSpeed < 36 ? 0.036 : safeSpeed < 26 ? 0.028 : 0.011)),
    regenSingingGain: Math.min(0.082, regenIntensity * (isVarsovia ? 0.068 : isAlstom ? 0.072 : 0.056)),
    filterCutoffHz: isVarsovia ? 1450 + speedRatio * 1450 : isAlstom ? 1050 + speedRatio * 1350 : 1200 + speedRatio * 1250,
  };
}

export function computeSeria81DcMotorProfile(
  speedKmh: number,
  throttle: number,
  serviceBrake: number,
): ISeria81MotorProfile {
  const safeSpeed = Math.max(0, speedKmh);
  const speedRatio = Math.min(1, safeSpeed / 80);
  const effort = Math.max(Math.max(0, throttle) * 0.95, Math.max(0, serviceBrake) * (safeSpeed > 6 ? 0.52 : 0));
  const rumbleHz = 44 + speedRatio * 165;
  const overtoneHz = rumbleHz * 2.02;
  const growlGain = safeSpeed < 0.3 && effort < 0.05 ? 0 : Math.min(0.125, effort * 0.1 + speedRatio * 0.028);
  return {
    rumbleHz,
    overtoneHz,
    growlGain,
    filterCutoffHz: 260 + speedRatio * 680 + effort * 240,
  };
}

export function computeCabHvacGain(has750vPower: boolean, cameraMode: CameraMode): number {
  if (!has750vPower) return 0;
  if (cameraMode === 'cab') return 0.032;
  if (cameraMode === 'interior') return 0.024;
  return 0.004;
}

export function computeBogieJointPulseDelaysSec(speedKmh: number): readonly number[] {
  const speedMs = Math.max(2.5, speedKmh / 3.6);
  const axleDelay = Math.max(0.065, Math.min(0.45, 2.3 / speedMs));
  const bogieGap = Math.max(0.24, Math.min(1.6, 10.8 / speedMs));
  return [0, axleDelay, bogieGap, bogieGap + axleDelay];
}
