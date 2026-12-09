import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { createErgonomicPassengerSeatGeometry } from '../shared/sculptedInteriorAndHumanGeo';
import { INTERIOR_CEIL_Y, INTERIOR_FLOOR_Y, INTERIOR_HALF_W, type IInteriorMaterials } from './interiorMaterials';

const CAR_LEN = 16.4;
const CENTER_Z = 9.5;
const DOOR_Z_POSITIONS = [6.6, 12.3] as const;
const SEAT_BAYS_Z = [3.8, 9.45, 15.1] as const;

export function buildSeatsAndHandrails(
  root: THREE.Group,
  mats: IInteriorMaterials,
  disposables: Array<{ dispose(): void }>,
): THREE.Group {
  const seatGeo = createErgonomicPassengerSeatGeometry(2.38);
  const cushionGeo = new RoundedBoxGeometry(0.34, 0.045, 0.5, 2, 0.016);
  for (const s of [-1, 1] as const) {
    const sx = s * (INTERIOR_HALF_W - 0.26);
    for (const bz of SEAT_BAYS_Z) addSeatBench(root, sx, bz, s, seatGeo, cushionGeo, mats);
  }
  disposables.push(seatGeo, cushionGeo);
  return buildPolesAndTreeHandrails(root, mats, disposables);
}

function addSeatBench(
  root: THREE.Group,
  sx: number,
  bz: number,
  side: -1 | 1,
  seatGeo: THREE.BufferGeometry,
  cushionGeo: THREE.BufferGeometry,
  mats: IInteriorMaterials,
): void {
  const bench = new THREE.Group();
  bench.position.set(sx, INTERIOR_FLOOR_Y + 0.36, bz);
  bench.rotation.y = side > 0 ? Math.PI : 0;
  bench.add(new THREE.Mesh(seatGeo, mats.seatShell));
  for (let i = -1.5; i <= 1.5; i += 1) {
    const pad = new THREE.Mesh(cushionGeo, mats.seatFabric);
    pad.position.set(0.05, 0.055, i * 0.56);
    bench.add(pad);
  }
  root.add(bench);
}

function buildPolesAndTreeHandrails(
  root: THREE.Group,
  mats: IInteriorMaterials,
  disposables: Array<{ dispose(): void }>,
): THREE.Group {
  const poleH = INTERIOR_CEIL_Y - INTERIOR_FLOOR_Y;
  const poleGeo = new THREE.CylinderGeometry(0.018, 0.018, poleH, 14);
  const barGeo = new THREE.CylinderGeometry(0.015, 0.015, CAR_LEN - 1.2, 14);
  barGeo.rotateX(Math.PI / 2);
  const strapLoopGeo = new THREE.TorusGeometry(0.052, 0.011, 8, 18);
  const strapStemGeo = new THREE.CylinderGeometry(0.007, 0.007, 0.14, 8);
  addPoleStanchionsAndStraps(root, poleH, poleGeo, barGeo, strapLoopGeo, strapStemGeo, mats);
  const treeGroup = buildInspiroTreeGroup(mats, disposables);
  root.add(treeGroup);
  disposables.push(poleGeo, barGeo, strapLoopGeo, strapStemGeo);
  return treeGroup;
}

function addPoleStanchionsAndStraps(
  root: THREE.Group,
  poleH: number,
  poleGeo: THREE.BufferGeometry,
  barGeo: THREE.BufferGeometry,
  strapLoopGeo: THREE.BufferGeometry,
  strapStemGeo: THREE.BufferGeometry,
  mats: IInteriorMaterials,
): void {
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
}

function buildInspiroTreeGroup(
  mats: IInteriorMaterials,
  disposables: Array<{ dispose(): void }>,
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
