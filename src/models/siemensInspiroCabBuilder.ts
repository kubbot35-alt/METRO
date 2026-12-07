import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { createScharfenbergCouplerGeometry, safeMergeGeometries } from '../scene/shared/sculptedGeometryUtils';
import type { IDisposableAsset } from './siemensInspiroAssets';
import type { ISiemensInspiroConfig, ISiemensInspiroMaterials } from './siemensInspiroTypes';

export function buildInspiroAerodynamicNose(
  cfg: ISiemensInspiroConfig,
  mats: ISiemensInspiroMaterials,
  disposables: IDisposableAsset[],
  isFront: boolean,
): THREE.Group {
  const noseGroup = new THREE.Group();
  noseGroup.name = isFront ? 'Inspiro_Cab_Front' : 'Inspiro_Cab_Rear';
  const dir: 1 | -1 = isFront ? 1 : -1;
  const zBase = dir * (cfg.carLength / 2 - 1.15);

  addSculptedWedgeNoseShell(noseGroup, cfg, mats, disposables, dir, zBase);
  addSideRedYellowWedges(noseGroup, cfg, mats, disposables, dir, zBase);
  addWindshieldWiperAndLedDisplay(noseGroup, cfg, mats, disposables, dir, zBase);
  addSculptedLedLightClusters(noseGroup, cfg, mats, disposables, isFront, dir, zBase);
  addSideCctvPodsAndCoupler(noseGroup, cfg, mats, disposables, dir, zBase);
  return noseGroup;
}

function createInspiroWedgeApronGeo(carWidth: number): THREE.BufferGeometry {
  const halfW = carWidth * 0.48;
  const shape = new THREE.Shape();
  shape.moveTo(-halfW, 0);
  shape.quadraticCurveTo(-halfW * 0.96, 0.45, -halfW * 0.78, 0.74);
  shape.quadraticCurveTo(0, 0.88, halfW * 0.78, 0.74);
  shape.quadraticCurveTo(halfW * 0.96, 0.45, halfW, 0);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.02, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.08, bevelSegments: 3, curveSegments: 12,
  });
  geo.translate(0, 0, -0.51);
  geo.computeVertexNormals();
  return geo;
}

function createInspiroRoofCanopyGeo(carWidth: number): THREE.BufferGeometry {
  const halfW = carWidth * 0.47;
  const shape = new THREE.Shape();
  shape.moveTo(-halfW, 0);
  shape.quadraticCurveTo(0, 0.34, halfW, 0);
  shape.lineTo(halfW * 0.92, -0.18);
  shape.quadraticCurveTo(0, 0.06, -halfW * 0.92, -0.18);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 1.25, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 3, curveSegments: 12,
  });
  geo.translate(0, 0, -0.625);
  geo.computeVertexNormals();
  return geo;
}

function addSculptedWedgeNoseShell(
  group: THREE.Group, cfg: ISiemensInspiroConfig, mats: ISiemensInspiroMaterials,
  disposables: IDisposableAsset[], dir: 1 | -1, zBase: number,
): void {
  const lowerApronGeo = createInspiroWedgeApronGeo(cfg.carWidth);
  const lowerApron = new THREE.Mesh(lowerApronGeo, mats.bodyRedWedge);
  lowerApron.position.set(0, 0.68, zBase + dir * 0.56);

  const bumperArchGeo = new THREE.CylinderGeometry(cfg.carWidth * 0.46, cfg.carWidth * 0.48, 0.72, 24, 1, false, 0, Math.PI);
  if (dir < 0) bumperArchGeo.rotateY(Math.PI);
  const bumperArch = new THREE.Mesh(bumperArchGeo, mats.bodyRedWedge);
  bumperArch.position.set(0, 1.04, zBase + dir * 0.86);

  const upperHoodGeo = createInspiroRoofCanopyGeo(cfg.carWidth);
  const upperHood = new THREE.Mesh(upperHoodGeo, mats.roofSilver);
  upperHood.position.set(0, 3.3, zBase + dir * 0.28);
  upperHood.rotation.x = dir * 0.18;

  group.add(lowerApron, bumperArch, upperHood);
  disposables.push(lowerApronGeo, bumperArchGeo, upperHoodGeo);
}

function addSideRedYellowWedges(
  group: THREE.Group, cfg: ISiemensInspiroConfig, mats: ISiemensInspiroMaterials,
  disposables: IDisposableAsset[], dir: 1 | -1, zBase: number,
): void {
  const redCheekGeo = new RoundedBoxGeometry(0.14, 2.28, 2.35, 3, 0.045);
  const yellowWedgeGeo = new RoundedBoxGeometry(0.135, 0.22, 2.65, 2, 0.032);
  const blackWindowBandGeo = new RoundedBoxGeometry(0.13, 1.15, 1.75, 2, 0.03);

  ([-1, 1] as const).forEach((s) => {
    const redCheek = new THREE.Mesh(redCheekGeo, mats.bodyRedWedge);
    redCheek.position.set(s * (cfg.carWidth / 2 - 0.04), 1.98, zBase - dir * 0.1);

    const yellowWedge = new THREE.Mesh(yellowWedgeGeo, mats.bodyYellowStripe);
    yellowWedge.position.set(s * (cfg.carWidth / 2 - 0.025), 1.48, zBase - dir * 0.25);
    yellowWedge.rotation.x = -dir * 0.12;

    const cabSideGlass = new THREE.Mesh(blackWindowBandGeo, mats.darkMask);
    cabSideGlass.position.set(s * (cfg.carWidth / 2 - 0.03), 2.22, zBase - dir * 0.18);
    group.add(redCheek, yellowWedge, cabSideGlass);
  });
  disposables.push(redCheekGeo, yellowWedgeGeo, blackWindowBandGeo);
}

function addWindshieldWiperAndLedDisplay(
  group: THREE.Group, cfg: ISiemensInspiroConfig, mats: ISiemensInspiroMaterials,
  disposables: IDisposableAsset[], dir: 1 | -1, zBase: number,
): void {
  const maskGeo = new RoundedBoxGeometry(cfg.carWidth * 0.88, 1.88, 1.05, 3, 0.095);
  const mask = new THREE.Mesh(maskGeo, mats.darkMask);
  mask.position.set(0, 2.26, zBase + dir * 0.56);
  mask.rotation.x = dir * 0.23;

  const glassGeo = new RoundedBoxGeometry(cfg.carWidth * 0.81, 1.24, 0.075, 2, 0.024);
  const glass = new THREE.Mesh(glassGeo, mats.windowGlass);
  glass.position.set(0, 2.28, zBase + dir * 1.06);
  glass.rotation.x = dir * 0.23;

  const wiperArm = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 1.72, zBase + dir * 1.2),
    new THREE.Vector3(0.14, 2.02, zBase + dir * 1.13),
    new THREE.Vector3(0.28, 2.32, zBase + dir * 1.06),
  ]), 10, 0.012, 8, false);
  const wiperBlade = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.1, 2.16, zBase + dir * 1.1),
    new THREE.Vector3(0.28, 2.32, zBase + dir * 1.06),
    new THREE.Vector3(0.46, 2.48, zBase + dir * 1.02),
  ]), 10, 0.015, 8, false);
  const wiperGeo = safeMergeGeometries([wiperArm, wiperBlade]);
  const wiper = new THREE.Mesh(wiperGeo, mats.darkMask);

  const ledGeo = new THREE.PlaneGeometry(1.42, 0.24);
  if (dir < 0) ledGeo.rotateY(Math.PI);
  const led = new THREE.Mesh(ledGeo, mats.ledBoard);
  led.position.set(0, 2.94, zBase + dir * 0.96);
  led.rotation.x = dir * 0.18;

  group.add(mask, glass, wiper, led);
  disposables.push(maskGeo, glassGeo, wiperGeo, ledGeo);
}

function addSculptedLedLightClusters(
  group: THREE.Group, cfg: ISiemensInspiroConfig, mats: ISiemensInspiroMaterials,
  disposables: IDisposableAsset[], isFront: boolean, dir: 1 | -1, zBase: number,
): void {
  const housingGeo = new RoundedBoxGeometry(0.48, 0.16, 0.14, 2, 0.032);
  const headGeo = new RoundedBoxGeometry(0.26, 0.075, 0.055, 2, 0.018);
  const tailGeo = new RoundedBoxGeometry(0.13, 0.075, 0.055, 2, 0.018);
  const headMat = isFront ? mats.frontHeadlight : mats.rearHeadlight;
  const tailMat = isFront ? mats.frontTaillight : mats.rearTaillight;

  ([-1, 1] as const).forEach((s) => {
    const cluster = new THREE.Group();
    cluster.position.set(s * (cfg.carWidth * 0.31), 1.32, zBase + dir * 1.18);
    cluster.rotation.z = -s * 0.11;
    cluster.rotation.y = s * dir * 0.12;
    const housing = new THREE.Mesh(housingGeo, mats.darkMask);
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.set(-s * 0.06, 0, dir * 0.045);
    const tail = new THREE.Mesh(tailGeo, tailMat);
    tail.position.set(s * 0.14, 0, dir * 0.045);
    cluster.add(housing, head, tail);
    group.add(cluster);
  });
  disposables.push(housingGeo, headGeo, tailGeo);
}

function addSideCctvPodsAndCoupler(
  group: THREE.Group, cfg: ISiemensInspiroConfig, mats: ISiemensInspiroMaterials,
  disposables: IDisposableAsset[], dir: 1 | -1, zBase: number,
): void {
  const stalkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.09, 0.03, dir * 0.08),
    new THREE.Vector3(0.14, 0.02, dir * 0.14),
  ]);
  const stalkGeo = new THREE.TubeGeometry(stalkCurve, 8, 0.013, 8, false);
  const podGeo = new RoundedBoxGeometry(0.11, 0.09, 0.22, 2, 0.024);
  ([-1, 1] as const).forEach((s) => {
    const stalk = new THREE.Mesh(stalkGeo, mats.darkMask);
    stalk.position.set(s * (cfg.carWidth / 2 - 0.02), 2.74, zBase + dir * 0.18);
    stalk.scale.x = s;
    const pod = new THREE.Mesh(podGeo, mats.darkMask);
    pod.position.set(s * (cfg.carWidth / 2 + 0.12), 2.76, zBase + dir * 0.32);
    group.add(stalk, pod);
  });
  const couplerGeo = createScharfenbergCouplerGeometry(dir);
  const coupler = new THREE.Mesh(couplerGeo, mats.bogieDark);
  coupler.position.set(0, 0.56, zBase + dir * 0.96);
  group.add(coupler);
  disposables.push(stalkGeo, podGeo, couplerGeo);
}
