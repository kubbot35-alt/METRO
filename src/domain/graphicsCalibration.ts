import type {
  GraphicsQualityId,
  ResolutionScaleId,
  TimeOfDayId,
  WeatherModeId,
} from './types';

export const CAMERA_NEAR_PLANE_M = 0.08;
export const CAMERA_FAR_PLANE_M = 1400;
export const RAIL_CROWN_HEIGHT_M = 0.22;
export const MAX_SIMULATION_DT_SEC = 0.05;

export const BLOOM_THRESHOLD = 0.98;
export const BLOOM_STRENGTH_HIGH = 0.12;
export const BLOOM_STRENGTH_ULTRA = 0.12;
export const BLOOM_RADIUS = 0.2;
export const DEFAULT_TONE_MAPPING_EXPOSURE = 0.72;
export const DEFAULT_EXPOSURE_PERCENT = 72;
export const EXPOSURE_PERCENT_MIN = 40;
export const EXPOSURE_PERCENT_MAX = 115;

export const SHADOW_BIAS = -0.0004;
export const SHADOW_NORMAL_BIAS = 0.02;

export interface IResolutionScaleOption {
  readonly id: ResolutionScaleId;
  readonly labelPl: string;
  readonly labelEn: string;
  readonly descPl: string;
  readonly descEn: string;
}

export const RESOLUTION_SCALE_OPTIONS: readonly IResolutionScaleOption[] = [
  {
    id: '75',
    labelPl: '75% Wydajność',
    labelEn: '75% Performance',
    descPl: 'Najwyższy FPS na słabszych GPU i telefonach.',
    descEn: 'Highest FPS on lighter GPUs and phones.',
  },
  {
    id: '100',
    labelPl: '100% Full HD',
    labelEn: '100% Full HD',
    descPl: 'Ostre 1:1 (DPR 1.0) — idealny balans ostrości i FPS.',
    descEn: 'Crisp 1:1 (DPR 1.0) — balanced sharpness and FPS.',
  },
  {
    id: 'native',
    labelPl: 'Natywna / 4K',
    labelEn: 'Native / 4K',
    descPl: 'Pełny devicePixelRatio bez przycinania na monitorach Retina / 4K.',
    descEn: 'Full devicePixelRatio without cap on Retina / 4K displays.',
  },
];

export interface IHardwareViewportHints {
  readonly viewportWidth: number;
  readonly hasCoarsePointer: boolean;
  readonly deviceMemoryGb?: number;
}

export function detectDefaultGraphicsQuality(hints: IHardwareViewportHints): GraphicsQualityId {
  const isCompactMobile = hints.hasCoarsePointer || hints.viewportWidth < 820;
  if (!isCompactMobile) {
    return 'high';
  }
  if (hints.viewportWidth < 460 || (hints.deviceMemoryGb !== undefined && hints.deviceMemoryGb <= 4)) {
    return 'low';
  }
  return 'medium';
}

export function resolveEffectivePixelRatio(
  scale: ResolutionScaleId | undefined,
  presetCap: number,
  devicePixelRatio: number,
  isSoftwareGl: boolean,
): number {
  if (isSoftwareGl) {
    return 1;
  }
  const safeDpr = Number.isFinite(devicePixelRatio) && devicePixelRatio > 0 ? devicePixelRatio : 1;
  if (scale === '75') {
    return 0.75;
  }
  if (scale === '100') {
    return 1.0;
  }
  if (scale === 'native') {
    return Math.max(1, Math.min(4, safeDpr));
  }
  return Math.max(0.75, Math.min(presetCap, safeDpr));
}

export function computeTargetExposure(
  outdoorBlend: number,
  timeOfDayId: TimeOfDayId,
  weatherMode: WeatherModeId,
): number {
  const b = Math.max(0, Math.min(1, outdoorBlend));
  const tunnelExp = timeOfDayId === 'night_service' ? 1.04 : 1.0;
  const isDarkSky = timeOfDayId === 'evening' || timeOfDayId === 'night_service';
  const outdoorExp = isDarkSky
    ? 0.98
    : weatherMode === 'rain'
      ? 0.96
      : weatherMode === 'snow'
        ? 0.93
        : 0.92;
  return tunnelExp + (outdoorExp - tunnelExp) * b;
}

export function computeAdaptedExposure(
  currentExposure: number,
  outdoorBlend: number,
  timeOfDayId: TimeOfDayId,
  weatherMode: WeatherModeId,
  dtSec: number,
): number {
  const target = computeTargetExposure(outdoorBlend, timeOfDayId, weatherMode);
  const clampedDt = clampSimulationDeltaSec(dtSec);
  if (clampedDt <= 0) {
    return target;
  }
  const alpha = 1 - Math.exp(-3.4 * clampedDt);
  return currentExposure + (target - currentExposure) * alpha;
}

export function computeExposureMultiplier(exposurePercent?: number): number {
  if (typeof exposurePercent !== 'number' || !Number.isFinite(exposurePercent)) {
    return DEFAULT_EXPOSURE_PERCENT / 100;
  }
  return Math.max(EXPOSURE_PERCENT_MIN / 100, Math.min(EXPOSURE_PERCENT_MAX / 100, exposurePercent / 100));
}

export function computeTunnelFogDensity(
  baseTunnelDensity: number,
  qualityId: GraphicsQualityId,
  highBeamOn: boolean,
): number {
  const qualityScale = qualityId === 'low' ? 1.24 : qualityId === 'medium' ? 1.08 : 0.96;
  const beamScale = highBeamOn ? 0.88 : 1.0;
  return Math.max(0.0055, baseTunnelDensity * qualityScale * beamScale);
}

export function clampSimulationDeltaSec(rawDeltaSec: number): number {
  if (!Number.isFinite(rawDeltaSec) || rawDeltaSec <= 0) {
    return 0;
  }
  return Math.min(rawDeltaSec, MAX_SIMULATION_DT_SEC);
}

export interface IPostProcessingFeatureFlags {
  readonly useComposer: boolean;
  readonly msaaSamples: 0 | 4;
  readonly enableBloom: boolean;
  readonly enableSmaa: boolean;
  readonly enableGtao: boolean;
  readonly enableColorGrade: boolean;
  readonly chromaticAmount: number;
}

export interface IPostProcessingOverrides {
  readonly bloomEnabled?: boolean;
  readonly aoEnabled?: boolean;
}

export function resolvePostProcessingFeatures(
  quality: GraphicsQualityId,
  isSoftwareGl: boolean,
  isWebGl2: boolean,
  overrides?: IPostProcessingOverrides,
): IPostProcessingFeatureFlags {
  const highOrUltra = !isSoftwareGl && (quality === 'high' || quality === 'ultra');
  const isUltra = highOrUltra && quality === 'ultra';
  const enableGtao = highOrUltra && (overrides?.aoEnabled !== undefined ? overrides.aoEnabled : isUltra);
  return {
    useComposer: highOrUltra,
    msaaSamples: highOrUltra && isWebGl2 ? 4 : 0,
    enableBloom: highOrUltra && overrides?.bloomEnabled !== false,
    enableSmaa: highOrUltra,
    enableGtao,
    enableColorGrade: highOrUltra,
    chromaticAmount: isUltra ? 0.0012 : highOrUltra ? 0.00075 : 0,
  };
}

export interface ILensGlareResponse {
  readonly opacity: number;
  readonly scaleM: number;
}

export function computeLensGlareIntensity(
  distanceM: number,
  outdoorBlend: number,
  active: boolean,
): ILensGlareResponse {
  if (!active || !Number.isFinite(distanceM) || distanceM <= 1 || distanceM > 360) {
    return { opacity: 0, scaleM: 0.2 };
  }
  const tunnelFactor = 1 - Math.max(0, Math.min(1, outdoorBlend)) * 0.62;
  const distNorm = Math.max(0, Math.min(1, 1 - (distanceM - 10) / 310));
  const closeBoost = Math.pow(distNorm, 1.35);
  const nearFade = Math.min(1, Math.max(0, (distanceM - 2.5) / 7.5));
  const opacity = Math.min(0.95, (0.22 + closeBoost * 0.72) * tunnelFactor * nearFade);
  const scaleM = 0.55 + closeBoost * 1.45;
  return { opacity, scaleM };
}

