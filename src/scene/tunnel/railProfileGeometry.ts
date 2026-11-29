import * as THREE from 'three';
import type { TrackAlignment } from '../../domain/trackAlignment';
import { getOppositeTrackX, getOppositeTrackYaw } from '../../domain/trackGeometry';
import type { IStationSpec } from '../../domain/types';

const RAIL_STEP_M = 4;

// True 8-vertex Vignoles railway rail cross-section (centered on rail X, Y above ballast)
// Vertices 0..3 = bright steel running crown, 4..7 = dark rusty web + wide base foot
const RAIL_PROFILE: ReadonlyArray<readonly [number, number]> = [
  [-0.035, 0.22],   // 0: crown top-left
  [0.035, 0.22],    // 1: crown top-right
  [0.037, 0.184],   // 2: crown bottom-right
  [-0.037, 0.184],  // 3: crown bottom-left
  [0.015, 0.172],   // 4: web upper-right
  [0.068, 0.088],   // 5: foot outer-right
  [-0.068, 0.088],  // 6: foot outer-left
  [-0.015, 0.172],  // 7: web upper-left
];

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
    for (let k = 0; k < RAIL_PROFILE.length; k += 1) {
      const pt = alignment.toWorldPoint(distM, cx + RAIL_PROFILE[k][0], RAIL_PROFILE[k][1], applyCant);
      positions.push(pt.x, pt.y, pt.z);
    }
    if (i < steps) appendRailSegmentIndices(crownIdx, rustIdx, i * 8, (i + 1) * 8);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex([...crownIdx, ...rustIdx]);
  geo.addGroup(0, crownIdx.length, 0);
  geo.addGroup(crownIdx.length, rustIdx.length, 1);
  geo.computeVertexNormals();
  return geo;
}

function appendRailSegmentIndices(crown: number[], rust: number[], a: number, b: number): void {
  // Bright polished steel head top + beveled running shoulders
  crown.push(a + 0, a + 1, b + 1, a + 0, b + 1, b + 0);
  crown.push(a + 1, a + 2, b + 2, a + 1, b + 2, b + 1);
  crown.push(a + 3, a + 0, b + 0, a + 3, b + 0, b + 3);
  // Dark rusty recessed web + wide base foot
  rust.push(a + 2, a + 4, b + 4, a + 2, b + 4, b + 2);
  rust.push(a + 4, a + 5, b + 5, a + 4, b + 5, b + 4);
  rust.push(a + 6, a + 7, b + 7, a + 6, b + 7, b + 6);
  rust.push(a + 7, a + 3, b + 3, a + 7, b + 3, b + 7);
}

export function createRailClipTiePlateGeometry(): THREE.BufferGeometry {
  const geo = new THREE.BoxGeometry(0.24, 0.042, 0.21);
  return geo;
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
