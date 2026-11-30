import * as THREE from 'three';
import type { IArticulatedConsistPose } from '../domain/articulatedConsistMath';

export interface ICarMatrixEntry {
  readonly carIndex: number;
  readonly localMatrix: THREE.Matrix4;
  readonly bogieEnd?: 'front' | 'rear';
}

export interface IBoundInstancedMesh {
  readonly mesh: THREE.InstancedMesh;
  readonly entries: readonly ICarMatrixEntry[];
}

const _tmpMat = new THREE.Matrix4();
const _bogieRotMat = new THREE.Matrix4();
const _bogieOffsetMat = new THREE.Matrix4();
const _doorDummy = new THREE.Object3D();

export function applyCarsAndGangwaysPose(
  cars: readonly THREE.Group[],
  gangways: readonly THREE.Group[],
  gangwayBaseY: number,
  bogiePairs: readonly (readonly [THREE.Group, THREE.Group])[],
  pose: IArticulatedConsistPose,
): void {
  for (let i = 0; i < cars.length && i < pose.cars.length; i += 1) {
    const c = pose.cars[i];
    const car = cars[i];
    car.rotation.order = 'YXZ';
    car.position.set(c.relX, c.relY, c.relZ);
    car.rotation.set(-c.relPitchRad, Math.PI + c.relYawRad, 0);
    car.updateMatrix();
    const pair = bogiePairs[i];
    if (pair) {
      pair[0].rotation.y = c.frontBogieRelYawRad;
      pair[1].rotation.y = c.rearBogieRelYawRad;
    }
  }
  for (let i = 0; i < gangways.length && i < pose.gangways.length; i += 1) {
    const g = pose.gangways[i];
    const gw = gangways[i];
    gw.rotation.order = 'YXZ';
    gw.position.set(g.relX, g.relY + gangwayBaseY, g.relZ);
    gw.rotation.set(-g.relPitchRad, Math.PI + g.relYawRad, 0);
  }
}

export function syncBoundInstancedMeshes(
  boundMeshes: readonly IBoundInstancedMesh[],
  cars: readonly THREE.Group[],
  pose: IArticulatedConsistPose | null,
  bogieHalfBaseM: number,
): void {
  for (let m = 0; m < boundMeshes.length; m += 1) {
    const { mesh, entries } = boundMeshes[m];
    for (let i = 0; i < entries.length; i += 1) {
      const e = entries[i];
      const car = cars[e.carIndex];
      if (!car) continue;
      if (e.bogieEnd && pose?.cars[e.carIndex]) {
        const yaw = e.bogieEnd === 'front'
          ? pose.cars[e.carIndex].frontBogieRelYawRad
          : pose.cars[e.carIndex].rearBogieRelYawRad;
        const bz = e.bogieEnd === 'front' ? bogieHalfBaseM : -bogieHalfBaseM;
        _bogieOffsetMat.makeTranslation(0, 0, -bz);
        _bogieRotMat.makeRotationY(yaw).premultiply(_tmpMat.makeTranslation(0, 0, bz));
        _bogieRotMat.multiply(_bogieOffsetMat);
        _tmpMat.multiplyMatrices(car.matrix, _bogieRotMat).multiply(e.localMatrix);
      } else {
        _tmpMat.multiplyMatrices(car.matrix, e.localMatrix);
      }
      mesh.setMatrixAt(i, _tmpMat);
    }
    mesh.instanceMatrix.needsUpdate = true;
  }
}

export function setCarDoorInstanceMatrix(
  frameMesh: THREE.InstancedMesh,
  glassMesh: THREE.InstancedMesh,
  instanceIdx: number,
  car: THREE.Group,
  x: number,
  y: number,
  z: number,
): void {
  _doorDummy.position.set(x, y, z);
  _doorDummy.rotation.set(0, 0, 0);
  _doorDummy.scale.set(1, 1, 1);
  _doorDummy.updateMatrix();
  _tmpMat.multiplyMatrices(car.matrix, _doorDummy.matrix);
  frameMesh.setMatrixAt(instanceIdx, _tmpMat);
  glassMesh.setMatrixAt(instanceIdx, _tmpMat);
}
