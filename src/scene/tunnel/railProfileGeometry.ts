import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { buildVignolesRailProfile } from '../../domain/sculptedProfiles';
import type { TrackAlignment } from '../../domain/trackAlignment';
import { getOppositeTrackX, getOppositeTrackYaw } from '../../domain/trackGeometry';
import type { IStationSpec } from '../../domain/types';
import { safeMergeGeometries } from '../shared/sculptedGeometryUtils';

const RAIL_STEP_M = 4;
const RAIL_PROFILE = buildVignolesRailProfile();
const PROFILE_LEN = RAIL_PROFILE.length;

export function createProfiledRailGeometry(
  startDistM: number,
  endDistM: number,
  alignment: TrackAlignment,
  getLateralX: (distM: number) => number,
  applyCant: boolean,
): THREE.BufferGeometry {
  const steps = Math.max(1, Math.ceil((endDistM - startDistM) / RAIL_STEP_M));
  const positions: number[] = [];
  const crownIdx: number[] = [];
  const rustIdx: number[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const distM = Math.min(endDistM, startDistM + i * RAIL_STEP_M);
    const cx = getLateralX(distM);
    for (let k = 0; k < PROFILE_LEN; k += 1) {
      const pt = alignment.toWorldPoint(distM, cx + RAIL_PROFILE[k].x, RAIL_PROFILE[k].y, applyCant);
      positions.push(pt.x, pt.y, pt.z);
    }
    if (i < steps) appendRailSegmentIndices(crownIdx, rustIdx, i * PROFILE_LEN, (i + 1) * PROFILE_LEN);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex([...crownIdx, ...rustIdx]);
  geo.addGroup(0, crownIdx.length, 0);
  geo.addGroup(crownIdx.length, rustIdx.length, 1);
  geo.computeVertexNormals();
  return geo;
}

function pushQuad(out: number[], a0: number, a1: number, b0: number, b1: number): void {
  out.push(a0, a1, b1, a0, b1, b0);
}

function appendRailSegmentIndices(crown: number[], rust: number[], a: number, b: number): void {
  // Bright polished steel Vignoles head crown + chamfered gauge shoulders (0..5)
  pushQuad(crown, a + 0, a + 1, b + 0, b + 1);
  pushQuad(crown, a + 1, a + 2, b + 1, b + 2);
  pushQuad(crown, a + 2, a + 3, b + 2, b + 3);
  pushQuad(crown, a + 3, a + 4, b + 3, b + 4);
  pushQuad(crown, a + 5, a + 0, b + 5, b + 0);
  // Dark oxidized recessed web + wide sloped Vignoles foot (4 -> 6..13 -> 5)
  pushQuad(rust, a + 4, a + 6, b + 4, b + 6);
  pushQuad(rust, a + 6, a + 7, b + 6, b + 7);
  pushQuad(rust, a + 7, a + 8, b + 7, b + 8);
  pushQuad(rust, a + 8, a + 9, b + 8, b + 9);
  pushQuad(rust, a + 10, a + 11, b + 10, b + 11);
  pushQuad(rust, a + 11, a + 12, b + 11, b + 12);
  pushQuad(rust, a + 12, a + 13, b + 12, b + 13);
  pushQuad(rust, a + 13, a + 5, b + 13, b + 5);
}

export function createRailClipTiePlateGeometry(): THREE.BufferGeometry {
  const plate = new RoundedBoxGeometry(0.24, 0.036, 0.21, 2, 0.008);
  const boltL = new THREE.CylinderGeometry(0.016, 0.018, 0.044, 10);
  boltL.translate(-0.09, 0.022, 0);
  const boltR = new THREE.CylinderGeometry(0.016, 0.018, 0.044, 10);
  boltR.translate(0.09, 0.022, 0);
  const clipL = new THREE.TorusGeometry(0.024, 0.007, 6, 12, Math.PI * 1.4);
  clipL.rotateX(Math.PI / 2);
  clipL.translate(-0.068, 0.026, 0.035);
  const clipR = new THREE.TorusGeometry(0.024, 0.007, 6, 12, Math.PI * 1.4);
  clipR.rotateX(Math.PI / 2);
  clipR.translate(0.068, 0.026, -0.035);
  return safeMergeGeometries([plate, boltL, boltR, clipL, clipR]);
}

export function populateRailClipChunk(
  clipMesh: THREE.InstancedMesh,
  dummy: THREE.Object3D,
  chunkStart: number,
  count: number,
  sleeperSpacingM: number,
  alignment: TrackAlignment,
  stations: readonly IStationSpec[],
): void {
  let idx = 0;
  for (let i = 0; i < count; i += 1) {
    const distM = chunkStart + i * sleeperSpacingM;
    const s = alignment.sample(distM);
    const oppX = getOppositeTrackX(distM, stations);
    const oppYaw = s.yaw + getOppositeTrackYaw(distM, stations);
    idx = writeClipPair(clipMesh, dummy, idx, distM, 0, s.pitch, s.yaw, s.cantRollRad, true, alignment);
    idx = writeClipPair(clipMesh, dummy, idx, distM, oppX, s.pitch, oppYaw, 0, false, alignment);
  }
}

function writeClipPair(
  clipMesh: THREE.InstancedMesh,
  dummy: THREE.Object3D,
  startIdx: number,
  distM: number,
  trackCenterX: number,
  pitch: number,
  yaw: number,
  roll: number,
  applyCant: boolean,
  alignment: TrackAlignment,
): number {
  const leftPt = alignment.toWorldPoint(distM, trackCenterX - 0.72, 0.095, applyCant);
  dummy.position.set(leftPt.x, leftPt.y, leftPt.z);
  dummy.rotation.set(pitch, yaw, roll);
  dummy.scale.set(1, 1, 1);
  dummy.updateMatrix();
  clipMesh.setMatrixAt(startIdx, dummy.matrix);
  const rightPt = alignment.toWorldPoint(distM, trackCenterX + 0.72, 0.095, applyCant);
  dummy.position.set(rightPt.x, rightPt.y, rightPt.z);
  dummy.updateMatrix();
  clipMesh.setMatrixAt(startIdx + 1, dummy.matrix);
  return startIdx + 2;
}
