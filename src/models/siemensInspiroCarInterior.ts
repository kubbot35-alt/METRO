import * as THREE from 'three';
import type { IDisposableAsset } from './siemensInspiroAssets';
import type { ISiemensInspiroConfig, ISiemensInspiroMaterials } from './siemensInspiroTypes';

const DOOR_CENTERS_Z = [-6.6, -2.2, 2.2, 6.6] as const;
const SEAT_BAYS_Z = [-8.1, -4.4, 0, 4.4, 8.1] as const;

export function buildInspiroCarInteriorFloorAndCeiling(
  carGroup: THREE.Group,
  cfg: ISiemensInspiroConfig,
  mats: ISiemensInspiroMaterials,
  disposables: IDisposableAsset[],
): void {
  const floorGeo = new THREE.BoxGeometry(cfg.carWidth - 0.16, 0.12, cfg.carLength - 0.24);
  const floor = new THREE.Mesh(floorGeo, mats.interiorFloor);
  floor.position.set(0, 0.86, 0);
  floor.receiveShadow = true;

  const ceilingGeo = new THREE.BoxGeometry(cfg.carWidth - 0.22, 0.08, cfg.carLength - 0.36);
  const ceiling = new THREE.Mesh(ceilingGeo, mats.interiorWall);
  ceiling.position.set(0, cfg.carHeight - 0.34, 0);

  const ledGeo = new THREE.BoxGeometry(0.16, 0.03, cfg.carLength - 1.4);
  const ledL = new THREE.Mesh(ledGeo, mats.ceilingLed);
  ledL.position.set(-0.56, cfg.carHeight - 0.39, 0);
  const ledR = new THREE.Mesh(ledGeo, mats.ceilingLed);
  ledR.position.set(0.56, cfg.carHeight - 0.39, 0);

  carGroup.add(floor, ceiling, ledL, ledR);
  disposables.push(floorGeo, ceilingGeo, ledGeo);
  addInteriorOverheadLcdScreens(carGroup, cfg, mats, disposables);
}

function addInteriorOverheadLcdScreens(
  carGroup: THREE.Group,
  cfg: ISiemensInspiroConfig,
  mats: ISiemensInspiroMaterials,
  disposables: IDisposableAsset[],
): void {
  const housingGeo = new THREE.BoxGeometry(0.54, 0.24, 0.08);
  const lcdGeo = new THREE.BoxGeometry(0.48, 0.18, 0.09);
  for (const z of [-4.4, 4.4]) {
    const housing = new THREE.Mesh(housingGeo, mats.darkMask);
    housing.position.set(0, cfg.carHeight - 0.52, z);
    const lcd = new THREE.Mesh(lcdGeo, mats.lcdScreen);
    lcd.position.set(0, cfg.carHeight - 0.52, z);
    carGroup.add(housing, lcd);
  }
  disposables.push(housingGeo, lcdGeo);
}

import type { ICarMatrixEntry } from './articulatedModelHelper';

export function collectInspiroCarSeatAndTreeMatrices(
  cfg: ISiemensInspiroConfig,
  carIndex: number,
  seatEntries: ICarMatrixEntry[],
  treeStemEntries: ICarMatrixEntry[],
  treeBranchEntries: ICarMatrixEntry[],
): void {
  const dummy = new THREE.Object3D();
  for (const bayZ of SEAT_BAYS_Z) {
    const isEndBay = Math.abs(bayZ) > 7.0;
    for (const side of [-1, 1] as const) {
      dummy.position.set(side * (cfg.carWidth / 2 - 0.34), 1.32, bayZ);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, isEndBay ? 0.62 : 1.0);
      dummy.updateMatrix();
      seatEntries.push({ carIndex, localMatrix: dummy.matrix.clone() });
    }
  }
  collectInspiroTreeHandrails(carIndex, treeStemEntries, treeBranchEntries);
}

function collectInspiroTreeHandrails(
  carIndex: number,
  treeStemEntries: ICarMatrixEntry[],
  treeBranchEntries: ICarMatrixEntry[],
): void {
  const dummy = new THREE.Object3D();
  const branchAngles = [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3];
  for (const doorZ of DOOR_CENTERS_Z) {
    dummy.position.set(0, 1.56, doorZ);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    treeStemEntries.push({ carIndex, localMatrix: dummy.matrix.clone() });
    for (const yaw of branchAngles) {
      dummy.position.set(Math.cos(yaw) * 0.14, 2.52, doorZ + Math.sin(yaw) * 0.14);
      dummy.rotation.set(Math.sin(yaw) * 0.24, 0, -Math.cos(yaw) * 0.24);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      treeBranchEntries.push({ carIndex, localMatrix: dummy.matrix.clone() });
    }
  }
}
