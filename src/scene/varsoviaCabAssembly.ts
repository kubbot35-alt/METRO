import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { createDeskCctvMonitorUnit, type IDeskCctvMonitorBinding } from './cabMirrorAttachments';
import type { IDisposableResource } from './shared/baseTrainConsist';
import { createAngledDisplayUnit, createLcdScreenMaterial } from './shared/cabDeskHelpers';
import { createErgonomicCabDeskGeometry } from './shared/sculptedInteriorAndHumanGeo';

export interface IVarsoviaLamps {
  readonly doorMat: THREE.MeshStandardMaterial;
  readonly warnMat: THREE.MeshStandardMaterial;
  readonly headlightMat: THREE.MeshStandardMaterial;
  readonly ambientLedMat: THREE.MeshStandardMaterial;
}

export function addPanoramicWindshieldFrame(
  group: THREE.Group, frameMat: THREE.MeshStandardMaterial, bezelMat: THREE.MeshStandardMaterial,
  ambientLedMat: THREE.MeshStandardMaterial, disposables: IDisposableResource[],
): void {
  const pillarGeo = new RoundedBoxGeometry(0.088, 1.54, 0.14, 3, 0.018);
  const sideLedGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.72, 10);
  ([-1, 1] as const).forEach((s) => {
    const pillar = new THREE.Mesh(pillarGeo, frameMat); pillar.position.set(s * 0.96, 0.06, -0.96); pillar.rotation.set(0.26, -s * 0.16, s * 0.13);
    const led = new THREE.Mesh(sideLedGeo, ambientLedMat); led.position.set(s * 0.91, 0.04, -0.91); led.rotation.set(0.26, -s * 0.16, s * 0.13);
    group.add(pillar, led);
  });
  disposables.push(pillarGeo, sideLedGeo);
  addVarsoviaWindshieldHeader(group, frameMat, bezelMat, ambientLedMat, disposables);
}

function addVarsoviaWindshieldHeader(
  group: THREE.Group, frameMat: THREE.MeshStandardMaterial, bezelMat: THREE.MeshStandardMaterial,
  ambientLedMat: THREE.MeshStandardMaterial, disposables: IDisposableResource[],
): void {
  const headerGeo = new RoundedBoxGeometry(2.26, 0.12, 0.28, 3, 0.022);
  const header = new THREE.Mesh(headerGeo, frameMat); header.position.set(0, 0.65, -0.91); header.rotation.x = 0.12;
  const visorGeo = new RoundedBoxGeometry(1.36, 0.024, 0.09, 2, 0.008);
  const visor = new THREE.Mesh(visorGeo, bezelMat); visor.position.set(0, 0.58, -0.87);
  const ledStripGeo = new THREE.CylinderGeometry(0.006, 0.006, 1.76, 10);
  ledStripGeo.rotateZ(Math.PI / 2);
  const headerLed = new THREE.Mesh(ledStripGeo, ambientLedMat); headerLed.position.set(0, 0.59, -0.89);
  group.add(header, visor, headerLed);
  disposables.push(headerGeo, visorGeo, ledStripGeo);
}

export function addMinimalistThreeScreenDesk(
  group: THREE.Group,
  deskMat: THREE.MeshStandardMaterial,
  panelMat: THREE.MeshStandardMaterial,
  bezelMat: THREE.MeshStandardMaterial,
  lamps: IVarsoviaLamps,
  leftTex: THREE.CanvasTexture,
  centerTex: THREE.CanvasTexture,
  rightTex: THREE.CanvasTexture,
  disposables: IDisposableResource[],
): IDeskCctvMonitorBinding {
  addVarsoviaDeskShell(group, deskMat, panelMat, bezelMat, lamps.ambientLedMat, disposables);
  const rightCctvBinding = addVarsoviaTouchDisplays(group, bezelMat, leftTex, centerTex, rightTex, disposables);
  addVarsoviaRightTouchPod(group, bezelMat, lamps, disposables);
  return rightCctvBinding;
}

function addVarsoviaDeskShell(
  group: THREE.Group,
  deskMat: THREE.MeshStandardMaterial,
  panelMat: THREE.MeshStandardMaterial,
  bezelMat: THREE.MeshStandardMaterial,
  ambientLedMat: THREE.MeshStandardMaterial,
  disposables: IDisposableResource[],
): void {
  const mainDeckGeo = createErgonomicCabDeskGeometry(2.18);
  const mainDeck = new THREE.Mesh(mainDeckGeo, deskMat);
  mainDeck.position.set(0, -0.5, -0.94);
  mainDeck.rotation.x = 0.12;
  const hoodGeo = new RoundedBoxGeometry(1.36, 0.25, 0.12, 3, 0.024);
  const hood = new THREE.Mesh(hoodGeo, panelMat);
  hood.position.set(0, -0.33, -1.03);
  hood.rotation.x = -0.3;
  const lipGeo = new RoundedBoxGeometry(1.4, 0.022, 0.15, 2, 0.008);
  const lip = new THREE.Mesh(lipGeo, bezelMat);
  lip.position.set(0, -0.195, -0.985);
  const deskLedGeo = new THREE.CylinderGeometry(0.006, 0.006, 1.36, 10);
  deskLedGeo.rotateZ(Math.PI / 2);
  const deskLed = new THREE.Mesh(deskLedGeo, ambientLedMat);
  deskLed.position.set(0, -0.208, -0.915);
  const trimStripGeo = new RoundedBoxGeometry(2.04, 0.016, 0.032, 2, 0.006);
  const trimStrip = new THREE.Mesh(trimStripGeo, bezelMat);
  trimStrip.position.set(0, -0.375, -0.68);
  const ventGeo = new RoundedBoxGeometry(0.18, 0.038, 0.065, 2, 0.01);
  ([-0.86, 0.86] as const).forEach((vx) => {
    const vent = new THREE.Mesh(ventGeo, bezelMat);
    vent.position.set(vx, -0.365, -0.96);
    vent.rotation.x = 0.22;
    group.add(vent);
  });
  group.add(mainDeck, hood, lip, deskLed, trimStrip);
  disposables.push(mainDeckGeo, hoodGeo, lipGeo, deskLedGeo, trimStripGeo, ventGeo);
}

function addVarsoviaTouchDisplays(
  group: THREE.Group, bezelMat: THREE.MeshStandardMaterial, leftTex: THREE.CanvasTexture,
  centerTex: THREE.CanvasTexture, rightTex: THREE.CanvasTexture, disposables: IDisposableResource[],
): IDeskCctvMonitorBinding {
  const screenGeo = new THREE.PlaneGeometry(0.39, 0.22);
  const bezelGeo = new RoundedBoxGeometry(0.415, 0.242, 0.022, 3, 0.007);
  const leftMat = createLcdScreenMaterial(leftTex, 0.56, 0.72, 0.04);
  const centerMat = createLcdScreenMaterial(centerTex, 0.56, 0.72, 0.04);
  const leftUnit = createAngledDisplayUnit({ screenGeo, bezelGeo, screenMat: leftMat, bezelMat, x: -0.43, y: -0.335, z: -0.91, pitchRad: -0.28, yawRad: 0.11, screenOffsetZ: 0.02 });
  const centerUnit = createAngledDisplayUnit({ screenGeo, bezelGeo, screenMat: centerMat, bezelMat, x: 0, y: -0.335, z: -0.93, pitchRad: -0.28, yawRad: 0, screenOffsetZ: 0.02 });
  const rightCctvBinding = createDeskCctvMonitorUnit(
    { screenWidth: 0.39, screenHeight: 0.22, bezelGeo, bezelMat, overlayTex: rightTex, x: 0.43, y: -0.335, z: -0.91, pitchRad: -0.28, yawRad: -0.11 },
    disposables,
  );
  group.add(leftUnit, centerUnit, rightCctvBinding.unit);
  disposables.push(screenGeo, bezelGeo, leftMat, centerMat);
  return rightCctvBinding;
}

function addVarsoviaRightTouchPod(
  group: THREE.Group,
  bezelMat: THREE.MeshStandardMaterial,
  lamps: IVarsoviaLamps,
  disposables: IDisposableResource[],
): void {
  const btnGeo = new THREE.CylinderGeometry(0.019, 0.021, 0.016, 18);
  const collarGeo = new THREE.TorusGeometry(0.022, 0.0035, 8, 20);
  collarGeo.rotateX(Math.PI / 2);
  const btnDoor = new THREE.Mesh(btnGeo, lamps.doorMat);
  btnDoor.position.set(0.7, -0.364, -0.84);
  const collarDoor = new THREE.Mesh(collarGeo, bezelMat);
  collarDoor.position.set(0.7, -0.369, -0.84);
  const btnLight = new THREE.Mesh(btnGeo, lamps.headlightMat);
  btnLight.position.set(0.76, -0.364, -0.84);
  const collarLight = new THREE.Mesh(collarGeo, bezelMat);
  collarLight.position.set(0.76, -0.369, -0.84);
  const stopCapGeo = new THREE.CylinderGeometry(0.027, 0.021, 0.024, 20);
  const stopCap = new THREE.Mesh(stopCapGeo, lamps.warnMat);
  stopCap.position.set(0.73, -0.352, -0.77);
  const microBtnGeo = new THREE.CylinderGeometry(0.01, 0.011, 0.012, 14);
  const microBtnMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, emissive: 0xe0f2fe, emissiveIntensity: 0.48, roughness: 0.38 });
  for (let i = 0; i < 4; i += 1) {
    const m = new THREE.Mesh(microBtnGeo, microBtnMat);
    m.position.set(0.67 + i * 0.036, -0.365, -0.9);
    group.add(m);
  }
  group.add(btnDoor, collarDoor, btnLight, collarLight, stopCap);
  disposables.push(btnGeo, collarGeo, stopCapGeo, microBtnGeo, microBtnMat);
}

export function addPrecisionMasterLever(
  group: THREE.Group,
  panelMat: THREE.MeshStandardMaterial,
  steelMat: THREE.MeshStandardMaterial,
  ambientLedMat: THREE.MeshStandardMaterial,
  disposables: IDisposableResource[],
): THREE.Group {
  const base = { x: -0.71, y: -0.39, z: -0.82 };
  const podGeo = new RoundedBoxGeometry(0.16, 0.09, 0.28, 3, 0.016);
  const pod = new THREE.Mesh(podGeo, panelMat);
  pod.position.set(base.x, base.y - 0.025, base.z);
  const slotGeo = new RoundedBoxGeometry(0.028, 0.02, 0.22, 2, 0.006);
  const slotMat = new THREE.MeshStandardMaterial({ color: 0x04070c, roughness: 0.9 });
  const slot = new THREE.Mesh(slotGeo, slotMat);
  slot.position.set(base.x, base.y + 0.015, base.z);
  const tickGeo = new RoundedBoxGeometry(0.016, 0.007, 0.01, 1, 0.002);
  for (let t = -2; t <= 2; t += 1) {
    const tick = new THREE.Mesh(tickGeo, ambientLedMat);
    tick.position.set(base.x + 0.038, base.y + 0.022, base.z + t * 0.044);
    group.add(tick);
  }
  const pivot = createVarsoviaLeverPivot(base, steelMat, ambientLedMat, disposables);
  group.add(pod, slot, pivot);
  disposables.push(podGeo, slotGeo, slotMat, tickGeo);
  return pivot;
}

function createVarsoviaLeverPivot(
  base: { x: number; y: number; z: number }, steelMat: THREE.MeshStandardMaterial,
  ambientLedMat: THREE.MeshStandardMaterial, disposables: IDisposableResource[],
): THREE.Group {
  const pivot = new THREE.Group();
  pivot.name = 'VarsoviaMasterControllerLever';
  pivot.position.set(base.x, base.y, base.z);
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.88, metalness: 0.08 });
  const bootGeo = new THREE.CylinderGeometry(0.022, 0.034, 0.042, 16);
  const boot = new THREE.Mesh(bootGeo, bootMat);
  boot.position.set(0, 0.03, 0);
  const shaftGeo = new THREE.CylinderGeometry(0.011, 0.015, 0.175, 16);
  const shaft = new THREE.Mesh(shaftGeo, steelMat);
  shaft.position.set(0, 0.088, 0);
  pivot.add(boot, shaft);
  disposables.push(bootMat, bootGeo, shaftGeo);
  addVarsoviaLeverGrip(pivot, steelMat, ambientLedMat, disposables);
  return pivot;
}

function addVarsoviaLeverGrip(
  pivot: THREE.Group, steelMat: THREE.MeshStandardMaterial, ambientLedMat: THREE.MeshStandardMaterial, disposables: IDisposableResource[],
): void {
  const gripGeo = new THREE.CapsuleGeometry(0.021, 0.105, 6, 16);
  gripGeo.rotateZ(Math.PI / 2);
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.45, metalness: 0.4 });
  const grip = new THREE.Mesh(gripGeo, gripMat);
  grip.position.set(0, 0.176, 0);
  const ribGeo = new RoundedBoxGeometry(0.085, 0.009, 0.038, 2, 0.003);
  const rib = new THREE.Mesh(ribGeo, steelMat);
  rib.position.set(0, 0.194, 0);
  const ringGeo = new THREE.TorusGeometry(0.022, 0.004, 8, 18);
  ringGeo.rotateY(Math.PI / 2);
  ([-0.056, 0.056] as const).forEach((xOff) => {
    const ring = new THREE.Mesh(ringGeo, ambientLedMat);
    ring.position.set(xOff, 0.176, 0);
    pivot.add(ring);
  });
  pivot.add(grip, rib);
  disposables.push(gripGeo, gripMat, ribGeo, ringGeo);
}
