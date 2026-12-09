export interface ITramPhysicsProfile {
  readonly maxServiceSpeedKmh: number;
  readonly trackBrakeDecelMs2: number;
  readonly regenerativeBrakeEnabled: boolean;
  readonly sandDispensingSupported: boolean;
}

export const DEFAULT_TRAM_PHYSICS_PROFILE: ITramPhysicsProfile = {
  maxServiceSpeedKmh: 70,
  trackBrakeDecelMs2: 2.8,
  regenerativeBrakeEnabled: true,
  sandDispensingSupported: true,
};
