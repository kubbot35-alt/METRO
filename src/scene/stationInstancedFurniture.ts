import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { PlatformLayout } from '../domain/types';
import { createInstancedContactShadows } from './shared/contactShadowFactory';
import { safeMergeGeometries } from './shared/sculptedGeometryUtils';
import {
  createCurvedBenchLegGeometry,
  createCurvedStationBenchWoodGeometry,
} from './shared/sculptedInteriorAndHumanGeo';
import type { IStationFurnitureMaterials } from './stationEscalatorBuilder';
import {
  ISLAND_HALL_LEFT_WALL_X,
  ISLAND_HALL_RIGHT_WALL_X,
  ISLAND_PLATFORM_CENTER_X,
  SIDE_HALL_LEFT_WALL_X,
  SIDE_HALL_RIGHT_WALL_X,
  SIDE_LEFT_PLATFORM_CENTER_X,
  SIDE_RIGHT_PLATFORM_CENTER_X,
} from './stationHallBuilder';

interface IInstanceTransform {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly rotY?: number;
}

const DUMMY_OBJ = new THREE.Object3D();
const PLATFORM_SHADOW_Y = 1.088;

function createInstancedProp(
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  transforms: readonly IInstanceTransform[],
  disposables: Array<{ dispose(): void }>,
): THREE.InstancedMesh {
  disposables.push(geo);
  const mesh = new THREE.InstancedMesh(geo, mat, transforms.length);
  for (let i = 0; i < transforms.length; i += 1) {
    const t = transforms[i];
    DUMMY_OBJ.position.set(t.x, t.y, t.z);
    DUMMY_OBJ.rotation.set(0, t.rotY ?? 0, 0);
    DUMMY_OBJ.scale.set(1, 1, 1);
    DUMMY_OBJ.updateMatrix();
    mesh.setMatrixAt(i, DUMMY_OBJ.matrix);
  }
  mesh.instanceMatrix.needsUpdate = true;
  mesh.frustumCulled = false;
  mesh.computeBoundingSphere();
  return mesh;
}

function createSculptedColumnShaftGeo(topR: number, botR: number): THREE.BufferGeometry {
  const shaft = new THREE.CylinderGeometry(topR, botR, 4.5, 24);
  const capital = new THREE.CylinderGeometry(topR + 0.12, topR, 0.24, 24);
  capital.translate(0, 2.13, 0);
  const neckRing = new THREE.TorusGeometry(topR + 0.02, 0.024, 8, 24);
  neckRing.rotateX(Math.PI / 2);
  neckRing.translate(0, 1.98, 0);
  return safeMergeGeometries([shaft, capital, neckRing]);
}

export function addInstancedIslandColumns(
  group: THREE.Group,
  centerZ: number,
  offsets: readonly number[],
  mats: IStationFurnitureMaterials,
  disposables: Array<{ dispose(): void }>,
): void {
  const colTransforms = offsets.map((off) => ({ x: ISLAND_PLATFORM_CENTER_X, y: 3.33, z: centerZ + off }));
  const baseTransforms = offsets.map((off) => ({ x: ISLAND_PLATFORM_CENTER_X, y: 1.19, z: centerZ + off }));
  const shadowTransforms = offsets.map((off) => ({ x: ISLAND_PLATFORM_CENTER_X, y: PLATFORM_SHADOW_Y, z: centerZ + off }));
  group.add(
    createInstancedProp(createSculptedColumnShaftGeo(0.28, 0.32), mats.column, colTransforms, disposables),
    createInstancedProp(new THREE.CylinderGeometry(0.38, 0.44, 0.22, 24), mats.benchMetal, baseTransforms, disposables),
    createInstancedContactShadows(shadowTransforms, 1.35, 1.35, 0.62, disposables),
  );
}

export function addInstancedSideColumns(
  group: THREE.Group,
  centerZ: number,
  offsets: readonly number[],
  mats: IStationFurnitureMaterials,
  disposables: Array<{ dispose(): void }>,
): void {
  const transforms: IInstanceTransform[] = [];
  const baseTransforms: IInstanceTransform[] = [];
  const shadowTransforms: IInstanceTransform[] = [];
  offsets.forEach((off) => {
    const z = centerZ + off;
    const rx = SIDE_RIGHT_PLATFORM_CENTER_X + 0.4;
    const lx = SIDE_LEFT_PLATFORM_CENTER_X - 0.4;
    transforms.push({ x: rx, y: 3.33, z }, { x: lx, y: 3.33, z });
    baseTransforms.push({ x: rx, y: 1.19, z }, { x: lx, y: 1.19, z });
    shadowTransforms.push({ x: rx, y: PLATFORM_SHADOW_Y, z }, { x: lx, y: PLATFORM_SHADOW_Y, z });
  });
  group.add(
    createInstancedProp(createSculptedColumnShaftGeo(0.24, 0.28), mats.column, transforms, disposables),
    createInstancedProp(new THREE.CylinderGeometry(0.34, 0.4, 0.2, 24), mats.benchMetal, baseTransforms, disposables),
    createInstancedContactShadows(shadowTransforms, 1.2, 1.2, 0.58, disposables),
  );
}

export interface IBenchRowSpec {
  readonly xPos: number;
  readonly facingDirX: -1 | 1;
  readonly offsets: readonly number[];
}

export function addInstancedBenches(
  group: THREE.Group,
  rows: readonly IBenchRowSpec[],
  centerZ: number,
  mats: IStationFurnitureMaterials,
  disposables: Array<{ dispose(): void }>,
): void {
  const benches: IInstanceTransform[] = [];
  const legs: IInstanceTransform[] = [];
  const shadows: IInstanceTransform[] = [];
  rows.forEach((row) => {
    const rotY = row.facingDirX < 0 ? Math.PI : 0;
    row.offsets.forEach((off) => {
      const z = centerZ + off;
      benches.push({ x: row.xPos, y: 1.52, z, rotY });
      legs.push({ x: row.xPos, y: 1.3, z: z - 0.96, rotY }, { x: row.xPos, y: 1.3, z: z + 0.96, rotY });
      shadows.push({ x: row.xPos, y: PLATFORM_SHADOW_Y, z });
    });
  });
  group.add(
    createInstancedProp(createCurvedStationBenchWoodGeometry(2.5), mats.benchWood, benches, disposables),
    createInstancedProp(createCurvedBenchLegGeometry(), mats.benchMetal, legs, disposables),
    createInstancedContactShadows(shadows, 1.15, 2.95, 0.55, disposables),
  );
}

export interface IBinRowSpec {
  readonly xPos: number;
  readonly offsets: readonly number[];
}

export function addInstancedTrashBins(
  group: THREE.Group,
  rows: readonly IBinRowSpec[],
  centerZ: number,
  mats: IStationFurnitureMaterials,
  disposables: Array<{ dispose(): void }>,
): void {
  const bodies: IInstanceTransform[] = [];
  const rims: IInstanceTransform[] = [];
  const shadows: IInstanceTransform[] = [];
  rows.forEach((row) => {
    row.offsets.forEach((off) => {
      const z = centerZ + off;
      bodies.push({ x: row.xPos, y: 1.47, z });
      rims.push({ x: row.xPos, y: 1.87, z });
      shadows.push({ x: row.xPos, y: PLATFORM_SHADOW_Y, z });
    });
  });
  const rimGeo = new THREE.TorusGeometry(0.205, 0.026, 10, 24);
  rimGeo.rotateX(Math.PI / 2);
  group.add(
    createInstancedProp(new THREE.CylinderGeometry(0.2, 0.175, 0.78, 24), mats.binBody, bodies, disposables),
    createInstancedProp(rimGeo, mats.binRim, rims, disposables),
    createInstancedContactShadows(shadows, 0.72, 0.72, 0.55, disposables),
  );
}

export function addInstancedCeilingBaffles(
  group: THREE.Group,
  layout: PlatformLayout,
  centerZ: number,
  mats: IStationFurnitureMaterials,
  disposables: Array<{ dispose(): void }>,
): void {
  const leftX = layout === 'island' ? ISLAND_HALL_LEFT_WALL_X : SIDE_HALL_LEFT_WALL_X;
  const rightX = layout === 'island' ? ISLAND_HALL_RIGHT_WALL_X : SIDE_HALL_RIGHT_WALL_X;
  const spanWidth = rightX - leftX - 0.8;
  const midX = (leftX + rightX) * 0.5;
  const transforms: IInstanceTransform[] = [];
  for (let off = -36; off <= 36; off += 8) {
    transforms.push({ x: midX, y: 5.28, z: centerZ + off });
  }
  group.add(
    createInstancedProp(new RoundedBoxGeometry(spanWidth, 0.16, 0.24, 2, 0.04), mats.benchMetal, transforms, disposables),
  );
}
