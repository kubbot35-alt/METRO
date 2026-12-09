export * from './busPhysicsTypes';
export * from './busKinematicsAndBattery';
export * from './busAiTrafficAndOnDemand';
export * from './busScoringAndCard';
export * from './busSimulationEngine';

export interface IBusPhysicsProfile {
  readonly maxServiceSpeedKmh: number;
  readonly retarderStages: number;
  readonly kneelingSuspensionSupported: boolean;
  readonly articulatedJointPhysics: boolean;
}

export const DEFAULT_BUS_PHYSICS_PROFILE: IBusPhysicsProfile = {
  maxServiceSpeedKmh: 70,
  retarderStages: 3,
  kneelingSuspensionSupported: true,
  articulatedJointPhysics: true,
};
