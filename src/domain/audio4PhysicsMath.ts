import { IGameSettings, MetroLineId, TrainModelId } from './types';

export interface IAudio4PropulsionSignature {
  readonly fundamentalHz: number;
  readonly harmonic2Hz: number;
  readonly harmonic3Hz: number;
  readonly gearBassHz: number;
  readonly fundamentalGain: number;
  readonly harmonic2Gain: number;
  readonly harmonic3Gain: number;
  readonly gearBassGain: number;
  readonly filterCutoffHz: number;
  readonly filterQ: number;
  readonly regenHumGain: number;
  readonly isDcMotorOnly: boolean;
}

export interface ITunnelAeroNoiseProfile {
  readonly pinkGain: number;
  readonly brownGain: number;
  readonly pinkFilterHz: number;
  readonly brownFilterHz: number;
  readonly tunnelDamping: number;
}

export interface IRailJointProfile {
  readonly bogieWheelbaseM: number;
  readonly railSegmentM: number;
  readonly axleDelaySec: number;
  readonly segmentPeriodSec: number;
  readonly jointLoudness: number;
}

export interface IAudio4BusGains {
  readonly propulsion: number;
  readonly trackEnv: number;
  readonly pneumaticsCab: number;
  readonly paRadio: number;
  readonly master: number;
}

const BOGIE_WHEELBASE_M = 2.1;
const RAIL_SEGMENT_M = 25.0;

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function computeLoadFactor(throttle: number, serviceBrake: number, tractionPowerKw: number): number {
  const powerNorm = clamp(Math.abs(tractionPowerKw) / 1400, 0, 1);
  return clamp(Math.max(throttle, serviceBrake * 0.72, powerNorm * 0.9), 0, 1);
}

function computeAlstomOnixSignature(speedKmh: number, load: number, braking: number): IAudio4PropulsionSignature {
  const stageBase = resolveAlstomOnixStageHz(speedKmh);
  const gearBassHz = 42 + speedKmh * 2.1;
  const active = speedKmh > 0.3 ? (0.18 + load * 0.82) : 0;
  return {
    fundamentalHz: stageBase,
    harmonic2Hz: stageBase * 1.498,
    harmonic3Hz: stageBase * 2.004,
    gearBassHz,
    fundamentalGain: 0.145 * active,
    harmonic2Gain: 0.092 * active,
    harmonic3Gain: 0.056 * active,
    gearBassGain: clamp(speedKmh / 35, 0, 1) * (0.08 + load * 0.07),
    filterCutoffHz: clamp(460 + speedKmh * 18 + load * 520, 420, 2600),
    filterQ: 2.4,
    regenHumGain: braking * clamp(speedKmh / 16, 0, 1) * 0.075,
    isDcMotorOnly: false,
  };
}

function resolveAlstomOnixStageHz(speedKmh: number): number {
  if (speedKmh < 12) return 152 + speedKmh * 11.5;
  if (speedKmh < 24) return 260 + (speedKmh - 12) * 14.2;
  if (speedKmh < 38) return 405 + (speedKmh - 24) * 16.5;
  return 595 + (speedKmh - 38) * 11.8;
}

function computeInspiroIgbtSignature(speedKmh: number, load: number, braking: number): IAudio4PropulsionSignature {
  const phaseHz = speedKmh < 22 ? 210 + speedKmh * 15.5 : 535 + (speedKmh - 22) * 12.2;
  const active = speedKmh > 0.3 ? (0.14 + load * 0.78) : 0;
  return {
    fundamentalHz: phaseHz,
    harmonic2Hz: phaseHz * 1.333,
    harmonic3Hz: phaseHz * 2.0,
    gearBassHz: 52 + speedKmh * 2.25,
    fundamentalGain: 0.125 * active,
    harmonic2Gain: 0.078 * active,
    harmonic3Gain: 0.044 * active,
    gearBassGain: clamp(speedKmh / 40, 0, 1) * (0.055 + load * 0.045),
    filterCutoffHz: clamp(580 + speedKmh * 24 + load * 480, 500, 3200),
    filterQ: 1.8,
    regenHumGain: braking * clamp(speedKmh / 14, 0, 1) * 0.095,
    isDcMotorOnly: false,
  };
}

function computeVarsoviaWhisperSignature(speedKmh: number, load: number, braking: number): IAudio4PropulsionSignature {
  const hfHz = 620 + speedKmh * 16.5;
  const active = speedKmh > 0.3 ? (0.12 + load * 0.65) : 0;
  return {
    fundamentalHz: hfHz,
    harmonic2Hz: hfHz * 1.5,
    harmonic3Hz: 118 + speedKmh * 4.4,
    gearBassHz: 56 + speedKmh * 1.9,
    fundamentalGain: 0.068 * active,
    harmonic2Gain: 0.032 * active,
    harmonic3Gain: 0.058 * active,
    gearBassGain: clamp(speedKmh / 45, 0, 1) * (0.042 + load * 0.035),
    filterCutoffHz: clamp(720 + speedKmh * 26 + load * 320, 620, 3600),
    filterQ: 1.35,
    regenHumGain: braking * clamp(speedKmh / 18, 0, 1) * 0.052,
    isDcMotorOnly: false,
  };
}

function computeSeria81DcSignature(speedKmh: number, load: number): IAudio4PropulsionSignature {
  const dcWhineHz = 66 + speedKmh * 6.8;
  const active = speedKmh > 0.25 ? (0.28 + load * 0.72) : 0;
  return {
    fundamentalHz: dcWhineHz,
    harmonic2Hz: dcWhineHz * 1.98,
    harmonic3Hz: dcWhineHz * 0.5,
    gearBassHz: 36 + speedKmh * 2.85,
    fundamentalGain: 0.14 * active,
    harmonic2Gain: 0.088 * active,
    harmonic3Gain: 0.075 * active,
    gearBassGain: clamp(speedKmh / 24, 0, 1) * (0.12 + load * 0.09),
    filterCutoffHz: clamp(340 + speedKmh * 20 + load * 420, 320, 2100),
    filterQ: 1.4,
    regenHumGain: 0,
    isDcMotorOnly: true,
  };
}

export function computeAudio4PropulsionSignature(
  modelId: TrainModelId,
  speedKmh: number,
  throttle: number,
  serviceBrake: number,
  tractionPowerKw: number,
): IAudio4PropulsionSignature {
  const safeSpeed = Math.max(0, speedKmh);
  const load = computeLoadFactor(throttle, serviceBrake, tractionPowerKw);
  if (modelId === 'alstom') return computeAlstomOnixSignature(safeSpeed, load, serviceBrake);
  if (modelId === 'inspiro') return computeInspiroIgbtSignature(safeSpeed, load, serviceBrake);
  if (modelId === 'varsovia') return computeVarsoviaWhisperSignature(safeSpeed, load, serviceBrake);
  return computeSeria81DcSignature(safeSpeed, load);
}

export function computeTunnelAeroNoiseProfile(
  speedKmh: number,
  outdoorBlend: number,
  inStation: boolean,
): ITunnelAeroNoiseProfile {
  const speedNorm = clamp(speedKmh / 80, 0, 1.25);
  const vSquared = speedNorm * speedNorm;
  const openAreaFactor = clamp(1 - outdoorBlend * 0.72, 0.28, 1);
  const stationFactor = inStation ? 0.42 : 1.0;
  const tunnelDamping = openAreaFactor * stationFactor;
  return {
    pinkGain: clamp(vSquared * 0.24 * tunnelDamping, 0, 0.32),
    brownGain: clamp(vSquared * 0.34 * tunnelDamping, 0, 0.42),
    pinkFilterHz: clamp(240 + vSquared * 1950 * tunnelDamping, 180, 2600),
    brownFilterHz: clamp(95 + vSquared * 460 * tunnelDamping, 85, 680),
    tunnelDamping,
  };
}

export function computeRailJointGeometryProfile(
  lineId: MetroLineId,
  speedKmh: number,
  inDepot: boolean,
): IRailJointProfile {
  const speedMs = Math.max(0.5, speedKmh / 3.6);
  const axleDelaySec = clamp(BOGIE_WHEELBASE_M / speedMs, 0.055, 1.4);
  const segmentPeriodSec = clamp(RAIL_SEGMENT_M / speedMs, 0.75, 18);
  const trackFactor = inDepot ? 1.0 : lineId === 'M1' ? 0.85 : 0.34;
  const speedLoudness = clamp((speedKmh - 2) / 55, 0, 1);
  return {
    bogieWheelbaseM: BOGIE_WHEELBASE_M,
    railSegmentM: RAIL_SEGMENT_M,
    axleDelaySec,
    segmentPeriodSec,
    jointLoudness: Number((trackFactor * speedLoudness).toFixed(3)),
  };
}

export function computeAudio4BusGains(settings: IGameSettings): IAudio4BusGains {
  const master = clamp(settings.masterVolume, 0, 1);
  const propulsion = clamp(settings.propulsionVolume ?? settings.trainVolume, 0, 1);
  const trackEnv = clamp(settings.trackEnvVolume ?? settings.trainVolume, 0, 1);
  const pneumaticsCab = clamp(settings.pneumaticsCabVolume ?? settings.alertsVolume, 0, 1);
  const paRadio = clamp(settings.paRadioVolume ?? settings.voiceVolume, 0, 1);
  return { propulsion, trackEnv, pneumaticsCab, paRadio, master };
}
