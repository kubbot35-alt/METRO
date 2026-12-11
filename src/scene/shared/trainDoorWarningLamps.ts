import * as THREE from 'three';
import { computeDoorWarningLampVisual } from '../../domain/metroAnimationsMath';
import type { DoorSide } from '../../domain/types';

export interface ITrainDoorWarningLampsRig {
  update(
    warningSide: DoorSide | null,
    warningRemainingSec: number,
    elapsedSec: number,
    leftClosingNow: boolean,
    rightClosingNow: boolean,
  ): void;
  dispose(): void;
}

export interface ITrainDoorWarningLampsConfig {
  readonly cars: readonly THREE.Group[];
  readonly doorBayZs: readonly number[];
  readonly sideOffsetX: number;
  readonly lampHeightY: number;
}

function createLampMaterial(): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: 0x3b0a0a,
    emissive: 0x450a0a,
    emissiveIntensity: 0.06,
    roughness: 0.22,
    metalness: 0.15,
  });
}

function applyLampMaterialState(
  mat: THREE.MeshStandardMaterial,
  warningRemainingSec: number,
  elapsedSec: number,
  closingNow: boolean,
): void {
  const vis = computeDoorWarningLampVisual(warningRemainingSec, elapsedSec, closingNow);
  mat.emissive.setHex(vis.colorHex);
  mat.emissiveIntensity = vis.intensity;
}

export function attachTrainDoorWarningLamps(
  config: ITrainDoorWarningLampsConfig,
): ITrainDoorWarningLampsRig {
  const lampGeo = new THREE.BoxGeometry(0.048, 0.056, 0.28);
  const housingGeo = new THREE.BoxGeometry(0.036, 0.086, 0.34);
  const housingMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.5, metalness: 0.55 });
  const leftMat = createLampMaterial();
  const rightMat = createLampMaterial();

  for (let c = 0; c < config.cars.length; c += 1) {
    const car = config.cars[c];
    for (let d = 0; d < config.doorBayZs.length; d += 1) {
      const z = config.doorBayZs[d];
      for (const sideSign of [-1, 1] as const) {
        const housing = new THREE.Mesh(housingGeo, housingMat);
        housing.position.set(sideSign * (config.sideOffsetX - 0.008), config.lampHeightY, z);
        const lamp = new THREE.Mesh(lampGeo, sideSign < 0 ? leftMat : rightMat);
        lamp.position.set(sideSign * config.sideOffsetX, config.lampHeightY, z);
        car.add(housing, lamp);
      }
    }
  }

  return {
    update(warningSide, warningRemainingSec, elapsedSec, leftClosingNow, rightClosingNow): void {
      const leftWarnSec = warningSide === 'left' ? warningRemainingSec : 0;
      const rightWarnSec = warningSide === 'right' ? warningRemainingSec : 0;
      applyLampMaterialState(leftMat, leftWarnSec, elapsedSec, leftClosingNow);
      applyLampMaterialState(rightMat, rightWarnSec, elapsedSec, rightClosingNow);
    },
    dispose(): void {
      lampGeo.dispose();
      housingGeo.dispose();
      housingMat.dispose();
      leftMat.dispose();
      rightMat.dispose();
    },
  };
}
