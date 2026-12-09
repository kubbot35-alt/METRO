import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  INTERIOR_CEIL_Y,
  INTERIOR_FLOOR_Y,
  INTERIOR_HALF_W,
  type IInteriorMaterials,
} from './interiorMaterials';

export interface IWallSegmentSpan {
  readonly zStart: number;
  readonly zEnd: number;
}

const SOLID_SIDE_SEGMENTS: readonly IWallSegmentSpan[] = [
  { zStart: 1.3, zEnd: 2.48 },
  { zStart: 5.12, zEnd: 5.94 },
  { zStart: 7.26, zEnd: 8.13 },
  { zStart: 10.77, zEnd: 11.64 },
  { zStart: 12.96, zEnd: 13.78 },
  { zStart: 16.42, zEnd: 17.7 },
];

const DOOR_JAMB_Z: readonly number[] = [5.94, 7.26, 11.64, 12.96];
const DOOR_CENTER_Z: readonly number[] = [6.6, 12.3];
const FRONT_BULKHEAD_Z = 1.44;
const REAR_BULKHEAD_Z = 17.66;

export function buildContinuousSideWalls(
  root: THREE.Group,
  mats: IInteriorMaterials,
  disposables: Array<{ dispose(): void }>,
): void {
  const wallH = INTERIOR_CEIL_Y - INTERIOR_FLOOR_Y;
  for (const seg of SOLID_SIDE_SEGMENTS) {
    addSideWallPanel(root, seg, wallH, mats.wall, disposables);
  }
  addDoorFrameTrim(root, mats.trim, disposables);
}

function addSideWallPanel(
  root: THREE.Group,
  seg: IWallSegmentSpan,
  wallH: number,
  wallMat: THREE.MeshStandardMaterial,
  disposables: Array<{ dispose(): void }>,
): void {
  const len = seg.zEnd - seg.zStart;
  const zMid = (seg.zStart + seg.zEnd) * 0.5;
  const geo = new RoundedBoxGeometry(0.075, wallH, len + 0.02, 2, 0.014);
  disposables.push(geo);
  for (const side of [-1, 1] as const) {
    const panel = new THREE.Mesh(geo, wallMat);
    panel.position.set(side * INTERIOR_HALF_W, INTERIOR_FLOOR_Y + wallH * 0.5, zMid);
    root.add(panel);
  }
}

function addDoorFrameTrim(
  root: THREE.Group,
  trimMat: THREE.MeshStandardMaterial,
  disposables: Array<{ dispose(): void }>,
): void {
  const jambGeo = new RoundedBoxGeometry(0.065, 1.9, 0.065, 2, 0.01);
  const lintelGeo = new RoundedBoxGeometry(0.065, 0.055, 1.4, 2, 0.01);
  disposables.push(jambGeo, lintelGeo);
  for (const side of [-1, 1] as const) {
    const wx = side * (INTERIOR_HALF_W - 0.048);
    for (const jz of DOOR_JAMB_Z) {
      const jamb = new THREE.Mesh(jambGeo, trimMat);
      jamb.position.set(wx, INTERIOR_FLOOR_Y + 0.95, jz);
      root.add(jamb);
    }
    for (const dz of DOOR_CENTER_Z) {
      const lintel = new THREE.Mesh(lintelGeo, trimMat);
      lintel.position.set(wx, INTERIOR_FLOOR_Y + 1.9, dz);
      root.add(lintel);
    }
  }
}

export function buildFrontAndRearBulkheads(
  root: THREE.Group,
  mats: IInteriorMaterials,
  disposables: Array<{ dispose(): void }>,
): void {
  buildFrontCabPartition(root, mats, disposables);
  buildRearGangwayBulkhead(root, mats, disposables);
}

function buildFrontCabPartition(
  root: THREE.Group,
  mats: IInteriorMaterials,
  disposables: Array<{ dispose(): void }>,
): void {
  const wallH = INTERIOR_CEIL_Y - INTERIOR_FLOOR_Y;
  const sideGeo = new RoundedBoxGeometry(0.92, wallH, 0.08, 2, 0.014);
  const apronGeo = new RoundedBoxGeometry(0.96, 0.98, 0.08, 2, 0.014);
  const transomGeo = new RoundedBoxGeometry(0.96, 0.34, 0.08, 2, 0.014);
  disposables.push(sideGeo, apronGeo, transomGeo);
  for (const side of [-1, 1] as const) {
    const panel = new THREE.Mesh(sideGeo, mats.wall);
    panel.position.set(side * 0.93, INTERIOR_FLOOR_Y + wallH * 0.5, FRONT_BULKHEAD_Z);
    root.add(panel);
  }
  const apron = new THREE.Mesh(apronGeo, mats.doorLeaf);
  apron.position.set(0, INTERIOR_FLOOR_Y + 0.49, FRONT_BULKHEAD_Z);
  const transom = new THREE.Mesh(transomGeo, mats.wall);
  transom.position.set(0, INTERIOR_CEIL_Y - 0.17, FRONT_BULKHEAD_Z);
  root.add(apron, transom);
  addFrontCabWindowFrame(root, mats, disposables);
}

function addFrontCabWindowFrame(
  root: THREE.Group,
  mats: IInteriorMaterials,
  disposables: Array<{ dispose(): void }>,
): void {
  const winGlassGeo = new THREE.PlaneGeometry(0.92, 0.8);
  const vertBarGeo = new RoundedBoxGeometry(0.055, 0.84, 0.1, 2, 0.01);
  const horizBarGeo = new RoundedBoxGeometry(0.98, 0.055, 0.1, 2, 0.01);
  disposables.push(winGlassGeo, vertBarGeo, horizBarGeo);
  const glass = new THREE.Mesh(winGlassGeo, mats.glass);
  glass.position.set(0, INTERIOR_FLOOR_Y + 1.38, FRONT_BULKHEAD_Z);
  root.add(glass);
  for (const fx of [-0.46, 0.46] as const) {
    const post = new THREE.Mesh(vertBarGeo, mats.trim);
    post.position.set(fx, INTERIOR_FLOOR_Y + 1.38, FRONT_BULKHEAD_Z);
    root.add(post);
  }
  for (const fy of [0.98, 1.78] as const) {
    const rail = new THREE.Mesh(horizBarGeo, mats.trim);
    rail.position.set(0, INTERIOR_FLOOR_Y + fy, FRONT_BULKHEAD_Z);
    root.add(rail);
  }
}

function buildRearGangwayBulkhead(
  root: THREE.Group,
  mats: IInteriorMaterials,
  disposables: Array<{ dispose(): void }>,
): void {
  const wallH = INTERIOR_CEIL_Y - INTERIOR_FLOOR_Y;
  const sideGeo = new RoundedBoxGeometry(0.84, wallH, 0.08, 2, 0.014);
  const transomGeo = new RoundedBoxGeometry(1.16, 0.38, 0.08, 2, 0.014);
  disposables.push(sideGeo, transomGeo);
  for (const side of [-1, 1] as const) {
    const panel = new THREE.Mesh(sideGeo, mats.wall);
    panel.position.set(side * 0.97, INTERIOR_FLOOR_Y + wallH * 0.5, REAR_BULKHEAD_Z);
    root.add(panel);
  }
  const transom = new THREE.Mesh(transomGeo, mats.wall);
  transom.position.set(0, INTERIOR_CEIL_Y - 0.19, REAR_BULKHEAD_Z);
  root.add(transom);
  addRearGangwayBellows(root, mats, disposables);
}

function addRearGangwayBellows(
  root: THREE.Group,
  mats: IInteriorMaterials,
  disposables: Array<{ dispose(): void }>,
): void {
  const sideGeo = new THREE.BoxGeometry(0.06, 1.8, 1.6);
  const roofGeo = new THREE.BoxGeometry(1.14, 0.06, 1.6);
  const backSealGeo = new THREE.BoxGeometry(1.12, 1.76, 0.06);
  disposables.push(sideGeo, roofGeo, backSealGeo);
  for (const side of [-1, 1] as const) {
    const wall = new THREE.Mesh(sideGeo, mats.gangway);
    wall.position.set(side * 0.55, INTERIOR_FLOOR_Y + 0.9, REAR_BULKHEAD_Z + 0.8);
    root.add(wall);
  }
  const roof = new THREE.Mesh(roofGeo, mats.gangway);
  roof.position.set(0, INTERIOR_FLOOR_Y + 1.78, REAR_BULKHEAD_Z + 0.8);
  const backSeal = new THREE.Mesh(backSealGeo, mats.gangway);
  backSeal.position.set(0, INTERIOR_FLOOR_Y + 0.88, REAR_BULKHEAD_Z + 1.58);
  root.add(roof, backSeal);
}
