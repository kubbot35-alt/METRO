export interface IWindshieldDropKinematics {
  readonly streakLengthMult: number;
  readonly airflowAngleRad: number;
  readonly driftVxNorm: number;
  readonly driftVyNorm: number;
}

export interface IWindshieldMoistureStep {
  readonly wetness01: number;
  readonly mist01: number;
  readonly shouldSpawnNewDrops: boolean;
  readonly tunnelEvaporating: boolean;
  readonly dropEvaporationAlphaPerSec: number;
}

const STREAK_START_KMH = 40;
const STREAK_MAX_KMH = 95;
const TUNNEL_EVAP_SEC = 14.5;

export function computeAirflowDropStreak(
  speedKmh: number,
  dropNormX: number,
  _dropNormY: number,
): IWindshieldDropKinematics {
  const safeSpeed = Math.max(0, speedKmh);
  if (safeSpeed <= STREAK_START_KMH) {
    return {
      streakLengthMult: 1,
      airflowAngleRad: 0,
      driftVxNorm: 0,
      driftVyNorm: 0.085 + safeSpeed * 0.0018,
    };
  }
  const t = Math.min(1, (safeSpeed - STREAK_START_KMH) / (STREAK_MAX_KMH - STREAK_START_KMH));
  const radialX = (dropNormX - 0.5) * 1.95;
  const outwardAngle = Math.atan2(radialX, -0.58 - t * 0.45);
  return {
    streakLengthMult: Number((1 + t * 2.85).toFixed(3)),
    airflowAngleRad: Number((outwardAngle * (0.45 + t * 0.55)).toFixed(4)),
    driftVxNorm: radialX * (0.12 + t * 0.34),
    driftVyNorm: -(0.04 + t * 0.24) + (1 - t) * 0.05,
  };
}

export function stepWindshieldEvaporation(
  wetness01: number,
  mist01: number,
  isRain: boolean,
  isSnow: boolean,
  outdoorBlend: number,
  speedKmh: number,
  dtSec: number,
): IWindshieldMoistureStep {
  const dt = Math.max(0, Math.min(dtSec, 0.2));
  const exposedOutdoor = outdoorBlend >= 0.2;
  const activePrecip = exposedOutdoor && (isRain || isSnow);
  const tunnelEvaporating = !exposedOutdoor && (wetness01 > 0.005 || mist01 > 0.005);
  const evapSpeedBoost = 1 + Math.min(0.45, Math.max(0, speedKmh) / 140);
  const baseEvapRate = (1 / TUNNEL_EVAP_SEC) * evapSpeedBoost;
  let nextWet = wetness01;
  let nextMist = mist01;
  if (activePrecip) {
    const rate = isRain ? 0.26 : 0.14;
    nextWet = Math.min(1, wetness01 + dt * rate * outdoorBlend);
    nextMist = Math.min(0.75, mist01 + dt * (isSnow ? 0.18 : 0.11) * outdoorBlend);
  } else {
    nextWet = Math.max(0, wetness01 - dt * baseEvapRate);
    nextMist = Math.max(0, mist01 - dt * (baseEvapRate * 0.9));
  }
  return {
    wetness01: nextWet,
    mist01: nextMist,
    shouldSpawnNewDrops: activePrecip,
    tunnelEvaporating,
    dropEvaporationAlphaPerSec: tunnelEvaporating ? baseEvapRate * 1.12 : activePrecip ? 0 : 0.12,
  };
}
