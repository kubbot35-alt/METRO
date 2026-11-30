import * as THREE from 'three';
import { enforceCrispTextureFiltering } from './textureSharpness';

export interface IContactShadowTransform {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

const DUMMY_SHADOW = new THREE.Object3D();

export function createSoftContactShadowTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.clearRect(0, 0, 256, 256);
    const grad = ctx.createRadialGradient(128, 128, 18, 128, 128, 124);
    grad.addColorStop(0, 'rgba(3, 6, 12, 0.84)');
    grad.addColorStop(0.45, 'rgba(4, 7, 14, 0.56)');
    grad.addColorStop(0.78, 'rgba(5, 8, 15, 0.18)');
    grad.addColorStop(1, 'rgba(5, 8, 15, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  enforceCrispTextureFiltering(tex, maxAnisotropy);
  return tex;
}

export function createContactShadowMaterial(
  tex: THREE.CanvasTexture,
  opacity: number,
): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({
    map: tex,
    transparent: true,
    opacity,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });
}

import type { IArticulatedConsistPose } from '../../domain/articulatedConsistMath';

export interface IArticulatedContactShadows {
  update(pose: IArticulatedConsistPose): void;
}

export function addTrainContactShadows(
  parent: THREE.Group,
  maxAnisotropy: number,
  disposables: Array<{ dispose(): void }>,
): IArticulatedContactShadows {
  const tex = createSoftContactShadowTexture(maxAnisotropy);
  const mat = createContactShadowMaterial(tex, 0.78);
  const geo = new THREE.PlaneGeometry(3.25, 19.6);
  geo.rotateX(-Math.PI / 2);
  const cars = 6;
  const inst = new THREE.InstancedMesh(geo, mat, cars);
  for (let i = 0; i < cars; i += 1) {
    DUMMY_SHADOW.position.set(0, 0.092, 10.0 + i * 19.6);
    DUMMY_SHADOW.rotation.set(0, 0, 0);
    DUMMY_SHADOW.scale.set(1, 1, 1);
    DUMMY_SHADOW.updateMatrix();
    inst.setMatrixAt(i, DUMMY_SHADOW.matrix);
  }
  inst.instanceMatrix.needsUpdate = true;
  inst.frustumCulled = false;
  inst.renderOrder = 1;
  parent.add(inst);
  disposables.push(tex, mat, geo);
  return {
    update(pose: IArticulatedConsistPose): void {
      for (let i = 0; i < cars && i < pose.cars.length; i += 1) {
        const c = pose.cars[i];
        DUMMY_SHADOW.position.set(c.relX, c.relY + 0.092, c.relZ);
        DUMMY_SHADOW.rotation.order = 'YXZ';
        DUMMY_SHADOW.rotation.set(c.relPitchRad, c.relYawRad, 0);
        DUMMY_SHADOW.updateMatrix();
        inst.setMatrixAt(i, DUMMY_SHADOW.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
    },
  };
}

export function createInstancedContactShadows(
  transforms: readonly IContactShadowTransform[],
  widthX: number,
  depthZ: number,
  opacity: number,
  disposables: Array<{ dispose(): void }>,
): THREE.InstancedMesh {
  const tex = createSoftContactShadowTexture(4);
  const mat = createContactShadowMaterial(tex, opacity);
  const geo = new THREE.PlaneGeometry(widthX, depthZ);
  geo.rotateX(-Math.PI / 2);
  const inst = new THREE.InstancedMesh(geo, mat, transforms.length);
  for (let i = 0; i < transforms.length; i += 1) {
    const t = transforms[i];
    DUMMY_SHADOW.position.set(t.x, t.y, t.z);
    DUMMY_SHADOW.rotation.set(0, 0, 0);
    DUMMY_SHADOW.scale.set(1, 1, 1);
    DUMMY_SHADOW.updateMatrix();
    inst.setMatrixAt(i, DUMMY_SHADOW.matrix);
  }
  inst.instanceMatrix.needsUpdate = true;
  inst.frustumCulled = false;
  inst.renderOrder = 1;
  disposables.push(tex, mat, geo);
  return inst;
}
