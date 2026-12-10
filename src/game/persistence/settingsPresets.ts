import {
  BLOOM_STRENGTH_HIGH,
  BLOOM_STRENGTH_ULTRA,
  DEFAULT_EXPOSURE_PERCENT,
  detectDefaultGraphicsQuality,
} from '../../domain/graphicsCalibration';
import type { GraphicsQualityId, IGameSettings, IGraphicsQualityPreset } from '../../domain/types';

export const SETTINGS_STORAGE_KEY = 'warsaw_metro_settings_v1';

export const DEFAULT_GAME_SETTINGS: IGameSettings = {
  masterVolume: 0.85,
  trainVolume: 0.9,
  voiceVolume: 0.95,
  alertsVolume: 0.9,
  propulsionVolume: 0.9,
  trackEnvVolume: 0.88,
  pneumaticsCabVolume: 0.9,
  paRadioVolume: 0.95,
  voiceAnnouncerEnabled: true,
  graphicsQuality: 'high',
  resolutionScale: undefined,
  streetDetailDensity: 'high',
  mirrorQuality: 'medium',
  cabCameraMotionScale: 1.0,
  cabFovDeg: 64,
  showFps: false,
  gamepadVibration: true,
  gamepadVibrationIntensity: 80,
  touchControlsMode: 'auto',
  liveMirrorsEnabled: true,
  sop2InterventionEnabled: true,
  caShpEnabled: true,
  cabShakeEnabled: true,
  hudMode: 'full',
  bloomEnabled: true,
  aoEnabled: false,
  exposurePercent: DEFAULT_EXPOSURE_PERCENT,
  coldDarkHintsEnabled: true,
  operationalEventsMode: 'realistic',
  randomEventsEnabled: true,
  defaultWeatherMode: 'clear',
  language: 'pl',
};

export const GRAPHICS_QUALITY_PRESETS: readonly IGraphicsQualityPreset[] = [
  {
    id: 'low',
    label: 'Niska (Mobile)',
    description: 'Bez Bloomu, IBL i cieni, lekkie materiały i maksymalny FPS na telefonach.',
    drawDistanceM: 220,
    passengerDensity: 0.4,
    rainDensity: 0.24,
    pixelRatioCap: 1.0,
    enableShadows: false,
    enableIbl: false,
    enableBloom: false,
    bloomStrength: 0,
    enableVolumetricLights: false,
    enableWindshieldOptics: false,
    dustParticleCount: 0,
    mirrorUpdateInterval: 0,
  },
  {
    id: 'medium',
    label: 'Średnia',
    description: 'Tekstury PBR 4K i odbicia IBL, lusterka ~15 FPS, bez ciężkiego Bloomu.',
    drawDistanceM: 300,
    passengerDensity: 0.7,
    rainDensity: 0.5,
    pixelRatioCap: 1.25,
    enableShadows: false,
    enableIbl: true,
    enableBloom: false,
    bloomStrength: 0,
    enableVolumetricLights: false,
    enableWindshieldOptics: false,
    dustParticleCount: 0,
    mirrorUpdateInterval: 4,
  },
  {
    id: 'high',
    label: 'Wysoka',
    description: 'WebGL2 MSAA 4× + SMAA, pełny PBR + IBL, subtelny Bloom, Color Grading i cienie.',
    drawDistanceM: 350,
    passengerDensity: 1.0,
    rainDensity: 0.72,
    pixelRatioCap: 1.5,
    enableShadows: true,
    enableIbl: true,
    enableBloom: true,
    bloomStrength: BLOOM_STRENGTH_HIGH,
    enableVolumetricLights: true,
    enableWindshieldOptics: true,
    dustParticleCount: 32,
    mirrorUpdateInterval: 2,
  },
  {
    id: 'ultra',
    label: 'Ultra 4K',
    description: 'Natywne 4K, MSAA 4× + SMAA, fizyczny lakier, kinowy Color Grading i lusterka ~60 FPS.',
    drawDistanceM: 480,
    passengerDensity: 1.0,
    rainDensity: 0.85,
    pixelRatioCap: 4.0,
    enableShadows: true,
    enableIbl: true,
    enableBloom: true,
    bloomStrength: BLOOM_STRENGTH_ULTRA,
    enableVolumetricLights: true,
    enableWindshieldOptics: true,
    dustParticleCount: 48,
    mirrorUpdateInterval: 1,
  },
];

export function getGraphicsQualityPreset(id: GraphicsQualityId): IGraphicsQualityPreset {
  return GRAPHICS_QUALITY_PRESETS.find((p) => p.id === id) ?? GRAPHICS_QUALITY_PRESETS[2];
}

export function getDefaultLiveMirrorsForQuality(quality: GraphicsQualityId): boolean {
  return quality === 'medium' || quality === 'high' || quality === 'ultra';
}

export function createAutoDetectedGameSettings(): IGameSettings {
  if (typeof window === 'undefined') {
    return { ...DEFAULT_GAME_SETTINGS };
  }
  const hasCoarsePointer =
    typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  const navWithMem = navigator as Navigator & { readonly deviceMemory?: number };
  const quality = detectDefaultGraphicsQuality({
    viewportWidth: window.innerWidth || 1280,
    hasCoarsePointer,
    deviceMemoryGb: navWithMem.deviceMemory,
  });
  return {
    ...DEFAULT_GAME_SETTINGS,
    graphicsQuality: quality,
    resolutionScale: quality === 'low' ? '75' : quality === 'ultra' ? 'native' : undefined,
    liveMirrorsEnabled: getDefaultLiveMirrorsForQuality(quality),
  };
}
