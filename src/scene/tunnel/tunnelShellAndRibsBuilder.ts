import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { TrackAlignment } from '../../domain/trackAlignment';
import { getOppositeTrackX, isWithinStationHall } from '../../domain/trackGeometry';
import { computeUndergroundShellSpans, isInsideTurnoutChamber, resolveTurnoutChambers, type ITurnoutChamberSpec } from '../../domain/turnoutChamberCatalog';
import type { IStationSpec } from '../../domain/types';
import type { IPbrTextureSet } from '../proceduralTextures';
import { buildArchedTunnelSpanGeometry, createFireSuppressionPipeGeometry, createTubingArchRingGeometry } from './archedTunnelGeometry';
import type { CullableRegistrar } from './tunnelTrackBedBuilder';

const BAY_LENGTH_M = 16;
const RING_SPACING_M = 8;
const RIGHT_WALL_X = 3.2;
const TRACK_CHUNK_LENGTH_M = 600;

export function addCurvedTunnelShells(
  root: THREE.Group,
  alignment: TrackAlignment,
  routeLengthM: number,
  stations: readonly IStationSpec[],
  tubingPbr: IPbrTextureSet,
  disposables: Array<{ dispose(): void }>,
  registerCullable: CullableRegistrar,
): void {
  const spans = computeUndergroundTunnelSpans(alignment, routeLengthM, stations);
  const wallMat = new THREE.MeshStandardMaterial({
    map: tubingPbr.map,
    normalMap: tubingPbr.normalMap ?? null,
    normalScale: new THREE.Vector2(0.95, 0.95),
    bumpMap: tubingPbr.normalMap ? null : tubingPbr.bumpMap,
    bumpScale: 0.042,
    roughnessMap: tubingPbr.roughnessMap,
    roughness: 1.0,
    metalness: 0.16,
    side: THREE.DoubleSide,
  });
  disposables.push(wallMat);
  spans.forEach((span) => {
    const geo = buildArchedTunnelSpanGeometry(span.startM, span.endM, RIGHT_WALL_X, alignment, stations);
    const mesh = new THREE.Mesh(geo, wallMat);
    root.add(mesh);
    registerCullable(span.startM, span.endM, mesh);
    disposables.push(geo);
  });
}

function computeUndergroundTunnelSpans(alignment: TrackAlignment, routeLengthM: number, stations: readonly IStationSpec[]) {
  const startBoundary = alignment.tunnelPortalDistanceM ?? -112;
  const endBoundary = routeLengthM + 24;
  const chambers = resolveTurnoutChambers(alignment.lineId, stations, alignment.tunnelPortalDistanceM !== null, alignment.tunnelPortalDistanceM);
  return computeUndergroundShellSpans(startBoundary, endBoundary, stations, chambers);
}

export function addChunkedTunnelRibsAndLamps(
  root: THREE.Group,
  alignment: TrackAlignment,
  routeLengthM: number,
  stations: readonly IStationSpec[],
  disposables: Array<{ dispose(): void }>,
  registerCullable: CullableRegistrar,
): void {
  const startBoundary = alignment.tunnelPortalDistanceM !== null ? alignment.tunnelPortalDistanceM + 8 : -112;
  const endBoundary = routeLengthM + 16;
  const chambers = resolveTurnoutChambers(alignment.lineId, stations, alignment.tunnelPortalDistanceM !== null, alignment.tunnelPortalDistanceM);
  const assets = createRibAssets(disposables);
  const dummy = new THREE.Object3D();
  dummy.rotation.order = 'YXZ';
  for (let chunkStart = startBoundary; chunkStart < endBoundary; chunkStart += TRACK_CHUNK_LENGTH_M) {
    const chunkEnd = Math.min(endBoundary, chunkStart + TRACK_CHUNK_LENGTH_M);
    const bayDistances = collectStepDistances(chunkStart, chunkEnd, BAY_LENGTH_M, stations, chambers);
    const ringDistances = collectStepDistances(chunkStart, chunkEnd, RING_SPACING_M, stations, chambers);
    if (bayDistances.length > 0 || ringDistances.length > 0) {
      const chunkGroup = buildRibChunkGroup(bayDistances, ringDistances, alignment, stations, assets, dummy);
      root.add(chunkGroup);
      registerCullable(chunkStart, chunkEnd, chunkGroup);
    }
  }
}

function createRibAssets(disposables: Array<{ dispose(): void }>) {
  const baseWidth = 10.8;
  const colGeo = new RoundedBoxGeometry(0.42, 5.15, 0.56, 3, 0.075);
  const archRingGeo = createTubingArchRingGeometry(baseWidth);
  const cableGeo = new THREE.CylinderGeometry(0.052, 0.052, BAY_LENGTH_M + 0.16, 10, 1);
  cableGeo.rotateX(Math.PI / 2);
  const firePipeGeo = createFireSuppressionPipeGeometry(BAY_LENGTH_M + 0.16);
  const lampGeo = new THREE.CapsuleGeometry(0.085, 1.38, 6, 12);
  lampGeo.rotateX(Math.PI / 2);
  const colMat = new THREE.MeshStandardMaterial({ color: 0x38414e, roughness: 0.72, metalness: 0.22 });
  const ringMat = new THREE.MeshStandardMaterial({ color: 0x2f3744, roughness: 0.78, metalness: 0.18 });
  const cableMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.6 });
  const firePipeMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.42, metalness: 0.48 });
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xffedd5, emissive: 0xf59e0b, emissiveIntensity: 0.58, roughness: 0.18 });
  disposables.push(colGeo, archRingGeo, cableGeo, firePipeGeo, lampGeo, colMat, ringMat, cableMat, firePipeMat, lampMat);
  return { baseWidth, colGeo, archRingGeo, cableGeo, firePipeGeo, lampGeo, colMat, ringMat, cableMat, firePipeMat, lampMat };
}

function collectStepDistances(
  chunkStart: number, chunkEnd: number, stepM: number, stations: readonly IStationSpec[], chambers: readonly ITurnoutChamberSpec[],
): number[] {
  const out: number[] = [];
  for (let distM = chunkStart; distM < chunkEnd; distM += stepM) {
    if (!isWithinStationHall(distM, stations) && !isInsideTurnoutChamber(chambers, distM, 2)) out.push(distM);
  }
  return out;
}

function buildRibChunkGroup(
  bayDistances: readonly number[],
  ringDistances: readonly number[],
  alignment: TrackAlignment,
  stations: readonly IStationSpec[],
  assets: ReturnType<typeof createRibAssets>,
  dummy: THREE.Object3D,
): THREE.Group {
  const chunkGroup = new THREE.Group();
  if (ringDistances.length > 0) {
    const rings = new THREE.InstancedMesh(assets.archRingGeo, assets.ringMat, ringDistances.length);
    ringDistances.forEach((distM, i) => populateArchRing(distM, i, alignment, stations, assets.baseWidth, dummy, rings));
    rings.instanceMatrix.needsUpdate = true;
    rings.frustumCulled = false;
    chunkGroup.add(rings);
  }
  if (bayDistances.length > 0) {
    populateBayMeshes(chunkGroup, bayDistances, alignment, stations, assets, dummy);
  }
  return chunkGroup;
}

function populateBayMeshes(
  chunkGroup: THREE.Group,
  bayDistances: readonly number[],
  alignment: TrackAlignment,
  stations: readonly IStationSpec[],
  assets: ReturnType<typeof createRibAssets>,
  dummy: THREE.Object3D,
): void {
  const n = bayDistances.length;
  const cols = new THREE.InstancedMesh(assets.colGeo, assets.colMat, n);
  const cables = new THREE.InstancedMesh(assets.cableGeo, assets.cableMat, n * 6);
  const firePipes = new THREE.InstancedMesh(assets.firePipeGeo, assets.firePipeMat, n * 2);
  const lamps = new THREE.InstancedMesh(assets.lampGeo, assets.lampMat, n * 2);
  bayDistances.forEach((distM, i) => populateRibBay(distM, i, alignment, stations, dummy, cols, cables, firePipes, lamps));
  [cols, cables, firePipes, lamps].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    chunkGroup.add(inst);
  });
}

function composeRibMatrix(
  dummy: THREE.Object3D, alignment: TrackAlignment, baseSample: ReturnType<TrackAlignment['sample']>,
  distM: number, latX: number, upY: number, scaleX = 1, distOffset = 0,
): THREE.Matrix4 {
  const sampleAt = distOffset === 0 ? baseSample : alignment.sample(distM + distOffset);
  const pt = alignment.toWorldPoint(distM + distOffset, latX, upY, false);
  dummy.position.set(pt.x, pt.y, pt.z);
  dummy.rotation.set(sampleAt.pitch, sampleAt.yaw, 0);
  dummy.scale.set(scaleX, 1, 1);
  dummy.updateMatrix();
  return dummy.matrix;
}

function populateArchRing(
  distM: number, i: number, alignment: TrackAlignment, stations: readonly IStationSpec[],
  baseWidth: number, dummy: THREE.Object3D, rings: THREE.InstancedMesh,
): void {
  const s = alignment.sample(distM);
  const leftWallX = getOppositeTrackX(distM, stations) - 3.2;
  const centerX = (leftWallX + RIGHT_WALL_X) * 0.5;
  const scaleX = (RIGHT_WALL_X - leftWallX) / baseWidth;
  rings.setMatrixAt(i, composeRibMatrix(dummy, alignment, s, distM, centerX, 0, scaleX));
}

function populateRibBay(
  distM: number, i: number, alignment: TrackAlignment, stations: readonly IStationSpec[],
  dummy: THREE.Object3D, cols: THREE.InstancedMesh, cables: THREE.InstancedMesh,
  firePipes: THREE.InstancedMesh, lamps: THREE.InstancedMesh,
): void {
  const s = alignment.sample(distM);
  const oppX = getOppositeTrackX(distM, stations);
  const leftWallX = oppX - 3.2;
  cols.setMatrixAt(i, composeRibMatrix(dummy, alignment, s, distM, oppX * 0.5, 2.58));
  [1.34, 1.58, 1.82].forEach((h, tier) => {
    cables.setMatrixAt(i * 6 + tier * 2, composeRibMatrix(dummy, alignment, s, distM, leftWallX + 0.18, h));
    cables.setMatrixAt(i * 6 + tier * 2 + 1, composeRibMatrix(dummy, alignment, s, distM, RIGHT_WALL_X - 0.18, h));
  });
  firePipes.setMatrixAt(i * 2, composeRibMatrix(dummy, alignment, s, distM, leftWallX + 0.2, 0.96));
  firePipes.setMatrixAt(i * 2 + 1, composeRibMatrix(dummy, alignment, s, distM, RIGHT_WALL_X - 0.2, 0.96));
  lamps.setMatrixAt(i * 2, composeRibMatrix(dummy, alignment, s, distM, leftWallX + 0.34, 3.62, 1, -3.5));
  lamps.setMatrixAt(i * 2 + 1, composeRibMatrix(dummy, alignment, s, distM, RIGHT_WALL_X - 0.34, 3.62, 1, -3.5));
}
