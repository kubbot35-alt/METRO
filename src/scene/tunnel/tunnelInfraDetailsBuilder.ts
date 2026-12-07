import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { TrackAlignment } from '../../domain/trackAlignment';
import { getOppositeTrackX, isWithinStationHall } from '../../domain/trackGeometry';
import type { IStationSpec } from '../../domain/types';
import type { CullableRegistrar } from './tunnelTrackBedBuilder';

const CHUNK_LEN_M = 600, RIGHT_WALL_X = 3.2, EXIT_SIGN_STEP_M = 135, RECESS_STEP_M = 64, FAN_STEP_M = 96, BRACKET_STEP_M = 16;

interface IInfraInstancedAssets {
  readonly recessFrameGeo: THREE.BufferGeometry; readonly cabinetGeo: THREE.BufferGeometry; readonly recessLampGeo: THREE.BufferGeometry;
  readonly bracketGeo: THREE.BufferGeometry; readonly conduitGeo: THREE.BufferGeometry;
  readonly fanBodyGeo: THREE.CylinderGeometry; readonly fanHubGeo: THREE.CylinderGeometry; readonly fanBladeGeo: THREE.BufferGeometry;
  readonly darkSteelMat: THREE.MeshStandardMaterial; readonly cabinetMat: THREE.MeshStandardMaterial;
  readonly orangeCableMat: THREE.MeshStandardMaterial; readonly recessLampMat: THREE.MeshStandardMaterial;
  readonly fanBodyMat: THREE.MeshStandardMaterial;
}

interface IFanPoseSpec {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly pitch: number;
  readonly yaw: number;
  readonly phaseOffset: number;
}

interface IFanChunkAnimator {
  readonly chunkGroup: THREE.Group;
  readonly bladeInst: THREE.InstancedMesh;
  readonly fans: readonly IFanPoseSpec[];
}

export interface ITunnelInfraFansController {
  updateFans(dtSec: number): void;
}

export function addChunkedTunnelInfraDetails(
  root: THREE.Group, alignment: TrackAlignment, routeLengthM: number,
  stations: readonly IStationSpec[], disposables: Array<{ dispose(): void }>, registerCullable: CullableRegistrar,
): ITunnelInfraFansController {
  const startBoundary = alignment.tunnelPortalDistanceM !== null ? alignment.tunnelPortalDistanceM + 14 : -96;
  const endBoundary = routeLengthM + 12;
  const assets = createInfraInstancedAssets(disposables);
  const dummy = new THREE.Object3D(); dummy.rotation.order = 'YXZ';
  const fanChunks: IFanChunkAnimator[] = [];
  for (let chunkStart = startBoundary; chunkStart < endBoundary; chunkStart += CHUNK_LEN_M) {
    const chunkEnd = Math.min(endBoundary, chunkStart + CHUNK_LEN_M);
    const { group, fanAnimator } = buildInfraChunk(chunkStart, chunkEnd, alignment, stations, assets, dummy);
    if (group.children.length > 0) {
      root.add(group);
      registerCullable(chunkStart, chunkEnd, group);
      if (fanAnimator) fanChunks.push(fanAnimator);
    }
  }
  let spinAngle = 0;
  return {
    updateFans(dtSec: number): void {
      if (fanChunks.length === 0 || dtSec <= 0) return;
      spinAngle = (spinAngle + dtSec * 8.5) % (Math.PI * 2);
      for (let c = 0; c < fanChunks.length; c += 1) {
        const chunk = fanChunks[c];
        if (!chunk.chunkGroup.visible) continue;
        for (let f = 0; f < chunk.fans.length; f += 1) {
          const fan = chunk.fans[f];
          const angleA = spinAngle + fan.phaseOffset;
          dummy.position.set(fan.x, fan.y, fan.z);
          dummy.scale.set(1, 1, 1);
          dummy.rotation.set(fan.pitch, fan.yaw, angleA);
          dummy.updateMatrix();
          chunk.bladeInst.setMatrixAt(f * 2, dummy.matrix);
          dummy.rotation.set(fan.pitch, fan.yaw, angleA + Math.PI / 2);
          dummy.updateMatrix();
          chunk.bladeInst.setMatrixAt(f * 2 + 1, dummy.matrix);
        }
        chunk.bladeInst.instanceMatrix.needsUpdate = true;
      }
    },
  };
}

export function addEmergencyExitSigns(
  root: THREE.Group, alignment: TrackAlignment, routeLengthM: number, stations: readonly IStationSpec[],
  maxAnisotropy: number, disposables: Array<{ dispose(): void }>, registerCullable: CullableRegistrar,
): void {
  const startM = Math.max(40, alignment.tunnelPortalDistanceM !== null ? alignment.tunnelPortalDistanceM + 35 : 60);
  const boxGeo = new RoundedBoxGeometry(0.08, 0.36, 0.88, 2, 0.018);
  const faceGeo = new THREE.PlaneGeometry(0.84, 0.32);
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x064e3b, roughness: 0.45, metalness: 0.35 });
  disposables.push(boxGeo, faceGeo, frameMat);
  for (let distM = startM; distM < routeLengthM - 60; distM += EXIT_SIGN_STEP_M) {
    if (!isWithinStationHall(distM, stations)) {
      placeEmergencyExitSignPair(root, alignment, stations, distM, boxGeo, faceGeo, frameMat, maxAnisotropy, disposables, registerCullable);
    }
  }
}

function createInfraInstancedAssets(disposables: Array<{ dispose(): void }>): IInfraInstancedAssets {
  const recessFrameGeo = new RoundedBoxGeometry(0.24, 2.25, 1.45, 2, 0.04);
  const cabinetGeo = new RoundedBoxGeometry(0.28, 1.35, 0.82, 2, 0.036);
  const recessLampGeo = new THREE.CapsuleGeometry(0.06, 0.22, 5, 10).rotateX(Math.PI / 2);
  const bracketGeo = new RoundedBoxGeometry(0.18, 0.92, 0.08, 2, 0.02);
  const conduitGeo = new THREE.CylinderGeometry(0.044, 0.044, BRACKET_STEP_M + 0.12, 10, 1).rotateX(Math.PI / 2);
  const fanBodyGeo = new THREE.CylinderGeometry(0.34, 0.34, 1.65, 20).rotateX(Math.PI / 2);
  const fanHubGeo = new THREE.CylinderGeometry(0.16, 0.16, 1.74, 16).rotateX(Math.PI / 2);
  const fanBladeGeo = new RoundedBoxGeometry(0.54, 0.045, 0.12, 2, 0.015);
  const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.62, metalness: 0.58 });
  const cabinetMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.52, metalness: 0.48 });
  const orangeCableMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.45, metalness: 0.35 });
  const recessLampMat = new THREE.MeshStandardMaterial({ color: 0xd1fae5, emissive: 0x10b981, emissiveIntensity: 0.55, roughness: 0.25 });
  const fanBodyMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.42, metalness: 0.72 });
  disposables.push(recessFrameGeo, cabinetGeo, recessLampGeo, bracketGeo, conduitGeo, fanBodyGeo, fanHubGeo, fanBladeGeo, darkSteelMat, cabinetMat, orangeCableMat, recessLampMat, fanBodyMat);
  return { recessFrameGeo, cabinetGeo, recessLampGeo, bracketGeo, conduitGeo, fanBodyGeo, fanHubGeo, fanBladeGeo, darkSteelMat, cabinetMat, orangeCableMat, recessLampMat, fanBodyMat };
}

function collectStepDistances(startM: number, endM: number, stepM: number, stations: readonly IStationSpec[]): number[] {
  const out: number[] = [];
  for (let d = startM; d < endM; d += stepM) {
    if (!isWithinStationHall(d, stations)) out.push(d);
  }
  return out;
}

function buildInfraChunk(
  chunkStart: number, chunkEnd: number, alignment: TrackAlignment,
  stations: readonly IStationSpec[], assets: IInfraInstancedAssets, dummy: THREE.Object3D,
): { readonly group: THREE.Group; readonly fanAnimator: IFanChunkAnimator | null } {
  const group = new THREE.Group();
  const brackets = collectStepDistances(chunkStart, chunkEnd, BRACKET_STEP_M, stations);
  const recesses = collectStepDistances(chunkStart + 20, chunkEnd, RECESS_STEP_M, stations);
  const fans = collectStepDistances(chunkStart + 36, chunkEnd, FAN_STEP_M, stations);
  if (brackets.length > 0) populateBracketsAndConduits(group, brackets, alignment, stations, assets, dummy);
  if (recesses.length > 0) populateTechnicalRecesses(group, recesses, alignment, stations, assets, dummy);
  const fanAnimator = fans.length > 0 ? populateCeilingFans(group, fans, alignment, stations, assets, dummy) : null;
  return { group, fanAnimator };
}

function setPose(dummy: THREE.Object3D, alignment: TrackAlignment, distM: number, latX: number, upY: number): THREE.Matrix4 {
  const s = alignment.sample(distM);
  const pt = alignment.toWorldPoint(distM, latX, upY, false);
  dummy.position.set(pt.x, pt.y, pt.z);
  dummy.rotation.set(s.pitch, s.yaw, 0);
  dummy.scale.set(1, 1, 1);
  dummy.updateMatrix();
  return dummy.matrix;
}

function populateBracketsAndConduits(
  group: THREE.Group, dists: readonly number[], alignment: TrackAlignment,
  stations: readonly IStationSpec[], assets: IInfraInstancedAssets, dummy: THREE.Object3D,
): void {
  const n = dists.length;
  const bracketInst = new THREE.InstancedMesh(assets.bracketGeo, assets.darkSteelMat, n * 2);
  const conduitInst = new THREE.InstancedMesh(assets.conduitGeo, assets.orangeCableMat, n * 4);
  dists.forEach((d, i) => {
    const leftWallX = getOppositeTrackX(d, stations) - 3.2;
    bracketInst.setMatrixAt(i * 2, setPose(dummy, alignment, d, leftWallX + 0.14, 2.35));
    bracketInst.setMatrixAt(i * 2 + 1, setPose(dummy, alignment, d, RIGHT_WALL_X - 0.14, 2.35));
    conduitInst.setMatrixAt(i * 4, setPose(dummy, alignment, d, leftWallX + 0.16, 2.15));
    conduitInst.setMatrixAt(i * 4 + 1, setPose(dummy, alignment, d, leftWallX + 0.16, 2.55));
    conduitInst.setMatrixAt(i * 4 + 2, setPose(dummy, alignment, d, RIGHT_WALL_X - 0.16, 2.15));
    conduitInst.setMatrixAt(i * 4 + 3, setPose(dummy, alignment, d, RIGHT_WALL_X - 0.16, 2.55));
  });
  [bracketInst, conduitInst].forEach((m) => { m.instanceMatrix.needsUpdate = true; m.frustumCulled = false; group.add(m); });
}

function populateTechnicalRecesses(
  group: THREE.Group, dists: readonly number[], alignment: TrackAlignment,
  stations: readonly IStationSpec[], assets: IInfraInstancedAssets, dummy: THREE.Object3D,
): void {
  const n = dists.length;
  const frameInst = new THREE.InstancedMesh(assets.recessFrameGeo, assets.darkSteelMat, n * 2);
  const cabInst = new THREE.InstancedMesh(assets.cabinetGeo, assets.cabinetMat, n * 2);
  const lampInst = new THREE.InstancedMesh(assets.recessLampGeo, assets.recessLampMat, n * 2);
  dists.forEach((d, i) => {
    const leftWallX = getOppositeTrackX(d, stations) - 3.2;
    frameInst.setMatrixAt(i * 2, setPose(dummy, alignment, d, leftWallX + 0.12, 1.48));
    frameInst.setMatrixAt(i * 2 + 1, setPose(dummy, alignment, d, RIGHT_WALL_X - 0.12, 1.48));
    cabInst.setMatrixAt(i * 2, setPose(dummy, alignment, d, leftWallX + 0.2, 1.32));
    cabInst.setMatrixAt(i * 2 + 1, setPose(dummy, alignment, d, RIGHT_WALL_X - 0.2, 1.32));
    lampInst.setMatrixAt(i * 2, setPose(dummy, alignment, d, leftWallX + 0.22, 2.42));
    lampInst.setMatrixAt(i * 2 + 1, setPose(dummy, alignment, d, RIGHT_WALL_X - 0.22, 2.42));
  });
  [frameInst, cabInst, lampInst].forEach((m) => { m.instanceMatrix.needsUpdate = true; m.frustumCulled = false; group.add(m); });
}

function populateCeilingFans(
  group: THREE.Group, dists: readonly number[], alignment: TrackAlignment,
  stations: readonly IStationSpec[], assets: IInfraInstancedAssets, dummy: THREE.Object3D,
): IFanChunkAnimator {
  const n = dists.length;
  const bodyInst = new THREE.InstancedMesh(assets.fanBodyGeo, assets.fanBodyMat, n * 2);
  const hubInst = new THREE.InstancedMesh(assets.fanHubGeo, assets.darkSteelMat, n * 2);
  const bladeInst = new THREE.InstancedMesh(assets.fanBladeGeo, assets.darkSteelMat, n * 4);
  const fans: IFanPoseSpec[] = [];
  dists.forEach((d, i) => {
    const oppX = getOppositeTrackX(d, stations);
    const s = alignment.sample(d);
    const leftPt = alignment.toWorldPoint(d, -0.45, 4.64, false);
    const rightPt = alignment.toWorldPoint(d, oppX + 0.45, 4.64, false);
    bodyInst.setMatrixAt(i * 2, setPose(dummy, alignment, d, -0.45, 4.64));
    bodyInst.setMatrixAt(i * 2 + 1, setPose(dummy, alignment, d, oppX + 0.45, 4.64));
    hubInst.setMatrixAt(i * 2, setPose(dummy, alignment, d, -0.45, 4.64));
    hubInst.setMatrixAt(i * 2 + 1, setPose(dummy, alignment, d, oppX + 0.45, 4.64));
    fans.push({ x: leftPt.x, y: leftPt.y, z: leftPt.z, pitch: s.pitch, yaw: s.yaw, phaseOffset: i * 0.7 });
    fans.push({ x: rightPt.x, y: rightPt.y, z: rightPt.z, pitch: s.pitch, yaw: s.yaw, phaseOffset: i * 0.7 + 0.35 });
    for (let f = 0; f < 2; f += 1) {
      const fan = fans[i * 2 + f];
      dummy.position.set(fan.x, fan.y, fan.z);
      dummy.rotation.set(fan.pitch, fan.yaw, fan.phaseOffset);
      dummy.updateMatrix();
      bladeInst.setMatrixAt((i * 2 + f) * 2, dummy.matrix);
      dummy.rotation.set(fan.pitch, fan.yaw, fan.phaseOffset + Math.PI / 2);
      dummy.updateMatrix();
      bladeInst.setMatrixAt((i * 2 + f) * 2 + 1, dummy.matrix);
    }
  });
  [bodyInst, hubInst, bladeInst].forEach((m) => { m.instanceMatrix.needsUpdate = true; m.frustumCulled = false; group.add(m); });
  return { chunkGroup: group, bladeInst, fans };
}

function createEmergencyExitTexture(distM: number, stations: readonly IStationSpec[], maxAnisotropy: number): THREE.CanvasTexture {
  let bestDist = 999; let arrow = '→';
  for (const st of stations) {
    const delta = st.distanceM - distM;
    if (Math.abs(delta) < bestDist) { bestDist = Math.max(10, Math.round(Math.abs(delta) / 5) * 5); arrow = delta >= 0 ? '→' : '←'; }
  }
  const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.scale(2, 2);
    ctx.fillStyle = '#059669'; ctx.fillRect(0, 0, 256, 96);
    ctx.strokeStyle = '#ecfdf5'; ctx.lineWidth = 6; ctx.strokeRect(5, 5, 246, 86);
    ctx.fillStyle = '#ffffff'; ctx.font = 'bold 22px "Chakra Petch", sans-serif'; ctx.fillText('WYJŚCIE / EXIT', 18, 34);
    ctx.font = 'bold 34px "JetBrains Mono", monospace'; ctx.fillText(`${arrow} ${bestDist} m`, 18, 74);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  return tex;
}

function placeEmergencyExitSignPair(
  root: THREE.Group, alignment: TrackAlignment, stations: readonly IStationSpec[], distM: number,
  boxGeo: THREE.BufferGeometry, faceGeo: THREE.PlaneGeometry, frameMat: THREE.MeshStandardMaterial,
  maxAnisotropy: number, disposables: Array<{ dispose(): void }>, registerCullable: CullableRegistrar,
): void {
  const tex = createEmergencyExitTexture(distM, stations, maxAnisotropy);
  const faceMat = new THREE.MeshStandardMaterial({
    map: tex, emissiveMap: tex, emissive: 0x34d399, emissiveIntensity: 0.48, roughness: 0.25,
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
  });
  disposables.push(tex, faceMat);
  const s = alignment.sample(distM);
  const pt = alignment.toWorldPoint(distM, RIGHT_WALL_X - 0.14, 1.92, false);
  const holder = new THREE.Group();
  holder.position.set(pt.x, pt.y, pt.z); holder.rotation.set(0, s.yaw, 0);
  const face = new THREE.Mesh(faceGeo, faceMat);
  face.position.set(-0.062, 0, 0); face.rotation.y = -Math.PI / 2;
  holder.add(new THREE.Mesh(boxGeo, frameMat), face);
  root.add(holder);
  registerCullable(distM, distM, holder);
}
