import * as THREE from 'three';
import type { IDisposableAsset } from './siemensInspiroAssets';
import type { ISeria81Config, ISeria81Materials } from './seria81Types';

export function buildSeria81FrontFace(
  cfg: ISeria81Config,
  mats: ISeria81Materials,
  disposables: IDisposableAsset[],
  isFront: boolean,
): THREE.Group {
  const cabGroup = new THREE.Group();
  cabGroup.name = isFront ? 'Seria81_Cab_Front' : 'Seria81_Cab_Rear';
  const dir = isFront ? 1 : -1;
  const zFace = dir * (cfg.carLength / 2);

  addBoxyFrontWallAndWindshield(cabGroup, cfg, mats, disposables, dir, zFace);
  addWhiteChevronAndBumper(cabGroup, cfg, mats, disposables, dir, zFace);
  addRoundHalogenHeadlights(cabGroup, mats, disposables, isFront, dir, zFace);
  addSideWingMirrorsAndCoupler(cabGroup, cfg, mats, disposables, dir, zFace);
  return cabGroup;
}

function addBoxyFrontWallAndWindshield(
  group: THREE.Group, cfg: ISeria81Config, mats: ISeria81Materials,
  disposables: IDisposableAsset[], dir: number, zFace: number,
): void {
  const lowerFrontGeo = new THREE.BoxGeometry(cfg.carWidth - 0.04, 1.32, 0.14);
  const lowerFront = new THREE.Mesh(lowerFrontGeo, mats.bodyNavy);
  lowerFront.position.set(0, 1.54, zFace - dir * 0.05);
  lowerFront.castShadow = true;

  const upperFrontGeo = new THREE.BoxGeometry(cfg.carWidth - 0.06, 1.28, 0.14);
  const upperFront = new THREE.Mesh(upperFrontGeo, mats.bodyNavy);
  upperFront.position.set(0, 2.78, zFace - dir * 0.07);

  const paneGeo = new THREE.BoxGeometry(0.94, 0.78, 0.06);
  const mullionGeo = new THREE.BoxGeometry(0.08, 0.84, 0.08);
  for (const s of [-1, 1] as const) {
    const pane = new THREE.Mesh(paneGeo, mats.windowGlass);
    pane.position.set(s * 0.56, 2.58, zFace + dir * 0.01);
    group.add(pane);
  }
  const mullion = new THREE.Mesh(mullionGeo, mats.rubberGasket);
  mullion.position.set(0, 2.58, zFace + dir * 0.015);

  const signGeo = new THREE.PlaneGeometry(1.18, 0.22);
  if (dir < 0) signGeo.rotateY(Math.PI);
  const sign = new THREE.Mesh(signGeo, mats.headsignBoard);
  sign.position.set(0, 3.16, zFace + dir * 0.02);

  group.add(lowerFront, upperFront, mullion, sign);
  disposables.push(lowerFrontGeo, upperFrontGeo, paneGeo, mullionGeo, signGeo);
}

function addWhiteChevronAndBumper(
  group: THREE.Group, cfg: ISeria81Config, mats: ISeria81Materials,
  disposables: IDisposableAsset[], dir: number, zFace: number,
): void {
  const redBandGeo = new THREE.BoxGeometry(cfg.carWidth - 0.02, 0.24, 0.04);
  const redBand = new THREE.Mesh(redBandGeo, mats.bodyRedBelt);
  redBand.position.set(0, 1.98, zFace + dir * 0.02);

  const armGeo = new THREE.BoxGeometry(0.86, 0.14, 0.045);
  for (const s of [-1, 1] as const) {
    const vArm = new THREE.Mesh(armGeo, mats.bodyWhiteChevron);
    vArm.position.set(s * 0.36, 1.56, zFace + dir * 0.025);
    vArm.rotation.z = s * 0.42;
    const xArm = new THREE.Mesh(armGeo, mats.bodyWhiteChevron);
    xArm.position.set(s * 0.36, 1.56, zFace + dir * 0.025);
    xArm.rotation.z = -s * 0.42;
    group.add(vArm, xArm);
  }

  const bumperGeo = new THREE.BoxGeometry(cfg.carWidth, 0.22, 0.22);
  const bumper = new THREE.Mesh(bumperGeo, mats.rubberGasket);
  bumper.position.set(0, 0.96, zFace + dir * 0.06);

  group.add(redBand, bumper);
  disposables.push(redBandGeo, armGeo, bumperGeo);
}

function addRoundHalogenHeadlights(
  group: THREE.Group, mats: ISeria81Materials, disposables: IDisposableAsset[],
  isFront: boolean, dir: number, zFace: number,
): void {
  const bezelGeo = new THREE.CylinderGeometry(0.115, 0.115, 0.06, 18);
  bezelGeo.rotateX(Math.PI / 2);
  const lensGeo = new THREE.CylinderGeometry(0.088, 0.088, 0.065, 16);
  lensGeo.rotateX(Math.PI / 2);
  const markerGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.06, 14);
  markerGeo.rotateX(Math.PI / 2);

  const headMat = isFront ? mats.frontHalogen : mats.rearHalogen;
  const redMat = isFront ? mats.frontRedMarker : mats.rearRedMarker;

  for (const xPos of [-0.98, -0.71, 0.71, 0.98]) {
    const bezel = new THREE.Mesh(bezelGeo, mats.chromeMetal);
    bezel.position.set(xPos, 1.34, zFace + dir * 0.03);
    const lens = new THREE.Mesh(lensGeo, headMat);
    lens.position.set(xPos, 1.34, zFace + dir * 0.035);
    group.add(bezel, lens);
  }
  for (const s of [-1, 1] as const) {
    const marker = new THREE.Mesh(markerGeo, redMat);
    marker.position.set(s * 1.05, 3.22, zFace + dir * 0.025);
    group.add(marker);
  }
  disposables.push(bezelGeo, lensGeo, markerGeo);
}

function addSideWingMirrorsAndCoupler(
  group: THREE.Group, cfg: ISeria81Config, mats: ISeria81Materials,
  disposables: IDisposableAsset[], dir: number, zFace: number,
): void {
  const armGeo = new THREE.CylinderGeometry(0.015, 0.015, 0.24, 8);
  armGeo.rotateZ(Math.PI / 2);
  const mirrorGeo = new THREE.BoxGeometry(0.08, 0.28, 0.16);
  for (const s of [-1, 1] as const) {
    const arm = new THREE.Mesh(armGeo, mats.chromeMetal);
    arm.position.set(s * (cfg.carWidth / 2 + 0.1), 2.52, zFace - dir * 0.28);
    const mirror = new THREE.Mesh(mirrorGeo, mats.rubberGasket);
    mirror.position.set(s * (cfg.carWidth / 2 + 0.2), 2.52, zFace - dir * 0.28);
    group.add(arm, mirror);
  }
  const couplerGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.75, 12);
  couplerGeo.rotateX(Math.PI / 2);
  const coupler = new THREE.Mesh(couplerGeo, mats.bogieDark);
  coupler.position.set(0, 0.56, zFace + dir * 0.34);
  group.add(coupler);
  disposables.push(armGeo, mirrorGeo, couplerGeo);
}
