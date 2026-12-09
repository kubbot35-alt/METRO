import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { createArchedRoofGeometry } from '../shared/sculptedGeometryUtils';
import { buildContinuousSideWalls, buildFrontAndRearBulkheads } from './interiorBulkheadBuilder';
import { buildSeatsAndHandrails } from './interiorFurnishingsBuilder';
import { INTERIOR_CEIL_Y, INTERIOR_FLOOR_Y, INTERIOR_HALF_W, type IInteriorMaterials } from './interiorMaterials';

export { buildSeatsAndHandrails };

export interface IAnimatedInteriorDoorPair {
  readonly leftLeaf: THREE.Group;
  readonly rightLeaf: THREE.Group;
  readonly baseX: number;
  readonly baseZ: number;
}

const CAR_LEN = 16.4;
const CENTER_Z = 9.5;
const DOOR_Z_POSITIONS = [6.6, 12.3] as const;
const SEAT_BAYS_Z = [3.8, 9.45, 15.1] as const;

export function buildShellAndWindows(
  root: THREE.Group, mats: IInteriorMaterials, disposables: Array<{ dispose(): void }>,
): void {
  const floorGeo = new RoundedBoxGeometry(INTERIOR_HALF_W * 2, 0.08, CAR_LEN, 2, 0.015);
  const floor = new THREE.Mesh(floorGeo, mats.floor);
  floor.position.set(0, INTERIOR_FLOOR_Y - 0.04, CENTER_Z);
  const ceilGeo = createArchedRoofGeometry(INTERIOR_HALF_W * 2, CAR_LEN, 0.07, 0.14);
  const ceiling = new THREE.Mesh(ceilGeo, mats.ceiling);
  ceiling.position.set(0, INTERIOR_CEIL_Y - 0.04, CENTER_Z);
  const lampGeo = new RoundedBoxGeometry(0.16, 0.028, CAR_LEN - 0.8, 2, 0.01);
  for (const lx of [-0.54, 0.54] as const) {
    const strip = new THREE.Mesh(lampGeo, mats.ceilingLamp);
    strip.position.set(lx, INTERIOR_CEIL_Y - 0.015, CENTER_Z);
    root.add(strip);
  }
  root.add(floor, ceiling);
  disposables.push(floorGeo, ceilGeo, lampGeo);
  buildWindowBaysAndHeaders(root, mats, disposables);
  buildContinuousSideWalls(root, mats, disposables);
  buildFrontAndRearBulkheads(root, mats, disposables);
}

function buildWindowBaysAndHeaders(
  root: THREE.Group, mats: IInteriorMaterials, disposables: Array<{ dispose(): void }>,
): void {
  const geos = createWindowBayGeometries(disposables);
  for (const s of [-1, 1] as const) {
    const wx = s * INTERIOR_HALF_W;
    const header = new THREE.Mesh(geos.header, mats.wall);
    header.position.set(wx, INTERIOR_CEIL_Y - 0.17, CENTER_Z);
    root.add(header);
    for (const bz of SEAT_BAYS_Z) addSingleWindowBay(root, s, wx, bz, geos, mats);
  }
}

function createWindowBayGeometries(disposables: Array<{ dispose(): void }>) {
  const geos = {
    lower: new RoundedBoxGeometry(0.075, 0.9, 2.68, 2, 0.014),
    header: new RoundedBoxGeometry(0.08, 0.34, CAR_LEN, 2, 0.018),
    pillar: new RoundedBoxGeometry(0.08, 0.9, 0.2, 2, 0.016),
    mullion: new RoundedBoxGeometry(0.075, 0.88, 0.075, 2, 0.01),
    sill: new RoundedBoxGeometry(0.11, 0.036, 2.54, 2, 0.008),
    glass: new THREE.PlaneGeometry(2.46, 0.86),
  };
  disposables.push(geos.lower, geos.header, geos.pillar, geos.mullion, geos.sill, geos.glass);
  return geos;
}

function addSingleWindowBay(
  root: THREE.Group, side: -1 | 1, wx: number, bz: number,
  g: ReturnType<typeof createWindowBayGeometries>, mats: IInteriorMaterials,
): void {
  const lower = new THREE.Mesh(g.lower, mats.wall);
  lower.position.set(wx, INTERIOR_FLOOR_Y + 0.45, bz);
  const sill = new THREE.Mesh(g.sill, mats.trim);
  sill.position.set(wx - side * 0.02, INTERIOR_FLOOR_Y + 0.915, bz);
  const topTrim = new THREE.Mesh(g.sill, mats.trim);
  topTrim.position.set(wx - side * 0.01, INTERIOR_FLOOR_Y + 1.78, bz);
  const glass = new THREE.Mesh(g.glass, mats.glass);
  glass.rotation.y = side < 0 ? Math.PI / 2 : -Math.PI / 2;
  glass.position.set(wx - side * 0.032, INTERIOR_FLOOR_Y + 1.35, bz);
  root.add(lower, sill, topTrim, glass);
  for (const mz of [-1.23, 0, 1.23] as const) {
    const mullion = new THREE.Mesh(g.mullion, mats.trim);
    mullion.position.set(wx - side * 0.012, INTERIOR_FLOOR_Y + 1.35, bz + mz);
    root.add(mullion);
  }
  for (const pz of [-1.3, 1.3] as const) {
    const pillar = new THREE.Mesh(g.pillar, mats.wall);
    pillar.position.set(wx, INTERIOR_FLOOR_Y + 1.35, bz + pz);
    root.add(pillar);
  }
}

export function buildSlidingDoors(
  root: THREE.Group, xPos: number, mats: IInteriorMaterials, disposables: Array<{ dispose(): void }>,
): readonly IAnimatedInteriorDoorPair[] {
  const frameGeo = new RoundedBoxGeometry(0.055, 1.9, 0.66, 2, 0.014);
  const winGeo = new RoundedBoxGeometry(0.064, 0.92, 0.44, 2, 0.014);
  disposables.push(frameGeo, winGeo);
  return DOOR_Z_POSITIONS.map((dz) => {
    const leftLeaf = createDoorLeaf(xPos, dz - 0.33, frameGeo, winGeo, mats);
    const rightLeaf = createDoorLeaf(xPos, dz + 0.33, frameGeo, winGeo, mats);
    root.add(leftLeaf, rightLeaf);
    return { leftLeaf, rightLeaf, baseX: xPos, baseZ: dz };
  });
}

function createDoorLeaf(
  x: number, z: number, fGeo: THREE.BufferGeometry, wGeo: THREE.BufferGeometry, mats: IInteriorMaterials,
): THREE.Group {
  const leaf = new THREE.Group();
  leaf.position.set(x, INTERIOR_FLOOR_Y + 0.95, z);
  const win = new THREE.Mesh(wGeo, mats.glass);
  win.position.y = 0.22;
  leaf.add(new THREE.Mesh(fGeo, mats.doorLeaf), win);
  return leaf;
}

export function animateInteriorDoors(
  pairs: readonly IAnimatedInteriorDoorPair[], openAmount: number, pocketMode = false,
): void {
  const pop = pocketMode ? 0 : THREE.MathUtils.smoothstep(openAmount, 0, 0.25) * 0.07;
  const slide = THREE.MathUtils.smoothstep(openAmount, pocketMode ? 0 : 0.15, 1.0) * 0.62;
  for (const pair of pairs) {
    const sideSign = pair.baseX < 0 ? -1 : 1;
    pair.leftLeaf.position.x = pair.baseX + sideSign * pop;
    pair.rightLeaf.position.x = pair.baseX + sideSign * pop;
    pair.leftLeaf.position.z = pair.baseZ - 0.33 - slide;
    pair.rightLeaf.position.z = pair.baseZ + 0.33 + slide;
  }
}

export function buildSaloonLights(root: THREE.Group): readonly THREE.PointLight[] {
  const lights: THREE.PointLight[] = [];
  for (const lz of [3.2, 9.5, 15.6] as const) {
    const light = new THREE.PointLight(0xf0f9ff, 1.2, 11.5, 0.5);
    light.position.set(0, INTERIOR_CEIL_Y - 0.18, lz);
    root.add(light);
    lights.push(light);
  }
  return lights;
}
