/**
 * Pure frame-rate-independent exponential camera damping & shortest-arc angle math
 * for stabilized tram cab camera, right-mouse free-look, and smooth curve tracking.
 */

export interface ITramCameraDampingState {
  readonly initialized: boolean;
  readonly posX: number;
  readonly posY: number;
  readonly posZ: number;
  readonly yawRad: number;
  readonly pitchRad: number;
  readonly rollRad: number;
  readonly lookYawRad: number;
  readonly lookPitchRad: number;
}

export interface ITramCameraDampingTarget {
  readonly posX: number;
  readonly posY: number;
  readonly posZ: number;
  readonly yawRad: number;
  readonly pitchRad: number;
  readonly rollRad: number;
  readonly targetLookYawRad: number;
  readonly targetLookPitchRad: number;
  readonly dtSec: number;
  readonly snapImmediately?: boolean;
}

export function createInitialTramCameraDampingState(): ITramCameraDampingState {
  return {
    initialized: false,
    posX: 0,
    posY: 0,
    posZ: 0,
    yawRad: 0,
    pitchRad: 0,
    rollRad: 0,
    lookYawRad: 0,
    lookPitchRad: 0,
  };
}

export function wrapAngleRad(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function lerpAngleRad(fromRad: number, toRad: number, alpha: number): number {
  const diff = wrapAngleRad(toRad - fromRad);
  return wrapAngleRad(fromRad + diff * Math.max(0, Math.min(1, alpha)));
}

function expAlpha(lambda: number, dtSec: number): number {
  const dt = Math.max(0.001, Math.min(0.05, dtSec));
  return 1 - Math.exp(-lambda * dt);
}

/**
 * Eliminates unnatural cab jitter when stationary (|v| <= 0.4 km/h) and smoothly ramps
 * suspension motion scale up to baseScale by 4.0 km/h using C1 smoothstep.
 */
export function computeStationarySafeSuspensionScale(speedKmh: number, baseScale: number): number {
  const safeBase = Math.max(0, baseScale);
  const absSpeed = Math.abs(speedKmh);
  if (safeBase === 0 || absSpeed <= 0.4) return 0;
  if (absSpeed >= 4.0) return safeBase;
  const t = (absSpeed - 0.4) / (4.0 - 0.4);
  const smooth = t * t * (3 - 2 * t);
  return safeBase * smooth;
}

/**
 * Smoothly damps cab camera world pose and right-mouse free-look orientation so rail joints,
 * turnouts, and curved splines glide naturally without rigid jitter or angle-wrap snaps.
 */
export function stepTramCameraDamping(
  prev: ITramCameraDampingState,
  target: ITramCameraDampingTarget,
): ITramCameraDampingState {
  const dx = target.posX - prev.posX;
  const dy = target.posY - prev.posY;
  const dz = target.posZ - prev.posZ;
  const teleported = dx * dx + dy * dy + dz * dz > 64;

  if (!prev.initialized || target.snapImmediately || teleported) {
    return {
      initialized: true,
      posX: target.posX,
      posY: target.posY,
      posZ: target.posZ,
      yawRad: wrapAngleRad(target.yawRad),
      pitchRad: target.pitchRad,
      rollRad: target.rollRad,
      lookYawRad: target.targetLookYawRad,
      lookPitchRad: target.targetLookPitchRad,
    };
  }

  const posA = expAlpha(14, target.dtSec);
  const rotA = expAlpha(11, target.dtSec);
  const lookA = expAlpha(15, target.dtSec);

  return {
    initialized: true,
    posX: prev.posX + (target.posX - prev.posX) * posA,
    posY: prev.posY + (target.posY - prev.posY) * posA,
    posZ: prev.posZ + (target.posZ - prev.posZ) * posA,
    yawRad: lerpAngleRad(prev.yawRad, target.yawRad, rotA),
    pitchRad: prev.pitchRad + (target.pitchRad - prev.pitchRad) * rotA,
    rollRad: prev.rollRad + (target.rollRad - prev.rollRad) * rotA,
    lookYawRad: prev.lookYawRad + (target.targetLookYawRad - prev.lookYawRad) * lookA,
    lookPitchRad: prev.lookPitchRad + (target.targetLookPitchRad - prev.lookPitchRad) * lookA,
  };
}
