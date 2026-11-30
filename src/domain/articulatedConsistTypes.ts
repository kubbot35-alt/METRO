import type { ITrackSample } from './types';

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
