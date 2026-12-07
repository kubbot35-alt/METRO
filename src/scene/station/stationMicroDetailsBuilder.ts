import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { PlatformLayout } from '../../domain/types';
import { ISLAND_PLATFORM_CENTER_X } from '../stationHallBuilder';
import {
  createAedSignTexture,
  createMetroRouteMapTexture,
  createSosSignTexture,
  createZtmTicketScreenTexture,
} from '../textures/stationMicroTextures';

export interface IStationMicroDetailMaterials {
  readonly sosYellow: THREE.MeshStandardMaterial;
  readonly sosSign: THREE.MeshStandardMaterial;
  readonly sosButtonRed: THREE.MeshStandardMaterial;
  readonly darkFrame: THREE.MeshStandardMaterial;
  readonly aedGreen: THREE.MeshStandardMaterial;
  readonly aedSign: THREE.MeshStandardMaterial;
  readonly routeMapFace: THREE.MeshStandardMaterial;
  readonly gateSteel: THREE.MeshStandardMaterial;
  readonly gateGreenLed: THREE.MeshStandardMaterial;
  readonly gatePaddleRed: THREE.MeshStandardMaterial;
  readonly ztmBlue: THREE.MeshStandardMaterial;
  readonly ztmScreen: THREE.MeshStandardMaterial;
  readonly mezzFloor: THREE.MeshStandardMaterial;
  readonly mezzGlass: THREE.MeshStandardMaterial;
}

const DUMMY = new THREE.Object3D();

export function createStationMicroDetailMaterials(
  maxAnisotropy: number,
  disposables: Array<{ dispose(): void }>,
): IStationMicroDetailMaterials {
  const mapTex = createMetroRouteMapTexture(maxAnisotropy);
  const aedTex = createAedSignTexture(maxAnisotropy);
  const sosTex = createSosSignTexture(maxAnisotropy);
  const ztmTex = createZtmTicketScreenTexture(maxAnisotropy);
  const mats: IStationMicroDetailMaterials = {
    sosYellow: new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.36, metalness: 0.25 }),
    sosSign: new THREE.MeshStandardMaterial({ map: sosTex, color: 0xffffff, emissiveMap: sosTex, emissive: 0xffffff, emissiveIntensity: 0.48, roughness: 0.38 }),
    sosButtonRed: new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.6, roughness: 0.3 }),
    darkFrame: new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.44, metalness: 0.65 }),
    aedGreen: new THREE.MeshStandardMaterial({ color: 0x059669, roughness: 0.34, metalness: 0.22 }),
    aedSign: new THREE.MeshStandardMaterial({ map: aedTex, color: 0xffffff, emissiveMap: aedTex, emissive: 0x34d399, emissiveIntensity: 0.48, roughness: 0.32 }),
    routeMapFace: new THREE.MeshStandardMaterial({ map: mapTex, color: 0xffffff, emissiveMap: mapTex, emissive: 0xffffff, emissiveIntensity: 0.48, roughness: 0.28 }),
    gateSteel: new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.82 }),
    gateGreenLed: new THREE.MeshStandardMaterial({ color: 0x22c55e, emissive: 0x22c55e, emissiveIntensity: 0.6, roughness: 0.25 }),
    gatePaddleRed: new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.22, transparent: true, opacity: 0.86 }),
    ztmBlue: new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.38, metalness: 0.3 }),
    ztmScreen: new THREE.MeshStandardMaterial({ map: ztmTex, color: 0xffffff, emissiveMap: ztmTex, emissive: 0xffffff, emissiveIntensity: 0.5, roughness: 0.24 }),
    mezzFloor: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.68, metalness: 0.14 }),
    mezzGlass: new THREE.MeshStandardMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.26, roughness: 0.12, metalness: 0.1 }),
  };
  disposables.push(mapTex, aedTex, sosTex, ztmTex, ...Object.values(mats));
  return mats;
}

export function addStationMicroDetails(
  group: THREE.Group,
  layout: PlatformLayout,
  centerZ: number,
  mats: IStationMicroDetailMaterials,
  disposables: Array<{ dispose(): void }>,
): void {
  const xAnchors = layout === 'island' ? [ISLAND_PLATFORM_CENTER_X] : [5.25, -9.65];
  addSosAndAedStations(group, xAnchors, centerZ, mats, disposables);
  addBacklitRouteMapTotems(group, xAnchors, centerZ, mats, disposables);
  addMezzanineWithGatesAndZtm(group, layout, centerZ, mats, disposables);
}

function addSosAndAedStations(
  group: THREE.Group, xAnchors: readonly number[], centerZ: number,
  mats: IStationMicroDetailMaterials, disposables: Array<{ dispose(): void }>,
): void {
  const zOffsets = [-21, 21];
  const total = xAnchors.length * zOffsets.length;
  const colGeo = new RoundedBoxGeometry(0.42, 2.25, 0.34, 3, 0.055);
  const sosFaceGeo = new THREE.PlaneGeometry(0.36, 0.2);
  const btnGeo = new THREE.CylinderGeometry(0.045, 0.045, 0.04, 18);
  btnGeo.rotateX(Math.PI / 2);
  const aedBoxGeo = new RoundedBoxGeometry(0.42, 0.48, 0.18, 2, 0.028);
  const aedFaceGeo = new THREE.PlaneGeometry(0.36, 0.42);
  const cols = new THREE.InstancedMesh(colGeo, mats.sosYellow, total);
  const sosFaces = new THREE.InstancedMesh(sosFaceGeo, mats.sosSign, total * 2);
  const btns = new THREE.InstancedMesh(btnGeo, mats.sosButtonRed, total);
  const aeds = new THREE.InstancedMesh(aedBoxGeo, mats.aedGreen, total);
  const aedFaces = new THREE.InstancedMesh(aedFaceGeo, mats.aedSign, total);
  let i = 0;
  xAnchors.forEach((x) => {
    zOffsets.forEach((dz) => {
      const z = centerZ + dz;
      DUMMY.position.set(x, 2.2, z); DUMMY.rotation.set(0, 0, 0); DUMMY.updateMatrix();
      cols.setMatrixAt(i, DUMMY.matrix);
      DUMMY.position.set(x, 3.04, z + 0.175); DUMMY.rotation.set(0, 0, 0); DUMMY.updateMatrix();
      sosFaces.setMatrixAt(i * 2, DUMMY.matrix);
      DUMMY.position.set(x, 3.04, z - 0.175); DUMMY.rotation.set(0, Math.PI, 0); DUMMY.updateMatrix();
      sosFaces.setMatrixAt(i * 2 + 1, DUMMY.matrix);
      DUMMY.position.set(x, 2.28, z + 0.18); DUMMY.rotation.set(0, 0, 0); DUMMY.updateMatrix();
      btns.setMatrixAt(i, DUMMY.matrix);
      DUMMY.position.set(x, 2.48, z - 0.24); DUMMY.rotation.set(0, Math.PI, 0); DUMMY.updateMatrix();
      aeds.setMatrixAt(i, DUMMY.matrix);
      DUMMY.position.set(x, 2.48, z - 0.34); DUMMY.rotation.set(0, Math.PI, 0); DUMMY.updateMatrix();
      aedFaces.setMatrixAt(i, DUMMY.matrix);
      i += 1;
    });
  });
  [cols, sosFaces, btns, aeds, aedFaces].forEach((m) => { m.instanceMatrix.needsUpdate = true; m.frustumCulled = false; m.computeBoundingSphere(); group.add(m); });
  disposables.push(colGeo, sosFaceGeo, btnGeo, aedBoxGeo, aedFaceGeo);
}

function addBacklitRouteMapTotems(
  group: THREE.Group, xAnchors: readonly number[], centerZ: number,
  mats: IStationMicroDetailMaterials, disposables: Array<{ dispose(): void }>,
): void {
  const zOffsets = [-11.5, 11.5];
  const total = xAnchors.length * zOffsets.length;
  const frameGeo = new RoundedBoxGeometry(2.1, 1.32, 0.16, 3, 0.035);
  const legGeo = new THREE.CylinderGeometry(0.062, 0.068, 2.15, 14);
  const faceGeo = new THREE.PlaneGeometry(1.94, 1.02);
  const frames = new THREE.InstancedMesh(frameGeo, mats.darkFrame, total);
  const legs = new THREE.InstancedMesh(legGeo, mats.darkFrame, total * 2);
  const faces = new THREE.InstancedMesh(faceGeo, mats.routeMapFace, total * 2);
  let i = 0;
  xAnchors.forEach((x) => {
    zOffsets.forEach((dz) => {
      const z = centerZ + dz;
      const rotY = Math.PI / 2;
      DUMMY.position.set(x, 2.68, z); DUMMY.rotation.set(0, rotY, 0); DUMMY.updateMatrix();
      frames.setMatrixAt(i, DUMMY.matrix);
      DUMMY.position.set(x, 2.15, z - 0.92); DUMMY.rotation.set(0, 0, 0); DUMMY.updateMatrix();
      legs.setMatrixAt(i * 2, DUMMY.matrix);
      DUMMY.position.set(x, 2.15, z + 0.92); DUMMY.rotation.set(0, 0, 0); DUMMY.updateMatrix();
      legs.setMatrixAt(i * 2 + 1, DUMMY.matrix);
      DUMMY.position.set(x + 0.09, 2.68, z); DUMMY.rotation.set(0, rotY, 0); DUMMY.updateMatrix();
      faces.setMatrixAt(i * 2, DUMMY.matrix);
      DUMMY.position.set(x - 0.09, 2.68, z); DUMMY.rotation.set(0, -rotY, 0); DUMMY.updateMatrix();
      faces.setMatrixAt(i * 2 + 1, DUMMY.matrix);
      i += 1;
    });
  });
  [frames, legs, faces].forEach((m) => { m.instanceMatrix.needsUpdate = true; m.frustumCulled = false; m.computeBoundingSphere(); group.add(m); });
  disposables.push(frameGeo, legGeo, faceGeo);
}

function addMezzanineWithGatesAndZtm(
  group: THREE.Group, layout: PlatformLayout, centerZ: number,
  mats: IStationMicroDetailMaterials, disposables: Array<{ dispose(): void }>,
): void {
  const deckW = layout === 'island' ? 11.4 : 15.6;
  const deckX = layout === 'island' ? ISLAND_PLATFORM_CENTER_X : -2.2;
  const endDirs: readonly (-1 | 1)[] = [-1, 1];
  const deckGeo = new RoundedBoxGeometry(deckW, 0.28, 7.6, 2, 0.045);
  const railGeo = new RoundedBoxGeometry(deckW - 0.4, 1.05, 0.08, 2, 0.02);
  const gateCount = 6 * endDirs.length;
  const gateGeo = new RoundedBoxGeometry(0.22, 1.02, 1.18, 2, 0.035);
  const ledGeo = new THREE.CylinderGeometry(0.055, 0.055, 0.05, 16).rotateX(Math.PI / 2);
  const padGeo = new RoundedBoxGeometry(0.42, 0.62, 0.04, 2, 0.016);
  const ztmBodyGeo = new RoundedBoxGeometry(0.86, 1.92, 0.62, 3, 0.045);
  const ztmTopGeo = new RoundedBoxGeometry(0.88, 0.34, 0.64, 2, 0.04);
  const ztmScrGeo = new THREE.PlaneGeometry(0.56, 0.56);
  const gates = new THREE.InstancedMesh(gateGeo, mats.gateSteel, gateCount);
  const leds = new THREE.InstancedMesh(ledGeo, mats.gateGreenLed, gateCount);
  const pads = new THREE.InstancedMesh(padGeo, mats.gatePaddleRed, gateCount);
  const ztmBodies = new THREE.InstancedMesh(ztmBodyGeo, mats.ztmBlue, 4);
  const ztmTops = new THREE.InstancedMesh(ztmTopGeo, mats.sosYellow, 4);
  const ztmScreens = new THREE.InstancedMesh(ztmScrGeo, mats.ztmScreen, 4);
  let gi = 0; let zi = 0;
  endDirs.forEach((dir) => {
    const mz = centerZ + dir * 65.5;
    const deck = new THREE.Mesh(deckGeo, mats.mezzFloor);
    deck.position.set(deckX, 5.26, mz);
    const rail = new THREE.Mesh(railGeo, mats.mezzGlass);
    rail.position.set(deckX, 5.92, mz - dir * 3.72);
    group.add(deck, rail);
    for (let g = 0; g < 6; g += 1) {
      const gx = deckX - 2.5 + g * 1.0;
      DUMMY.position.set(gx, 5.9, mz - dir * 1.1); DUMMY.rotation.set(0, 0, 0); DUMMY.updateMatrix();
      gates.setMatrixAt(gi, DUMMY.matrix);
      DUMMY.position.set(gx, 6.24, mz - dir * 1.72); DUMMY.updateMatrix();
      leds.setMatrixAt(gi, DUMMY.matrix);
      DUMMY.position.set(gx + 0.32, 5.88, mz - dir * 1.1); DUMMY.updateMatrix();
      pads.setMatrixAt(gi, DUMMY.matrix);
      gi += 1;
    }
    [-deckW * 0.36, deckW * 0.36].forEach((ox) => {
      const mx = deckX + ox;
      const facing = dir > 0 ? Math.PI : 0;
      DUMMY.position.set(mx, 6.36, mz + dir * 1.4); DUMMY.rotation.set(0, facing, 0); DUMMY.updateMatrix();
      ztmBodies.setMatrixAt(zi, DUMMY.matrix);
      DUMMY.position.set(mx, 7.18, mz + dir * 1.4); DUMMY.updateMatrix();
      ztmTops.setMatrixAt(zi, DUMMY.matrix);
      DUMMY.position.set(mx, 6.52, mz + dir * 1.4 - dir * 0.325); DUMMY.rotation.set(0, facing, 0); DUMMY.updateMatrix();
      ztmScreens.setMatrixAt(zi, DUMMY.matrix);
      zi += 1;
    });
  });
  [gates, leds, pads, ztmBodies, ztmTops, ztmScreens].forEach((m) => { m.instanceMatrix.needsUpdate = true; m.frustumCulled = false; m.computeBoundingSphere(); group.add(m); });
  disposables.push(deckGeo, railGeo, gateGeo, ledGeo, padGeo, ztmBodyGeo, ztmTopGeo, ztmScrGeo);
}
