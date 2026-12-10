export * from './trackAndCatenaryBuilder';
export * from './stopsAndLandmarksBuilder';
export * from './signalsAndTrafficRig';
export * from './tramManeuveringYardRig';
export * from './tramSceneRenderer';

export interface ITramSceneLightingPreset {
  readonly toneMappingExposure: number;
  readonly maxWindshieldEnvMapIntensity: number;
  readonly maxWindshieldOpacity: number;
  readonly dynamicSky24h: boolean;
}

export const TRAM_SCENE_LIGHTING_PRESET: ITramSceneLightingPreset = {
  toneMappingExposure: 0.72,
  maxWindshieldEnvMapIntensity: 0.08,
  maxWindshieldOpacity: 0.12,
  dynamicSky24h: true,
};
