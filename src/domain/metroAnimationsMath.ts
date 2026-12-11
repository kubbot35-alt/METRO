export const DOOR_CLOSING_WARNING_SEC = 1.5;

export interface ITwoStageDoorPose {
  readonly popOutX: number;
  readonly slideZ: number;
}

export interface ITunnelPortalImpulse {
  readonly triggered: boolean;
  readonly pitchKickRad: number;
  readonly rollKickRad: number;
  readonly yKickM: number;
  readonly zKickM: number;
}

export interface IButtonTravelStep {
  readonly depthM: number;
  readonly nextPulseSec: number;
}

export interface IDoorWarningLampVisual {
  readonly active: boolean;
  readonly flashOn: boolean;
  readonly colorHex: number;
  readonly intensity: number;
}

function clamp01(value: number): number {
  return value <= 0 ? 0 : value >= 1 ? 1 : value;
}

function smoothstep01(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

function smootherstep01(t: number): number {
  const x = clamp01(t);
  return x * x * x * (x * (x * 6 - 15) + 10);
}

export function computeTwoStagePlugDoorPose(
  progress01: number,
  sideSign: number,
  maxPopOutM: number,
  maxSlideM: number,
): ITwoStageDoorPose {
  const p = clamp01(progress01);
  const popT = smoothstep01(p / 0.24);
  const slideRaw = clamp01((p - 0.18) / 0.82);
  const slideEaseOut = 1 - Math.pow(1 - slideRaw, 3);
  return {
    popOutX: popT === 0 ? 0 : sideSign * popT * maxPopOutM,
    slideZ: slideEaseOut === 0 ? 0 : slideEaseOut * maxSlideM,
  };
}

export function computePsdEaseOutProgress(progress01: number): number {
  const p = clamp01(progress01);
  const easeOut = 1 - Math.pow(1 - p, 2.5);
  const smooth = smoothstep01(p);
  return easeOut * 0.65 + smooth * 0.35;
}

export function computeWiperPendulumAngle(
  phase01: number,
  parkRad: number,
  sweepRad: number,
): number {
  const eased = smootherstep01(phase01);
  if (eased <= 0) return parkRad;
  if (eased >= 1) return sweepRad;
  return parkRad + (sweepRad - parkRad) * eased;
}

export function computeTunnelPortalImpulse(
  prevOutdoorBlend: number,
  nextOutdoorBlend: number,
  speedKmh: number,
): ITunnelPortalImpulse {
  const enteringTunnel = prevOutdoorBlend >= 0.5 && nextOutdoorBlend < 0.5;
  const exitingTunnel = prevOutdoorBlend < 0.5 && nextOutdoorBlend >= 0.5;
  if ((!enteringTunnel && !exitingTunnel) || speedKmh < 6) {
    return { triggered: false, pitchKickRad: 0, rollKickRad: 0, yKickM: 0, zKickM: 0 };
  }
  const scale = Math.min(1.35, Math.max(0.25, speedKmh / 62));
  const dir = enteringTunnel ? 1 : -0.65;
  return {
    triggered: true,
    pitchKickRad: -0.0115 * scale * dir,
    rollKickRad: 0.0085 * scale * dir,
    yKickM: -0.012 * scale * Math.abs(dir),
    zKickM: -0.018 * scale * dir,
  };
}

export function stepButtonTravel(
  currentDepthM: number,
  targetLatched: boolean,
  pulseRemainingSec: number,
  maxDepthM: number,
  dtSec: number,
): IButtonTravelStep {
  const dt = Math.max(0, Math.min(dtSec, 0.1));
  const nextPulseSec = Math.max(0, pulseRemainingSec - dt);
  const pulseActive = nextPulseSec > 0;
  const targetDepth = pulseActive ? maxDepthM * 1.35 : targetLatched ? maxDepthM : 0;
  const lambda = pulseActive ? 28 : 16;
  const alpha = 1 - Math.exp(-lambda * dt);
  return {
    depthM: currentDepthM + (targetDepth - currentDepthM) * alpha,
    nextPulseSec,
  };
}

export function computeDoorWarningLampVisual(
  warningRemainingSec: number,
  elapsedSec: number,
  doorsClosingNow: boolean,
): IDoorWarningLampVisual {
  if (warningRemainingSec > 0.001) {
    const flashOn = Math.sin(elapsedSec * 28.0) >= 0;
    return {
      active: true,
      flashOn,
      colorHex: flashOn ? 0xef4444 : 0xf59e0b,
      intensity: flashOn ? 2.35 : 0.32,
    };
  }
  if (doorsClosingNow) {
    return {
      active: true,
      flashOn: true,
      colorHex: 0xf59e0b,
      intensity: 1.25,
    };
  }
  return {
    active: false,
    flashOn: false,
    colorHex: 0x450a0a,
    intensity: 0.06,
  };
}

export function stepSemaphoreLensIntensity(
  current: number,
  target: number,
  dtSec: number,
): number {
  const dt = Math.max(0, Math.min(dtSec, 0.1));
  const lambda = target > current ? 15.0 : 9.2;
  const alpha = 1 - Math.exp(-lambda * dt);
  const next = current + (target - current) * alpha;
  return Math.abs(next - target) < 0.004 ? target : next;
}

export function stepTurnoutBladeSmooth(
  current: number,
  target: number,
  dtSec: number,
): number {
  const dt = Math.max(0, Math.min(dtSec, 0.1));
  const alpha = 1 - Math.exp(-7.5 * dt);
  const next = current + (clamp01(target) - current) * alpha;
  return Math.abs(next - target) < 0.001 ? clamp01(target) : next;
}

export function computeTurnoutBladeEaseCurve(progress01: number): number {
  return smoothstep01(progress01);
}

export function computeEscalatorStepHeightY(t01: number, riseHeight: number): number {
  const t = clamp01(t01);
  if (t < 0.06) return 0.04 + (t / 0.06) * 0.04;
  if (t > 0.94) {
    const endT = (t - 0.94) / 0.06;
    return riseHeight * 0.94 + 0.08 + endT * (riseHeight * 0.06 - 0.06);
  }
  return t * riseHeight + 0.08;
}
