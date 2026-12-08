import type { ITrackSample } from './trackTypes';

export interface ITrainPhysicsConfig {
  readonly massKg: number;
  readonly maxTractionForceN: number;
  readonly maxServiceBrakeForceN: number;
  readonly emergencyBrakeForceN: number;
  readonly rollingResistanceCoeff: number;
  readonly aeroDragCoeff: number;
  readonly maxSpeedKmh: number;
  readonly throttleRatePerSec: number;
  readonly brakeRampPerSec: number;
}

export interface IControlInput {
  readonly throttleUp: boolean;
  readonly throttleDown: boolean;
  readonly serviceBrake: boolean;
  readonly emergencyBrakePressed: boolean;
  readonly forceEmergencyBrake?: boolean;
  readonly toggleDoorsPressed: boolean;
  readonly toggleDoorsLeftPressed?: boolean;
  readonly toggleDoorsRightPressed?: boolean;
  readonly toggleHeadlightsPressed?: boolean;
  readonly toggleCabLightPressed?: boolean;
  readonly toggleSunVisorPressed?: boolean;
  readonly toggleWipersPressed?: boolean;
  readonly acknowledgeCzuwakPressed?: boolean;
  readonly acknowledgeRadioPressed?: boolean;
  readonly cycleCameraPressed?: boolean;
  readonly toggleAtoPressed?: boolean;
  readonly cruiseUpPressed?: boolean;
  readonly cruiseDownPressed?: boolean;
  readonly coupleConsistPressed?: boolean;
  readonly toggleCabinetViewPressed?: boolean;
  readonly toggleCouplerCameraPressed?: boolean;
  readonly toggleRailfanCameraPressed?: boolean;
  readonly sanderActive?: boolean;
  readonly manualLeverAxis?: number | null;
  readonly hornActive: boolean;
}

export interface ITrainKinematics {
  readonly positionM: number;
  readonly speedMs: number;
  readonly speedKmh: number;
  readonly throttle: number;
  readonly serviceBrake: number;
  readonly emergencyBrake: boolean;
  readonly netAccelerationMs2: number;
}

export interface ITrainPhysicsModel {
  setConfig?(config: ITrainPhysicsConfig): void;
  step(
    current: ITrainKinematics,
    input: IControlInput,
    doorsOpen: boolean,
    dtSec: number,
    gradeFraction?: number,
    tractionMultiplier?: number,
    brakeGripMultiplier?: number,
    massMultiplier?: number,
  ): ITrainKinematics;
}

export interface ISplineWorldPoint {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface ISplineSampler {
  sample(distanceM: number): ITrackSample;
  toWorldPoint(
    distanceM: number,
    rightOffsetX: number,
    upOffsetY: number,
    applyCant?: boolean,
  ): ISplineWorldPoint;
}

export interface IArticulatedCarPose {
  readonly index: number;
  readonly relX: number;
  readonly relY: number;
  readonly relZ: number;
  readonly relYawRad: number;
  readonly relPitchRad: number;
  readonly frontBogieRelYawRad: number;
  readonly rearBogieRelYawRad: number;
}

export interface IArticulatedGangwayPose {
  readonly index: number;
  readonly relX: number;
  readonly relY: number;
  readonly relZ: number;
  readonly relYawRad: number;
  readonly relPitchRad: number;
}

export interface IArticulatedConsistPose {
  readonly cars: readonly IArticulatedCarPose[];
  readonly gangways: readonly IArticulatedGangwayPose[];
}
