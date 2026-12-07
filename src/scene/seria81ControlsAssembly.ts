import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { IDisposableResource } from './shared/baseTrainConsist';

export function addToggleSwitchBanks(
  group: THREE.Group,
  deskGreyMat: THREE.MeshStandardMaterial,
  steelTrimMat: THREE.MeshStandardMaterial,
  disposables: IDisposableResource[],
): void {
  const plateGeo = new RoundedBoxGeometry(0.32, 0.14, 0.04, 2, 0.009);
  const nutGeo = new THREE.CylinderGeometry(0.009, 0.011, 0.014, 8);
  nutGeo.rotateX(Math.PI / 2);
  const batGeo = new THREE.CylinderGeometry(0.0035, 0.0055, 0.034, 12);
  const lampGeo = new THREE.SphereGeometry(0.008, 12, 10);
  const warmLampMat = new THREE.MeshStandardMaterial({ color: 0xfef08a, emissive: 0xf59e0b, emissiveIntensity: 0.58, roughness: 0.35 });
  const rightBank = new THREE.Group();
  rightBank.position.set(0.64, -0.35, -0.89);
  rightBank.rotation.set(-0.35, -0.22, 0);
  rightBank.add(new THREE.Mesh(plateGeo, deskGreyMat));
  for (let row = 0; row < 2; row += 1) {
    for (let col = 0; col < 5; col += 1) {
      addToggleSwitch(rightBank, -0.11 + col * 0.055, row === 0 ? 0.028 : -0.028, (col + row) % 2 === 0, nutGeo, batGeo, lampGeo, steelTrimMat, warmLampMat);
    }
  }
  group.add(rightBank);
  disposables.push(plateGeo, nutGeo, batGeo, lampGeo, warmLampMat);
}

function addToggleSwitch(
  bank: THREE.Group,
  sx: number,
  sy: number,
  up: boolean,
  nutGeo: THREE.CylinderGeometry,
  batGeo: THREE.CylinderGeometry,
  lampGeo: THREE.SphereGeometry,
  steelTrimMat: THREE.MeshStandardMaterial,
  warmLampMat: THREE.MeshStandardMaterial,
): void {
  const nut = new THREE.Mesh(nutGeo, steelTrimMat);
  nut.position.set(sx, sy, 0.024);
  const bat = new THREE.Mesh(batGeo, steelTrimMat);
  bat.position.set(sx, sy, 0.04);
  bat.rotation.x = up ? 0.55 : -0.55;
  const jewel = new THREE.Mesh(lampGeo, warmLampMat);
  jewel.position.set(sx, sy + (sy > 0 ? 0.024 : -0.024), 0.022);
  bank.add(nut, bat, jewel);
}

export function addHeavyMetalController(
  group: THREE.Group,
  deskGreyMat: THREE.MeshStandardMaterial,
  steelTrimMat: THREE.MeshStandardMaterial,
  disposables: IDisposableResource[],
): THREE.Group {
  const base = { x: -0.6, y: -0.39, z: -0.83 };
  const boxGeo = new RoundedBoxGeometry(0.19, 0.11, 0.32, 3, 0.018);
  const box = new THREE.Mesh(boxGeo, deskGreyMat);
  box.position.set(base.x, base.y - 0.035, base.z);
  const quadrantGeo = new RoundedBoxGeometry(0.06, 0.024, 0.25, 2, 0.008);
  const quadrant = new THREE.Mesh(quadrantGeo, steelTrimMat);
  quadrant.position.set(base.x, base.y + 0.018, base.z);
  const pivot = createHeavyControllerPivot(base, steelTrimMat, disposables);
  group.add(box, quadrant, pivot);
  disposables.push(boxGeo, quadrantGeo);
  return pivot;
}

function createHeavyControllerPivot(
  base: { x: number; y: number; z: number },
  steelTrimMat: THREE.MeshStandardMaterial,
  disposables: IDisposableResource[],
): THREE.Group {
  const pivot = new THREE.Group();
  pivot.name = 'Seria81HeavyControllerPivot';
  pivot.position.set(base.x, base.y, base.z);
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9, metalness: 0.05 });
  const bootGeo = new THREE.CylinderGeometry(0.024, 0.038, 0.045, 16);
  const boot = new THREE.Mesh(bootGeo, bootMat);
  boot.position.set(0, 0.032, 0);
  const shaftGeo = new THREE.CylinderGeometry(0.015, 0.02, 0.2, 16);
  const shaft = new THREE.Mesh(shaftGeo, steelTrimMat);
  shaft.position.set(0, 0.1, 0);
  pivot.add(boot, shaft);
  disposables.push(bootMat, bootGeo, shaftGeo);
  addControllerGripAndCollars(pivot, steelTrimMat, disposables);
  return pivot;
}

function addControllerGripAndCollars(
  pivot: THREE.Group,
  steelTrimMat: THREE.MeshStandardMaterial,
  disposables: IDisposableResource[],
): void {
  const handleMat = new THREE.MeshStandardMaterial({ color: 0x16191e, roughness: 0.65, metalness: 0.35 });
  const gripGeo = new THREE.CapsuleGeometry(0.025, 0.11, 6, 16);
  gripGeo.rotateZ(Math.PI / 2);
  const grip = new THREE.Mesh(gripGeo, handleMat);
  grip.position.set(0, 0.2, 0);
  const collarGeo = new THREE.CylinderGeometry(0.028, 0.028, 0.018, 18);
  collarGeo.rotateZ(Math.PI / 2);
  ([-0.068, 0.068] as const).forEach((xOff) => {
    const cap = new THREE.Mesh(collarGeo, steelTrimMat);
    cap.position.set(xOff, 0.2, 0);
    pivot.add(cap);
  });
  pivot.add(grip);
  disposables.push(handleMat, gripGeo, collarGeo);
}

export function addDualRetroWipers(
  group: THREE.Group,
  gasketMat: THREE.MeshStandardMaterial,
  disposables: IDisposableResource[],
): { pivotL: THREE.Group; pivotR: THREE.Group } {
  const armCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(0.008, 0.22, -0.006),
    new THREE.Vector3(0, 0.44, -0.008),
  ]);
  const armGeo = new THREE.TubeGeometry(armCurve, 10, 0.007, 8, false);
  const bladeGeo = new THREE.CapsuleGeometry(0.008, 0.32, 4, 8);
  const pivotL = createWiperWing(-0.46, -1.26, armGeo, bladeGeo, gasketMat);
  const pivotR = createWiperWing(0.46, 1.26, armGeo, bladeGeo, gasketMat);
  group.add(pivotL, pivotR);
  disposables.push(armGeo, bladeGeo);
  return { pivotL, pivotR };
}

function createWiperWing(
  x: number,
  parkRad: number,
  armGeo: THREE.BufferGeometry,
  bladeGeo: THREE.BufferGeometry,
  gasketMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const pivot = new THREE.Group();
  pivot.position.set(x, -0.22, -1.0);
  const arm = new THREE.Mesh(armGeo, gasketMat);
  const blade = new THREE.Mesh(bladeGeo, gasketMat);
  blade.position.set(0, 0.42, -0.01);
  pivot.add(arm, blade);
  pivot.rotation.z = parkRad;
  return pivot;
}

export function addPneumaticBrakeValve(
  group: THREE.Group,
  deskGreyMat: THREE.MeshStandardMaterial,
  steelTrimMat: THREE.MeshStandardMaterial,
  disposables: IDisposableResource[],
): THREE.Group {
  const baseGeo = new THREE.CylinderGeometry(0.058, 0.068, 0.075, 20);
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.36, metalness: 0.78 });
  const redGripMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.55, metalness: 0.25 });
  const base = new THREE.Mesh(baseGeo, deskGreyMat);
  base.position.set(0.42, -0.39, -0.8);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.025, 18), brassMat);
  collar.position.set(0.42, -0.345, -0.8);
  const valvePivot = new THREE.Group();
  valvePivot.name = 'Seria81PneumaticBrakeValve';
  valvePivot.position.set(0.42, -0.33, -0.8);
  const armGeo = new THREE.CapsuleGeometry(0.009, 0.13, 5, 12);
  armGeo.rotateX(Math.PI / 2);
  const arm = new THREE.Mesh(armGeo, steelTrimMat);
  arm.position.set(0, 0.01, 0.055);
  const knobGeo = new THREE.CapsuleGeometry(0.019, 0.032, 6, 16);
  const knob = new THREE.Mesh(knobGeo, redGripMat);
  knob.position.set(0, 0.034, 0.12);
  valvePivot.add(arm, knob);
  group.add(base, collar, valvePivot);
  disposables.push(baseGeo, collar.geometry, brassMat, redGripMat, armGeo, knobGeo);
  return valvePivot;
}
