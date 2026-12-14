import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { TURNOUT_BLADE_GEOMETRY } from '../../domain/metro3dGeometryMath';
import type { TrackAlignment } from '../../domain/trackAlignment';
import { getOppositeTrackX } from '../../domain/trackGeometry';
import { resolveTurnoutChambers, type ITurnoutChamberSpec } from '../../domain/turnoutChamberCatalog';
import type { IStationSpec } from '../../domain/types';
import type { IPbrTextureSet } from '../proceduralTextures';
import {
  appendAnimatedSwitchMechanism,
  createAnimatedTurnoutRig,
  type IAnimatedTurnoutEntry,
  type IAnimatedTurnoutRig,
} from './turnoutBladesHelper';
import {
  appendJunctionTurnoutHardware,
  createJunctionHardwareAssets,
} from './turnoutJunctionExtrasBuilder';
import type { CullableRegistrar } from './tunnelTrackBedBuilder';

interface ITurnoutSharedAssets {
  readonly concreteMat: THREE.MeshStandardMaterial;
  readonly steelMat: THREE.MeshStandardMaterial;
  readonly railMat: THREE.MeshStandardMaterial;
  readonly lampMat: THREE.MeshStandardMaterial;
  readonly pointBoxMat: THREE.MeshStandardMaterial;
  readonly bayLen: number;
  readonly wallGeo: THREE.BoxGeometry;
  readonly ceilingGeo: THREE.BoxGeometry;
  readonly floorGeo: THREE.BoxGeometry;
  readonly trussGeo: THREE.BoxGeometry;
  readonly lampGeo: THREE.BoxGeometry;
  readonly pierGeo: THREE.BoxGeometry;
  readonly switchBoxGeo: THREE.BoxGeometry;
}

function createTurnoutAssets(
  tubingPbr: IPbrTextureSet,
  disposables: Array<{ dispose(): void }>,
): ITurnoutSharedAssets {
  const bayLen = 8;
  const concreteMat = new THREE.MeshStandardMaterial({
    map: tubingPbr.map, bumpMap: tubingPbr.bumpMap, bumpScale: 0.035,
    roughnessMap: tubingPbr.roughnessMap, color: 0xb8c2d0, roughness: 0.85, metalness: 0.14, side: THREE.DoubleSide,
  });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.36, metalness: 0.72 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.25, metalness: 0.88 });
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xe0f2fe, emissiveIntensity: 0.58, roughness: 0.16 });
  const pointBoxMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.45, metalness: 0.55 });
  const wallGeo = new THREE.BoxGeometry(0.48, 6.6, bayLen + 0.45);
  const ceilingGeo = new THREE.BoxGeometry(13.2, 0.45, bayLen + 0.45);
  const floorGeo = new THREE.BoxGeometry(13.2, 0.36, bayLen + 0.45);
  const trussGeo = new THREE.BoxGeometry(12.2, 0.34, 0.36);
  const lampGeo = new RoundedBoxGeometry(0.24, 0.12, 2.8, 2, 0.02);
  const pierGeo = new RoundedBoxGeometry(0.55, 5.95, 0.78, 2, 0.06);
  const switchBoxGeo = new RoundedBoxGeometry(0.55, 0.28, 0.95, 2, 0.03);
  disposables.push(concreteMat, steelMat, railMat, lampMat, pointBoxMat, wallGeo, ceilingGeo, floorGeo, trussGeo, lampGeo, pierGeo, switchBoxGeo);
  return { concreteMat, steelMat, railMat, lampMat, pointBoxMat, bayLen, wallGeo, ceilingGeo, floorGeo, trussGeo, lampGeo, pierGeo, switchBoxGeo };
}

function createLanternTexture(label: string, maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#f5c71a';
    ctx.lineWidth = 6;
    ctx.strokeRect(4, 4, 248, 120);
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(40, 64, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 34px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 72, 66);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

function placeLocalMesh(
  parent: THREE.Group, geo: THREE.BufferGeometry, mat: THREE.Material,
  alignment: TrackAlignment, d: number, latX: number, y: number, scaleX = 1,
): void {
  const s = alignment.sample(d);
  const pt = alignment.toWorldPoint(d, latX, y, false);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(pt.x, pt.y, pt.z);
  mesh.rotation.order = 'YXZ';
  mesh.rotation.set(s.pitch, s.yaw, 0);
  if (scaleX !== 1) mesh.scale.set(scaleX, 1, 1);
  parent.add(mesh);
}

function appendChamberBays(
  group: THREE.Group, chamber: ITurnoutChamberSpec, alignment: TrackAlignment,
  stations: readonly IStationSpec[], assets: ITurnoutSharedAssets,
): void {
  for (let d = chamber.startM + 4; d <= chamber.endM - 2; d += assets.bayLen) {
    const oppX = getOppositeTrackX(d, stations);
    const leftWallX = oppX - 4.15;
    const rightWallX = 4.15;
    const centerX = (leftWallX + rightWallX) * 0.5;
    const spanScale = (rightWallX - leftWallX) / 12.2;
    placeLocalMesh(group, assets.wallGeo, assets.concreteMat, alignment, d, leftWallX, 2.95);
    placeLocalMesh(group, assets.wallGeo, assets.concreteMat, alignment, d, rightWallX, 2.95);
    placeLocalMesh(group, assets.ceilingGeo, assets.concreteMat, alignment, d, centerX, 6.1, spanScale);
    placeLocalMesh(group, assets.floorGeo, assets.concreteMat, alignment, d, centerX, -0.22, spanScale);
    placeLocalMesh(group, assets.trussGeo, assets.steelMat, alignment, d, centerX, 5.75, spanScale);
    placeLocalMesh(group, assets.lampGeo, assets.lampMat, alignment, d, 0, 5.58);
    placeLocalMesh(group, assets.lampGeo, assets.lampMat, alignment, d, oppX, 5.58);
  }
  placeLocalMesh(group, assets.pierGeo, assets.concreteMat, alignment, chamber.startM + 2, getOppositeTrackX(chamber.startM + 2, stations) * 0.5, 2.98);
  placeLocalMesh(group, assets.pierGeo, assets.concreteMat, alignment, chamber.endM - 2, getOppositeTrackX(chamber.endM - 2, stations) * 0.5, 2.98);
}

function appendCrossoverSwitchRails(
  group: THREE.Group, chamber: ITurnoutChamberSpec, alignment: TrackAlignment,
  stations: readonly IStationSpec[], assets: ITurnoutSharedAssets, disposables: Array<{ dispose(): void }>,
): void {
  const oppX = getOppositeTrackX(chamber.frogM, stations);
  const startLat = 0;
  const endLat = chamber.kind === 'siding_throat' ? 4.2 : oppX;
  const spanM = Math.min(34, chamber.endM - chamber.startM - 8);
  const d0 = chamber.frogM - spanM * 0.5;
  const d1 = chamber.frogM + spanM * 0.5;
  [-0.72, 0.72].forEach((railOffset) => {
    const pA = alignment.toWorldPoint(d0, startLat + railOffset, TURNOUT_BLADE_GEOMETRY.crossoverRailCenterY, false);
    const pB = alignment.toWorldPoint(d1, endLat + railOffset, TURNOUT_BLADE_GEOMETRY.crossoverRailCenterY, false);
    const len = Math.hypot(pB.x - pA.x, pB.y - pA.y, pB.z - pA.z);
    const railGeo = new THREE.BoxGeometry(0.11, 0.14, len);
    const rail = new THREE.Mesh(railGeo, assets.railMat);
    rail.position.set((pA.x + pB.x) * 0.5, (pA.y + pB.y) * 0.5, (pA.z + pB.z) * 0.5);
    rail.lookAt(pB.x, pB.y, pB.z);
    group.add(rail);
    disposables.push(railGeo);
  });
  placeLocalMesh(group, assets.switchBoxGeo, assets.pointBoxMat, alignment, d0 + 3, chamber.branchSide === 'left' ? -1.78 : 1.45, 0.18);
}

function appendSwitchLantern(
  group: THREE.Group, chamber: ITurnoutChamberSpec, alignment: TrackAlignment,
  maxAnisotropy: number, disposables: Array<{ dispose(): void }>,
): void {
  const tex = createLanternTexture(chamber.lanternLabel, maxAnisotropy);
  const mat = new THREE.MeshBasicMaterial({ map: tex });
  const geo = new THREE.PlaneGeometry(1.15, 0.58);
  const s = alignment.sample(chamber.frogM);
  const latX = chamber.branchSide === 'left' ? -2.2 : 2.2;
  const pt = alignment.toWorldPoint(chamber.frogM, latX, 1.45, false);
  const sign = new THREE.Mesh(geo, mat);
  sign.position.set(pt.x, pt.y, pt.z);
  sign.rotation.order = 'YXZ';
  sign.rotation.set(s.pitch, s.yaw, 0);
  group.add(sign);
  disposables.push(tex, mat, geo);
}

export function addTurnoutChambers(
  root: THREE.Group,
  alignment: TrackAlignment,
  stations: readonly IStationSpec[],
  tubingPbr: IPbrTextureSet,
  maxAnisotropy: number,
  disposables: Array<{ dispose(): void }>,
  registerCullable: CullableRegistrar,
): IAnimatedTurnoutRig {
  const chambers = resolveTurnoutChambers(
    alignment.lineId,
    stations,
    alignment.tunnelPortalDistanceM !== null,
    alignment.tunnelPortalDistanceM,
  );
  const animatedEntries: IAnimatedTurnoutEntry[] = [];
  if (chambers.length === 0) return createAnimatedTurnoutRig(animatedEntries);
  const assets = createTurnoutAssets(tubingPbr, disposables);
  const junctionHardware = createJunctionHardwareAssets(disposables);
  chambers.forEach((chamber) => {
    const chamberGroup = new THREE.Group();
    chamberGroup.name = `TurnoutChamber_${chamber.id}`;
    appendChamberBays(chamberGroup, chamber, alignment, stations, assets);
    appendCrossoverSwitchRails(chamberGroup, chamber, alignment, stations, assets, disposables);
    appendJunctionTurnoutHardware(chamberGroup, chamber, alignment, stations, junctionHardware);
    appendSwitchLantern(chamberGroup, chamber, alignment, maxAnisotropy, disposables);
    animatedEntries.push(
      appendAnimatedSwitchMechanism(chamberGroup, chamber, alignment, assets.railMat, assets.steelMat, maxAnisotropy, disposables),
    );
    root.add(chamberGroup);
    registerCullable(chamber.startM - 28, chamber.endM + 28, chamberGroup);
  });
  return createAnimatedTurnoutRig(animatedEntries);
}
