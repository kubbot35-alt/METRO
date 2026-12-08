import type { TimeOfDayId } from '../types/stationTypes';
import type { WeatherModeId } from '../types/trainTypes';
import { clamp01 } from '../types/units';

export interface ICabLightSweepInput {
  readonly positionM: number;
  readonly speedKmh: number;
  readonly outdoorBlend: number;
  readonly stationDistanceDeltaM: number;
  readonly stationAccentHex: number;
  readonly timeOfDayId: TimeOfDayId;
  readonly weatherMode: WeatherModeId;
  readonly cabLightOn: boolean;
  readonly sunVisorDown: boolean;
  readonly powerOutageActive: boolean;
}

export interface ICabLightSweepState {
  readonly tunnelSweepIntensity: number;
  readonly tunnelSweepX: number;
  readonly emergencyExitPulse: number;
  readonly stationWashIntensity: number;
  readonly stationWashHex: number;
  readonly sunSweepIntensity: number;
  readonly sunSweepX: number;
  readonly sunSweepColorHex: number;
  readonly visorGlareMultiplier: number;
  readonly windshieldReflectionOpacity: number;
}

export interface ICabLightSweepCalculator {
  compute(input: ICabLightSweepInput): ICabLightSweepState;
}

const TUNNEL_LAMP_SPACING_M = 28;
const EXIT_SIGN_SPACING_M = 112;

function resolveSunSweepProfile(
  timeOfDayId: TimeOfDayId,
  weatherMode: WeatherModeId,
): { hex: number; base: number; xOffset: number } {
  const weatherAtten = weatherMode === 'rain' ? 0.42 : weatherMode === 'snow' ? 0.56 : 1;
  if (timeOfDayId === 'rush') return { hex: 0xffc875, base: 1.15 * weatherAtten, xOffset: -0.58 };
  if (timeOfDayId === 'sunset') return { hex: 0xff8c42, base: 1.25 * weatherAtten, xOffset: 0.62 };
  if (timeOfDayId === 'midday') return { hex: 0xfff8e6, base: 1.05 * weatherAtten, xOffset: 0.14 };
  if (timeOfDayId === 'evening') return { hex: 0x818cf8, base: 0.34 * weatherAtten, xOffset: -0.25 };
  return { hex: 0x93c5fd, base: 0.48 * weatherAtten, xOffset: 0.28 };
}

function computeTunnelAndStationMetrics(
  positionM: number,
  stationDistanceDeltaM: number,
  outdoorBlend: number,
  powerOutageActive: boolean,
): {
  tunnelSweepIntensity: number;
  tunnelSweepX: number;
  emergencyExitPulse: number;
  stationWashIntensity: number;
} {
  const inTunnel = 1 - clamp01(outdoorBlend);
  const stationWashIntensity = clamp01(1 - Math.abs(stationDistanceDeltaM) / 84) * inTunnel;
  const undergroundOnly = inTunnel * (1 - stationWashIntensity * 0.85);
  const lampPhase = ((positionM % TUNNEL_LAMP_SPACING_M) + TUNNEL_LAMP_SPACING_M) % TUNNEL_LAMP_SPACING_M;
  const lampNorm = lampPhase / TUNNEL_LAMP_SPACING_M;
  const tunnelSweepIntensity = powerOutageActive
    ? 0.08 * undergroundOnly
    : Math.pow(Math.max(0, Math.sin(lampNorm * Math.PI)), 2.2) * undergroundOnly;
  const tunnelSweepX = (lampNorm - 0.5) * 1.9;
  const exitNorm =
    (((positionM % EXIT_SIGN_SPACING_M) + EXIT_SIGN_SPACING_M) % EXIT_SIGN_SPACING_M) / EXIT_SIGN_SPACING_M;
  const emergencyExitPulse = Math.pow(Math.max(0, 1 - Math.abs(exitNorm - 0.5) * 14), 2) * undergroundOnly;
  return { tunnelSweepIntensity, tunnelSweepX, emergencyExitPulse, stationWashIntensity };
}

export class CabLightSweepCalculator implements ICabLightSweepCalculator {
  public compute(input: ICabLightSweepInput): ICabLightSweepState {
    const out = clamp01(input.outdoorBlend);
    const tunnel = computeTunnelAndStationMetrics(
      input.positionM,
      input.stationDistanceDeltaM,
      out,
      input.powerOutageActive,
    );
    const sunProfile = resolveSunSweepProfile(input.timeOfDayId, input.weatherMode);
    const visorGlareMultiplier = input.sunVisorDown ? 0.32 : 1.0;
    const cabBoost = input.cabLightOn ? 0.28 : 0.05;
    const windshieldReflectionOpacity = 0.04 + (1 - out) * (cabBoost + tunnel.tunnelSweepIntensity * 0.06);
    return {
      ...tunnel,
      stationWashHex: input.stationAccentHex,
      sunSweepIntensity: sunProfile.base * out * visorGlareMultiplier,
      sunSweepX: sunProfile.xOffset + Math.sin(input.positionM * 0.014) * 0.36,
      sunSweepColorHex: sunProfile.hex,
      visorGlareMultiplier,
      windshieldReflectionOpacity,
    };
  }
}
