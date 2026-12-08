import type { TimeOfDayId } from '../types/stationTypes';
import type { WeatherModeId } from '../types/systemTypes';

export interface ISunDirectionVec {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface ISkyAtmospherePreset {
  readonly sunElevationDeg: number;
  readonly sunAzimuthDeg: number;
  readonly turbidity: number;
  readonly rayleigh: number;
  readonly mieCoefficient: number;
  readonly mieDirectionalG: number;
  readonly cloudCoverage: number;
  readonly cloudDensity: number;
  readonly showSunDisc: boolean;
  readonly sunColorHex: number;
  readonly sunIntensity: number;
  readonly hemiSkyHex: number;
  readonly hemiGroundHex: number;
  readonly hemiIntensity: number;
  readonly outdoorFogHex: number;
  readonly outdoorFogDensity: number;
  readonly envIntensity: number;
  readonly starOpacity: number;
  readonly halogenGlowIntensity: number;
  readonly portalMistOpacity: number;
}

const BASE_SKY_PRESETS: Readonly<Record<TimeOfDayId, ISkyAtmospherePreset>> = {
  rush: {
    sunElevationDeg: 14, sunAzimuthDeg: 118, turbidity: 4.8, rayleigh: 2.25,
    mieCoefficient: 0.008, mieDirectionalG: 0.84, cloudCoverage: 0.34, cloudDensity: 0.38,
    showSunDisc: true, sunColorHex: 0xffd29d, sunIntensity: 1.05, hemiSkyHex: 0xdbeafe,
    hemiGroundHex: 0x525245, hemiIntensity: 0.56, outdoorFogHex: 0xdccbb8, outdoorFogDensity: 0.0016,
    envIntensity: 0.42, starOpacity: 0, halogenGlowIntensity: 0.08, portalMistOpacity: 0.18,
  },
  midday: {
    sunElevationDeg: 52, sunAzimuthDeg: 162, turbidity: 2.4, rayleigh: 1.15,
    mieCoefficient: 0.004, mieDirectionalG: 0.78, cloudCoverage: 0.28, cloudDensity: 0.32,
    showSunDisc: true, sunColorHex: 0xfff7e8, sunIntensity: 1.15, hemiSkyHex: 0xcbe4ff,
    hemiGroundHex: 0x4b5c46, hemiIntensity: 0.64, outdoorFogHex: 0xc4ddf5, outdoorFogDensity: 0.0012,
    envIntensity: 0.44, starOpacity: 0, halogenGlowIntensity: 0, portalMistOpacity: 0.05,
  },
  sunset: {
    sunElevationDeg: 4.5, sunAzimuthDeg: 258, turbidity: 8.6, rayleigh: 3.4,
    mieCoefficient: 0.015, mieDirectionalG: 0.88, cloudCoverage: 0.46, cloudDensity: 0.52,
    showSunDisc: true, sunColorHex: 0xff8c52, sunIntensity: 0.85, hemiSkyHex: 0x9b7bb8,
    hemiGroundHex: 0x3b2c32, hemiIntensity: 0.44, outdoorFogHex: 0x7a516c, outdoorFogDensity: 0.0021,
    envIntensity: 0.34, starOpacity: 0.16, halogenGlowIntensity: 0.32, portalMistOpacity: 0.14,
  },
  evening: {
    sunElevationDeg: -4.5, sunAzimuthDeg: 282, turbidity: 6.0, rayleigh: 1.6,
    mieCoefficient: 0.006, mieDirectionalG: 0.8, cloudCoverage: 0.38, cloudDensity: 0.44,
    showSunDisc: false, sunColorHex: 0x93c5fd, sunIntensity: 0.24, hemiSkyHex: 0x3a5284,
    hemiGroundHex: 0x161d2e, hemiIntensity: 0.3, outdoorFogHex: 0x162442, outdoorFogDensity: 0.0023,
    envIntensity: 0.24, starOpacity: 0.68, halogenGlowIntensity: 0.48, portalMistOpacity: 0.1,
  },
  night_service: {
    sunElevationDeg: -14, sunAzimuthDeg: 310, turbidity: 2.0, rayleigh: 0.32,
    mieCoefficient: 0.002, mieDirectionalG: 0.72, cloudCoverage: 0.22, cloudDensity: 0.3,
    showSunDisc: false, sunColorHex: 0x7aa2d8, sunIntensity: 0.14, hemiSkyHex: 0x263961,
    hemiGroundHex: 0x0f1522, hemiIntensity: 0.22, outdoorFogHex: 0x0c1528, outdoorFogDensity: 0.0029,
    envIntensity: 0.18, starOpacity: 0.92, halogenGlowIntensity: 0.62, portalMistOpacity: 0.12,
  },
};

export function isNightOrEveningTime(timeOfDayId: TimeOfDayId): boolean {
  return timeOfDayId === 'evening' || timeOfDayId === 'night_service';
}

export function computeSunDirectionVector(elevationDeg: number, azimuthDeg: number): ISunDirectionVec {
  const phi = ((90 - elevationDeg) * Math.PI) / 180;
  const theta = (azimuthDeg * Math.PI) / 180;
  const sinPhi = Math.sin(phi);
  return { x: sinPhi * Math.sin(theta), y: Math.cos(phi), z: sinPhi * Math.cos(theta) };
}

function applyRainAtmosphere(base: ISkyAtmospherePreset, dark: boolean): ISkyAtmospherePreset {
  return {
    ...base,
    turbidity: Math.min(14, base.turbidity + 4.8),
    rayleigh: Math.max(0.25, base.rayleigh * 0.58),
    mieCoefficient: Math.min(0.03, base.mieCoefficient + 0.01),
    cloudCoverage: Math.min(0.92, base.cloudCoverage + 0.46),
    cloudDensity: Math.min(0.92, base.cloudDensity + 0.42),
    showSunDisc: false,
    sunColorHex: dark ? 0x64748b : 0xb8c7d9,
    sunIntensity: base.sunIntensity * (dark ? 0.5 : 0.36),
    hemiSkyHex: dark ? 0x2a3952 : 0x8ea0b5,
    hemiIntensity: base.hemiIntensity * (dark ? 0.85 : 0.78),
    outdoorFogHex: dark ? 0x16202e : 0x8595a8,
    outdoorFogDensity: dark ? 0.0046 : 0.0041,
    starOpacity: base.starOpacity * 0.15,
    halogenGlowIntensity: Math.min(0.72, base.halogenGlowIntensity + (dark ? 0.1 : 0.12)),
    portalMistOpacity: Math.min(0.28, base.portalMistOpacity + 0.1),
  };
}

function applySnowAtmosphere(base: ISkyAtmospherePreset, dark: boolean): ISkyAtmospherePreset {
  return {
    ...base,
    turbidity: Math.min(12, base.turbidity + 3.2),
    rayleigh: Math.max(0.3, base.rayleigh * 0.7),
    cloudCoverage: Math.min(0.88, base.cloudCoverage + 0.4),
    cloudDensity: Math.min(0.86, base.cloudDensity + 0.35),
    showSunDisc: false,
    sunColorHex: dark ? 0x94a3b8 : 0xe2ecf8,
    sunIntensity: base.sunIntensity * (dark ? 0.6 : 0.45),
    hemiSkyHex: dark ? 0x3b4d6d : 0xdfe9f5,
    hemiGroundHex: dark ? 0x263144 : 0xcbd5e1,
    hemiIntensity: base.hemiIntensity * (dark ? 0.92 : 0.88),
    outdoorFogHex: dark ? 0x1d293b : 0xd6e2f0,
    outdoorFogDensity: dark ? 0.0045 : 0.0043,
    starOpacity: base.starOpacity * 0.12,
    halogenGlowIntensity: Math.min(0.7, base.halogenGlowIntensity + (dark ? 0.08 : 0.08)),
    portalMistOpacity: Math.min(0.25, base.portalMistOpacity + 0.08),
  };
}

export function resolveSkyAtmospherePreset(
  timeOfDayId: TimeOfDayId,
  weatherMode: WeatherModeId,
): ISkyAtmospherePreset {
  const base = BASE_SKY_PRESETS[timeOfDayId] ?? BASE_SKY_PRESETS.rush;
  if (weatherMode === 'clear') return base;
  const dark = isNightOrEveningTime(timeOfDayId);
  return weatherMode === 'snow' ? applySnowAtmosphere(base, dark) : applyRainAtmosphere(base, dark);
}
