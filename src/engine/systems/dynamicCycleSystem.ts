import {
  resolveSkyAtmospherePreset,
  type ISkyAtmospherePreset,
} from './skyAtmosphereCatalog';
import type { TimeOfDayId } from '../types/stationTypes';
import type { WeatherModeId } from '../types/systemTypes';

export type DynamicTimeRate = 0 | 1 | 10 | 30;

export const DYNAMIC_TIME_RATES: readonly DynamicTimeRate[] = [0, 1, 10, 30];

export interface ICityRhythmProfile {
  readonly hour24: number;
  readonly passengerMultiplier: number;
  readonly targetHeadwaySec: number;
  readonly isRushHour: boolean;
  readonly isNight: boolean;
  readonly sunElevationDeg: number;
  readonly sunAzimuthDeg: number;
  readonly daylightFactor01: number;
  readonly derivedTimeOfDayId: TimeOfDayId;
  readonly halogenFloodlightIntensity: number;
}

export interface IDynamicCycleState {
  readonly timeRate: DynamicTimeRate;
  readonly liveClockSec: number;
  readonly rhythm: ICityRhythmProfile;
}

function wrapClockSec(clockSec: number): number {
  return ((clockSec % 86400) + 86400) % 86400;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

function lerpHex(hexA: number, hexB: number, t: number): number {
  const k = Math.max(0, Math.min(1, t));
  const r = Math.round(lerp((hexA >> 16) & 255, (hexB >> 16) & 255, k));
  const g = Math.round(lerp((hexA >> 8) & 255, (hexB >> 8) & 255, k));
  const b = Math.round(lerp(hexA & 255, hexB & 255, k));
  return (r << 16) | (g << 8) | b;
}

function computeSunAngles(hour24: number): { readonly elevDeg: number; readonly azimDeg: number; readonly day01: number } {
  const solarPhase = ((hour24 - 6) / 12) * Math.PI;
  const rawElev = Math.sin(solarPhase) * 52;
  const elevDeg = hour24 >= 5.2 && hour24 <= 20.5 ? Math.max(-6, rawElev) : -10;
  const azimDeg = 95 + ((hour24 - 6) / 14) * 175;
  const day01 = Math.max(0, Math.min(1, (elevDeg + 4) / 28));
  return { elevDeg, azimDeg, day01 };
}

function deriveTimeOfDayId(hour24: number): TimeOfDayId {
  if (hour24 >= 23.0 || hour24 < 5.5) return 'night_service';
  if (hour24 >= 19.5) return 'evening';
  if (hour24 >= 16.5) return 'sunset';
  if (hour24 >= 10.0) return 'midday';
  return 'rush';
}

function computePassengerAndHeadway(hour24: number): {
  readonly passengerMultiplier: number;
  readonly targetHeadwaySec: number;
  readonly isRushHour: boolean;
} {
  const morningPeak = hour24 >= 7.0 && hour24 <= 9.0;
  const afternoonPeak = hour24 >= 16.0 && hour24 <= 18.5;
  if (morningPeak || afternoonPeak) {
    return { passengerMultiplier: 1.55, targetHeadwaySec: 150, isRushHour: true };
  }
  if ((hour24 >= 6.0 && hour24 < 7.0) || (hour24 > 9.0 && hour24 < 16.0)) {
    return { passengerMultiplier: 1.05, targetHeadwaySec: 240, isRushHour: false };
  }
  if (hour24 > 18.5 && hour24 < 21.5) {
    return { passengerMultiplier: 0.72, targetHeadwaySec: 330, isRushHour: false };
  }
  return { passengerMultiplier: 0.34, targetHeadwaySec: 440, isRushHour: false };
}

export function advanceDynamicClockSec(
  baseStartClockSec: number,
  elapsedSec: number,
  rate: DynamicTimeRate,
): number {
  const effectiveScale = rate === 0 ? 1 : rate;
  return wrapClockSec(baseStartClockSec + Math.max(0, elapsedSec) * effectiveScale);
}

export function computeCityRhythmForClockSec(clockSec: number): ICityRhythmProfile {
  const hour24 = wrapClockSec(clockSec) / 3600;
  const sun = computeSunAngles(hour24);
  const flow = computePassengerAndHeadway(hour24);
  const isNight = hour24 >= 20.0 || hour24 < 5.75;
  const halogenFloodlightIntensity = Number((0.08 + (1 - sun.day01) * 1.95).toFixed(2));
  return {
    hour24,
    passengerMultiplier: flow.passengerMultiplier,
    targetHeadwaySec: flow.targetHeadwaySec,
    isRushHour: flow.isRushHour,
    isNight,
    sunElevationDeg: Number(sun.elevDeg.toFixed(1)),
    sunAzimuthDeg: Number(sun.azimDeg.toFixed(1)),
    daylightFactor01: Number(sun.day01.toFixed(3)),
    derivedTimeOfDayId: deriveTimeOfDayId(hour24),
    halogenFloodlightIntensity,
  };
}

interface ISkyAnchor {
  readonly hour: number;
  readonly id: TimeOfDayId;
}

const SKY_ANCHORS: readonly ISkyAnchor[] = [
  { hour: 0.0, id: 'night_service' },
  { hour: 4.5, id: 'night_service' },
  { hour: 7.5, id: 'rush' },
  { hour: 12.5, id: 'midday' },
  { hour: 17.8, id: 'sunset' },
  { hour: 20.6, id: 'evening' },
  { hour: 23.5, id: 'night_service' },
  { hour: 24.0, id: 'night_service' },
];

function blendSkyPresets(
  a: ISkyAtmospherePreset,
  b: ISkyAtmospherePreset,
  t: number,
  sunElevDeg: number,
  sunAzimDeg: number,
): ISkyAtmospherePreset {
  return {
    turbidity: lerp(a.turbidity, b.turbidity, t),
    rayleigh: lerp(a.rayleigh, b.rayleigh, t),
    mieCoefficient: lerp(a.mieCoefficient, b.mieCoefficient, t),
    mieDirectionalG: lerp(a.mieDirectionalG, b.mieDirectionalG, t),
    sunElevationDeg: sunElevDeg,
    sunAzimuthDeg: sunAzimDeg,
    cloudCoverage: lerp(a.cloudCoverage, b.cloudCoverage, t),
    cloudDensity: lerp(a.cloudDensity, b.cloudDensity, t),
    showSunDisc: sunElevDeg > 1.5 && (a.showSunDisc || b.showSunDisc),
    sunIntensity: lerp(a.sunIntensity, b.sunIntensity, t),
    sunColorHex: lerpHex(a.sunColorHex, b.sunColorHex, t),
    hemiIntensity: lerp(a.hemiIntensity, b.hemiIntensity, t),
    hemiSkyHex: lerpHex(a.hemiSkyHex, b.hemiSkyHex, t),
    hemiGroundHex: lerpHex(a.hemiGroundHex, b.hemiGroundHex, t),
    outdoorFogHex: lerpHex(a.outdoorFogHex, b.outdoorFogHex, t),
    outdoorFogDensity: lerp(a.outdoorFogDensity, b.outdoorFogDensity, t),
    envIntensity: lerp(a.envIntensity, b.envIntensity, t),
    starOpacity: lerp(a.starOpacity, b.starOpacity, t),
    halogenGlowIntensity: lerp(a.halogenGlowIntensity, b.halogenGlowIntensity, t),
    portalMistOpacity: lerp(a.portalMistOpacity, b.portalMistOpacity, t),
  };
}

export function resolveDynamicSkyAtmosphere(
  clockSec: number,
  weatherMode: WeatherModeId,
): ISkyAtmospherePreset {
  const hour = wrapClockSec(clockSec) / 3600;
  const sun = computeSunAngles(hour);
  for (let i = 0; i < SKY_ANCHORS.length - 1; i += 1) {
    const start = SKY_ANCHORS[i];
    const end = SKY_ANCHORS[i + 1];
    if (hour >= start.hour && hour <= end.hour) {
      const span = Math.max(0.01, end.hour - start.hour);
      const t = (hour - start.hour) / span;
      const presetA = resolveSkyAtmospherePreset(start.id, weatherMode);
      const presetB = resolveSkyAtmospherePreset(end.id, weatherMode);
      return blendSkyPresets(presetA, presetB, t, sun.elevDeg, sun.azimDeg);
    }
  }
  return resolveSkyAtmospherePreset('midday', weatherMode);
}
