import * as THREE from 'three';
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
  const dir = isFront ? 1 : -1;
  const zBase = dir * (cfg.carLength / 2 - 1.15);

  addRoundedNoseShell(noseGroup, cfg, mats, disposables, dir, zBase);
  addSideRedYellowWedges(noseGroup, cfg, mats, disposables, dir, zBase);
  addWindshieldAndLedDisplay(noseGroup, cfg, mats, disposables, dir, zBase);
  addNarrowLedLightClusters(noseGroup, cfg, mats, disposables, isFront, dir, zBase);
  addSideCctvPodsAndCoupler(noseGroup, cfg, mats, disposables, dir, zBase);
  return noseGroup;
}

function addRoundedNoseShell(
  group: THREE.Group, cfg: ISiemensInspiroConfig, mats: ISiemensInspiroMaterials,
  disposables: IDisposableAsset[], dir: number, zBase: number,
): void {
  const lowerSkirtGeo = new THREE.BoxGeometry(cfg.carWidth * 0.94, 0.72, 1.35);
  const lowerSkirt = new THREE.Mesh(lowerSkirtGeo, mats.bodyRedWedge);
  lowerSkirt.position.set(0, 1.04, zBase + dir * 0.45);
  lowerSkirt.castShadow = true;

  const bumperArchGeo = new THREE.CylinderGeometry(cfg.carWidth * 0.46, cfg.carWidth * 0.48, 0.72, 20, 1, false, 0, Math.PI);
  if (dir < 0) bumperArchGeo.rotateY(Math.PI);
  const bumperArch = new THREE.Mesh(bumperArchGeo, mats.bodyRedWedge);
  bumperArch.position.set(0, 1.04, zBase + dir * 0.86);

  const upperHoodGeo = new THREE.BoxGeometry(cfg.carWidth * 0.92, 0.56, 1.35);
  const upperHood = new THREE.Mesh(upperHoodGeo, mats.roofSilver);
  upperHood.position.set(0, 3.22, zBase + dir * 0.25);
  upperHood.rotation.x = dir * 0.16;

  group.add(lowerSkirt, bumperArch, upperHood);
  disposables.push(lowerSkirtGeo, bumperArchGeo, upperHoodGeo);
}

function addSideRedYellowWedges(
  group: THREE.Group, cfg: ISiemensInspiroConfig, mats: ISiemensInspiroMaterials,
  disposables: IDisposableAsset[], dir: number, zBase: number,
): void {
  const redCheekGeo = new THREE.BoxGeometry(0.11, 2.28, 2.35);
  const yellowWedgeGeo = new THREE.BoxGeometry(0.125, 0.22, 2.65);
  const blackWindowBandGeo = new THREE.BoxGeometry(0.12, 1.15, 1.75);

  ([-1, 1] as const).forEach((s) => {
    const redCheek = new THREE.Mesh(redCheekGeo, mats.bodyRedWedge);
    redCheek.position.set(s * (cfg.carWidth / 2 - 0.03), 1.98, zBase - dir * 0.1);

    const yellowWedge = new THREE.Mesh(yellowWedgeGeo, mats.bodyYellowStripe);
    yellowWedge.position.set(s * (cfg.carWidth / 2 - 0.02), 1.48, zBase - dir * 0.25);
    yellowWedge.rotation.x = -dir * 0.12;

    const cabSideGlass = new THREE.Mesh(blackWindowBandGeo, mats.darkMask);
    cabSideGlass.position.set(s * (cfg.carWidth / 2 - 0.025), 2.22, zBase - dir * 0.18);
    group.add(redCheek, yellowWedge, cabSideGlass);
  });
  disposables.push(redCheekGeo, yellowWedgeGeo, blackWindowBandGeo);
}

function addWindshieldAndLedDisplay(
  group: THREE.Group, cfg: ISiemensInspiroConfig, mats: ISiemensInspiroMaterials,
  disposables: IDisposableAsset[], dir: number, zBase: number,
): void {
  const maskGeo = new THREE.BoxGeometry(cfg.carWidth * 0.88, 1.88, 1.05);
  const mask = new THREE.Mesh(maskGeo, mats.darkMask);
  mask.position.set(0, 2.26, zBase + dir * 0.56);
  mask.rotation.x = dir * 0.21;

  const glassGeo = new THREE.BoxGeometry(cfg.carWidth * 0.81, 1.24, 0.08);
  const glass = new THREE.Mesh(glassGeo, mats.windowGlass);
  glass.position.set(0, 2.28, zBase + dir * 1.05);
  glass.rotation.x = dir * 0.21;

  const ledGeo = new THREE.PlaneGeometry(1.42, 0.24);
  if (dir < 0) ledGeo.rotateY(Math.PI);
  const led = new THREE.Mesh(ledGeo, mats.ledBoard);
  led.position.set(0, 2.94, zBase + dir * 0.96);
  led.rotation.x = dir * 0.18;

  group.add(mask, glass, led);
  disposables.push(maskGeo, glassGeo, ledGeo);
}

function addNarrowLedLightClusters(
  group: THREE.Group, cfg: ISiemensInspiroConfig, mats: ISiemensInspiroMaterials,
  disposables: IDisposableAsset[], isFront: boolean, dir: number, zBase: number,
): void {
  const housingGeo = new THREE.BoxGeometry(0.46, 0.15, 0.12);
  const headGeo = new THREE.BoxGeometry(0.26, 0.075, 0.05);
  const tailGeo = new THREE.BoxGeometry(0.13, 0.075, 0.05);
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
  disposables: IDisposableAsset[], dir: number, zBase: number,
): void {
  const podGeo = new THREE.BoxGeometry(0.12, 0.09, 0.24);
  ([-1, 1] as const).forEach((s) => {
    const pod = new THREE.Mesh(podGeo, mats.darkMask);
    pod.position.set(s * (cfg.carWidth / 2 + 0.04), 2.74, zBase + dir * 0.25);
    group.add(pod);
  });
  const shankGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.85, 12);
  shankGeo.rotateX(Math.PI / 2);
  const shank = new THREE.Mesh(shankGeo, mats.bogieDark);
  shank.position.set(0, 0.56, zBase + dir * 1.25);
  group.add(shank);
  disposables.push(podGeo, shankGeo);
}
