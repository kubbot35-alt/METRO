import type {
  IArticulatedCarPose,
  IArticulatedConsistPose,
  IArticulatedGangwayPose,
  ISplineSampler,
  ISplineWorldPoint,
} from '../types/physicsTypes';

export type {
  IArticulatedCarPose,
  IArticulatedConsistPose,
  IArticulatedGangwayPose,
  ISplineSampler,
  ISplineWorldPoint,
};

interface ICarWorldTransform {
  readonly wx: number;
  readonly wy: number;
  readonly wz: number;
  readonly yaw: number;
  readonly pitch: number;
  readonly frontBogieRelYaw: number;
  readonly rearBogieRelYaw: number;
}

interface IHeadBasis {
  readonly hx: number;
  readonly hy: number;
  readonly hz: number;
  readonly hyaw: number;
  readonly hpitch: number;
  readonly rx: number;
  readonly ry: number;
  readonly rz: number;
  readonly ux: number;
  readonly uy: number;
  readonly uz: number;
  readonly bx: number;
  readonly by: number;
  readonly bz: number;
}

export function wrapAngleRad(angleRad: number): number {
  let a = angleRad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function buildHeadBasis(
  hx: number,
  hy: number,
  hz: number,
  hyaw: number,
  hpitch: number,
): IHeadBasis {
  const sinY = Math.sin(hyaw);
  const cosY = Math.cos(hyaw);
  const sinP = Math.sin(hpitch);
  const cosP = Math.cos(hpitch);
  return {
    hx,
    hy,
    hz,
    hyaw,
    hpitch,
    rx: cosY,
    ry: 0,
    rz: -sinY,
    ux: sinY * sinP,
    uy: cosP,
    uz: cosY * sinP,
    bx: sinY * cosP,
    by: -sinP,
    bz: cosY * cosP,
  };
}

function sampleCarWorldTransform(
  sampler: ISplineSampler,
  carCenterS: number,
  dirSign: 1 | -1,
  lateralOffsetM: number,
  bogieHalfBaseM: number,
): ICarWorldTransform {
  const frontS = carCenterS + dirSign * bogieHalfBaseM;
  const rearS = carCenterS - dirSign * bogieHalfBaseM;
  const pf = sampler.toWorldPoint(frontS, lateralOffsetM, 0, false);
  const pr = sampler.toWorldPoint(rearS, lateralOffsetM, 0, false);
  const dx = pf.x - pr.x;
  const dy = pf.y - pr.y;
  const dz = pf.z - pr.z;
  const yaw = Math.atan2(-dx, -dz);
  const pitch = Math.atan2(dy, Math.max(1e-5, Math.hypot(dx, dz)));
  const dirAngleOffset = dirSign < 0 ? Math.PI : 0;
  const fYaw = wrapAngleRad(sampler.sample(frontS).yaw + dirAngleOffset);
  const rYaw = wrapAngleRad(sampler.sample(rearS).yaw + dirAngleOffset);
  return {
    wx: (pf.x + pr.x) * 0.5,
    wy: (pf.y + pr.y) * 0.5,
    wz: (pf.z + pr.z) * 0.5,
    yaw,
    pitch,
    frontBogieRelYaw: wrapAngleRad(fYaw - yaw),
    rearBogieRelYaw: wrapAngleRad(rYaw - yaw),
  };
}

function projectToHeadFrame(
  basis: IHeadBasis,
  car: ICarWorldTransform,
  index: number,
): IArticulatedCarPose {
  const dx = car.wx - basis.hx;
  const dy = car.wy - basis.hy;
  const dz = car.wz - basis.hz;
  return {
    index,
    relX: dx * basis.rx + dy * basis.ry + dz * basis.rz,
    relY: dx * basis.ux + dy * basis.uy + dz * basis.uz,
    relZ: dx * basis.bx + dy * basis.by + dz * basis.bz,
    relYawRad: wrapAngleRad(car.yaw - basis.hyaw),
    relPitchRad: car.pitch - basis.hpitch,
    frontBogieRelYawRad: car.frontBogieRelYaw,
    rearBogieRelYawRad: car.rearBogieRelYaw,
  };
}

function computeGangwayPose(
  frontCar: IArticulatedCarPose,
  rearCar: IArticulatedCarPose,
  index: number,
): IArticulatedGangwayPose {
  return {
    index,
    relX: (frontCar.relX + rearCar.relX) * 0.5,
    relY: (frontCar.relY + rearCar.relY) * 0.5,
    relZ: (frontCar.relZ + rearCar.relZ) * 0.5,
    relYawRad: wrapAngleRad((frontCar.relYawRad + rearCar.relYawRad) * 0.5),
    relPitchRad: (frontCar.relPitchRad + rearCar.relPitchRad) * 0.5,
  };
}

export function computeArticulatedConsistPose(
  sampler: ISplineSampler,
  headDistanceM: number,
  directionSign: 1 | -1 = 1,
  lateralOffsetM = 0,
  carCount = 6,
  carPitchM = 19.6,
  bogieHalfBaseM = 6.3,
  headNoseOffsetM = 10.0,
): IArticulatedConsistPose {
  const headSample = sampler.sample(headDistanceM);
  const headWorld = sampler.toWorldPoint(headDistanceM, lateralOffsetM, 0, false);
  const headYaw = directionSign >= 0 ? headSample.yaw : wrapAngleRad(headSample.yaw + Math.PI);
  const headPitch = directionSign >= 0 ? headSample.pitch : -headSample.pitch;
  const basis = buildHeadBasis(headWorld.x, headWorld.y, headWorld.z, headYaw, headPitch);

  const cars: IArticulatedCarPose[] = [];
  for (let i = 0; i < carCount; i += 1) {
    const carCenterS = headDistanceM - directionSign * (headNoseOffsetM + i * carPitchM);
    const carWorld = sampleCarWorldTransform(sampler, carCenterS, directionSign, lateralOffsetM, bogieHalfBaseM);
    cars.push(projectToHeadFrame(basis, carWorld, i));
  }
  const gangways: IArticulatedGangwayPose[] = [];
  for (let i = 0; i < carCount - 1; i += 1) {
    gangways.push(computeGangwayPose(cars[i], cars[i + 1], i));
  }
  return { cars, gangways };
}

export function createStraightArticulatedPose(
  carCount = 6,
  carPitchM = 19.6,
  headNoseOffsetM = 10.0,
): IArticulatedConsistPose {
  const cars: IArticulatedCarPose[] = [];
  for (let i = 0; i < carCount; i += 1) {
    cars.push({
      index: i,
      relX: 0,
      relY: 0,
      relZ: headNoseOffsetM + i * carPitchM,
      relYawRad: 0,
      relPitchRad: 0,
      frontBogieRelYawRad: 0,
      rearBogieRelYawRad: 0,
    });
  }
  const gangways: IArticulatedGangwayPose[] = [];
  for (let i = 0; i < carCount - 1; i += 1) {
    gangways.push(computeGangwayPose(cars[i], cars[i + 1], i));
  }
  return { cars, gangways };
}
