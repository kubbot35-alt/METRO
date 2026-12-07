import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { createArchedRoofGeometry } from '../shared/sculptedGeometryUtils';
import { createErgonomicPassengerSeatGeometry } from '../shared/sculptedInteriorAndHumanGeo';
import {
  INTERIOR_CEIL_Y,
  INTERIOR_FLOOR_Y,
  INTERIOR_HALF_W,
  type IInteriorMaterials,
} from './interiorMaterials';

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
  buildSideWallsAndBulkheads(root, mats, disposables);
}

function buildSideWallsAndBulkheads(
  root: THREE.Group, mats: IInteriorMaterials, disposables: Array<{ dispose(): void }>,
): void {
  const lowerGeo = new RoundedBoxGeometry(0.07, 0.72, 2.75, 2, 0.016);
  const headerGeo = new RoundedBoxGeometry(0.08, 0.34, CAR_LEN, 2, 0.018);
  const pillarGeo = new RoundedBoxGeometry(0.08, 1.18, 0.24, 2, 0.018);
  const glassGeo = new THREE.PlaneGeometry(2.5, 0.98);
  for (const s of [-1, 1] as const) {
    const wx = s * INTERIOR_HALF_W;
    const header = new THREE.Mesh(headerGeo, mats.wall);
    header.position.set(wx, INTERIOR_CEIL_Y - 0.17, CENTER_Z);
    root.add(header);
    for (const bz of SEAT_BAYS_Z) {
      const lower = new THREE.Mesh(lowerGeo, mats.wall);
      lower.position.set(wx, INTERIOR_FLOOR_Y + 0.36, bz);
      const glass = new THREE.Mesh(glassGeo, mats.glass);
      glass.rotation.y = s < 0 ? Math.PI / 2 : -Math.PI / 2;
      glass.position.set(wx - s * 0.038, INTERIOR_FLOOR_Y + 1.18, bz);
      root.add(lower, glass);
      for (const pz of [-1.28, 1.28] as const) {
        const pillar = new THREE.Mesh(pillarGeo, mats.wall);
        pillar.position.set(wx, INTERIOR_FLOOR_Y + 1.18, bz + pz);
        root.add(pillar);
      }
    }
  }
  disposables.push(lowerGeo, headerGeo, pillarGeo, glassGeo);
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
  pairs: readonly IAnimatedInteriorDoorPair[],
  openAmount: number,
  pocketMode = false,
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

export function buildSeatsAndHandrails(
  root: THREE.Group, mats: IInteriorMaterials, disposables: Array<{ dispose(): void }>,
): THREE.Group {
  const seatGeo = createErgonomicPassengerSeatGeometry(2.38);
  const cushionGeo = new RoundedBoxGeometry(0.34, 0.045, 0.5, 2, 0.016);
  for (const s of [-1, 1] as const) {
    const sx = s * (INTERIOR_HALF_W - 0.26);
    for (const bz of SEAT_BAYS_Z) {
      const bench = new THREE.Group();
      bench.position.set(sx, INTERIOR_FLOOR_Y + 0.36, bz);
      bench.rotation.y = s > 0 ? Math.PI : 0;
      bench.add(new THREE.Mesh(seatGeo, mats.seatShell));
      for (let i = -1.5; i <= 1.5; i += 1) {
        const pad = new THREE.Mesh(cushionGeo, mats.seatFabric);
        pad.position.set(0.05, 0.055, i * 0.56);
        bench.add(pad);
      }
      root.add(bench);
    }
  }
  disposables.push(seatGeo, cushionGeo);
  return buildPolesAndTreeHandrails(root, mats, disposables);
}

function buildPolesAndTreeHandrails(
  root: THREE.Group, mats: IInteriorMaterials, disposables: Array<{ dispose(): void }>,
): THREE.Group {
  const poleH = INTERIOR_CEIL_Y - INTERIOR_FLOOR_Y;
  const poleGeo = new THREE.CylinderGeometry(0.018, 0.018, poleH, 14);
  const barGeo = new THREE.CylinderGeometry(0.015, 0.015, CAR_LEN - 1.2, 14);
  barGeo.rotateX(Math.PI / 2);
  const strapLoopGeo = new THREE.TorusGeometry(0.052, 0.011, 8, 18);
  const strapStemGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.14, 8);
  for (const pz of [5.2, 8.0, 10.9, 13.7] as const) {
    for (const px of [-0.52, 0.52] as const) {
      const pole = new THREE.Mesh(poleGeo, mats.handrail);
      pole.position.set(px, INTERIOR_FLOOR_Y + poleH * 0.5, pz);
      root.add(pole);
    }
  }
  for (const bx of [-0.52, 0.52] as const) {
    const bar = new THREE.Mesh(barGeo, mats.handrail);
    bar.position.set(bx, INTERIOR_CEIL_Y - 0.24, CENTER_Z);
    root.add(bar);
    for (let sz = 3.2; sz <= 15.8; sz += 1.4) {
      const stem = new THREE.Mesh(strapStemGeo, mats.seatShell);
      stem.position.set(bx, INTERIOR_CEIL_Y - 0.32, sz);
      const loop = new THREE.Mesh(strapLoopGeo, mats.handrail);
      loop.position.set(bx, INTERIOR_CEIL_Y - 0.42, sz);
      root.add(stem, loop);
    }
  }
  const treeGroup = buildInspiroTreeGroup(mats, disposables);
  root.add(treeGroup);
  disposables.push(poleGeo, barGeo, strapLoopGeo, strapStemGeo);
  return treeGroup;
}

function buildInspiroTreeGroup(
  mats: IInteriorMaterials, disposables: Array<{ dispose(): void }>,
): THREE.Group {
  const treeGroup = new THREE.Group();
  treeGroup.name = 'InspiroBranchedTreeHandrails';
  const stemGeo = new THREE.CylinderGeometry(0.024, 0.024, 1.32, 16);
  const branchGeo = new THREE.CylinderGeometry(0.017, 0.017, 0.88, 14);
  const ringGeo = new THREE.TorusGeometry(0.18, 0.014, 10, 24);
  ringGeo.rotateX(Math.PI / 2);
  const angles = [0, (Math.PI * 2) / 3, (Math.PI * 4) / 3];
  for (const dz of DOOR_Z_POSITIONS) {
    const stem = new THREE.Mesh(stemGeo, mats.treeHandrail);
    stem.position.set(0, INTERIOR_FLOOR_Y + 0.66, dz);
    const ring = new THREE.Mesh(ringGeo, mats.treeHandrail);
    ring.position.set(0, INTERIOR_FLOOR_Y + 1.4, dz);
    treeGroup.add(stem, ring);
    for (const yaw of angles) {
      const br = new THREE.Mesh(branchGeo, mats.treeHandrail);
      br.position.set(Math.cos(yaw) * 0.13, INTERIOR_FLOOR_Y + 1.72, dz + Math.sin(yaw) * 0.13);
      br.rotation.set(Math.sin(yaw) * 0.24, 0, -Math.cos(yaw) * 0.24);
      treeGroup.add(br);
    }
  }
  disposables.push(stemGeo, branchGeo, ringGeo);
  return treeGroup;
}

export function buildSaloonLights(_root: THREE.Group): readonly THREE.PointLight[] {
  return [];
}
