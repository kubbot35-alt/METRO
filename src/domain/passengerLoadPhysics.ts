import type { ChallengeId } from './types/coreTypes';

export const EMPTY_TRAIN_MASS_TONNES = 190;
export const MAX_CRUSH_MASS_TONNES = 280;
export const MAX_TRAIN_PASSENGER_CAPACITY = 1200;
const SIM_UNIT_TO_RIDERS = 6.8;
const HEAVY_LOAD_THRESHOLD_PCT = 80;

export interface IPassengerLoadInput {
  readonly passengersCarried: number;
  readonly stationIndex: number;
  readonly challengeId: ChallengeId | null;
  readonly netAccelerationMs2: number;
  readonly curvatureRadPerM: number;
  readonly speedMs: number;
  readonly skipStations: boolean;
}

export interface IPassengerLoadState {
  readonly onboardCount: number;
  readonly maxCapacity: number;
  readonly occupancyPercent: number;
  readonly emptyMassTonnes: number;
  readonly maxMassTonnes: number;
  readonly massTonnes: number;
  readonly massMultiplier: number;
  readonly heavyLoadActive: boolean;
  readonly standingSwayRad: number;
  readonly lateralSwayRad: number;
  readonly matchFanRatio: number;
}

export interface IPassengerLoadCalculator {
  compute(input: IPassengerLoadInput): IPassengerLoadState;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function computeSwayAngles(input: IPassengerLoadInput): { readonly pitchRad: number; readonly rollRad: number } {
  const pitchRad = clamp(-input.netAccelerationMs2 * 0.085, -0.14, 0.14);
  const lateralAccel = input.speedMs * input.speedMs * input.curvatureRadPerM;
  const rollRad = clamp(lateralAccel * 0.045, -0.09, 0.09);
  return { pitchRad, rollRad };
}

function resolveMatchFanRatio(input: IPassengerLoadInput, onboardCount: number): number {
  if (input.challengeId !== 'stadium_match' || onboardCount <= 0) return 0;
  return input.stationIndex >= 7 || onboardCount >= 450 ? 0.85 : 0.2;
}

export function computePassengerLoadState(input: IPassengerLoadInput): IPassengerLoadState {
  if (input.skipStations || input.passengersCarried <= 0) {
    const sway = computeSwayAngles(input);
    return {
      onboardCount: 0,
      maxCapacity: MAX_TRAIN_PASSENGER_CAPACITY,
      occupancyPercent: 0,
      emptyMassTonnes: EMPTY_TRAIN_MASS_TONNES,
      maxMassTonnes: MAX_CRUSH_MASS_TONNES,
      massTonnes: EMPTY_TRAIN_MASS_TONNES,
      massMultiplier: 1.0,
      heavyLoadActive: false,
      standingSwayRad: sway.pitchRad,
      lateralSwayRad: sway.rollRad,
      matchFanRatio: 0,
    };
  }
  const onboardCount = Math.min(MAX_TRAIN_PASSENGER_CAPACITY, Math.round(input.passengersCarried * SIM_UNIT_TO_RIDERS));
  const ratio = clamp(onboardCount / MAX_TRAIN_PASSENGER_CAPACITY, 0, 1);
  const occupancyPercent = Math.round(ratio * 100);
  const massTonnes = Number((EMPTY_TRAIN_MASS_TONNES + ratio * (MAX_CRUSH_MASS_TONNES - EMPTY_TRAIN_MASS_TONNES)).toFixed(1));
  const massMultiplier = Number((massTonnes / EMPTY_TRAIN_MASS_TONNES).toFixed(3));
  const sway = computeSwayAngles(input);
  return {
    onboardCount,
    maxCapacity: MAX_TRAIN_PASSENGER_CAPACITY,
    occupancyPercent,
    emptyMassTonnes: EMPTY_TRAIN_MASS_TONNES,
    maxMassTonnes: MAX_CRUSH_MASS_TONNES,
    massTonnes,
    massMultiplier,
    heavyLoadActive: occupancyPercent >= HEAVY_LOAD_THRESHOLD_PCT,
    standingSwayRad: sway.pitchRad,
    lateralSwayRad: sway.rollRad,
    matchFanRatio: resolveMatchFanRatio(input, onboardCount),
  };
}

export class PassengerLoadCalculator implements IPassengerLoadCalculator {
  public compute(input: IPassengerLoadInput): IPassengerLoadState {
    return computePassengerLoadState(input);
  }
}
