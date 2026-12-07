import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { TrackAlignment } from '../../domain/trackAlignment';
import { getOppositeTrackX, getOppositeTrackYaw } from '../../domain/trackGeometry';
import type { IThirdRailDeadZoneSpec } from '../../domain/thirdRailDeadZoneSystem';
import type { IStationSpec } from '../../domain/types';
import type { IPbrTextureSet } from '../proceduralTextures';
import {
  createProfiledRailGeometry,
  createRailClipTiePlateGeometry,
  populateRailClipChunk,
} from './railProfileGeometry';

const SLEEPER_SPACING_M = 1.6;
const RAIL_SAMPLE_STEP_M = 4;
const TRACK_CHUNK_LENGTH_M = 600;

export type CullableRegistrar = (startM: number, endM: number, object: THREE.Object3D) => void;

export function addChunkedTrackBedAndRails(
  root: THREE.Group, alignment: TrackAlignment, routeLengthM: number, stations: readonly IStationSpec[],
  ballastPbr: IPbrTextureSet, disposables: Array<{ dispose(): void }>, registerCullable: CullableRegistrar,
  deadZones: readonly IThirdRailDeadZoneSpec[] = [],
): void {
  const endDist = routeLengthM + 30;
  const floorMat = new THREE.MeshStandardMaterial({
    map: ballastPbr.map,
    normalMap: ballastPbr.normalMap ?? null,
    normalScale: new THREE.Vector2(1.2, 1.2),
    bumpMap: ballastPbr.normalMap ? null : ballastPbr.bumpMap,
    bumpScale: 0.045,
    roughnessMap: ballastPbr.roughnessMap,
    roughness: 0.96,
    metalness: 0.06,
  });
  const railCrownMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.14, metalness: 0.94, envMapIntensity: 1.35 });
  const railRustSideMat = new THREE.MeshStandardMaterial({ color: 0x52311f, roughness: 0.86, metalness: 0.32 });
  const thirdRailMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.44, metalness: 0.28 });
  disposables.push(floorMat, railCrownMat, railRustSideMat, thirdRailMat);
  const railMats: readonly THREE.Material[] = [railCrownMat, railRustSideMat];
  for (let chunkStart = -110; chunkStart < endDist; chunkStart += TRACK_CHUNK_LENGTH_M) {
    const chunkEnd = Math.min(endDist, chunkStart + TRACK_CHUNK_LENGTH_M + 4);
    const geos = buildTrackChunkGeometries(chunkStart, chunkEnd, alignment, stations, deadZones);
    const chunkGroup = buildChunkGroup(geos, floorMat, railMats, thirdRailMat);
    root.add(chunkGroup);
    registerCullable(chunkStart, chunkEnd, chunkGroup);
    disposables.push(...geos);
  }
}

function buildChunkGroup(
  geos: readonly THREE.BufferGeometry[], floorMat: THREE.MeshStandardMaterial,
  railMats: readonly THREE.Material[], thirdRailMat: THREE.MeshStandardMaterial,
): THREE.Group {
  const chunkGroup = new THREE.Group();
  const floorMesh = new THREE.Mesh(geos[0], floorMat);
  floorMesh.receiveShadow = true;
  const r1 = new THREE.Mesh(geos[1], railMats as THREE.Material[]);
  const r2 = new THREE.Mesh(geos[2], railMats as THREE.Material[]);
  const r3 = new THREE.Mesh(geos[3], railMats as THREE.Material[]);
  const r4 = new THREE.Mesh(geos[4], railMats as THREE.Material[]);
  chunkGroup.add(
    floorMesh, r1, r2, r3, r4,
    new THREE.Mesh(geos[5], thirdRailMat), new THREE.Mesh(geos[6], thirdRailMat),
  );
  return chunkGroup;
}

function buildTrackChunkGeometries(
  chunkStart: number, chunkEnd: number, alignment: TrackAlignment, stations: readonly IStationSpec[],
  deadZones: readonly IThirdRailDeadZoneSpec[],
): THREE.BufferGeometry[] {
  return [
    createTrackFloorRibbon(chunkStart, chunkEnd, alignment),
    createProfiledRailGeometry(chunkStart, chunkEnd, alignment, () => -0.72, true),
    createProfiledRailGeometry(chunkStart, chunkEnd, alignment, () => 0.72, true),
    createProfiledRailGeometry(chunkStart, chunkEnd, alignment, (d) => getOppositeTrackX(d, stations) - 0.72, false),
    createProfiledRailGeometry(chunkStart, chunkEnd, alignment, (d) => getOppositeTrackX(d, stations) + 0.72, false),
    createTrackBeamGeometry(chunkStart, chunkEnd, alignment, () => -1.32, 0.14, 0.12, 0.22, true, deadZones),
    createTrackBeamGeometry(chunkStart, chunkEnd, alignment, (d) => getOppositeTrackX(d, stations) - 1.32, 0.14, 0.12, 0.22, false, []),
  ];
}

export function addChunkedInstancedSleepers(
  root: THREE.Group, alignment: TrackAlignment, routeLengthM: number, stations: readonly IStationSpec[],
  sleeperPbr: IPbrTextureSet, disposables: Array<{ dispose(): void }>, registerCullable: CullableRegistrar,
): void {
  const geo = new RoundedBoxGeometry(2.15, 0.082, 0.24, 2, 0.016);
  const clipGeo = createRailClipTiePlateGeometry();
  const mat = new THREE.MeshStandardMaterial({
    map: sleeperPbr.map,
    normalMap: sleeperPbr.normalMap ?? null,
    normalScale: new THREE.Vector2(0.85, 0.85),
    bumpMap: sleeperPbr.normalMap ? null : sleeperPbr.bumpMap,
    bumpScale: 0.025,
    roughnessMap: sleeperPbr.roughnessMap,
    roughness: 0.94,
    metalness: 0.06,
  });
  const clipMat = new THREE.MeshStandardMaterial({ color: 0x3b2a20, roughness: 0.65, metalness: 0.62 });
  disposables.push(geo, clipGeo, mat, clipMat);
  const dummy = new THREE.Object3D();
  dummy.rotation.order = 'YXZ';
  for (let chunkStart = -104; chunkStart < routeLengthM + 16; chunkStart += TRACK_CHUNK_LENGTH_M) {
    const chunkEnd = Math.min(routeLengthM + 16, chunkStart + TRACK_CHUNK_LENGTH_M);
    const chunkGroup = buildSleeperAndClipChunk(chunkStart, chunkEnd, geo, clipGeo, mat, clipMat, dummy, alignment, stations);
    root.add(chunkGroup);
    registerCullable(chunkStart, chunkEnd, chunkGroup);
  }
}

function buildSleeperAndClipChunk(
  chunkStart: number, chunkEnd: number, sleeperGeo: THREE.BufferGeometry, clipGeo: THREE.BufferGeometry,
  sleeperMat: THREE.Material, clipMat: THREE.Material, dummy: THREE.Object3D,
  alignment: TrackAlignment, stations: readonly IStationSpec[],
): THREE.Group {
  const count = Math.max(1, Math.floor((chunkEnd - chunkStart) / SLEEPER_SPACING_M));
  const sleepers = new THREE.InstancedMesh(sleeperGeo, sleeperMat, count * 2);
  const clips = new THREE.InstancedMesh(clipGeo, clipMat, count * 4);
  sleepers.receiveShadow = true;
  populateSleeperChunk(sleepers, dummy, chunkStart, count, alignment, stations);
  populateRailClipChunk(clips, dummy, chunkStart, count, SLEEPER_SPACING_M, alignment, stations);
  [sleepers, clips].forEach((m) => { m.instanceMatrix.needsUpdate = true; m.frustumCulled = false; });
  const group = new THREE.Group();
  group.add(sleepers, clips);
  return group;
}

function populateSleeperChunk(
  mesh: THREE.InstancedMesh, dummy: THREE.Object3D, chunkStart: number, count: number,
  alignment: TrackAlignment, stations: readonly IStationSpec[],
): void {
  for (let i = 0; i < count; i += 1) {
    const distM = chunkStart + i * SLEEPER_SPACING_M;
    const s = alignment.sample(distM);
    dummy.position.set(s.x, s.y + 0.045, s.z);
    dummy.rotation.set(s.pitch, s.yaw, s.cantRollRad);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i * 2, dummy.matrix);
    const oppPt = alignment.toWorldPoint(distM, getOppositeTrackX(distM, stations), 0.045, false);
    dummy.position.set(oppPt.x, oppPt.y, oppPt.z);
    dummy.rotation.set(s.pitch, s.yaw + getOppositeTrackYaw(distM, stations), 0);
    dummy.updateMatrix();
    mesh.setMatrixAt(i * 2 + 1, dummy.matrix);
  }
}

function isInsideAnyDeadZone(distM: number, deadZones: readonly IThirdRailDeadZoneSpec[]): boolean {
  for (let i = 0; i < deadZones.length; i += 1) {
    if (distM >= deadZones[i].startM && distM <= deadZones[i].endM) return true;
  }
  return false;
}

function createTrackBeamGeometry(
  startDistM: number, endDistM: number, alignment: TrackAlignment, getLateralX: (distM: number) => number,
  width: number, height: number, centerY: number, applyCant: boolean,
  deadZones: readonly IThirdRailDeadZoneSpec[] = [],
): THREE.BufferGeometry {
  const stepM = deadZones.length > 0 ? 2 : RAIL_SAMPLE_STEP_M;
  const steps = Math.max(1, Math.ceil((endDistM - startDistM) / stepM));
  const positions: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const distM = Math.min(endDistM, startDistM + i * stepM);
    const nextDistM = Math.min(endDistM, startDistM + (i + 1) * stepM);
    const midDistM = (distM + nextDistM) * 0.5;
    const connectNext = i < steps && !isInsideAnyDeadZone(midDistM, deadZones);
    appendBeamCrossSection(positions, indices, i, connectNext, distM, getLateralX(distM), width * 0.5, height * 0.5, centerY, applyCant, alignment);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function appendBeamCrossSection(
  positions: number[], indices: number[], i: number, hasNext: boolean, distM: number,
  cx: number, halfW: number, halfH: number, centerY: number, applyCant: boolean, alignment: TrackAlignment,
): void {
  const bl = alignment.toWorldPoint(distM, cx - halfW, centerY - halfH, applyCant);
  const br = alignment.toWorldPoint(distM, cx + halfW, centerY - halfH, applyCant);
  const tr = alignment.toWorldPoint(distM, cx + halfW, centerY + halfH, applyCant);
  const tl = alignment.toWorldPoint(distM, cx - halfW, centerY + halfH, applyCant);
  positions.push(bl.x, bl.y, bl.z, br.x, br.y, br.z, tr.x, tr.y, tr.z, tl.x, tl.y, tl.z);
  if (hasNext) {
    const a = i * 4;
    const b = (i + 1) * 4;
    indices.push(a + 3, a + 2, b + 2, a + 3, b + 2, b + 3, a + 2, a + 1, b + 1, a + 2, b + 1, b + 2, a, a + 3, b + 3, a, b + 3, b);
  }
}

const BALLAST_CROSS_SECTION: ReadonlyArray<readonly [number, number, number]> = [
  [-13.7, -0.08, 0.0],
  [-8.4, -0.05, 0.62],
  [-6.8, 0.02, 0.82],
  [-3.8, 0.02, 1.18],
  [-2.5, -0.04, 1.34],
  [-1.35, 0.02, 1.48],
  [1.35, 0.02, 1.82],
  [2.5, -0.05, 1.96],
  [7.5, -0.08, 2.55],
];

function createTrackFloorRibbon(startDistM: number, endDistM: number, alignment: TrackAlignment): THREE.BufferGeometry {
  const steps = Math.max(1, Math.ceil((endDistM - startDistM) / RAIL_SAMPLE_STEP_M));
  const cols = BALLAST_CROSS_SECTION.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const distM = Math.min(endDistM, startDistM + i * RAIL_SAMPLE_STEP_M);
    const vCoord = distM / 8;
    for (let j = 0; j < cols; j += 1) {
      const [latX, upY, uCoord] = BALLAST_CROSS_SECTION[j];
      const pt = alignment.toWorldPoint(distM, latX, upY, false);
      positions.push(pt.x, pt.y, pt.z);
      uvs.push(uCoord, vCoord);
    }
    if (i < steps) {
      const a = i * cols;
      const b = (i + 1) * cols;
      for (let j = 0; j < cols - 1; j += 1) {
        indices.push(a + j, a + j + 1, b + j + 1, a + j, b + j + 1, b + j);
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}
