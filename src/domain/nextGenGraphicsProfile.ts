import type { GraphicsQualityId } from './types';
import {
  resolvePostProcessingFeatures,
  type IPostProcessingFeatureFlags,
  type IPostProcessingOverrides,
} from './graphicsCalibration';

export type ShadowMapResolutionPx = 0 | 1024 | 2048 | 4096;

export type SurfaceLightingContext = 'morning' | 'noon' | 'sunset' | 'night';

export interface INextGenGraphicsProfile {
  readonly quality: GraphicsQualityId;
  readonly shadowMapSize: ShadowMapResolutionPx;
  readonly enableSoftShadows: boolean;
  readonly enableIbl: boolean;
  readonly iblIntensitySurface: number;
  readonly iblIntensityTunnel: number;
  readonly maxAnisotropy: number;
  readonly pixelRatioCap: number;
  readonly bloomThreshold: number;
  readonly bloomStrengthSurface: number;
  readonly bloomStrengthTunnel: number;
  readonly bloomRadius: number;
  readonly volumetricBeamIntensity: number;
  readonly postProcessing: IPostProcessingFeatureFlags;
}

export interface IGraphicsPipelineController {
  applyProfile(quality: GraphicsQualityId, overrides?: IPostProcessingOverrides): void;
  setSize(width: number, height: number): void;
  setPixelRatio(ratio: number): void;
  render(): void;
  isComposerActive(): boolean;
  dispose(): void;
}

export const NEXT_GEN_BLOOM_THRESHOLD = 0.98;
export const NEXT_GEN_BLOOM_RADIUS = 0.22;

export function resolveShadowMapSize(
  quality: GraphicsQualityId,
  isSoftwareGl: boolean,
): ShadowMapResolutionPx {
  if (isSoftwareGl || quality === 'low') return 0;
  if (quality === 'medium') return 1024;
  if (quality === 'ultra') return 4096;
  return 2048;
}

export function resolveMaxAnisotropyForQuality(
  quality: GraphicsQualityId,
  deviceMaxAnisotropy: number,
  isSoftwareGl: boolean,
): number {
  if (isSoftwareGl) return 1;
  const safeMax = Math.max(1, Math.min(16, Math.floor(deviceMaxAnisotropy || 1)));
  if (quality === 'low') return Math.min(2, safeMax);
  if (quality === 'medium') return Math.min(4, safeMax);
  if (quality === 'high') return Math.min(8, safeMax);
  return safeMax;
}

/**
 * Calibrates ACES Filmic tone-mapping exposure for realistic Warsaw surface daylight
 * (natural sky contrast without washing out bright concrete or clouds) vs dusk/night.
 */
export function computeSurfaceToneMappingExposure(
  timeOfDay: SurfaceLightingContext,
  isRain: boolean,
  isWinter: boolean,
): number {
  if (timeOfDay === 'night') return 0.96;
  if (timeOfDay === 'sunset') return 0.92;
  if (isRain) return 0.94;
  if (isWinter) return 0.86;
  return timeOfDay === 'morning' ? 0.9 : 0.88;
}

/**
 * Calibrates ACES Filmic exposure for Metro underground tunnels vs outdoor STP Kabaty
 * to deliver deep tunnel shadows with crisp, high-contrast headlight beams and signals.
 */
export function computeMetroRealisticExposure(
  outdoorBlend: number,
  isNightService: boolean,
  highBeamOn: boolean,
): number {
  const b = Math.max(0, Math.min(1, outdoorBlend));
  const tunnelBase = isNightService ? 1.06 : highBeamOn ? 1.02 : 0.98;
  const outdoorBase = isNightService ? 0.96 : 0.9;
  return Number((tunnelBase + (outdoorBase - tunnelBase) * b).toFixed(3));
}

export function resolveNextGenGraphicsProfile(
  quality: GraphicsQualityId,
  isSoftwareGl: boolean,
  isWebGl2: boolean,
  deviceMaxAnisotropy = 8,
  overrides?: IPostProcessingOverrides,
): INextGenGraphicsProfile {
  const shadowMapSize = resolveShadowMapSize(quality, isSoftwareGl);
  const postProcessing = resolvePostProcessingFeatures(quality, isSoftwareGl, isWebGl2, overrides);
  const isUltra = quality === 'ultra';
  const isHigh = quality === 'high';
  const bloomSurface = postProcessing.enableBloom ? (isUltra ? 0.12 : 0.10) : 0;
  const bloomTunnel = postProcessing.enableBloom ? (isUltra ? 0.12 : 0.11) : 0;

  return {
    quality,
    shadowMapSize,
    enableSoftShadows: shadowMapSize > 0,
    enableIbl: quality !== 'low',
    iblIntensitySurface: quality === 'low' ? 0 : isUltra ? 0.92 : isHigh ? 0.86 : 0.72,
    iblIntensityTunnel: quality === 'low' ? 0 : isUltra ? 0.42 : isHigh ? 0.36 : 0.28,
    maxAnisotropy: resolveMaxAnisotropyForQuality(quality, deviceMaxAnisotropy, isSoftwareGl),
    pixelRatioCap: isSoftwareGl ? 1.0 : isUltra ? 2.0 : isHigh ? 1.5 : quality === 'medium' ? 1.25 : 1.0,
    bloomThreshold: NEXT_GEN_BLOOM_THRESHOLD,
    bloomStrengthSurface: bloomSurface,
    bloomStrengthTunnel: bloomTunnel,
    bloomRadius: NEXT_GEN_BLOOM_RADIUS,
    volumetricBeamIntensity: quality === 'low' ? 0 : quality === 'medium' ? 0.72 : isUltra ? 1.18 : 1.0,
    postProcessing,
  };
}
