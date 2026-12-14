import type { TramVehicleId } from '../routes/tramRouteTypes';
import type { TramWeatherMode } from './tramPhysicsTypes';

export type TramBrakeMode = 'none' | 'electrodynamic' | 'service' | 'emergency';

export interface ITramDriveCurveInput {
  readonly vehicleId: TramVehicleId;
  readonly targetNotch: number;
  readonly appliedNotch: number;
  readonly speedKmh: number;
  readonly has600v: boolean;
  readonly trackBrakeActive: boolean;
  readonly sandingActive: boolean;
  readonly weather: TramWeatherMode;
  readonly loadMassFactor: number;
  readonly dtSec: number;
}

export interface ITramDriveCurveResult {
  readonly appliedNotch: number;
  readonly accelerationMs2: number;
  readonly wheelSlipActive: boolean;
  readonly brakeMode: TramBrakeMode;
}

export interface ITramControllerDetentSpec {
  readonly detents: readonly number[];
  readonly stepNotch: (currentNotch: number, direction: 1 | -1) => number;
  readonly formatLabelPl: (notch: number, emergency: boolean) => string;
  readonly formatLabelEn: (notch: number, emergency: boolean) => string;
}

const STANDARD_DETENTS: readonly number[] = [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1];

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Steps the tram master controller cleanly across authentic discrete detents:
 * -100% (Zasadniczy Max), -75% (Zasadniczy I), -50% (ED II), -25% (ED I),
 * 0% (Wybieg), +25%, +50%, +75%, +100% power.
 */
export function stepTramControllerDetent(currentNotch: number, direction: 1 | -1): number {
  const eps = 0.03;
  if (direction === 1) {
    for (let i = 0; i < STANDARD_DETENTS.length; i += 1) {
      if (STANDARD_DETENTS[i] > currentNotch + eps) return STANDARD_DETENTS[i];
    }
    return 1;
  }
  for (let i = STANDARD_DETENTS.length - 1; i >= 0; i -= 1) {
    if (STANDARD_DETENTS[i] < currentNotch - eps) return STANDARD_DETENTS[i];
  }
  return -1;
}

export function formatTramNotchLabelPl(notch: number, emergency: boolean): string {
  if (emergency) return 'NAGŁY (SZYNOWY)';
  const pct = Math.round(notch * 100);
  if (pct === 0) return '0% WYBIEG';
  if (pct > 0) return `+${pct}% JAZDA`;
  if (pct >= -50) return `${pct}% HAM. ED`;
  return `${pct}% ZASADNICZY`;
}

export function formatTramNotchLabelEn(notch: number, emergency: boolean): string {
  if (emergency) return 'EMERGENCY';
  const pct = Math.round(notch * 100);
  if (pct === 0) return '0% COAST';
  if (pct > 0) return `+${pct}% POWER`;
  if (pct >= -50) return `${pct}% ED BRAKE`;
  return `${pct}% SERVICE`;
}

export const DEFAULT_TRAM_CONTROLLER_SPEC: ITramControllerDetentSpec = {
  detents: STANDARD_DETENTS,
  stepNotch: stepTramControllerDetent,
  formatLabelPl: formatTramNotchLabelPl,
  formatLabelEn: formatTramNotchLabelEn,
};

function resolveStreetAdhesion(weather: TramWeatherMode, is105Na: boolean, sandingActive: boolean): number {
  const base =
    weather === 'winter_ice'
      ? 0.42
      : weather === 'autumn_leaves'
        ? 0.56
        : weather === 'rain'
          ? 0.72
          : 0.98;
  const oldStockPenalty = is105Na && weather !== 'clear' ? 0.05 : 0;
  return clamp(base - oldStockPenalty + (sandingActive ? 0.34 : 0), 0.25, 1.15);
}

function evaluateTractionPowerCurve(notch: number, speedKmh: number, vehicleId: TramVehicleId): number {
  // Progressive curve: gentle yard crawl at 25%, smooth urban pull at 50-75%, full rated power at 100%
  const shaped = 0.36 * notch + 0.64 * Math.pow(notch, 0.86);
  const basePeakAccel =
    vehicleId === 'konstal_105na' ? 1.54 : vehicleId === 'hyundai_140n_warsolino' ? 1.52 : 1.48;
  const highSpeedTaper = speedKmh > 40 ? clamp(1 - (speedKmh - 40) / 92, 0.54, 1) : 1;
  return shaped * basePeakAccel * highSpeedTaper;
}

function evaluateBrakeCurve(
  notchAbs: number,
  vehicleId: TramVehicleId,
  weather: TramWeatherMode,
  sandingActive: boolean,
): { readonly decelMs2: number; readonly mode: TramBrakeMode } {
  const weatherFactor =
    weather === 'winter_ice' && !sandingActive
      ? 0.76
      : weather === 'autumn_leaves' && !sandingActive
        ? 0.86
        : 1.0;
  const vehicleGain = vehicleId === 'konstal_105na' ? 1.05 : vehicleId === 'hyundai_140n_warsolino' ? 1.02 : 1.0;
  if (notchAbs <= 0.52) {
    // Smooth electrodynamic regenerative braking (-25% .. -50%)
    return {
      decelMs2: (0.45 + notchAbs * 1.95) * vehicleGain * weatherFactor,
      mode: 'electrodynamic',
    };
  }
  // Blended electrodynamic + service friction disc braking (-75% .. -100%)
  const blend = (notchAbs - 0.52) / 0.48;
  return {
    decelMs2: (1.46 + blend * 1.12) * vehicleGain * weatherFactor,
    mode: 'service',
  };
}

/**
 * Computes smooth jerk-limited traction/braking acceleration with calibrated Warsaw street-rail
 * adhesion (zero false slip on dry clear rails; authentic slip on rain, leaves, or ice).
 */
export function evaluateTramDriveCurve(inp: ITramDriveCurveInput): ITramDriveCurveResult {
  const dt = clamp(inp.dtSec, 0.001, 0.05);
  const slewRate = inp.trackBrakeActive ? 18.0 : inp.targetNotch < inp.appliedNotch ? 6.2 : 2.85;
  const maxStep = slewRate * dt;
  const delta = clamp(inp.targetNotch - inp.appliedNotch, -maxStep, maxStep);
  const appliedNotch = Number(clamp(inp.appliedNotch + delta, -1, 1).toFixed(4));

  if (inp.trackBrakeActive) {
    const emergDecel = inp.vehicleId === 'konstal_105na' ? -3.65 : -3.55;
    return {
      appliedNotch: -1,
      accelerationMs2: emergDecel,
      wheelSlipActive: false,
      brakeMode: 'emergency',
    };
  }

  const is105Na = inp.vehicleId === 'konstal_105na';
  const adhesion = resolveStreetAdhesion(inp.weather, is105Na, inp.sandingActive);
  const slipThreshold = adhesion + 0.04;
  const demandingPower = appliedNotch > 0.04 && inp.has600v;
  const demandingBrake = appliedNotch < -0.15 && inp.speedKmh > 3;
  const wheelSlipActive =
    (demandingPower && appliedNotch > slipThreshold) ||
    (demandingBrake && Math.abs(appliedNotch) > slipThreshold);

  if (demandingPower) {
    const slipEfficiency = wheelSlipActive ? 0.72 : 1.0;
    const accel = evaluateTractionPowerCurve(appliedNotch, inp.speedKmh, inp.vehicleId) * inp.loadMassFactor * slipEfficiency;
    return { appliedNotch, accelerationMs2: accel, wheelSlipActive, brakeMode: 'none' };
  }

  if (appliedNotch < -0.02) {
    const brake = evaluateBrakeCurve(Math.abs(appliedNotch), inp.vehicleId, inp.weather, inp.sandingActive);
    const slipEfficiency = wheelSlipActive ? 0.74 : 1.0;
    return {
      appliedNotch,
      accelerationMs2: -brake.decelMs2 * inp.loadMassFactor * slipEfficiency,
      wheelSlipActive,
      brakeMode: brake.mode,
    };
  }

  return { appliedNotch, accelerationMs2: 0, wheelSlipActive: false, brakeMode: 'none' };
}
