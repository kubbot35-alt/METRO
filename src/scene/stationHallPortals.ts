import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { IStationSpec, PlatformLayout } from '../domain/types';

export interface IHallMaterials {
  readonly platform: THREE.MeshStandardMaterial;
  readonly ceiling: THREE.MeshStandardMaterial;
  readonly column: THREE.MeshStandardMaterial;
  readonly lightStrip: THREE.MeshStandardMaterial;
  readonly stopStrip: THREE.MeshStandardMaterial;
  readonly stopBoard: THREE.MeshStandardMaterial;
  readonly portalConcrete: THREE.MeshStandardMaterial;
  readonly emergencyLamp: THREE.MeshStandardMaterial;
  readonly yellowBeacon: THREE.MeshStandardMaterial;
  readonly yellowBeaconHalo: THREE.MeshBasicMaterial;
}

export const ISLAND_HALL_LEFT_WALL_X = -13.2;
export const ISLAND_HALL_RIGHT_WALL_X = 3.4;
export const ISLAND_PLATFORM_CENTER_X = -4.9;
export const ISLAND_PLATFORM_WIDTH = 6.84;

export const SIDE_HALL_LEFT_WALL_X = -11.3;
export const SIDE_HALL_RIGHT_WALL_X = 6.9;
export const SIDE_RIGHT_PLATFORM_CENTER_X = 4.08;
export const SIDE_LEFT_PLATFORM_CENTER_X = -8.48;
export const SIDE_PLATFORM_WIDTH = 5.2;

export function buildNightServiceFixtures(
  layout: PlatformLayout, centerZ: number, mats: IHallMaterials, disposables: Array<{ dispose(): void }>,
): THREE.Group {
  const nightGroup = new THREE.Group();
  const emergGeo = new THREE.BoxGeometry(0.42, 0.14, 1.8);
  disposables.push(emergGeo);
  const lampX = layout === 'island' ? ISLAND_PLATFORM_CENTER_X : SIDE_RIGHT_PLATFORM_CENTER_X - 1.2;
  [-50, -16, 18, 50].forEach((zOff) => {
    const lamp = new THREE.Mesh(emergGeo, mats.emergencyLamp);
    lamp.position.set(lampX, 5.26, centerZ + zOff);
    nightGroup.add(lamp);
  });
  addNightBeacons(nightGroup, layout === 'island' ? -2.35 : 2.35, centerZ, mats, disposables);
  return nightGroup;
}

function addNightBeacons(
  nightGroup: THREE.Group, beaconX: number, centerZ: number, mats: IHallMaterials, disposables: Array<{ dispose(): void }>,
): void {
  const poleGeo = new THREE.CylinderGeometry(0.05, 0.08, 1.35, 8);
  const domeGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.22, 10);
  const haloGeo = new THREE.SphereGeometry(0.45, 10, 10);
  disposables.push(poleGeo, domeGeo, haloGeo);
  [-54, -18, 18, 54].forEach((zOff) => {
    const pole = new THREE.Mesh(poleGeo, mats.column); pole.position.set(beaconX, 1.08 + 0.675, centerZ + zOff);
    const dome = new THREE.Mesh(domeGeo, mats.yellowBeacon); dome.position.set(beaconX, 1.08 + 1.44, centerZ + zOff);
    const halo = new THREE.Mesh(haloGeo, mats.yellowBeaconHalo); halo.position.set(beaconX, 1.08 + 1.44, centerZ + zOff);
    nightGroup.add(pole, dome, halo);
  });
}

export interface IIslandPlatformCutout {
  readonly zStart: number;
  readonly zEnd: number;
  readonly halfWidth: number;
}

export function addIslandPlatformAndPortals(
  group: THREE.Group, station: IStationSpec, centerZ: number, hallLength: number,
  mats: IHallMaterials, disposables: Array<{ dispose(): void }>, _heightBonusM = 0,
  cutout?: IIslandPlatformCutout,
): void {
  if (cutout) {
    addIslandPlatformWithCutout(group, station.platformLengthM, centerZ, cutout, mats.platform, disposables);
  } else {
    const platGeo = new THREE.BoxGeometry(ISLAND_PLATFORM_WIDTH, 1.08, station.platformLengthM);
    const platform = new THREE.Mesh(platGeo, mats.platform);
    platform.position.set(ISLAND_PLATFORM_CENTER_X, 0.54, centerZ);
    group.add(platform);
    disposables.push(platGeo);
  }
  const copingGeo = new RoundedBoxGeometry(0.24, 0.08, station.platformLengthM, 2, 0.024);
  const copingR = new THREE.Mesh(copingGeo, mats.platform); copingR.position.set(ISLAND_PLATFORM_CENTER_X + ISLAND_PLATFORM_WIDTH * 0.5 - 0.1, 1.05, centerZ);
  const copingL = new THREE.Mesh(copingGeo, mats.platform); copingL.position.set(ISLAND_PLATFORM_CENTER_X - ISLAND_PLATFORM_WIDTH * 0.5 + 0.1, 1.05, centerZ);
  group.add(copingR, copingL);
  const portalTopY = 5.06;
  const lintelH = 0.44;
  const centerBulkheadGeo = new THREE.BoxGeometry(6.0, portalTopY, 0.72);
  const lintelGeo = new THREE.BoxGeometry(17.8, lintelH, 0.72);
  const cheekGeo = new THREE.BoxGeometry(1.1, portalTopY, 0.72);
  disposables.push(copingGeo, centerBulkheadGeo, lintelGeo, cheekGeo);
  [-1, 1].forEach((endDir) => {
    const endZ = centerZ + endDir * (hallLength * 0.5 + 0.25);
    const bulkhead = new THREE.Mesh(centerBulkheadGeo, mats.portalConcrete);
    bulkhead.position.set(ISLAND_PLATFORM_CENTER_X, portalTopY * 0.5, endZ);
    const lintel = new THREE.Mesh(lintelGeo, mats.portalConcrete);
    lintel.position.set(ISLAND_PLATFORM_CENTER_X, 4.74 + lintelH * 0.5, endZ);
    const cheekL = new THREE.Mesh(cheekGeo, mats.portalConcrete); cheekL.position.set(ISLAND_HALL_LEFT_WALL_X + 0.35, portalTopY * 0.5, endZ);
    const cheekR = new THREE.Mesh(cheekGeo, mats.portalConcrete); cheekR.position.set(ISLAND_HALL_RIGHT_WALL_X - 0.35, portalTopY * 0.5, endZ);
    group.add(bulkhead, lintel, cheekL, cheekR);
  });
}

function addIslandPlatformWithCutout(
  group: THREE.Group,
  platformLengthM: number,
  centerZ: number,
  cutout: IIslandPlatformCutout,
  platformMat: THREE.MeshStandardMaterial,
  disposables: Array<{ dispose(): void }>,
): void {
  const platMinZ = centerZ - platformLengthM * 0.5;
  const platMaxZ = centerZ + platformLengthM * 0.5;
  const northLen = Math.max(0.5, cutout.zStart - platMinZ);
  const southLen = Math.max(0.5, platMaxZ - cutout.zEnd);
  const cutLen = Math.max(0.5, cutout.zEnd - cutout.zStart);
  const sideStripW = Math.max(0.4, ISLAND_PLATFORM_WIDTH * 0.5 - cutout.halfWidth);

  const northGeo = new THREE.BoxGeometry(ISLAND_PLATFORM_WIDTH, 1.08, northLen);
  const northSlab = new THREE.Mesh(northGeo, platformMat);
  northSlab.position.set(ISLAND_PLATFORM_CENTER_X, 0.54, platMinZ + northLen * 0.5);

  const southGeo = new THREE.BoxGeometry(ISLAND_PLATFORM_WIDTH, 1.08, southLen);
  const southSlab = new THREE.Mesh(southGeo, platformMat);
  southSlab.position.set(ISLAND_PLATFORM_CENTER_X, 0.54, cutout.zEnd + southLen * 0.5);

  const sideGeo = new THREE.BoxGeometry(sideStripW, 1.08, cutLen);
  const leftStrip = new THREE.Mesh(sideGeo, platformMat);
  leftStrip.position.set(
    ISLAND_PLATFORM_CENTER_X - ISLAND_PLATFORM_WIDTH * 0.5 + sideStripW * 0.5,
    0.54,
    (cutout.zStart + cutout.zEnd) * 0.5,
  );
  const rightStrip = new THREE.Mesh(sideGeo, platformMat);
  rightStrip.position.set(
    ISLAND_PLATFORM_CENTER_X + ISLAND_PLATFORM_WIDTH * 0.5 - sideStripW * 0.5,
    0.54,
    (cutout.zStart + cutout.zEnd) * 0.5,
  );

  group.add(northSlab, southSlab, leftStrip, rightStrip);
  disposables.push(northGeo, southGeo, sideGeo);
}

export function addSidePlatformsAndPortals(
  group: THREE.Group, station: IStationSpec, centerZ: number, hallLength: number,
  mats: IHallMaterials, disposables: Array<{ dispose(): void }>, heightBonusM = 0,
): void {
  const platGeo = new THREE.BoxGeometry(SIDE_PLATFORM_WIDTH, 1.08, station.platformLengthM);
  const rightPlat = new THREE.Mesh(platGeo, mats.platform); rightPlat.position.set(SIDE_RIGHT_PLATFORM_CENTER_X, 0.54, centerZ);
  const leftPlat = new THREE.Mesh(platGeo, mats.platform); leftPlat.position.set(SIDE_LEFT_PLATFORM_CENTER_X, 0.54, centerZ);
  const copingGeo = new RoundedBoxGeometry(0.24, 0.08, station.platformLengthM, 2, 0.024);
  const rightCoping = new THREE.Mesh(copingGeo, mats.platform); rightCoping.position.set(SIDE_RIGHT_PLATFORM_CENTER_X - SIDE_PLATFORM_WIDTH * 0.5 + 0.1, 1.05, centerZ);
  const leftCoping = new THREE.Mesh(copingGeo, mats.platform); leftCoping.position.set(SIDE_LEFT_PLATFORM_CENTER_X + SIDE_PLATFORM_WIDTH * 0.5 - 0.1, 1.05, centerZ);
  group.add(rightPlat, leftPlat, rightCoping, leftCoping);
  const pillarH = 5.45 + Math.max(0, heightBonusM);
  const dividerGeo = new THREE.CylinderGeometry(0.18, 0.22, pillarH, 16);
  const pillarOffsets = [-38, -24, -10, 4, 18, 32];
  const pillars = new THREE.InstancedMesh(dividerGeo, mats.column, pillarOffsets.length);
  const dummy = new THREE.Object3D();
  pillarOffsets.forEach((offset, idx) => {
    dummy.position.set(-2.2, pillarH * 0.5, centerZ + offset);
    dummy.updateMatrix();
    pillars.setMatrixAt(idx, dummy.matrix);
  });
  pillars.instanceMatrix.needsUpdate = true;
  pillars.frustumCulled = false;
  pillars.computeBoundingSphere();
  group.add(pillars);
  disposables.push(platGeo, copingGeo, dividerGeo);
  addSidePlatformEndPortals(group, centerZ, hallLength, mats.portalConcrete, disposables);
}

function addSidePlatformEndPortals(
  group: THREE.Group, centerZ: number, hallLength: number, portalMat: THREE.MeshStandardMaterial,
  disposables: Array<{ dispose(): void }>,
): void {
  const bulkH = 5.06;
  const lintelH = 0.44;
  const sideEndWallGeo = new THREE.BoxGeometry(5.6, bulkH, 0.72);
  const lintelGeo = new THREE.BoxGeometry(19.2, lintelH, 0.72);
  disposables.push(sideEndWallGeo, lintelGeo);
  [-1, 1].forEach((endDir) => {
    const endZ = centerZ + endDir * (hallLength * 0.5 + 0.25);
    const rightBulk = new THREE.Mesh(sideEndWallGeo, portalMat); rightBulk.position.set(4.5, bulkH * 0.5, endZ);
    const leftBulk = new THREE.Mesh(sideEndWallGeo, portalMat); leftBulk.position.set(-8.8, bulkH * 0.5, endZ);
    const lintel = new THREE.Mesh(lintelGeo, portalMat); lintel.position.set(-2.2, 4.74 + lintelH * 0.5, endZ);
    group.add(rightBulk, leftBulk, lintel);
  });
}
