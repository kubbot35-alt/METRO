import * as THREE from 'three';
import type { TrackAlignment } from '../../domain/trackAlignment';
import { getOppositeTrackX } from '../../domain/trackGeometry';
import type { IStationSpec } from '../../domain/types';

export interface ITunnelArchProfilePoint {
  readonly nx: number;
  readonly y: number;
  readonly v: number;
}

// 17-point smooth vaulted TBM shield-tunnel cross-section (nx in [-1, 1], y in meters)
export const ARCHED_TUNNEL_PROFILE: readonly ITunnelArchProfilePoint[] = [
  { nx: -1.0, y: -0.35, v: -0.14 },
  { nx: -1.0, y: 1.3, v: 0.48 },
  { nx: -0.99, y: 2.35, v: 0.88 },
  { nx: -0.945, y: 3.18, v: 1.24 },
  { nx: -0.86, y: 3.92, v: 1.62 },
  { nx: -0.735, y: 4.52, v: 2.0 },
  { nx: -0.57, y: 4.98, v: 2.38 },
  { nx: -0.37, y: 5.29, v: 2.74 },
  { nx: 0.0, y: 5.44, v: 3.1 },
  { nx: 0.37, y: 5.29, v: 3.46 },
  { nx: 0.57, y: 4.98, v: 3.82 },
  { nx: 0.735, y: 4.52, v: 4.2 },
  { nx: 0.86, y: 3.92, v: 4.58 },
  { nx: 0.945, y: 3.18, v: 4.96 },
  { nx: 0.99, y: 2.35, v: 5.32 },
  { nx: 1.0, y: 1.3, v: 5.72 },
  { nx: 1.0, y: -0.35, v: 6.34 },
];

export function buildArchedTunnelSpanGeometry(
  startM: number,
  endM: number,
  rightWallX: number,
  alignment: TrackAlignment,
  stations: readonly IStationSpec[],
): THREE.BufferGeometry {
  const stepM = 3;
  const steps = Math.max(1, Math.ceil((endM - startM) / stepM));
  const ringCount = ARCHED_TUNNEL_PROFILE.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const d = Math.min(endM, startM + i * stepM);
    const leftX = getOppositeTrackX(d, stations) - 3.2;
    appendArchedRingVertices(positions, uvs, d, leftX, rightWallX, alignment);
    if (i < steps) appendRingQuadIndices(indices, i * ringCount, (i + 1) * ringCount, ringCount);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function appendArchedRingVertices(
  positions: number[],
  uvs: number[],
  d: number,
  leftX: number,
  rightX: number,
  alignment: TrackAlignment,
): void {
  const centerX = (leftX + rightX) * 0.5;
  const halfW = (rightX - leftX) * 0.5;
  const u = d / 3.6;
  for (let j = 0; j < ARCHED_TUNNEL_PROFILE.length; j += 1) {
    const pt = ARCHED_TUNNEL_PROFILE[j];
    const world = alignment.toWorldPoint(d, centerX + pt.nx * halfW, pt.y, false);
    positions.push(world.x, world.y, world.z);
    uvs.push(u, pt.v);
  }
}

function appendRingQuadIndices(indices: number[], aBase: number, bBase: number, ringCount: number): void {
  for (let j = 0; j < ringCount - 1; j += 1) {
    const a0 = aBase + j;
    const a1 = aBase + j + 1;
    const b0 = bBase + j;
    const b1 = bBase + j + 1;
    indices.push(a0, b0, b1, a0, b1, a1);
  }
}

export function createTubingArchRingGeometry(baseWidth: number): THREE.BufferGeometry {
  const halfW = baseWidth * 0.5;
  const depth = 0.28;
  const thickness = 0.22;
  const shape = new THREE.Shape();
  const outer = ARCHED_TUNNEL_PROFILE;
  shape.moveTo(outer[0].nx * halfW, outer[0].y);
  for (let i = 1; i < outer.length; i += 1) {
    shape.lineTo(outer[i].nx * halfW, outer[i].y);
  }
  for (let i = outer.length - 1; i >= 0; i -= 1) {
    const p = outer[i];
    const insetX = p.nx * (halfW - thickness);
    const insetY = p.y > 0.2 ? Math.max(0.05, p.y - thickness * (p.y / 5.42)) : 0;
    shape.lineTo(insetX, insetY);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.03, bevelSegments: 2 });
  geo.translate(0, 0, -depth * 0.5);
  return geo;
}

export function createFireSuppressionPipeGeometry(lengthM: number): THREE.CylinderGeometry {
  const geo = new THREE.CylinderGeometry(0.068, 0.068, lengthM, 10, 1);
  geo.rotateX(Math.PI / 2);
  return geo;
}
