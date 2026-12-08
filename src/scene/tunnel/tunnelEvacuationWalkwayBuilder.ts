import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { TrackAlignment } from '../../domain/trackAlignment';
import type { IStationSpec } from '../../domain/types';

export type RegisterCullableFn = (startM: number, endM: number, object: THREE.Object3D) => void;

const TUNNEL_CHUNK_LENGTH_M = 400;

const WALKWAY_INNER_X = 1.84;
const WALKWAY_OUTER_X = 3.08;
const WALKWAY_DECK_Y = 0.78;
const WALKWAY_BASE_Y = 0.02;
const HANDRAIL_X = 2.96;
const HANDRAIL_Y = 1.78;
const PLAQUE_X = 3.02;
const PLAQUE_Y = 2.02;

function isInsideStationSpan(posM: number, stations: readonly IStationSpec[]): boolean {
  for (let i = 0; i < stations.length; i += 1) {
    if (Math.abs(posM - stations[i].distanceM) <= 66) return true;
  }
  return false;
}

function buildWalkwayDeckRibbonGeometry(
  alignment: TrackAlignment,
  startM: number,
  endM: number,
  stations: readonly IStationSpec[],
): THREE.BufferGeometry | null {
  const stepM = 6;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // Cross-section profile (5 vertices): inner base -> inner bevel -> inner deck -> outer deck -> outer base
  const profile: ReadonlyArray<readonly [number, number]> = [
    [WALKWAY_INNER_X - 0.04, WALKWAY_BASE_Y],
    [WALKWAY_INNER_X, WALKWAY_DECK_Y - 0.08],
    [WALKWAY_INNER_X + 0.07, WALKWAY_DECK_Y],
    [WALKWAY_OUTER_X, WALKWAY_DECK_Y],
    [WALKWAY_OUTER_X, WALKWAY_BASE_Y],
  ];
  const pLen = profile.length;
  let prevRingIdx = -1;

  for (let s = startM; s <= endM + 0.01; s += stepM) {
    const posM = Math.min(s, endM);
    const sample = alignment.sample(posM);
    const underground = sample.outdoorBlend < 0.45 && !isInsideStationSpan(posM, stations);
    if (!underground) {
      prevRingIdx = -1;
      continue;
    }
    const ringIdx = positions.length / 3 / pLen;
    for (let j = 0; j < pLen; j += 1) {
      const [lx, ly] = profile[j];
      const pt = alignment.toWorldPoint(posM, lx, ly, false);
      positions.push(pt.x, pt.y, pt.z);
      uvs.push(j / (pLen - 1), (posM - startM) * 0.25);
    }
    if (prevRingIdx >= 0) {
      const baseA = prevRingIdx * pLen;
      const baseB = ringIdx * pLen;
      for (let j = 0; j < pLen - 1; j += 1) {
        indices.push(baseA + j, baseB + j, baseB + j + 1);
        indices.push(baseA + j, baseB + j + 1, baseA + j + 1);
      }
    }
    prevRingIdx = ringIdx;
  }

  if (indices.length === 0) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function buildHandrailSegmentsForChunk(
  alignment: TrackAlignment,
  startM: number,
  endM: number,
  stations: readonly IStationSpec[],
  railMat: THREE.Material,
  chunkGroup: THREE.Group,
  disposables: Array<{ dispose(): void }>,
): void {
  let runPoints: THREE.Vector3[] = [];
  const flushRun = (): void => {
    if (runPoints.length < 2) {
      runPoints = [];
      return;
    }
    const curve = new THREE.CatmullRomCurve3(runPoints);
    const segs = Math.max(8, Math.min(96, runPoints.length * 2));
    const tubeGeo = new THREE.TubeGeometry(curve, segs, 0.028, 6, false);
    disposables.push(tubeGeo);
    const mesh = new THREE.Mesh(tubeGeo, railMat);
    mesh.frustumCulled = false;
    chunkGroup.add(mesh);
    runPoints = [];
  };

  for (let s = startM; s <= endM + 0.01; s += 8) {
    const posM = Math.min(s, endM);
    const sample = alignment.sample(posM);
    if (sample.outdoorBlend < 0.45 && !isInsideStationSpan(posM, stations)) {
      const pt = alignment.toWorldPoint(posM, HANDRAIL_X, HANDRAIL_Y, false);
      runPoints.push(new THREE.Vector3(pt.x, pt.y, pt.z));
    } else {
      flushRun();
    }
  }
  flushRun();
}

function createEvacuationPlaqueTexture(
  prevName: string,
  prevDistM: number,
  nextName: string,
  nextDistM: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#064e3b';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#ecfdf5';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 500, 116);
    ctx.fillStyle = '#10b981';
    ctx.fillRect(14, 14, 484, 34);
    ctx.fillStyle = '#022c22';
    ctx.font = 'bold 20px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('WYJŚCIE EWAKUACYJNE · EVACUATION WALKWAY', 256, 38);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 25px Inter, Arial, sans-serif';
    const leftText = `← ${prevName.slice(0, 14).toUpperCase()} ${Math.round(prevDistM)}m`;
    const rightText = `${nextName.slice(0, 14).toUpperCase()} ${Math.round(nextDistM)}m →`;
    ctx.textAlign = 'left';
    ctx.fillText(leftText, 22, 92);
    ctx.textAlign = 'right';
    ctx.fillText(rightText, 490, 92);
    ctx.fillStyle = '#34d399';
    ctx.fillRect(254, 56, 4, 56);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(4, maxAnisotropy);
  return tex;
}

function resolveSurroundingStations(
  posM: number,
  stations: readonly IStationSpec[],
): { readonly prevName: string; readonly prevDistM: number; readonly nextName: string; readonly nextDistM: number } {
  let prev = stations[0];
  let next = stations[stations.length - 1] ?? stations[0];
  for (let i = 0; i < stations.length; i += 1) {
    if (stations[i].distanceM <= posM) prev = stations[i];
    if (stations[i].distanceM > posM) {
      next = stations[i];
      break;
    }
  }
  return {
    prevName: prev?.name ?? 'STP',
    prevDistM: Math.max(10, Math.abs(posM - (prev?.distanceM ?? 0))),
    nextName: next?.name ?? 'KONIEC',
    nextDistM: Math.max(10, Math.abs((next?.distanceM ?? posM + 100) - posM)),
  };
}

export function addTunnelEvacuationWalkways(
  root: THREE.Group,
  alignment: TrackAlignment,
  routeLengthM: number,
  stations: readonly IStationSpec[],
  maxAnisotropy: number,
  disposables: Array<{ dispose(): void }>,
  registerCullable: RegisterCullableFn,
): void {
  const walkwayMat = new THREE.MeshStandardMaterial({
    color: 0x6b7280,
    roughness: 0.9,
    metalness: 0.06,
  });
  const railMat = new THREE.MeshStandardMaterial({
    color: 0xd1d5db,
    roughness: 0.34,
    metalness: 0.84,
  });
  const lampMat = new THREE.MeshStandardMaterial({
    color: 0xa7f3d0,
    emissive: 0x10b981,
    emissiveIntensity: 0.95,
    roughness: 0.2,
  });
  const plaqueFrameMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.45,
    metalness: 0.65,
  });

  const stanchionGeo = new THREE.CylinderGeometry(0.022, 0.024, 1.04, 8);
  const lampGeo = new THREE.CapsuleGeometry(0.032, 0.16, 4, 8);
  lampGeo.rotateX(Math.PI / 2);
  const plaqueFrameGeo = new RoundedBoxGeometry(0.05, 0.34, 1.18, 2, 0.015);
  const plaqueFaceGeo = new THREE.PlaneGeometry(1.1, 0.28);

  disposables.push(walkwayMat, railMat, lampMat, plaqueFrameMat, stanchionGeo, lampGeo, plaqueFrameGeo, plaqueFaceGeo);

  const dummy = new THREE.Object3D();
  const minS = alignment.hasSurfaceStart ? 60 : -40;

  for (let startM = minS; startM < routeLengthM; startM += TUNNEL_CHUNK_LENGTH_M) {
    const endM = Math.min(routeLengthM, startM + TUNNEL_CHUNK_LENGTH_M);
    const chunkGroup = new THREE.Group();
    chunkGroup.name = `TunnelEvacWalkway_${Math.round(startM)}`;

    const deckGeo = buildWalkwayDeckRibbonGeometry(alignment, startM, endM, stations);
    if (!deckGeo) continue;
    disposables.push(deckGeo);
    const deckMesh = new THREE.Mesh(deckGeo, walkwayMat);
    deckMesh.frustumCulled = false;
    chunkGroup.add(deckMesh);

    buildHandrailSegmentsForChunk(alignment, startM, endM, stations, railMat, chunkGroup, disposables);

    // Collect stanchion & floor guide lamp positions
    const stanchionPos: Array<{ x: number; y: number; z: number; yaw: number }> = [];
    const lampPos: Array<{ x: number; y: number; z: number; yaw: number }> = [];

    for (let s = startM + 2; s < endM; s += 6) {
      const sample = alignment.sample(s);
      if (sample.outdoorBlend >= 0.45 || isInsideStationSpan(s, stations)) continue;
      const stPt = alignment.toWorldPoint(s, HANDRAIL_X, WALKWAY_DECK_Y + 0.5, false);
      stanchionPos.push({ x: stPt.x, y: stPt.y, z: stPt.z, yaw: sample.yaw });
      if (Math.round(s) % 12 < 6) {
        const lpPt = alignment.toWorldPoint(s, WALKWAY_INNER_X + 0.11, WALKWAY_DECK_Y + 0.04, false);
        lampPos.push({ x: lpPt.x, y: lpPt.y, z: lpPt.z, yaw: sample.yaw });
      }
    }

    if (stanchionPos.length > 0) {
      const inst = new THREE.InstancedMesh(stanchionGeo, railMat, stanchionPos.length);
      inst.frustumCulled = false;
      for (let i = 0; i < stanchionPos.length; i += 1) {
        const p = stanchionPos[i];
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, p.yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        inst.setMatrixAt(i, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
      chunkGroup.add(inst);
    }

    if (lampPos.length > 0) {
      const lampInst = new THREE.InstancedMesh(lampGeo, lampMat, lampPos.length);
      lampInst.frustumCulled = false;
      for (let i = 0; i < lampPos.length; i += 1) {
        const p = lampPos[i];
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, p.yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        lampInst.setMatrixAt(i, dummy.matrix);
      }
      lampInst.instanceMatrix.needsUpdate = true;
      chunkGroup.add(lampInst);
    }

    // Illuminated evacuation distance plaques every 100 m
    const firstPlaqueM = Math.ceil(Math.max(100, startM) / 100) * 100;
    for (let s = firstPlaqueM; s < endM; s += 100) {
      const sample = alignment.sample(s);
      if (sample.outdoorBlend >= 0.45 || isInsideStationSpan(s, stations)) continue;
      const info = resolveSurroundingStations(s, stations);
      const tex = createEvacuationPlaqueTexture(info.prevName, info.prevDistM, info.nextName, info.nextDistM, maxAnisotropy);
      const faceMat = new THREE.MeshStandardMaterial({
        map: tex,
        emissive: 0x34d399,
        emissiveMap: tex,
        emissiveIntensity: 0.52,
        roughness: 0.35,
      });
      disposables.push(tex, faceMat);
      const plaqueHolder = new THREE.Group();
      const pPt = alignment.toWorldPoint(s, PLAQUE_X, PLAQUE_Y, false);
      plaqueHolder.position.set(pPt.x, pPt.y, pPt.z);
      plaqueHolder.rotation.y = sample.yaw;
      const frameMesh = new THREE.Mesh(plaqueFrameGeo, plaqueFrameMat);
      const faceMesh = new THREE.Mesh(plaqueFaceGeo, faceMat);
      faceMesh.position.set(-0.028, 0, 0);
      faceMesh.rotation.y = -Math.PI / 2;
      plaqueHolder.add(frameMesh, faceMesh);
      chunkGroup.add(plaqueHolder);
    }

    root.add(chunkGroup);
    registerCullable(startM, endM, chunkGroup);
  }
}
