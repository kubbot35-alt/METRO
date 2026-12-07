import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  addModernCabCctvMonitors,
  createDeskCctvMonitorUnit,
  type ICabMirrorHardware,
  type IDeskCctvMonitorBinding,
} from './cabMirrorAttachments';
import type { IDisposableResource } from './shared/baseTrainConsist';
import { createAngledDisplayUnit, createLcdScreenMaterial } from './shared/cabDeskHelpers';
import { createErgonomicCabDeskGeometry } from './shared/sculptedInteriorAndHumanGeo';

export interface IAlstomCabLamps {
  readonly doorMat: THREE.MeshStandardMaterial;
  readonly warnMat: THREE.MeshStandardMaterial;
  readonly headlightMat: THREE.MeshStandardMaterial;
  readonly czuwakMat: THREE.MeshStandardMaterial;
  readonly wsMat: THREE.MeshStandardMaterial;
}

export interface IAlstomDeskResult {
  readonly deskCctvBinding: IDeskCctvMonitorBinding;
  readonly pressureNeedle: THREE.Group;
}

export function addAlstomWindshieldFrame(
  group: THREE.Group,
  lightGreyMat: THREE.MeshStandardMaterial,
  darkGreyMat: THREE.MeshStandardMaterial,
  chromeMat: THREE.MeshStandardMaterial,
  disposables: IDisposableResource[],
  deskCctvBinding: IDeskCctvMonitorBinding,
): ICabMirrorHardware {
  const pillarGeo = new RoundedBoxGeometry(0.115, 1.5, 0.17, 4, 0.032);
  const headerGeo = new RoundedBoxGeometry(2.24, 0.15, 0.32, 4, 0.034);
  const visorGeo = new RoundedBoxGeometry(1.22, 0.028, 0.11, 2, 0.008);
  const grabGeo = new THREE.CylinderGeometry(0.012, 0.012, 0.36, 16);
  ([-1, 1] as const).forEach((s) => {
    const pillar = new THREE.Mesh(pillarGeo, lightGreyMat);
    pillar.position.set(s * 0.94, 0.06, -0.96);
    pillar.rotation.set(0.26, -s * 0.2, s * 0.14);
    const grab = new THREE.Mesh(grabGeo, chromeMat);
    grab.position.set(s * 0.85, 0.06, -0.89);
    grab.rotation.set(0.26, 0, s * 0.14);
    group.add(pillar, grab);
  });
  const header = new THREE.Mesh(headerGeo, lightGreyMat);
  header.position.set(0, 0.63, -0.92);
  header.rotation.x = 0.14;
  const visor = new THREE.Mesh(visorGeo, darkGreyMat);
  visor.position.set(0, 0.545, -0.87);
  group.add(header, visor);
  disposables.push(pillarGeo, headerGeo, visorGeo, grabGeo);
  return addModernCabCctvMonitors(
    group,
    darkGreyMat,
    { offsetX: 0.72, posY: 0.36, posZ: -0.94, pitchRad: 0.14, yawRad: 0.3, width: 0.22, height: 0.14 },
    disposables,
    deskCctvBinding,
  );
}

export function addAlstomDeskAndInstruments(
  group: THREE.Group,
  lightGreyMat: THREE.MeshStandardMaterial,
  darkGreyMat: THREE.MeshStandardMaterial,
  bezelMat: THREE.MeshStandardMaterial,
  chromeMat: THREE.MeshStandardMaterial,
  speedoTex: THREE.CanvasTexture,
  tcmsTex: THREE.CanvasTexture,
  cctvTex: THREE.CanvasTexture,
  manometerDialTex: THREE.CanvasTexture,
  lamps: IAlstomCabLamps,
  disposables: IDisposableResource[],
): IAlstomDeskResult {
  const mainDeckGeo = createErgonomicCabDeskGeometry(2.18);
  const mainDeck = new THREE.Mesh(mainDeckGeo, lightGreyMat);
  mainDeck.position.set(0, -0.5, -0.94);
  mainDeck.rotation.x = 0.14;
  const centerPodGeo = new RoundedBoxGeometry(1.42, 0.245, 0.15, 4, 0.036);
  const centerPod = new THREE.Mesh(centerPodGeo, darkGreyMat);
  centerPod.position.set(0, -0.34, -1.03);
  centerPod.rotation.x = -0.32;
  const hoodLipGeo = new RoundedBoxGeometry(1.46, 0.028, 0.17, 3, 0.011);
  const hoodLip = new THREE.Mesh(hoodLipGeo, lightGreyMat);
  hoodLip.position.set(0, -0.205, -0.99);
  const cheekGeo = new RoundedBoxGeometry(0.18, 0.21, 0.38, 4, 0.044);
  ([-1, 1] as const).forEach((s) => {
    const cheek = new THREE.Mesh(cheekGeo, lightGreyMat);
    cheek.position.set(s * 0.74, -0.39, -0.88);
    cheek.rotation.set(0.14, -s * 0.24, 0);
    group.add(cheek);
  });
  group.add(mainDeck, centerPod, hoodLip);
  disposables.push(mainDeckGeo, centerPodGeo, hoodLipGeo, cheekGeo);

  const screenGeo = new THREE.PlaneGeometry(0.35, 0.205);
  const bezelGeo = new RoundedBoxGeometry(0.378, 0.23, 0.024, 3, 0.008);
  const speedoMat = createLcdScreenMaterial(speedoTex, 0.54, 0.88);
  const tcmsMat = createLcdScreenMaterial(tcmsTex, 0.54, 0.88);
  const leftScreen = createAngledDisplayUnit({ screenGeo, bezelGeo, screenMat: speedoMat, bezelMat, x: -0.45, y: -0.348, z: -0.91, pitchRad: -0.3, yawRad: 0.1, screenOffsetZ: 0.022 });
  const centerTcms = createAngledDisplayUnit({ screenGeo, bezelGeo, screenMat: tcmsMat, bezelMat, x: -0.02, y: -0.352, z: -0.928, pitchRad: -0.3, yawRad: 0, screenOffsetZ: 0.022 });
  const deskCctvBinding = createDeskCctvMonitorUnit({ screenWidth: 0.34, screenHeight: 0.2, bezelGeo, bezelMat, overlayTex: cctvTex, x: 0.45, y: -0.348, z: -0.91, pitchRad: -0.3, yawRad: -0.1 }, disposables);
  group.add(leftScreen, centerTcms, deskCctvBinding.unit);
  disposables.push(screenGeo, bezelGeo, speedoMat, tcmsMat);

  const pressureNeedle = addAnalogReserveManometer(group, chromeMat, bezelMat, manometerDialTex, disposables);
  addAlstomIndicatorRow(group, bezelMat, lamps, disposables);
  return { deskCctvBinding, pressureNeedle };
}

function addAnalogReserveManometer(
  group: THREE.Group,
  chromeMat: THREE.MeshStandardMaterial,
  bezelMat: THREE.MeshStandardMaterial,
  dialTex: THREE.CanvasTexture,
  disposables: IDisposableResource[],
): THREE.Group {
  const holder = new THREE.Group();
  holder.position.set(0.22, -0.345, -0.915);
  holder.rotation.set(-0.3, -0.04, 0);
  const casingGeo = new THREE.CylinderGeometry(0.068, 0.072, 0.026, 26);
  casingGeo.rotateX(Math.PI / 2);
  const bezelGeo = new THREE.TorusGeometry(0.068, 0.008, 12, 28);
  bezelGeo.translate(0, 0, 0.014);
  const dialGeo = new THREE.CircleGeometry(0.061, 26);
  dialGeo.translate(0, 0, 0.015);
  const dialMat = new THREE.MeshStandardMaterial({ map: dialTex, roughness: 0.35, metalness: 0.08, emissive: 0xffe4b5, emissiveIntensity: 0.12 });
  const glassGeo = new THREE.CircleGeometry(0.062, 24);
  glassGeo.translate(0, 0, 0.021);
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xe2f1ff, transparent: true, opacity: 0.14, roughness: 0.08, metalness: 0.1, envMapIntensity: 0.08 });
  const needlePivot = new THREE.Group();
  needlePivot.position.set(0, 0, 0.018);
  const needleGeo = new RoundedBoxGeometry(0.0045, 0.046, 0.003, 2, 0.001);
  needleGeo.translate(0, 0.016, 0);
  const needleMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.35, roughness: 0.25 });
  const hubGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.005, 14);
  hubGeo.rotateX(Math.PI / 2);
  needlePivot.add(new THREE.Mesh(needleGeo, needleMat), new THREE.Mesh(hubGeo, chromeMat));
  holder.add(new THREE.Mesh(casingGeo, bezelMat), new THREE.Mesh(bezelGeo, chromeMat), new THREE.Mesh(dialGeo, dialMat), needlePivot, new THREE.Mesh(glassGeo, glassMat));
  group.add(holder);
  disposables.push(casingGeo, bezelGeo, dialGeo, dialMat, glassGeo, glassMat, needleGeo, needleMat, hubGeo);
  return needlePivot;
}

function addAlstomIndicatorRow(
  group: THREE.Group, bezelMat: THREE.MeshStandardMaterial, lamps: IAlstomCabLamps, disposables: IDisposableResource[],
): void {
  const stripGeo = new RoundedBoxGeometry(0.46, 0.032, 0.042, 3, 0.008);
  const strip = new THREE.Mesh(stripGeo, bezelMat);
  strip.position.set(-0.02, -0.212, -0.955);
  strip.rotation.x = -0.26;
  const lampGeo = new THREE.CylinderGeometry(0.01, 0.011, 0.012, 16);
  lampGeo.rotateX(Math.PI / 2);
  const row: ReadonlyArray<readonly [number, THREE.MeshStandardMaterial]> = [
    [-0.17, lamps.doorMat],
    [-0.095, lamps.headlightMat],
    [-0.02, lamps.wsMat],
    [0.055, lamps.czuwakMat],
    [0.13, lamps.warnMat],
  ];
  for (const [lx, mat] of row) {
    const bulb = new THREE.Mesh(lampGeo, mat);
    bulb.position.set(lx, -0.212, -0.933);
    group.add(bulb);
  }
  group.add(strip);
  disposables.push(stripGeo, lampGeo);
}

export function addAlstomMasterLever(
  group: THREE.Group, darkGreyMat: THREE.MeshStandardMaterial, chromeMat: THREE.MeshStandardMaterial, disposables: IDisposableResource[],
): THREE.Group {
  const baseGeo = new RoundedBoxGeometry(0.16, 0.07, 0.24, 3, 0.02);
  const base = new THREE.Mesh(baseGeo, darkGreyMat);
  base.position.set(-0.62, -0.37, -0.78);
  const pivot = new THREE.Group();
  pivot.position.set(-0.62, -0.34, -0.78);
  const shaftGeo = new THREE.CylinderGeometry(0.011, 0.014, 0.16, 14);
  const shaft = new THREE.Mesh(shaftGeo, chromeMat);
  shaft.position.y = 0.08;
  const gripGeo = new THREE.CapsuleGeometry(0.022, 0.075, 8, 16);
  gripGeo.rotateZ(Math.PI / 2);
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.42, metalness: 0.25 });
  const grip = new THREE.Mesh(gripGeo, gripMat);
  grip.position.y = 0.165;
  pivot.add(shaft, grip);
  group.add(base, pivot);
  disposables.push(baseGeo, shaftGeo, gripGeo, gripMat);
  return pivot;
}
