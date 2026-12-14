import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { createArchedRoofGeometry, createSculptedBogieFrameGeometry } from '../shared/sculptedGeometryUtils';

export interface IParkedConsistColors {
  readonly body: number;
  readonly stripe: number;
  readonly lower: number;
  readonly roof: number;
}

interface IParkedCarAssets {
  readonly bodyMat: THREE.MeshStandardMaterial;
  readonly stripeMat: THREE.MeshStandardMaterial;
  readonly lowerMat: THREE.MeshStandardMaterial;
  readonly roofMat: THREE.MeshStandardMaterial;
  readonly glassMat: THREE.MeshStandardMaterial;
  readonly doorMat: THREE.MeshStandardMaterial;
  readonly bogieMat: THREE.MeshStandardMaterial;
  readonly headMat: THREE.MeshStandardMaterial;
  readonly bodyGeo: THREE.BufferGeometry;
  readonly roofGeo: THREE.BufferGeometry;
  readonly stripeGeo: THREE.BufferGeometry;
  readonly lowerGeo: THREE.BufferGeometry;
  readonly winGeo: THREE.BufferGeometry;
  readonly doorGeo: THREE.BufferGeometry;
  readonly hvacGeo: THREE.BufferGeometry;
  readonly bogieGeo: THREE.BufferGeometry;
  readonly noseGlassGeo: THREE.BufferGeometry;
  readonly headGeo: THREE.BufferGeometry;
}

function createParkedCarAssets(
  carLen: number,
  colors: IParkedConsistColors,
  disposables: Array<{ dispose(): void }>,
): IParkedCarAssets {
  const assets: IParkedCarAssets = {
    bodyMat: new THREE.MeshStandardMaterial({ color: colors.body, roughness: 0.34, metalness: 0.42 }),
    stripeMat: new THREE.MeshStandardMaterial({ color: colors.stripe, roughness: 0.36, metalness: 0.2 }),
    lowerMat: new THREE.MeshStandardMaterial({ color: colors.lower, roughness: 0.48, metalness: 0.24 }),
    roofMat: new THREE.MeshStandardMaterial({ color: colors.roof, roughness: 0.56, metalness: 0.36 }),
    glassMat: new THREE.MeshStandardMaterial({ color: 0x0b1220, roughness: 0.14, metalness: 0.72 }),
    doorMat: new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.32, metalness: 0.45 }),
    bogieMat: new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.76, metalness: 0.38 }),
    headMat: new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xfde047, emissiveIntensity: 0.25 }),
    bodyGeo: new RoundedBoxGeometry(2.74, 2.74, carLen, 3, 0.14),
    roofGeo: createArchedRoofGeometry(2.68, carLen - 0.12, 0.18, 0.22),
    stripeGeo: new RoundedBoxGeometry(2.78, 0.28, carLen - 0.16, 2, 0.04),
    lowerGeo: new RoundedBoxGeometry(2.77, 0.42, carLen - 0.16, 2, 0.04),
    winGeo: new RoundedBoxGeometry(2.79, 0.88, 1.56, 2, 0.04),
    doorGeo: new RoundedBoxGeometry(2.8, 1.98, 1.24, 2, 0.03),
    hvacGeo: new RoundedBoxGeometry(1.74, 0.24, 2.8, 2, 0.06),
    bogieGeo: createSculptedBogieFrameGeometry(),
    noseGlassGeo: new RoundedBoxGeometry(2.24, 1.08, 0.16, 2, 0.04),
    headGeo: new THREE.CylinderGeometry(0.11, 0.11, 0.06, 14).rotateX(Math.PI / 2),
  };
  disposables.push(...Object.values(assets));
  return assets;
}

function addDetailedParkedCar(
  group: THREE.Group,
  cz: number,
  surfY: number,
  a: IParkedCarAssets,
  isFrontEnd: boolean,
  isRearEnd: boolean,
): void {
  const body = new THREE.Mesh(a.bodyGeo, a.bodyMat); body.position.set(0, surfY + 1.98, cz);
  const roof = new THREE.Mesh(a.roofGeo, a.roofMat); roof.position.set(0, surfY + 3.35, cz);
  const stripe = new THREE.Mesh(a.stripeGeo, a.stripeMat); stripe.position.set(0, surfY + 1.58, cz);
  const lower = new THREE.Mesh(a.lowerGeo, a.lowerMat); lower.position.set(0, surfY + 0.94, cz);
  const hvacA = new THREE.Mesh(a.hvacGeo, a.roofMat); hvacA.position.set(0, surfY + 3.64, cz - 3.8);
  const hvacB = new THREE.Mesh(a.hvacGeo, a.roofMat); hvacB.position.set(0, surfY + 3.64, cz + 3.8);
  const bogA = new THREE.Mesh(a.bogieGeo, a.bogieMat); bogA.position.set(0, surfY + 0.56, cz - 5.2);
  const bogB = new THREE.Mesh(a.bogieGeo, a.bogieMat); bogB.position.set(0, surfY + 0.56, cz + 5.2);
  group.add(body, roof, stripe, lower, hvacA, hvacB, bogA, bogB);
  addCarWindowsAndDoors(group, cz, surfY, a);
  if (isFrontEnd) addCabEndFace(group, cz - 8.6, surfY, a, -1);
  if (isRearEnd) addCabEndFace(group, cz + 8.6, surfY, a, 1);
}

function addCarWindowsAndDoors(group: THREE.Group, cz: number, surfY: number, a: IParkedCarAssets): void {
  for (const dz of [-5.8, -1.9, 1.9, 5.8]) {
    const door = new THREE.Mesh(a.doorGeo, a.doorMat);
    door.position.set(0, surfY + 1.88, cz + dz);
    group.add(door);
  }
  for (const wz of [-3.85, 0, 3.85]) {
    const win = new THREE.Mesh(a.winGeo, a.glassMat);
    win.position.set(0, surfY + 2.42, cz + wz);
    group.add(win);
  }
}

function addCabEndFace(
  group: THREE.Group, zFace: number, surfY: number, a: IParkedCarAssets, dir: -1 | 1,
): void {
  const shield = new THREE.Mesh(a.noseGlassGeo, a.glassMat);
  shield.position.set(0, surfY + 2.42, zFace + dir * 0.04);
  shield.rotation.x = dir * 0.14;
  const headL = new THREE.Mesh(a.headGeo, a.headMat);
  headL.position.set(-0.84, surfY + 1.32, zFace + dir * 0.08);
  const headR = new THREE.Mesh(a.headGeo, a.headMat);
  headR.position.set(0.84, surfY + 1.32, zFace + dir * 0.08);
  group.add(shield, headL, headR);
}

export function buildDetailedParkedConsist(
  root: THREE.Group,
  x: number,
  startZ: number,
  surfY: number,
  carCount: number,
  colors: IParkedConsistColors,
  disposables: Array<{ dispose(): void }>,
): void {
  const carLen = 17.2;
  const gap = 0.85;
  const assets = createParkedCarAssets(carLen, colors, disposables);
  const consist = new THREE.Group();
  consist.position.set(x, 0, startZ);
  for (let i = 0; i < carCount; i += 1) {
    const cz = i * (carLen + gap) + carLen * 0.5;
    addDetailedParkedCar(consist, cz, surfY, assets, i === 0, i === carCount - 1);
  }
  root.add(consist);
}
