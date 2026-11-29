import * as THREE from 'three';
import type { IDisposableAsset } from './siemensInspiroAssets';
import type { ISeria81Config, ISeria81Materials } from './seria81Types';

const BENCH_BAYS_Z = [-8.1, -4.4, 0, 4.4, 8.1] as const;
const POLE_POSITIONS_Z = [-5.6, -3.2, -1.2, 1.2, 3.2, 5.6] as const;

export function buildSeria81CarInteriorShell(
  carGroup: THREE.Group,
  cfg: ISeria81Config,
  mats: ISeria81Materials,
  disposables: IDisposableAsset[],
): void {
  const floorGeo = new THREE.BoxGeometry(cfg.carWidth - 0.16, 0.12, cfg.carLength - 0.24);
  const floor = new THREE.Mesh(floorGeo, mats.interiorFloor);
  floor.position.set(0, 0.86, 0);
  floor.receiveShadow = true;

  const ceilingGeo = new THREE.BoxGeometry(cfg.carWidth - 0.2, 0.08, cfg.carLength - 0.28);
  const ceiling = new THREE.Mesh(ceilingGeo, mats.interiorWallCream);
  ceiling.position.set(0, cfg.carHeight - 0.34, 0);

  carGroup.add(floor, ceiling);
  disposables.push(floorGeo, ceilingGeo);
  addWarmCeilingLampFixtures(carGroup, cfg, mats, disposables);
}

function addWarmCeilingLampFixtures(
  carGroup: THREE.Group,
  cfg: ISeria81Config,
  mats: ISeria81Materials,
  disposables: IDisposableAsset[],
): void {
  const lampGeo = new THREE.BoxGeometry(0.46, 0.045, 1.35);
  for (let z = -7.2; z <= 7.2; z += 2.4) {
    const lamp = new THREE.Mesh(lampGeo, mats.ceilingWarmLamp);
    lamp.position.set(0, cfg.carHeight - 0.39, z);
    carGroup.add(lamp);
  }
  disposables.push(lampGeo);
}

export function collectSeria81SofasAndChromePoles(
  cfg: ISeria81Config,
  carOffsetZ: number,
  sofaCushionMatrices: THREE.Matrix4[],
  sofaBackMatrices: THREE.Matrix4[],
  chromePoleMatrices: THREE.Matrix4[],
): void {
  const dummy = new THREE.Object3D();
  for (const bayZ of BENCH_BAYS_Z) {
    const scaleZ = Math.abs(bayZ) > 7.0 ? 0.62 : 1.0;
    const zPos = carOffsetZ + bayZ;
    for (const side of [-1, 1] as const) {
      dummy.position.set(side * (cfg.carWidth / 2 - 0.35), 1.26, zPos);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, scaleZ);
      dummy.updateMatrix();
      sofaCushionMatrices.push(dummy.matrix.clone());

      dummy.position.set(side * (cfg.carWidth / 2 - 0.16), 1.62, zPos);
      dummy.updateMatrix();
      sofaBackMatrices.push(dummy.matrix.clone());
    }
  }
  for (const poleZ of POLE_POSITIONS_Z) {
    for (const side of [-1, 1] as const) {
      dummy.position.set(side * 0.56, 2.05, carOffsetZ + poleZ);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      chromePoleMatrices.push(dummy.matrix.clone());
    }
  }
}
