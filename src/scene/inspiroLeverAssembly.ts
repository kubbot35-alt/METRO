import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { IDisposableResource } from './shared/baseTrainConsist';
import { createGlowMaterial } from './shared/canvasTextureFactory';

export function addInspiroMasterLever(
  group: THREE.Group,
  panelMat: THREE.MeshStandardMaterial,
  trimMat: THREE.MeshStandardMaterial,
  disposables: IDisposableResource[],
): THREE.Group {
  const base = { x: -0.71, y: -0.39, z: -0.84 };
  addLeverConsoleBase(group, base, panelMat, disposables);
  const pivot = new THREE.Group();
  pivot.name = 'InspiroMasterControllerLever';
  pivot.position.set(base.x, base.y, base.z);
  addLeverHandleMeshes(pivot, trimMat, disposables);
  group.add(pivot);
  return pivot;
}

function addLeverConsoleBase(
  group: THREE.Group,
  base: { x: number; y: number; z: number },
  panelMat: THREE.MeshStandardMaterial,
  disposables: IDisposableResource[],
): void {
  const consoleGeo = new RoundedBoxGeometry(0.18, 0.1, 0.3, 3, 0.018);
  const consoleBox = new THREE.Mesh(consoleGeo, panelMat);
  consoleBox.position.set(base.x, base.y - 0.03, base.z);
  const slotGeo = new RoundedBoxGeometry(0.034, 0.022, 0.24, 2, 0.007);
  const slotMat = new THREE.MeshStandardMaterial({ color: 0x05070b, roughness: 0.9 });
  const slot = new THREE.Mesh(slotGeo, slotMat);
  slot.position.set(base.x, base.y + 0.015, base.z);
  const powerTickMat = createGlowMaterial(0x10b981, 0x34d399, 1.4);
  const brakeTickMat = createGlowMaterial(0xd97706, 0xf59e0b, 1.4);
  const tickGeo = new RoundedBoxGeometry(0.012, 0.008, 0.09, 1, 0.003);
  const fwdTick = new THREE.Mesh(tickGeo, powerTickMat);
  fwdTick.position.set(base.x + 0.048, base.y + 0.022, base.z - 0.055);
  const revTick = new THREE.Mesh(tickGeo, brakeTickMat);
  revTick.position.set(base.x + 0.048, base.y + 0.022, base.z + 0.055);
  group.add(consoleBox, slot, fwdTick, revTick);
  disposables.push(consoleGeo, slotGeo, slotMat, powerTickMat, brakeTickMat, tickGeo);
}

function addLeverHandleMeshes(
  pivot: THREE.Group,
  trimMat: THREE.MeshStandardMaterial,
  disposables: IDisposableResource[],
): void {
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.88, metalness: 0.08 });
  const bootGeo = new THREE.CylinderGeometry(0.022, 0.036, 0.044, 18);
  const boot = new THREE.Mesh(bootGeo, bootMat);
  boot.position.set(0, 0.03, 0);
  const shaftGeo = new THREE.CylinderGeometry(0.012, 0.016, 0.18, 16);
  const shaft = new THREE.Mesh(shaftGeo, trimMat);
  shaft.position.set(0, 0.09, 0);
  const gripGeo = new THREE.CapsuleGeometry(0.021, 0.1, 6, 16);
  gripGeo.rotateZ(Math.PI / 2);
  const gripMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.65, metalness: 0.28 });
  const grip = new THREE.Mesh(gripGeo, gripMat);
  grip.position.set(0, 0.18, 0);
  const capGeo = new THREE.TorusGeometry(0.021, 0.004, 8, 18);
  capGeo.rotateY(Math.PI / 2);
  const capMat = createGlowMaterial(0x0284c7, 0x38bdf8, 1.1);
  ([-0.055, 0.055] as const).forEach((xOff) => {
    const cap = new THREE.Mesh(capGeo, capMat);
    cap.position.set(xOff, 0.18, 0);
    pivot.add(cap);
  });
  const deadmanGeo = new THREE.CylinderGeometry(0.0245, 0.0245, 0.022, 18);
  const deadmanMat = createGlowMaterial(0x0ea5e9, 0x7dd3fc, 1.45);
  const deadmanRing = new THREE.Mesh(deadmanGeo, deadmanMat);
  deadmanRing.rotation.z = Math.PI / 2;
  deadmanRing.position.set(0, 0.18, 0);
  pivot.add(boot, shaft, grip, deadmanRing);
  disposables.push(bootMat, bootGeo, shaftGeo, gripGeo, gripMat, capGeo, capMat, deadmanGeo, deadmanMat);
}
