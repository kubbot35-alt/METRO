import { M1_TUNNEL_PORTAL_M } from './trackAlignment';
import type { IWeatherState, WeatherModeId, WheelSlipKind } from './types';

export interface IWeatherStepResult {
  readonly wiperSweepTick: boolean;
  readonly brakeGripMultiplier: number;
  readonly tractionGripMultiplier: number;
  readonly state: IWeatherState;
}

export interface IWeatherController {
  setMode(mode: WeatherModeId): void;
  getMode(): WeatherModeId;
  reset(): void;
  step(
    hasSurfaceStart: boolean, positionM: number, outdoorBlend: number, speedKmh: number,
    serviceBrake: number, emergencyBrake: boolean, toggleWipersPressed: boolean, dtSec: number,
    throttle?: number, gradePercent?: number, sanderActive?: boolean, slipperyRailsAlert?: boolean,
  ): IWeatherStepResult;
  getState(): IWeatherState;
}

const WET_TUNNEL_CARRYOVER_M = 150;
const SNOW_TUNNEL_CARRYOVER_M = 200;
const WET_RAIL_GRIP_MULTIPLIER = 0.83;
const SNOW_RAIL_GRIP_MULTIPLIER = 0.76;
const SANDED_WET_GRIP_MULTIPLIER = 0.96;
const SANDED_SNOW_GRIP_MULTIPLIER = 0.93;
const WIPER_ANGULAR_SPEED_RAD_S = 3.1;

function resolveWheelSlipKind(
  wetOrSlippery: boolean, isSnow: boolean, speedKmh: number, throttle: number,
  serviceBrake: number, emergencyBrake: boolean, gradePercent: number, sanderActive: boolean,
): WheelSlipKind {
  if (sanderActive) return 'none';
  const brakeThresh = isSnow ? 0.35 : 0.45;
  const steepDownBrake = gradePercent <= -2.2 && (emergencyBrake || serviceBrake >= 0.65);
  if ((wetOrSlippery && (emergencyBrake || serviceBrake >= brakeThresh) || steepDownBrake) && speedKmh >= 5) {
    return 'slide';
  }
  const wetSpinThresh = isSnow ? 0.50 : 0.72;
  const wetMinSpeed = isSnow ? 5.0 : 17.5;
  const steepUpSpin = gradePercent >= 2.2 && throttle >= (wetOrSlippery ? 0.44 : 0.76) && speedKmh >= 2.0;
  if (!emergencyBrake && serviceBrake < 0.05 && ((wetOrSlippery && throttle >= wetSpinThresh && speedKmh >= wetMinSpeed) || steepUpSpin)) {
    return 'slip';
  }
  return 'none';
}

function computeAdhesionCoeff(
  wetRails: boolean, slipperyAlert: boolean, isSnow: boolean, gradePercent: number, sanderActive: boolean,
): number {
  const base = wetRails ? (isSnow ? 0.62 : 0.72) : slipperyAlert ? 0.74 : 1.0;
  const gradePenalty = Math.abs(gradePercent) >= 1.8 ? Math.min(0.16, (Math.abs(gradePercent) - 1.5) * 0.07) : 0;
  const raw = Math.max(0.48, base - gradePenalty);
  return Number((sanderActive ? Math.min(0.98, raw + 0.26) : raw).toFixed(2));
}

export class MetroWeatherSystem implements IWeatherController {
  private mode: WeatherModeId = 'clear';
  private wipersOn = false;
  private wiperCycleRad = 0;
  private wiperPhaseRad = 0;
  private lastCycleHalf = 0;
  private rainIntensity = 0;
  private snowIntensity = 0;
  private frostIntensity = 0;
  private wetRailsActive = false;
  private wheelSlipActive = false;
  private wheelSlipKind: WheelSlipKind = 'none';
  private sanderActive = false;
  private adhesionCoeff = 1.0;

  public setMode(mode: WeatherModeId): void {
    this.mode = mode;
    if (mode === 'clear') {
      this.rainIntensity = 0; this.snowIntensity = 0; this.frostIntensity = 0;
      this.wetRailsActive = false; this.wheelSlipActive = false;
      this.wheelSlipKind = 'none'; this.adhesionCoeff = 1.0;
    } else if (mode === 'rain') {
      this.snowIntensity = 0; this.frostIntensity = 0;
    } else if (mode === 'snow') {
      this.rainIntensity = 0; this.frostIntensity = Math.max(this.frostIntensity, 0.42);
    }
  }

  public getMode(): WeatherModeId {
    return this.mode;
  }

  public reset(): void {
    this.wipersOn = false; this.wiperCycleRad = 0; this.wiperPhaseRad = 0; this.lastCycleHalf = 0;
    this.rainIntensity = 0; this.snowIntensity = 0;
    this.frostIntensity = this.mode === 'snow' ? 0.42 : 0;
    this.wetRailsActive = false; this.wheelSlipActive = false;
    this.wheelSlipKind = 'none'; this.sanderActive = false; this.adhesionCoeff = 1.0;
  }

  public step(
    hasSurfaceStart: boolean, positionM: number, outdoorBlend: number, speedKmh: number,
    serviceBrake: number, emergencyBrake: boolean, toggleWipersPressed: boolean, dtSec: number,
    throttle = 0, gradePercent = 0, sanderActive = false, slipperyRailsAlert = false,
  ): IWeatherStepResult {
    if (toggleWipersPressed) this.wipersOn = !this.wipersOn;
    const dt = Math.max(0, Math.min(dtSec, 0.05));
    const clampedOutdoor = Math.max(0, Math.min(1, outdoorBlend));
    const isSnow = this.mode === 'snow';
    this.rainIntensity = this.mode === 'rain' ? clampedOutdoor : 0;
    this.snowIntensity = isSnow ? clampedOutdoor : 0;
    this.updateFrostIntensity(isSnow, clampedOutdoor, dt);
    const carryoverM = isSnow ? SNOW_TUNNEL_CARRYOVER_M : WET_TUNNEL_CARRYOVER_M;
    this.wetRailsActive = (this.mode === 'rain' || isSnow) && hasSurfaceStart && positionM <= M1_TUNNEL_PORTAL_M + carryoverM;
    this.sanderActive = Boolean(sanderActive);
    const wetOrSlip = this.wetRailsActive || slipperyRailsAlert;
    this.wheelSlipKind = resolveWheelSlipKind(wetOrSlip, isSnow, speedKmh, throttle, serviceBrake, emergencyBrake, gradePercent, this.sanderActive);
    this.wheelSlipActive = this.wheelSlipKind !== 'none';
    this.adhesionCoeff = computeAdhesionCoeff(this.wetRailsActive, slipperyRailsAlert, isSnow, gradePercent, this.sanderActive);
    const wiperSweepTick = this.updateWipers(dt);
    return {
      wiperSweepTick,
      brakeGripMultiplier: this.resolveBrakeGrip(isSnow, slipperyRailsAlert),
      tractionGripMultiplier: this.resolveTractionGrip(isSnow),
      state: this.getState(),
    };
  }

  public getState(): IWeatherState {
    return {
      mode: this.mode, wipersOn: this.wipersOn, wiperPhaseRad: this.wiperPhaseRad,
      rainIntensity: this.rainIntensity, snowIntensity: this.snowIntensity,
      frostIntensity: Number(this.frostIntensity.toFixed(3)),
      wetRailsActive: this.wetRailsActive, wheelSlipActive: this.wheelSlipActive,
      wheelSlipKind: this.wheelSlipKind, sanderActive: this.sanderActive, adhesionCoeff: this.adhesionCoeff,
    };
  }

  private resolveBrakeGrip(isSnow: boolean, slipperyAlert: boolean): number {
    if (!this.wetRailsActive && !slipperyAlert) return this.wheelSlipKind === 'slide' ? 0.85 : 1.0;
    if (this.sanderActive) return isSnow ? SANDED_SNOW_GRIP_MULTIPLIER : SANDED_WET_GRIP_MULTIPLIER;
    if (!this.wetRailsActive && slipperyAlert) return 0.82;
    return isSnow ? SNOW_RAIL_GRIP_MULTIPLIER : WET_RAIL_GRIP_MULTIPLIER;
  }

  private resolveTractionGrip(isSnow: boolean): number {
    if (this.sanderActive || this.wheelSlipKind !== 'slip') return 1.0;
    return isSnow ? 0.54 : 0.64;
  }

  private updateFrostIntensity(isSnow: boolean, clampedOutdoor: number, dt: number): void {
    if (!isSnow) { this.frostIntensity = 0; return; }
    if (this.wipersOn) {
      this.frostIntensity = Math.max(0.06, this.frostIntensity - dt * 0.35);
    } else if (clampedOutdoor > 0.05) {
      const target = Math.min(0.85, 0.32 + clampedOutdoor * 0.48);
      this.frostIntensity = Math.min(target, this.frostIntensity + dt * (0.12 + clampedOutdoor * 0.14));
    } else {
      this.frostIntensity = Math.max(0, this.frostIntensity - dt * 0.06);
    }
  }

  private updateWipers(dt: number): boolean {
    if (this.wipersOn) {
      this.wiperCycleRad += dt * WIPER_ANGULAR_SPEED_RAD_S;
      const halfIndex = Math.floor(this.wiperCycleRad / Math.PI);
      const tick = halfIndex > this.lastCycleHalf;
      if (tick) this.lastCycleHalf = halfIndex;
      this.wiperPhaseRad = 0.5 - 0.5 * Math.cos(this.wiperCycleRad);
      return tick;
    }
    if (this.wiperPhaseRad > 0.002) {
      this.wiperPhaseRad = Math.max(0, this.wiperPhaseRad - dt * 1.9);
      this.wiperCycleRad = 0; this.lastCycleHalf = 0;
    } else {
      this.wiperPhaseRad = 0;
    }
    return false;
  }
}
