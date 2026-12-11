import * as THREE from 'three';
import { computeSkylightDaylightState, type IStationSignatureSpec } from '../../domain/stationSignatureCatalog';
import type { IStationSpec, PlatformLayout, TimeOfDayId } from '../../domain/types';
import {
  ISLAND_HALL_LEFT_WALL_X,
  ISLAND_HALL_RIGHT_WALL_X,
  SIDE_HALL_LEFT_WALL_X,
  SIDE_HALL_RIGHT_WALL_X,
} from '../stationHallPortals';
import { createM2WallSupergraphicTexture } from '../textures/m2WallSupergraphicTexture';
import { createInterchangeLightboxTexture, createPerforatedAcousticPanelTexture } from '../textures/stationWave2Textures';

export interface IStationDynamicLightController {
  updateTimeOfDay(clockSec: number, nightServiceActive: boolean, timeOfDayId?: TimeOfDayId, dynamicTimeActive?: boolean): void;
  updateAnimation?(elapsedSec: number, nightServiceActive: boolean): void;
}

const SKYLIGHT_Z_OFFSETS = [-28, 0, 28] as const;

function resolveWallBounds(layout: PlatformLayout): { leftWallX: number; rightWallX: number; midX: number } {
  const leftWallX = layout === 'island' ? ISLAND_HALL_LEFT_WALL_X : SIDE_HALL_LEFT_WALL_X;
  const rightWallX = layout === 'island' ? ISLAND_HALL_RIGHT_WALL_X : SIDE_HALL_RIGHT_WALL_X;
  return { leftWallX, rightWallX, midX: (leftWallX + rightWallX) * 0.5 };
}

function addUpperMezzanineWalkways(
  group: THREE.Group, leftWallX: number, rightWallX: number, centerZ: number, _hallLength: number,
  spec: IStationSignatureSpec, disposables: Array<{ dispose(): void }>,
): void {
  const walkwayLen = 78;
  const deckGeo = new THREE.BoxGeometry(2.1, 0.24, walkwayLen);
  const railGeo = new THREE.BoxGeometry(0.08, 1.0, walkwayLen);
  const barGeo = new THREE.BoxGeometry(0.14, 0.08, walkwayLen);
  const deckMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.48, metalness: 0.16 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xbae6fd, emissive: spec.primaryHex, emissiveIntensity: 0.22, roughness: 0.16, transparent: true, opacity: 0.48 });
  const railMat = new THREE.MeshStandardMaterial({ color: spec.primaryHex, roughness: 0.34, metalness: 0.52 });
  disposables.push(deckGeo, railGeo, barGeo, deckMat, glassMat, railMat);
  [-1, 1].forEach((dir) => {
    const wallX = dir < 0 ? leftWallX : rightWallX;
    const edgeX = wallX - dir * 2.08;
    const deck = new THREE.Mesh(deckGeo, deckMat); deck.position.set(wallX - dir * 1.1, 4.58, centerZ);
    const glass = new THREE.Mesh(railGeo, glassMat); glass.position.set(edgeX, 5.18, centerZ);
    const bar = new THREE.Mesh(barGeo, railMat); bar.position.set(edgeX, 5.7, centerZ);
    group.add(deck, glass, bar);
  });
}

export function buildM1NorthSkylightArchitecture(
  group: THREE.Group, layout: PlatformLayout, centerZ: number, hallLength: number,
  spec: IStationSignatureSpec, disposables: Array<{ dispose(): void }>,
): IStationDynamicLightController {
  const { leftWallX, rightWallX, midX } = resolveWallBounds(layout);
  addUpperMezzanineWalkways(group, leftWallX, rightWallX, centerZ, hallLength, spec, disposables);
  const frameGeo = new THREE.BoxGeometry(6.8, 0.36, 15.5);
  const glassGeo = new THREE.PlaneGeometry(5.6, 13.8);
  const shaftGeo = new THREE.CylinderGeometry(2.4, 4.4, 6.2, 16, 1, true);
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.55 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0xbae6fd, emissiveIntensity: 0.55, roughness: 0.22, side: THREE.DoubleSide });
  const shaftMat = new THREE.MeshBasicMaterial({ color: 0xfef9c3, transparent: true, opacity: 0.09, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  disposables.push(frameGeo, glassGeo, shaftGeo, frameMat, glassMat, shaftMat);
  const shafts: THREE.Mesh[] = [];
  SKYLIGHT_Z_OFFSETS.forEach((zOff) => {
    const frame = new THREE.Mesh(frameGeo, frameMat); frame.position.set(midX, 7.42, centerZ + zOff);
    const glass = new THREE.Mesh(glassGeo, glassMat); glass.position.set(midX, 7.22, centerZ + zOff); glass.rotation.x = Math.PI / 2;
    const shaft = new THREE.Mesh(shaftGeo, shaftMat); shaft.position.set(midX, 4.18, centerZ + zOff); shaft.rotation.z = 0.08;
    group.add(frame, glass, shaft);
    shafts.push(shaft);
  });
  return createSkylightController(glassMat, shaftMat, shafts);
}

function createSkylightController(
  glassMat: THREE.MeshStandardMaterial, shaftMat: THREE.MeshBasicMaterial, shafts: readonly THREE.Mesh[],
): IStationDynamicLightController {
  return {
    updateTimeOfDay(clockSec: number, nightServiceActive: boolean, timeOfDayId?: TimeOfDayId, dynamicTimeActive = false): void {
      const state = computeSkylightDaylightState(clockSec, nightServiceActive, timeOfDayId, dynamicTimeActive);
      glassMat.color.setHex(state.glassTintHex);
      glassMat.emissive.setHex(state.glassEmissiveHex);
      glassMat.emissiveIntensity = Math.min(0.58, state.glassEmissiveIntensity * 0.42);
      shaftMat.opacity = Math.min(0.1, state.beamOpacity * 0.55);
      shafts.forEach((s) => { s.visible = state.isDaylight; });
    },
  };
}

export function buildM2EastModernArchitecture(
  group: THREE.Group, station: IStationSpec, layout: PlatformLayout, centerZ: number,
  hallLength: number, spec: IStationSignatureSpec, maxAnisotropy: number, disposables: Array<{ dispose(): void }>,
): void {
  const { leftWallX, rightWallX, midX } = resolveWallBounds(layout);
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.86, metalness: 0.08 });
  const bandMat = new THREE.MeshStandardMaterial({ color: spec.primaryHex, emissive: spec.primaryHex, emissiveIntensity: 0.42, roughness: 0.36, metalness: 0.28 });
  const acousticTex = createPerforatedAcousticPanelTexture(spec.ceilingPanelHex, maxAnisotropy);
  const acousticMat = new THREE.MeshStandardMaterial({ map: acousticTex, color: 0xffffff, roughness: 0.62, metalness: 0.25 });
  const pierGeo = new THREE.BoxGeometry(0.48, 5.9, 1.15);
  const bandGeo = new THREE.BoxGeometry(0.14, 0.56, hallLength - 8);
  const cassetteGeo = new THREE.BoxGeometry(6.8, 0.14, 14.0);
  disposables.push(concreteMat, bandMat, acousticTex, acousticMat, pierGeo, bandGeo, cassetteGeo);
  addM2EastPiersAndBands(group, leftWallX, rightWallX, midX, centerZ, concreteMat, bandMat, acousticMat, pierGeo, bandGeo, cassetteGeo);
  addM2EastSupergraphicFrieze(group, station, leftWallX, rightWallX, centerZ, hallLength, spec, maxAnisotropy, disposables);
}

function addM2EastPiersAndBands(
  group: THREE.Group, leftWallX: number, rightWallX: number, midX: number, centerZ: number,
  concreteMat: THREE.Material, bandMat: THREE.Material, acousticMat: THREE.Material,
  pierGeo: THREE.BufferGeometry, bandGeo: THREE.BufferGeometry, cassetteGeo: THREE.BufferGeometry,
): void {
  const leftBand = new THREE.Mesh(bandGeo, bandMat); leftBand.position.set(leftWallX + 0.26, 4.72, centerZ);
  const rightBand = new THREE.Mesh(bandGeo, bandMat); rightBand.position.set(rightWallX - 0.26, 4.72, centerZ);
  group.add(leftBand, rightBand);
  for (let zOff = -48; zOff <= 48; zOff += 16) {
    const lp = new THREE.Mesh(pierGeo, concreteMat); lp.position.set(leftWallX + 0.34, 2.95, centerZ + zOff);
    const rp = new THREE.Mesh(pierGeo, concreteMat); rp.position.set(rightWallX - 0.34, 2.95, centerZ + zOff);
    group.add(lp, rp);
  }
  [-28, -14, 0, 14, 28].forEach((zOff) => {
    const cassette = new THREE.Mesh(cassetteGeo, acousticMat); cassette.position.set(midX, 5.82, centerZ + zOff);
    group.add(cassette);
  });
}

function addM2EastSupergraphicFrieze(
  group: THREE.Group, station: IStationSpec, leftWallX: number, rightWallX: number, centerZ: number,
  hallLength: number, spec: IStationSignatureSpec, maxAnisotropy: number, disposables: Array<{ dispose(): void }>,
): void {
  const tex = createM2WallSupergraphicTexture(station.name, spec.primaryHex, spec.secondaryHex, 0xffffff, maxAnisotropy);
  const geo = new THREE.PlaneGeometry(hallLength - 12, 2.2);
  const mat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.32, roughness: 0.42, metalness: 0.14 });
  disposables.push(tex, geo, mat);
  const leftMural = new THREE.Mesh(geo, mat); leftMural.position.set(leftWallX + 0.23, 2.6, centerZ); leftMural.rotation.y = Math.PI / 2;
  const rightMural = new THREE.Mesh(geo, mat); rightMural.position.set(rightWallX - 0.23, 2.6, centerZ); rightMural.rotation.y = -Math.PI / 2;
  group.add(leftMural, rightMural);
}

export function buildSwietokrzyskaInterchangeSigns(
  group: THREE.Group, layout: PlatformLayout, centerZ: number, maxAnisotropy: number, disposables: Array<{ dispose(): void }>,
): void {
  const { midX } = resolveWallBounds(layout);
  const boxX = layout === 'island' ? midX : 2.95;
  const tex = createInterchangeLightboxTexture(maxAnisotropy);
  const boxGeo = new THREE.BoxGeometry(3.4, 1.25, 0.22);
  const mountGeo = new THREE.CylinderGeometry(0.05, 0.05, 1.4, 8);
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.35, metalness: 0.6 });
  const faceMat = new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: 0xffffff, emissiveIntensity: 0.54, roughness: 0.3 });
  const portalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, emissive: 0xf5c71a, emissiveIntensity: 0.32, roughness: 0.38, metalness: 0.45 });
  const archGeo = new THREE.BoxGeometry(4.4, 0.28, 3.6);
  disposables.push(tex, boxGeo, mountGeo, frameMat, faceMat, portalMat, archGeo);
  const mats: THREE.Material[] = [frameMat, frameMat, frameMat, frameMat, faceMat, faceMat];
  [-26, 0, 26].forEach((zOff) => {
    const sign = new THREE.Mesh(boxGeo, mats); sign.position.set(boxX, 4.3, centerZ + zOff);
    const poleL = new THREE.Mesh(mountGeo, frameMat); poleL.position.set(boxX - 1.3, 5.3, centerZ + zOff);
    const poleR = new THREE.Mesh(mountGeo, frameMat); poleR.position.set(boxX + 1.3, 5.3, centerZ + zOff);
    group.add(sign, poleL, poleR);
  });
  const portalArch = new THREE.Mesh(archGeo, portalMat);
  portalArch.position.set(boxX, 4.95, centerZ);
  group.add(portalArch);
}
