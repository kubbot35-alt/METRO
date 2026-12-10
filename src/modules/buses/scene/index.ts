export * from './roadAndBuspasBuilder';
export * from './busStopsAndLandmarksBuilder';
export * from './busSignalsAndTrafficRig';
export * from './nightCentralGatheringRig';
export * from './busManeuveringYardRig';
export * from './busSceneRenderer';

export interface IBusSceneDescriptor {
  readonly depotId: string;
  readonly toneMappingExposure: number;
  readonly maxWindshieldEnvMapIntensity: number;
}

export const DEFAULT_BUS_SCENE_DESCRIPTOR: IBusSceneDescriptor = {
  depotId: 'mza_r1_woronicza',
  toneMappingExposure: 0.72,
  maxWindshieldEnvMapIntensity: 0.08,
};
