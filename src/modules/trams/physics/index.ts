export * from './tramPhysicsTypes';
export * from './tramControllerAndDriveModel';
export * from './tramCameraDamping';
export * from './articulatedConsistMath';
export * from './aiTrafficAndPedestrians';
export * from './tramScoringAndCard';
export * from './tramTractionAndSnapshot';
export * from './r3DepotStartupProcedure';
export * from './tramSimulationEngine';

export interface ITramPhysicsProfile {
  readonly maxServiceSpeedKmh: number;
  readonly trackBrakeDecelMs2: number;
  readonly regenerativeBrakeEnabled: boolean;
  readonly sandDispensingSupported: boolean;
}

export const DEFAULT_TRAM_PHYSICS_PROFILE: ITramPhysicsProfile = {
  maxServiceSpeedKmh: 70,
  trackBrakeDecelMs2: 3.15,
  regenerativeBrakeEnabled: true,
  sandDispensingSupported: true,
};
