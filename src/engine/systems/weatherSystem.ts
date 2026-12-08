import { M1_TUNNEL_PORTAL_M } from '../tracks/trackAlignmentZones';
import { DynamicWeatherEngine } from './dynamicWeatherEngine';
import type { DynamicWeatherStageId, IWeatherState, WeatherModeId, WheelSlipKind } from '../types/systemTypes';

export interface IWeatherStepResult {
  readonly wiperSweepTick: boolean;
  readonly brakeGripMultiplier: number;
  readonly tractionGripMultiplier: number;
  readonly wspValveHiss: boolean;
  readonly thunderRumbleTriggered?: boolean;
  readonly state: IWeatherState;
}

export interface IWeatherController {
  setMode(mode: WeatherModeId): void;
  getMode(): WeatherModeId;
  reset(): void;
  refillSand?(): void;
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
const SAND_DEPLETION_PER_SEC = 5.5;
const WSP_VALVE_PULSE_INTERVAL_SEC = 0.42;

function resolveWheelSlipKind(
  wetOrSlippery: boolean, isSnow: boolean, speedKmh: number, throttle: number,
  serviceBrake: number, emergencyBrake: boolean, gradePercent: number, sanderEffective: boolean,
): WheelSlipKind {
  if (sanderEffective) return 'none';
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
  wetRails: boolean, wetness: number, slipperyAlert: boolean, isSnow: boolean, gradePercent: number, sanderEffective: boolean,
): number {
  const wetTarget = isSnow ? 0.62 : 0.72;
  const base = wetRails ? 1.0 - (1.0 - wetTarget) * Math.max(0.35, wetness) : slipperyAlert ? 0.74 : 1.0;
  const gradePenalty = Math.abs(gradePercent) >= 1.8 ? Math.min(0.16, (Math.abs(gradePercent) - 1.5) * 0.07) : 0;
  const raw = Math.max(0.48, base - gradePenalty);
  return Number((sanderEffective ? Math.min(0.98, raw + 0.26) : raw).toFixed(2));
}

function computePhysicalFrictionMu(
  outdoorBlend: number, wetRails: boolean, wetness: number, slipperyAlert: boolean, isSnow: boolean,
  gradePercent: number, sanderEffective: boolean,
): number {
  const dryMu = outdoorBlend < 0.25 ? 0.32 : 0.29;
  let mu = dryMu;
  if (wetRails) {
    const wetMu = isSnow ? 0.14 : 0.17;
    mu = dryMu - (dryMu - wetMu) * Math.max(0.25, wetness);
  } else if (slipperyAlert) {
    mu = 0.18;
  }
  const gradePenalty = Math.abs(gradePercent) >= 1.8 ? Math.min(0.03, (Math.abs(gradePercent) - 1.5) * 0.015) : 0;
  mu = Math.max(0.12, mu - gradePenalty);
  if (sanderEffective) mu = Math.min(0.32, mu + 0.10);
  return Number(mu.toFixed(2));
}

export class MetroWeatherSystem implements IWeatherController {
  private mode: WeatherModeId = 'clear';
  private readonly dynEngine = new DynamicWeatherEngine();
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
  private frictionMu = 0.32;
  private sandLevelPercent = 100;
  private wheelSlipIntensity = 0;
  private wspValveCooldownSec = 0;
  private dynamicStage: DynamicWeatherStageId = 'clear_sky';
  private wetness = 0;
  private lightningFlashIntensity = 0;
  private thunderCountdownSec = 0;

  public setMode(mode: WeatherModeId): void {
    this.mode = mode;
    this.dynEngine.reset(mode);
    this.wetness = this.dynEngine.getWetness();
    if (mode === 'clear' || mode === 'dynamic') {
      this.rainIntensity = 0; this.snowIntensity = 0; this.frostIntensity = 0;
      this.wetRailsActive = false; this.wheelSlipActive = false;
      this.wheelSlipKind = 'none'; this.adhesionCoeff = 1.0; this.frictionMu = 0.32;
    } else if (mode === 'rain') {
      this.snowIntensity = 0; this.frostIntensity = 0;
    } else if (mode === 'snow') {
      this.rainIntensity = 0; this.frostIntensity = Math.max(this.frostIntensity, 0.42);
    }
  }

  public getMode(): WeatherModeId {
    return this.mode;
  }

  public refillSand(): void {
    this.sandLevelPercent = 100;
  }

  public reset(): void {
    this.dynEngine.reset(this.mode);
    this.wetness = this.dynEngine.getWetness();
    this.dynamicStage = this.mode === 'rain' ? 'thunderstorm' : this.mode === 'snow' ? 'snow_squall' : 'clear_sky';
    this.lightningFlashIntensity = 0;
    this.thunderCountdownSec = 0;
    this.wipersOn = false; this.wiperCycleRad = 0; this.wiperPhaseRad = 0; this.lastCycleHalf = 0;
    this.rainIntensity = 0; this.snowIntensity = 0;
    this.frostIntensity = this.mode === 'snow' ? 0.42 : 0;
    this.wetRailsActive = false; this.wheelSlipActive = false;
    this.wheelSlipKind = 'none'; this.sanderActive = false; this.adhesionCoeff = 1.0;
    this.frictionMu = 0.32; this.sandLevelPercent = 100; this.wheelSlipIntensity = 0;
    this.wspValveCooldownSec = 0;
  }

  public step(
    hasSurfaceStart: boolean, positionM: number, outdoorBlend: number, speedKmh: number,
    serviceBrake: number, emergencyBrake: boolean, toggleWipersPressed: boolean, dtSec: number,
    throttle = 0, gradePercent = 0, sanderActive = false, slipperyRailsAlert = false,
  ): IWeatherStepResult {
    if (toggleWipersPressed) this.wipersOn = !this.wipersOn;
    const dt = Math.max(0, Math.min(dtSec, 0.05));
    const clampedOutdoor = Math.max(0, Math.min(1, outdoorBlend));
    const dynOut = this.dynEngine.step(this.mode, dt);
    this.dynamicStage = dynOut.dynamicStage;
    this.wetness = dynOut.wetness;
    this.lightningFlashIntensity = dynOut.lightningFlashIntensity * clampedOutdoor;
    this.thunderCountdownSec = dynOut.thunderCountdownSec;
    const isSnow = this.mode === 'snow' || this.dynamicStage === 'snow_squall';
    this.rainIntensity = Number((dynOut.rainFactor * clampedOutdoor).toFixed(3));
    this.snowIntensity = Number((dynOut.snowFactor * clampedOutdoor).toFixed(3));
    this.updateFrostIntensity(isSnow, clampedOutdoor, dt);
    const carryoverM = isSnow ? SNOW_TUNNEL_CARRYOVER_M : WET_TUNNEL_CARRYOVER_M;
    this.wetRailsActive = this.wetness >= 0.15 && hasSurfaceStart && positionM <= M1_TUNNEL_PORTAL_M + carryoverM;
    this.sanderActive = Boolean(sanderActive) && this.sandLevelPercent > 0.05;
    if (this.sanderActive) {
      this.sandLevelPercent = Math.max(0, this.sandLevelPercent - dt * SAND_DEPLETION_PER_SEC);
    }
    const wetOrSlip = this.wetRailsActive || slipperyRailsAlert;
    this.wheelSlipKind = resolveWheelSlipKind(wetOrSlip, isSnow, speedKmh, throttle, serviceBrake, emergencyBrake, gradePercent, this.sanderActive);
    this.wheelSlipActive = this.wheelSlipKind !== 'none';
    this.wheelSlipIntensity = this.computeSlipIntensity(throttle, serviceBrake, emergencyBrake);
    this.adhesionCoeff = computeAdhesionCoeff(this.wetRailsActive, this.wetness, slipperyRailsAlert, isSnow, gradePercent, this.sanderActive);
    this.frictionMu = computePhysicalFrictionMu(clampedOutdoor, this.wetRailsActive, this.wetness, slipperyRailsAlert, isSnow, gradePercent, this.sanderActive);
    const wspValveHiss = this.updateWspValvePulse(speedKmh, dt);
    const wiperSweepTick = this.updateWipers(dt);
    return {
      wiperSweepTick, wspValveHiss,
      thunderRumbleTriggered: dynOut.thunderRumbleTriggered,
      brakeGripMultiplier: this.resolveBrakeGrip(isSnow, slipperyRailsAlert),
      tractionGripMultiplier: this.resolveTractionGrip(isSnow),
      state: this.getState(),
    };
  }

  public getState(): IWeatherState {
    const roundedSand = Math.round(this.sandLevelPercent * 10) / 10;
    return {
      mode: this.mode, wipersOn: this.wipersOn, wiperPhaseRad: this.wiperPhaseRad,
      rainIntensity: this.rainIntensity, snowIntensity: this.snowIntensity,
      frostIntensity: Number(this.frostIntensity.toFixed(3)),
      wetRailsActive: this.wetRailsActive, wheelSlipActive: this.wheelSlipActive,
      wheelSlipKind: this.wheelSlipKind, sanderActive: this.sanderActive, adhesionCoeff: this.adhesionCoeff,
      frictionMu: this.frictionMu, sandLevelPercent: roundedSand, sandEmpty: roundedSand <= 0.1,
      wspActive: this.wheelSlipKind === 'slide', wheelSlipIntensity: this.wheelSlipIntensity,
      wetness: this.wetness, dynamicStage: this.dynamicStage,
      lightningFlashIntensity: Number(this.lightningFlashIntensity.toFixed(3)),
      thunderCountdownSec: this.thunderCountdownSec,
    };
  }

  private computeSlipIntensity(throttle: number, serviceBrake: number, emergencyBrake: boolean): number {
    if (this.wheelSlipKind === 'slip') return Number(Math.min(1, 0.45 + throttle * 0.55).toFixed(2));
    if (this.wheelSlipKind === 'slide') return Number(Math.min(1, emergencyBrake ? 1 : 0.4 + serviceBrake * 0.6).toFixed(2));
    return 0;
  }

  private updateWspValvePulse(speedKmh: number, dt: number): boolean {
    if (this.wheelSlipKind !== 'slide' || speedKmh <= 6) {
      this.wspValveCooldownSec = 0; return false;
    }
    this.wspValveCooldownSec -= dt;
    if (this.wspValveCooldownSec <= 0) {
      this.wspValveCooldownSec = WSP_VALVE_PULSE_INTERVAL_SEC; return true;
    }
    return false;
  }

  private resolveBrakeGrip(isSnow: boolean, slipperyAlert: boolean): number {
    if (!this.wetRailsActive && !slipperyAlert) return this.wheelSlipKind === 'slide' ? 0.85 : 1.0;
    if (this.sanderActive) return isSnow ? SANDED_SNOW_GRIP_MULTIPLIER : SANDED_WET_GRIP_MULTIPLIER;
    if (!this.wetRailsActive && slipperyAlert) return 0.82;
    const wetMult = isSnow ? SNOW_RAIL_GRIP_MULTIPLIER : WET_RAIL_GRIP_MULTIPLIER;
    return Number((1.0 - (1.0 - wetMult) * Math.max(0.35, this.wetness)).toFixed(2));
  }

  private resolveTractionGrip(isSnow: boolean): number {
    if (this.sanderActive || this.wheelSlipKind !== 'slip') return 1.0;
    return isSnow ? 0.54 : 0.64;
  }

  private updateFrostIntensity(isSnow: boolean, clampedOutdoor: number, dt: number): void {
    if (!isSnow) { this.frostIntensity = 0; return; }
    if (this.wipersOn) this.frostIntensity = Math.max(0.06, this.frostIntensity - dt * 0.35);
    else if (clampedOutdoor > 0.05) {
      const target = Math.min(0.85, 0.32 + clampedOutdoor * 0.48);
      this.frostIntensity = Math.min(target, this.frostIntensity + dt * (0.12 + clampedOutdoor * 0.14));
    } else this.frostIntensity = Math.max(0, this.frostIntensity - dt * 0.06);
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
    } else this.wiperPhaseRad = 0;
    return false;
  }
}
