import type { GraphicsQualityId, IGameSettings, IGraphicsQualityPreset } from './types';

export const SETTINGS_STORAGE_KEY = 'warsaw_metro_settings_v1';

export const DEFAULT_GAME_SETTINGS: IGameSettings = {
  masterVolume: 0.85,
  trainVolume: 0.9,
  voiceVolume: 0.95,
  alertsVolume: 0.9,
  voiceAnnouncerEnabled: true,
  graphicsQuality: 'high',
  cabFovDeg: 64,
  showFps: false,
  gamepadVibration: true,
  touchControlsMode: 'auto',
  liveMirrorsEnabled: true,
  sop2InterventionEnabled: true,
  cabShakeEnabled: true,
  language: 'pl',
};

export const GRAPHICS_QUALITY_PRESETS: readonly IGraphicsQualityPreset[] = [
  {
    id: 'low',
    label: 'Niska (Mobile)',
    description: 'Bez Bloomu, IBL i cieni, proste materiały i krótki zasięg (maks. FPS na telefonach).',
    drawDistanceM: 185,
    passengerDensity: 0.4,
    rainDensity: 0.28,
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
    description: 'Tekstury PBR i odbicia IBL, lusterka ~15 FPS, bez ciężkiego Bloomu i wolumetrii.',
    drawDistanceM: 285,
    passengerDensity: 0.75,
    rainDensity: 0.62,
    pixelRatioCap: 1.5,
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
    description: 'Pełny PBR + IBL + Bloom + stożki reflektorów, kurz w tunelu, cienie i szyba FPP.',
    drawDistanceM: 420,
    passengerDensity: 1.0,
    rainDensity: 1.0,
    pixelRatioCap: 2.0,
    enableShadows: true,
    enableIbl: true,
    enableBloom: true,
    bloomStrength: 0.37,
    enableVolumetricLights: true,
    enableWindshieldOptics: true,
    dustParticleCount: 72,
    mirrorUpdateInterval: 2,
  },
  {
    id: 'ultra',
    label: 'Ultra',
    description: 'Filmowy Bloom, pełna wolumetria i kurz, optyka szyby FPP, lusterka ~60 FPS i 480 m.',
    drawDistanceM: 480,
    passengerDensity: 1.0,
    rainDensity: 1.0,
    pixelRatioCap: 2.0,
    enableShadows: true,
    enableIbl: true,
    enableBloom: true,
    bloomStrength: 0.44,
    enableVolumetricLights: true,
    enableWindshieldOptics: true,
    dustParticleCount: 128,
    mirrorUpdateInterval: 1,
  },
];

export function getGraphicsQualityPreset(id: GraphicsQualityId): IGraphicsQualityPreset {
  return GRAPHICS_QUALITY_PRESETS.find((p) => p.id === id) ?? GRAPHICS_QUALITY_PRESETS[2];
}

export function getDefaultLiveMirrorsForQuality(quality: GraphicsQualityId): boolean {
  return quality === 'medium' || quality === 'high' || quality === 'ultra';
}
