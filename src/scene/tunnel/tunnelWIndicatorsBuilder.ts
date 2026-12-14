import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { TrackAlignment } from '../../domain/trackAlignment';
import { getOppositeTrackX, isWithinStationHall } from '../../domain/trackGeometry';
import { resolveTurnoutChambers } from '../../domain/turnoutChamberCatalog';
import {
  buildTunnelWIndicatorSpecs,
  type ITunnelIndicatorSpec,
  type TunnelIndicatorKind,
} from '../../domain/tunnelNextGenOptics';
import type { ISpeedLimitZone, IStationSpec } from '../../domain/types';
import type { CullableRegistrar } from './tunnelTrackBedBuilder';

const CHUNK_LEN_M = 600;
const CABLE_STEP_M = 16;
const SBL_BOX_STEP_M = 48;
const RIGHT_WALL_X = 3.2;

function poseOnWall(
  dummy: THREE.Object3D,
  alignment: TrackAlignment,
  distM: number,
  latX: number,
  y: number,
): THREE.Matrix4 {
  const s = alignment.sample(distM);
  const pt = alignment.toWorldPoint(distM, latX, y, false);
  dummy.position.set(pt.x, pt.y, pt.z);
  dummy.rotation.set(s.pitch, s.yaw, 0);
  dummy.scale.set(1, 1, 1);
  dummy.updateMatrix();
  return dummy.matrix;
}

function collectUndergroundDists(
  startM: number,
  endM: number,
  stepM: number,
  stations: readonly IStationSpec[],
): number[] {
  const out: number[] = [];
  for (let d = startM; d < endM; d += stepM) {
    if (!isWithinStationHall(d, stations)) out.push(d);
  }
  return out;
}

export function addInstancedSblBoxesAndCableBundles(
  root: THREE.Group,
  alignment: TrackAlignment,
  routeLengthM: number,
  stations: readonly IStationSpec[],
  disposables: Array<{ dispose(): void }>,
  registerCullable: CullableRegistrar,
): void {
  const startBoundary = alignment.tunnelPortalDistanceM !== null ? alignment.tunnelPortalDistanceM + 14 : -92;
  const endBoundary = routeLengthM + 12;
  const hvCableGeo = new THREE.CylinderGeometry(0.036, 0.036, CABLE_STEP_M + 0.14, 7, 1).rotateX(Math.PI / 2);
  const feederGeo = new THREE.CylinderGeometry(0.032, 0.032, CABLE_STEP_M + 0.14, 7, 1).rotateX(Math.PI / 2);
  const sblBoxGeo = new RoundedBoxGeometry(0.24, 0.44, 0.34, 2, 0.025);
  const sblLedGeo = new THREE.BoxGeometry(0.05, 0.06, 0.06);
  const hvMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.56, metalness: 0.42 });
  const feederMat = new THREE.MeshStandardMaterial({ color: 0x991b1b, roughness: 0.48, metalness: 0.36 });
  const sblMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.46, metalness: 0.62 });
  const sblLedMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xf59e0b,
    emissiveIntensity: 1.08,
    roughness: 0.2,
  });
  disposables.push(hvCableGeo, feederGeo, sblBoxGeo, sblLedGeo, hvMat, feederMat, sblMat, sblLedMat);

  const dummy = new THREE.Object3D();
  dummy.rotation.order = 'YXZ';
  for (let cStart = startBoundary; cStart < endBoundary; cStart += CHUNK_LEN_M) {
    const cEnd = Math.min(endBoundary, cStart + CHUNK_LEN_M);
    const cableDists = collectUndergroundDists(cStart, cEnd, CABLE_STEP_M, stations);
    const sblDists = collectUndergroundDists(cStart + 18, cEnd, SBL_BOX_STEP_M, stations);
    if (cableDists.length === 0 && sblDists.length === 0) continue;
    const chunk = new THREE.Group();
    populateCableChunk(chunk, cableDists, alignment, stations, hvCableGeo, feederGeo, hvMat, feederMat, dummy);
    populateSblChunk(chunk, sblDists, alignment, sblBoxGeo, sblLedGeo, sblMat, sblLedMat, dummy);
    root.add(chunk);
    registerCullable(cStart, cEnd, chunk);
  }
}

function populateCableChunk(
  chunk: THREE.Group,
  dists: readonly number[],
  alignment: TrackAlignment,
  stations: readonly IStationSpec[],
  hvGeo: THREE.BufferGeometry,
  feederGeo: THREE.BufferGeometry,
  hvMat: THREE.Material,
  feederMat: THREE.Material,
  dummy: THREE.Object3D,
): void {
  if (dists.length === 0) return;
  const hvInst = new THREE.InstancedMesh(hvGeo, hvMat, dists.length * 4);
  const feedInst = new THREE.InstancedMesh(feederGeo, feederMat, dists.length * 2);
  dists.forEach((d, i) => {
    const leftWallX = getOppositeTrackX(d, stations) - RIGHT_WALL_X;
    hvInst.setMatrixAt(i * 4, poseOnWall(dummy, alignment, d, leftWallX + 0.16, 1.96));
    hvInst.setMatrixAt(i * 4 + 1, poseOnWall(dummy, alignment, d, leftWallX + 0.16, 2.34));
    hvInst.setMatrixAt(i * 4 + 2, poseOnWall(dummy, alignment, d, RIGHT_WALL_X - 0.16, 1.96));
    hvInst.setMatrixAt(i * 4 + 3, poseOnWall(dummy, alignment, d, RIGHT_WALL_X - 0.16, 2.34));
    feedInst.setMatrixAt(i * 2, poseOnWall(dummy, alignment, d, leftWallX + 0.18, 2.74));
    feedInst.setMatrixAt(i * 2 + 1, poseOnWall(dummy, alignment, d, RIGHT_WALL_X - 0.18, 2.74));
  });
  [hvInst, feedInst].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    m.frustumCulled = false;
    chunk.add(m);
  });
}

function populateSblChunk(
  chunk: THREE.Group,
  dists: readonly number[],
  alignment: TrackAlignment,
  boxGeo: THREE.BufferGeometry,
  ledGeo: THREE.BufferGeometry,
  boxMat: THREE.Material,
  ledMat: THREE.Material,
  dummy: THREE.Object3D,
): void {
  if (dists.length === 0) return;
  const boxInst = new THREE.InstancedMesh(boxGeo, boxMat, dists.length);
  const ledInst = new THREE.InstancedMesh(ledGeo, ledMat, dists.length);
  dists.forEach((d, i) => {
    boxInst.setMatrixAt(i, poseOnWall(dummy, alignment, d, RIGHT_WALL_X - 0.22, 1.12));
    ledInst.setMatrixAt(i, poseOnWall(dummy, alignment, d, RIGHT_WALL_X - 0.35, 1.24));
  });
  [boxInst, ledInst].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    m.frustumCulled = false;
    chunk.add(m);
  });
}

function drawWIndicatorTexture(kind: TunnelIndicatorKind, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = kind === 'W4' ? '#0f172a' : '#f8fafc';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = kind === 'W4' ? '#f8fafc' : '#0f172a';
    ctx.lineWidth = 14;
    ctx.strokeRect(10, 10, 236, 236);
    if (kind === 'W4') {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 26;
      ctx.beginPath();
      ctx.moveTo(42, 42);
      ctx.lineTo(214, 214);
      ctx.moveTo(214, 42);
      ctx.lineTo(42, 214);
      ctx.stroke();
    } else if (kind === 'W5') {
      ctx.fillStyle = '#0f172a';
      ctx.font = 'bold 92px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('W5', 128, 134);
    } else {
      ctx.fillStyle = '#0f172a';
      const stripes = kind === 'W11a' ? [48, 114, 180] : [76, 152];
      stripes.forEach((y) => {
        ctx.beginPath();
        ctx.moveTo(24, y + 28);
        ctx.lineTo(232, y - 14);
        ctx.lineTo(232, y + 18);
        ctx.lineTo(24, y + 60);
        ctx.closePath();
        ctx.fill();
      });
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  return tex;
}

export function addPolishWSeriesIndicators(
  root: THREE.Group,
  alignment: TrackAlignment,
  routeLengthM: number,
  stations: readonly IStationSpec[],
  speedZones: readonly ISpeedLimitZone[],
  maxAnisotropy: number,
  disposables: Array<{ dispose(): void }>,
  registerCullable: CullableRegistrar,
): void {
  const undergroundStartM = alignment.tunnelPortalDistanceM ?? -40;
  const chambers = resolveTurnoutChambers(alignment.lineId, stations, alignment.tunnelPortalDistanceM !== null, alignment.tunnelPortalDistanceM);
  const specs = buildTunnelWIndicatorSpecs(stations, chambers, speedZones, undergroundStartM, routeLengthM);
  if (specs.length === 0) return;

  const postGeo = new THREE.CylinderGeometry(0.036, 0.04, 1.85, 8);
  const boardGeo = new THREE.BoxGeometry(0.46, 0.46, 0.045);
  const faceGeo = new THREE.PlaneGeometry(0.42, 0.42);
  const postMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.5, metalness: 0.72 });
  disposables.push(postGeo, boardGeo, faceGeo, postMat);

  const faceMats = new Map<TunnelIndicatorKind, THREE.MeshStandardMaterial>();
  (['W4', 'W5', 'W11a', 'W11b'] as const).forEach((k) => {
    const tex = drawWIndicatorTexture(k, maxAnisotropy);
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      emissiveMap: tex,
      emissive: 0xffffff,
      emissiveIntensity: k === 'W4' ? 0.52 : 0.42,
      roughness: 0.34,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    disposables.push(tex, mat);
    faceMats.set(k, mat);
  });

  specs.forEach((spec) => placeWIndicator(root, alignment, spec, postGeo, boardGeo, faceGeo, postMat, faceMats.get(spec.kind)!, registerCullable));
}

function placeWIndicator(
  root: THREE.Group,
  alignment: TrackAlignment,
  spec: ITunnelIndicatorSpec,
  postGeo: THREE.BufferGeometry,
  boardGeo: THREE.BufferGeometry,
  faceGeo: THREE.BufferGeometry,
  postMat: THREE.Material,
  faceMat: THREE.Material,
  registerCullable: CullableRegistrar,
): void {
  const s = alignment.sample(spec.distanceM);
  const pt = alignment.toWorldPoint(spec.distanceM, spec.lateralX, 0, false);
  const holder = new THREE.Group();
  holder.position.set(pt.x, pt.y, pt.z);
  holder.rotation.set(0, s.yaw, 0);
  const post = new THREE.Mesh(postGeo, postMat);
  post.position.set(0, 0.92, 0);
  const board = new THREE.Mesh(boardGeo, postMat);
  board.position.set(0, 1.88, 0);
  const face = new THREE.Mesh(faceGeo, faceMat);
  face.position.set(0, 1.88, 0.03);
  holder.add(post, board, face);
  root.add(holder);
  registerCullable(spec.distanceM, spec.distanceM, holder);
}
