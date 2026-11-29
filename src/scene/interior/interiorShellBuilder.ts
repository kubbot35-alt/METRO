import * as THREE from 'three';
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
  const floorGeo = new THREE.BoxGeometry(INTERIOR_HALF_W * 2, 0.08, CAR_LEN);
  const floor = new THREE.Mesh(floorGeo, mats.floor);
  floor.position.set(0, INTERIOR_FLOOR_Y - 0.04, CENTER_Z);
  const ceilGeo = new THREE.BoxGeometry(INTERIOR_HALF_W * 2, 0.08, CAR_LEN);
  const ceiling = new THREE.Mesh(ceilGeo, mats.ceiling);
  ceiling.position.set(0, INTERIOR_CEIL_Y + 0.04, CENTER_Z);
  const lampGeo = new THREE.BoxGeometry(0.16, 0.028, CAR_LEN - 0.8);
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
  const lowerGeo = new THREE.BoxGeometry(0.07, 0.72, 2.75);
  const headerGeo = new THREE.BoxGeometry(0.08, 0.34, CAR_LEN);
  const pillarGeo = new THREE.BoxGeometry(0.08, 1.18, 0.24);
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
  const frameGeo = new THREE.BoxGeometry(0.055, 1.9, 0.66);
  const winGeo = new THREE.BoxGeometry(0.064, 0.92, 0.44);
  disposables.push(frameGeo, winGeo);
  return DOOR_Z_POSITIONS.map((dz) => {
    const leftLeaf = createDoorLeaf(xPos, dz - 0.33, frameGeo, winGeo, mats);
    const rightLeaf = createDoorLeaf(xPos, dz + 0.33, frameGeo, winGeo, mats);
    root.add(leftLeaf, rightLeaf);
    return { leftLeaf, rightLeaf, baseX: xPos, baseZ: dz };
  });
}

function createDoorLeaf(
  x: number, z: number, fGeo: THREE.BoxGeometry, wGeo: THREE.BoxGeometry, mats: IInteriorMaterials,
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
  const baseGeo = new THREE.BoxGeometry(0.46, 0.12, 2.38);
  const backGeo = new THREE.BoxGeometry(0.1, 0.48, 2.38);
  const cushionGeo = new THREE.BoxGeometry(0.38, 0.07, 0.52);
  for (const s of [-1, 1] as const) {
    const sx = s * (INTERIOR_HALF_W - 0.26);
    for (const bz of SEAT_BAYS_Z) {
      const bench = new THREE.Group();
      bench.position.set(sx, INTERIOR_FLOOR_Y, bz);
      const base = new THREE.Mesh(baseGeo, mats.seatShell);
      base.position.y = 0.36;
      const back = new THREE.Mesh(backGeo, mats.seatShell);
      back.position.set(s * 0.18, 0.65, 0);
      bench.add(base, back);
      for (let i = -1.5; i <= 1.5; i += 1) {
        const pad = new THREE.Mesh(cushionGeo, mats.seatFabric);
        pad.position.set(-s * 0.02, 0.43, i * 0.56);
        bench.add(pad);
      }
      root.add(bench);
    }
  }
  disposables.push(baseGeo, backGeo, cushionGeo);
  return buildPolesAndTreeHandrails(root, mats, disposables);
}

function buildPolesAndTreeHandrails(
  root: THREE.Group, mats: IInteriorMaterials, disposables: Array<{ dispose(): void }>,
): THREE.Group {
  const poleH = INTERIOR_CEIL_Y - INTERIOR_FLOOR_Y;
  const poleGeo = new THREE.CylinderGeometry(0.018, 0.018, poleH, 10);
  const barGeo = new THREE.CylinderGeometry(0.015, 0.015, CAR_LEN - 1.2, 10);
  barGeo.rotateX(Math.PI / 2);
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
  }
  const treeGroup = new THREE.Group();
  treeGroup.name = 'InspiroBranchedTreeHandrails';
  const stemGeo = new THREE.CylinderGeometry(0.024, 0.024, 1.32, 12);
  const branchGeo = new THREE.CylinderGeometry(0.017, 0.017, 0.88, 10);
  const ringGeo = new THREE.TorusGeometry(0.18, 0.014, 8, 20);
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
  root.add(treeGroup);
  disposables.push(poleGeo, barGeo, stemGeo, branchGeo, ringGeo);
  return treeGroup;
}

export function buildSaloonLights(root: THREE.Group): readonly THREE.PointLight[] {
  const frontLight = new THREE.PointLight(0xf0f9ff, 2.8, 9.5, 1.6);
  frontLight.position.set(0, INTERIOR_CEIL_Y - 0.18, 5.8);
  const rearLight = new THREE.PointLight(0xf0f9ff, 2.8, 9.5, 1.6);
  rearLight.position.set(0, INTERIOR_CEIL_Y - 0.18, 13.2);
  root.add(frontLight, rearLight);
  return [frontLight, rearLight];
}
