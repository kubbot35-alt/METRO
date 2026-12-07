import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { createScharfenbergCouplerGeometry } from '../scene/shared/sculptedGeometryUtils';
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
  const dir: 1 | -1 = isFront ? 1 : -1;
  const zFace = dir * (cfg.carLength / 2);

  addSculptedFrontWallAndWindshield(cabGroup, cfg, mats, disposables, dir, zFace);
  addWhiteChevronBumperAndGrabRails(cabGroup, cfg, mats, disposables, dir, zFace);
  addRoundChromeHalogenHeadlights(cabGroup, mats, disposables, isFront, dir, zFace);
  addSideWingMirrorsAndCoupler(cabGroup, cfg, mats, disposables, dir, zFace);
  return cabGroup;
}

function addSculptedFrontWallAndWindshield(
  group: THREE.Group, cfg: ISeria81Config, mats: ISeria81Materials,
  disposables: IDisposableAsset[], dir: 1 | -1, zFace: number,
): void {
  const lowerFrontGeo = new RoundedBoxGeometry(cfg.carWidth - 0.02, 1.32, 0.22, 3, 0.065);
  const lowerFront = new THREE.Mesh(lowerFrontGeo, mats.bodyNavy);
  lowerFront.position.set(0, 1.54, zFace - dir * 0.06);

  const upperFrontGeo = new RoundedBoxGeometry(cfg.carWidth - 0.04, 1.28, 0.22, 3, 0.065);
  const upperFront = new THREE.Mesh(upperFrontGeo, mats.bodyNavy);
  upperFront.position.set(0, 2.78, zFace - dir * 0.08);

  const gasketGeo = new RoundedBoxGeometry(1.02, 0.86, 0.06, 2, 0.024);
  const paneGeo = new RoundedBoxGeometry(0.92, 0.76, 0.055, 2, 0.018);
  const mullionGeo = new RoundedBoxGeometry(0.08, 0.88, 0.08, 2, 0.02);
  for (const s of [-1, 1] as const) {
    const gasket = new THREE.Mesh(gasketGeo, mats.rubberGasket);
    gasket.position.set(s * 0.56, 2.58, zFace + dir * 0.015);
    const pane = new THREE.Mesh(paneGeo, mats.windowGlass);
    pane.position.set(s * 0.56, 2.58, zFace + dir * 0.028);
    group.add(gasket, pane);
  }
  const mullion = new THREE.Mesh(mullionGeo, mats.rubberGasket);
  mullion.position.set(0, 2.58, zFace + dir * 0.025);

  // Curved rain gutter over windshield
  const gutterCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-1.26, 3.06, zFace + dir * 0.04),
    new THREE.Vector3(0, 3.12, zFace + dir * 0.07),
    new THREE.Vector3(1.26, 3.06, zFace + dir * 0.04),
  ]);
  const gutterGeo = new THREE.TubeGeometry(gutterCurve, 16, 0.022, 10, false);
  const gutter = new THREE.Mesh(gutterGeo, mats.chromeMetal);

  const signGeo = new THREE.PlaneGeometry(1.18, 0.22);
  if (dir < 0) signGeo.rotateY(Math.PI);
  const sign = new THREE.Mesh(signGeo, mats.headsignBoard);
  sign.position.set(0, 3.22, zFace + dir * 0.045);

  group.add(lowerFront, upperFront, mullion, gutter, sign);
  disposables.push(lowerFrontGeo, upperFrontGeo, gasketGeo, paneGeo, mullionGeo, gutterGeo, signGeo);
}

function addWhiteChevronBumperAndGrabRails(
  group: THREE.Group, cfg: ISeria81Config, mats: ISeria81Materials,
  disposables: IDisposableAsset[], dir: 1 | -1, zFace: number,
): void {
  const redBandGeo = new RoundedBoxGeometry(cfg.carWidth, 0.24, 0.06, 2, 0.016);
  const redBand = new THREE.Mesh(redBandGeo, mats.bodyRedBelt);
  redBand.position.set(0, 1.98, zFace + dir * 0.032);

  const armGeo = new RoundedBoxGeometry(0.86, 0.14, 0.045, 2, 0.014);
  for (const s of [-1, 1] as const) {
    const vArm = new THREE.Mesh(armGeo, mats.bodyWhiteChevron);
    vArm.position.set(s * 0.36, 1.56, zFace + dir * 0.042);
    vArm.rotation.z = s * 0.42;
    const xArm = new THREE.Mesh(armGeo, mats.bodyWhiteChevron);
    xArm.position.set(s * 0.36, 1.56, zFace + dir * 0.042);
    xArm.rotation.z = -s * 0.42;
    group.add(vArm, xArm);
  }

  // Tubular chrome grab rails along cab sides
  const grabCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.24, 0),
    new THREE.Vector3(0, 1.24, dir * 0.07),
    new THREE.Vector3(0, 2.08, dir * 0.07),
    new THREE.Vector3(0, 2.08, 0),
  ]);
  const grabGeo = new THREE.TubeGeometry(grabCurve, 14, 0.016, 10, false);
  for (const s of [-1, 1] as const) {
    const grab = new THREE.Mesh(grabGeo, mats.chromeMetal);
    grab.position.set(s * (cfg.carWidth / 2 - 0.14), 0, zFace + dir * 0.03);
    group.add(grab);
  }

  const bumperGeo = new RoundedBoxGeometry(cfg.carWidth + 0.02, 0.22, 0.24, 3, 0.055);
  const bumper = new THREE.Mesh(bumperGeo, mats.rubberGasket);
  bumper.position.set(0, 0.96, zFace + dir * 0.07);

  group.add(redBand, bumper);
  disposables.push(redBandGeo, armGeo, grabGeo, bumperGeo);
}

function addRoundChromeHalogenHeadlights(
  group: THREE.Group, mats: ISeria81Materials, disposables: IDisposableAsset[],
  isFront: boolean, dir: 1 | -1, zFace: number,
): void {
  const ringGeo = new THREE.TorusGeometry(0.105, 0.022, 12, 24);
  const housingGeo = new THREE.CylinderGeometry(0.115, 0.125, 0.08, 22);
  housingGeo.rotateX(Math.PI / 2);
  const lensGeo = new THREE.CylinderGeometry(0.092, 0.092, 0.045, 22);
  lensGeo.rotateX(Math.PI / 2);
  const markerRingGeo = new THREE.TorusGeometry(0.056, 0.012, 10, 18);
  const markerGeo = new THREE.CylinderGeometry(0.048, 0.048, 0.045, 18);
  markerGeo.rotateX(Math.PI / 2);

  const headMat = isFront ? mats.frontHalogen : mats.rearHalogen;
  const redMat = isFront ? mats.frontRedMarker : mats.rearRedMarker;

  for (const xPos of [-0.98, -0.71, 0.71, 0.98]) {
    const housing = new THREE.Mesh(housingGeo, mats.rubberGasket);
    housing.position.set(xPos, 1.34, zFace + dir * 0.03);
    const ring = new THREE.Mesh(ringGeo, mats.chromeMetal);
    ring.position.set(xPos, 1.34, zFace + dir * 0.07);
    const lens = new THREE.Mesh(lensGeo, headMat);
    lens.position.set(xPos, 1.34, zFace + dir * 0.055);
    group.add(housing, ring, lens);
  }
  for (const s of [-1, 1] as const) {
    const mRing = new THREE.Mesh(markerRingGeo, mats.chromeMetal);
    mRing.position.set(s * 1.05, 3.22, zFace + dir * 0.055);
    const marker = new THREE.Mesh(markerGeo, redMat);
    marker.position.set(s * 1.05, 3.22, zFace + dir * 0.042);
    group.add(mRing, marker);
  }
  disposables.push(ringGeo, housingGeo, lensGeo, markerRingGeo, markerGeo);
}

function addSideWingMirrorsAndCoupler(
  group: THREE.Group, cfg: ISeria81Config, mats: ISeria81Materials,
  disposables: IDisposableAsset[], dir: 1 | -1, zFace: number,
): void {
  const armCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.14, 0),
    new THREE.Vector3(0.22, 0.16, 0),
    new THREE.Vector3(0.22, -0.14, 0),
    new THREE.Vector3(0, -0.14, 0),
  ]);
  const armGeo = new THREE.TubeGeometry(armCurve, 12, 0.012, 8, false);
  const mirrorGeo = new RoundedBoxGeometry(0.08, 0.3, 0.17, 2, 0.022);
  for (const s of [-1, 1] as const) {
    const arm = new THREE.Mesh(armGeo, mats.chromeMetal);
    arm.position.set(s * (cfg.carWidth / 2 - 0.02), 2.52, zFace - dir * 0.28);
    arm.scale.x = s;
    const mirror = new THREE.Mesh(mirrorGeo, mats.rubberGasket);
    mirror.position.set(s * (cfg.carWidth / 2 + 0.21), 2.52, zFace - dir * 0.28);
    group.add(arm, mirror);
  }
  const couplerGeo = createScharfenbergCouplerGeometry(dir);
  const coupler = new THREE.Mesh(couplerGeo, mats.bogieDark);
  coupler.position.set(0, 0.56, zFace + dir * 0.06);
  group.add(coupler);
  disposables.push(armGeo, mirrorGeo, couplerGeo);
}
