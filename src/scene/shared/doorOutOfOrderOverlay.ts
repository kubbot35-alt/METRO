import * as THREE from 'three';
import type { IArticulatedConsistPose } from '../../domain/articulatedConsistMath';

export interface IDoorOutOfOrderOverlay {
  readonly group: THREE.Group;
  setIsolatedCars(isolatedCars: readonly number[]): void;
  updatePose(pose: IArticulatedConsistPose): void;
  dispose(): void;
}

const CAR_COUNT = 6;
const DOOR_OFFSETS_Z = [-6.2, -2.1, 2.1, 6.2] as const;

function createOutOfOrderTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 8;
    ctx.strokeRect(8, 8, 240, 112);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 28px sans-serif';
    ctx.fillText('DRZWI NIECZYNNE', 128, 56);
    ctx.font = 'bold 22px sans-serif';
    ctx.fillStyle = '#fef08a';
    ctx.fillText('OUT OF ORDER', 128, 92);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = Math.min(4, maxAnisotropy);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createDoorOutOfOrderOverlay(maxAnisotropy: number): IDoorOutOfOrderOverlay {
  const group = new THREE.Group();
  group.name = 'DoorOutOfOrderStickers';

  const tex = createOutOfOrderTexture(maxAnisotropy);
  const decalGeo = new THREE.PlaneGeometry(0.68, 0.34);
  const decalMat = new THREE.MeshStandardMaterial({
    map: tex,
    roughness: 0.35,
    metalness: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -2,
  });

  const carGroups: THREE.Group[] = [];

  for (let carIdx = 0; carIdx < CAR_COUNT; carIdx += 1) {
    const carGroup = new THREE.Group();
    carGroup.visible = false;
    carGroup.position.set(0, 0, carIdx * 19.8 + 9.2);

    for (const dz of DOOR_OFFSETS_Z) {
      const leftSticker = new THREE.Mesh(decalGeo, decalMat);
      leftSticker.position.set(-1.375, 2.02, dz);
      leftSticker.rotation.y = -Math.PI / 2;
      carGroup.add(leftSticker);

      const rightSticker = new THREE.Mesh(decalGeo, decalMat);
      rightSticker.position.set(1.375, 2.02, dz);
      rightSticker.rotation.y = Math.PI / 2;
      carGroup.add(rightSticker);
    }

    group.add(carGroup);
    carGroups.push(carGroup);
  }

  return {
    group,
    setIsolatedCars(isolatedCars: readonly number[]): void {
      for (let i = 0; i < carGroups.length; i += 1) {
        carGroups[i].visible = isolatedCars.includes(i + 1);
      }
    },
    updatePose(pose: IArticulatedConsistPose): void {
      for (let i = 0; i < carGroups.length; i += 1) {
        const carPose = pose.cars[i];
        if (!carPose) continue;
        carGroups[i].position.set(carPose.relX, carPose.relY, carPose.relZ);
        carGroups[i].rotation.set(carPose.relPitchRad, carPose.relYawRad, 0);
      }
    },
    dispose(): void {
      decalGeo.dispose();
      decalMat.dispose();
      tex.dispose();
    },
  };
}
