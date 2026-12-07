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
export { addInspiroMasterLever } from './inspiroLeverAssembly';

export interface IInspiroButtonLamps {
  readonly doorMat: THREE.MeshStandardMaterial;
  readonly warnMat: THREE.MeshStandardMaterial;
  readonly headlightMat: THREE.MeshStandardMaterial;
  readonly czuwakMat: THREE.MeshStandardMaterial;
}

export function addInspiroWindshieldFrame(
  group: THREE.Group,
  panelMat: THREE.MeshStandardMaterial,
  trimMat: THREE.MeshStandardMaterial,
  bezelMat: THREE.MeshStandardMaterial,
  disposables: IDisposableResource[],
  deskCctvBinding: IDeskCctvMonitorBinding,
): ICabMirrorHardware {
  const pillarGeo = new RoundedBoxGeometry(0.11, 1.48, 0.16, 3, 0.02);
  const headerGeo = new RoundedBoxGeometry(2.2, 0.14, 0.3, 3, 0.024);
  const visorGeo = new RoundedBoxGeometry(1.18, 0.028, 0.1, 2, 0.008);
  const grabGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.34, 14);
  addWindshieldMeshes(group, panelMat, trimMat, bezelMat, pillarGeo, headerGeo, visorGeo, grabGeo);
  disposables.push(pillarGeo, headerGeo, visorGeo, grabGeo);
  return addModernCabCctvMonitors(
    group,
    bezelMat,
    { offsetX: 0.72, posY: 0.36, posZ: -0.94, pitchRad: 0.14, yawRad: 0.3, width: 0.22, height: 0.14 },
    disposables,
    deskCctvBinding,
  );
}

function addWindshieldMeshes(
  group: THREE.Group, panelMat: THREE.MeshStandardMaterial, trimMat: THREE.MeshStandardMaterial,
  bezelMat: THREE.MeshStandardMaterial, pillarGeo: THREE.BufferGeometry, headerGeo: THREE.BufferGeometry,
  visorGeo: THREE.BufferGeometry, grabGeo: THREE.CylinderGeometry,
): void {
  ([-1, 1] as const).forEach((s) => {
    const pillar = new THREE.Mesh(pillarGeo, panelMat);
    pillar.position.set(s * 0.92, 0.05, -0.96);
    pillar.rotation.set(0.24, -s * 0.18, s * 0.14);
    const grab = new THREE.Mesh(grabGeo, trimMat);
    grab.position.set(s * 0.84, 0.06, -0.9);
    grab.rotation.set(0.24, 0, s * 0.14);
    group.add(pillar, grab);
  });
  const header = new THREE.Mesh(headerGeo, panelMat);
  header.position.set(0, 0.62, -0.92);
  header.rotation.x = 0.12;
  const visor = new THREE.Mesh(visorGeo, bezelMat);
  visor.position.set(0, 0.54, -0.87);
  group.add(header, visor);
}

export function addInspiroDesk(
  group: THREE.Group,
  deskMat: THREE.MeshStandardMaterial,
  panelMat: THREE.MeshStandardMaterial,
  bezelMat: THREE.MeshStandardMaterial,
  leftLcdTex: THREE.CanvasTexture,
  rightLcdTex: THREE.CanvasTexture,
  cctvOverlayTex: THREE.CanvasTexture,
  lamps: IInspiroButtonLamps,
  disposables: IDisposableResource[],
): IDeskCctvMonitorBinding {
  addInspiroDeskShell(group, deskMat, panelMat, bezelMat, disposables);
  const deskCctvBinding = addInspiroLcdUnits(
    group,
    bezelMat,
    leftLcdTex,
    rightLcdTex,
    cctvOverlayTex,
    disposables,
  );
  addDeskFunctionButtons(group, bezelMat, lamps, disposables);
  return deskCctvBinding;
}

function addInspiroDeskShell(
  group: THREE.Group,
  deskMat: THREE.MeshStandardMaterial,
  panelMat: THREE.MeshStandardMaterial,
  bezelMat: THREE.MeshStandardMaterial,
  disposables: IDisposableResource[],
): void {
  const mainDeckGeo = createErgonomicCabDeskGeometry(2.14);
  const mainDeck = new THREE.Mesh(mainDeckGeo, deskMat);
  mainDeck.position.set(0, -0.5, -0.94);
  mainDeck.rotation.x = 0.14;
  const instrumentHoodGeo = new RoundedBoxGeometry(1.32, 0.24, 0.14, 3, 0.024);
  const instrumentHood = new THREE.Mesh(instrumentHoodGeo, panelMat);
  instrumentHood.position.set(0, -0.34, -1.03);
  instrumentHood.rotation.x = -0.32;
  const hoodLipGeo = new RoundedBoxGeometry(1.36, 0.026, 0.16, 2, 0.009);
  const hoodLip = new THREE.Mesh(hoodLipGeo, bezelMat);
  hoodLip.position.set(0, -0.205, -0.99);
  hoodLip.rotation.x = 0.04;
  const cheekGeo = new RoundedBoxGeometry(0.16, 0.2, 0.36, 3, 0.036);
  ([-1, 1] as const).forEach((s) => {
    const cheek = new THREE.Mesh(cheekGeo, panelMat);
    cheek.position.set(s * 0.72, -0.39, -0.88);
    cheek.rotation.set(0.14, -s * 0.24, 0);
    group.add(cheek);
  });
  group.add(mainDeck, instrumentHood, hoodLip);
  disposables.push(mainDeckGeo, instrumentHoodGeo, hoodLipGeo, cheekGeo);
}

function addInspiroLcdUnits(
  group: THREE.Group, bezelMat: THREE.MeshStandardMaterial, leftLcdTex: THREE.CanvasTexture,
  rightLcdTex: THREE.CanvasTexture, cctvOverlayTex: THREE.CanvasTexture, disposables: IDisposableResource[],
): IDeskCctvMonitorBinding {
  const screenGeo = new THREE.PlaneGeometry(0.37, 0.21);
  const bezelGeo = new RoundedBoxGeometry(0.398, 0.236, 0.024, 3, 0.007);
  const [leftMat, centerMat] = [createLcdScreenMaterial(leftLcdTex, 0.56, 0.88), createLcdScreenMaterial(rightLcdTex, 0.56, 0.88)];
  const leftLcd = createAngledDisplayUnit({ screenGeo, bezelGeo, screenMat: leftMat, bezelMat, x: -0.415, y: -0.34, z: -0.91, pitchRad: -0.3, yawRad: 0.09, screenOffsetZ: 0.022 });
  const centerLcd = createAngledDisplayUnit({ screenGeo, bezelGeo, screenMat: centerMat, bezelMat, x: 0, y: -0.34, z: -0.928, pitchRad: -0.3, yawRad: 0, screenOffsetZ: 0.022 });
  const deskCctvBinding = createDeskCctvMonitorUnit({ screenWidth: 0.37, screenHeight: 0.21, bezelGeo, bezelMat, overlayTex: cctvOverlayTex, x: 0.415, y: -0.34, z: -0.91, pitchRad: -0.3, yawRad: -0.09 }, disposables);
  group.add(leftLcd, centerLcd, deskCctvBinding.unit);
  disposables.push(screenGeo, bezelGeo, leftMat, centerMat);
  return deskCctvBinding;
}

function addDeskFunctionButtons(
  group: THREE.Group, bezelMat: THREE.MeshStandardMaterial, lamps: IInspiroButtonLamps, disposables: IDisposableResource[],
): void {
  const podGeo = new RoundedBoxGeometry(0.24, 0.06, 0.22, 3, 0.014);
  const rightPod = new THREE.Mesh(podGeo, bezelMat);
  rightPod.position.set(0.74, -0.365, -0.86); rightPod.rotation.set(0.28, -0.22, 0);
  const btnGeo = new THREE.CylinderGeometry(0.018, 0.02, 0.02, 18);
  const collarGeo = new THREE.TorusGeometry(0.021, 0.0035, 8, 18);
  collarGeo.rotateX(Math.PI / 2);
  const btnSpecs: ReadonlyArray<readonly [number, number, THREE.MeshStandardMaterial]> = [
    [0.68, -0.87, lamps.doorMat],
    [0.74, -0.86, lamps.headlightMat],
    [0.8, -0.85, lamps.czuwakMat],
  ];
  for (const [bx, bz, mat] of btnSpecs) {
    const btn = new THREE.Mesh(btnGeo, mat);
    btn.position.set(bx, -0.33, bz);
    const col = new THREE.Mesh(collarGeo, bezelMat);
    col.position.set(bx, -0.337, bz);
    group.add(btn, col);
  }
  const estopCollarGeo = new THREE.CylinderGeometry(0.032, 0.036, 0.018, 20);
  const estopCollarMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 });
  const estopCollar = new THREE.Mesh(estopCollarGeo, estopCollarMat); estopCollar.position.set(0.74, -0.34, -0.79);
  const estopCapGeo = new THREE.CylinderGeometry(0.026, 0.02, 0.026, 20);
  const estopCap = new THREE.Mesh(estopCapGeo, lamps.warnMat); estopCap.position.set(0.74, -0.317, -0.79);
  group.add(rightPod, estopCollar, estopCap);
  disposables.push(podGeo, btnGeo, collarGeo, estopCollarGeo, estopCollarMat, estopCapGeo);
}
