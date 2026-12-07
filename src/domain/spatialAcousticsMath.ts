import type { CameraMode } from './types';

export type ReverbEnvironmentKind = 'tunnel' | 'station';

export interface IEnvironmentReverbMix {
  readonly tunnelWet: number;
  readonly stationWet: number;
  readonly dryGain: number;
}

export interface IPassingAiDopplerParams {
  readonly combinedSpeedKmh: number;
  readonly pressureThumpEligible: boolean;
  readonly passDurationSec: number;
  readonly dopplerStartHz: number;
  readonly dopplerEndHz: number;
  readonly panStart: number;
  readonly panEnd: number;
}

const TRAIN_CONSIST_LENGTH_M = 118;

function deterministicUnitNoise(index: number, seed: number): number {
  let n = Math.imul(index + 1, 374761393) + Math.imul(seed, 668265263);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return (((n ^ (n >>> 16)) >>> 0) / 4294967295) * 2 - 1;
}

/**
 * Generates lightweight procedural impulse response samples in memory for Web Audio ConvolverNode.
 * - 'tunnel': tight metallic-concrete bore with crisp early flutter reflections (1.25s).
 * - 'station': wider vaulted hall with smoother diffuse decay (1.75s).
 */
export function computeProceduralImpulseResponse(
  sampleRate: number,
  kind: ReverbEnvironmentKind,
): Float32Array {
  const safeRate = Math.max(8000, Math.min(96000, Math.round(sampleRate)));
  const durationSec = kind === 'tunnel' ? 1.25 : 1.75;
  const length = Math.floor(safeRate * durationSec);
  const data = new Float32Array(length);
  const decayExp = kind === 'tunnel' ? 3.4 : 2.55;
  const seed = kind === 'tunnel' ? 109 : 317;
  let lpState = 0;
  const lpAlpha = kind === 'tunnel' ? 0.42 : 0.24;

  for (let i = 0; i < length; i += 1) {
    const t = i / length;
    const env = Math.pow(1 - t, decayExp);
    const raw = deterministicUnitNoise(i, seed);
    lpState += (raw - lpState) * lpAlpha;
    const sample = kind === 'tunnel' ? (raw * 0.35 + lpState * 0.65) : lpState;
    data[i] = sample * env * (kind === 'tunnel' ? 0.52 : 0.48);
  }
  injectEarlyReflections(data, safeRate, kind);
  return data;
}

function injectEarlyReflections(data: Float32Array, sampleRate: number, kind: ReverbEnvironmentKind): void {
  const tapsMs = kind === 'tunnel' ? [14, 29, 47, 73, 108] : [26, 58, 96, 148, 212];
  const tapGain = kind === 'tunnel' ? 0.55 : 0.38;
  for (let i = 0; i < tapsMs.length; i += 1) {
    const idx = Math.floor((tapsMs[i] / 1000) * sampleRate);
    if (idx < data.length) {
      const sign = i % 2 === 0 ? 1 : -1;
      data[idx] = Math.max(-1, Math.min(1, data[idx] + sign * tapGain * Math.pow(0.76, i)));
    }
  }
}

export function computeEnvironmentReverbMix(
  outdoorBlend: number,
  distanceToStationM: number,
  inConnector: boolean,
): IEnvironmentReverbMix {
  const clampedOut = Math.max(0, Math.min(1, outdoorBlend));
  const underground = 1 - clampedOut;
  if (underground <= 0.04) {
    return { tunnelWet: 0, stationWet: 0, dryGain: 1.0 };
  }
  const absDist = Math.abs(distanceToStationM);
  const stationFactor = absDist <= 95 ? Math.max(0, 1 - absDist / 95) : 0;
  const tunnelScale = inConnector ? 0.58 : 0.44;
  const tunnelWet = underground * (1 - stationFactor * 0.72) * tunnelScale;
  const stationWet = underground * stationFactor * 0.46;
  const dryGain = Math.max(0.76, 1 - (tunnelWet + stationWet) * 0.22);
  return {
    tunnelWet: Number(tunnelWet.toFixed(3)),
    stationWet: Number(stationWet.toFixed(3)),
    dryGain: Number(dryGain.toFixed(3)),
  };
}

export function computeWindowLowpassCutoffHz(cameraMode: CameraMode, walkAroundActive: boolean): number {
  if (walkAroundActive) return 16500;
  if (cameraMode === 'cab') return 1450;
  if (cameraMode === 'interior') return 2650;
  if (cameraMode === 'mirror') return 9200;
  return 16500;
}

export function computePassingAiDopplerParams(
  playerSpeedKmh: number,
  oncomingSpeedMs: number,
  outdoorBlend: number,
  oncomingOnLeft = true,
): IPassingAiDopplerParams {
  const playerMs = Math.max(0, playerSpeedKmh) / 3.6;
  const aiMs = Math.max(0, oncomingSpeedMs);
  const combinedMs = playerMs + aiMs;
  const combinedSpeedKmh = combinedMs * 3.6;
  const pressureThumpEligible = combinedSpeedKmh > 60 && outdoorBlend < 0.35;
  const passDurationSec = Math.max(1.35, Math.min(3.8, TRAIN_CONSIST_LENGTH_M / Math.max(14, combinedMs)));
  const speedRatio = Math.min(1.5, combinedSpeedKmh / 110);
  const dopplerStartHz = Math.round(330 + speedRatio * 145);
  const dopplerEndHz = Math.round(112 + speedRatio * 42);
  const panStart = oncomingOnLeft ? -0.82 : 0.82;
  const panEnd = oncomingOnLeft ? 0.42 : -0.42;
  return {
    combinedSpeedKmh: Number(combinedSpeedKmh.toFixed(1)),
    pressureThumpEligible,
    passDurationSec: Number(passDurationSec.toFixed(2)),
    dopplerStartHz,
    dopplerEndHz,
    panStart,
    panEnd,
  };
}
