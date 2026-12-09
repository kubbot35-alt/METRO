import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { computeWilsonaDomePalette, type IStationSignatureSpec } from '../domain/stationSignatureCatalog';
import type { IStationSpec, PlatformLayout } from '../domain/types';
import {
  ISLAND_HALL_LEFT_WALL_X,
  ISLAND_HALL_RIGHT_WALL_X,
  ISLAND_PLATFORM_CENTER_X,
  SIDE_HALL_LEFT_WALL_X,
  SIDE_HALL_RIGHT_WALL_X,
} from './stationHallPortals';
import { createM2WallSupergraphicTexture } from './textures/m2WallSupergraphicTexture';

import { buildM2WestKarolinArchitecture } from './station/m2WestKarolinArchitecture';
import { buildM3FuturisticArchitecture } from './station/m3FuturisticArchitecture';
import {
  buildM1NorthSkylightArchitecture,
  buildM2EastModernArchitecture,
  buildSwietokrzyskaInterchangeSigns,
  type IStationDynamicLightController,
} from './station/stationWave2Architecture';

export type IWilsonaDomeController = IStationDynamicLightController;

export function addSignatureStationArchitecture(
  group: THREE.Group, station: IStationSpec, layout: PlatformLayout, centerZ: number, hallLength: number,
  spec: IStationSignatureSpec, maxAnisotropy: number, disposables: Array<{ dispose(): void }>,
): IStationDynamicLightController | null {
  if (spec.hasInterchangeM1M2Signs) buildSwietokrzyskaInterchangeSigns(group, layout, centerZ, maxAnisotropy, disposables);
  if (spec.kind === 'plac_wilsona') return buildPlacWilsonaUfoDome(group, layout, centerZ, spec.hallHeightBoostM, disposables);
  if (spec.kind === 'm1_north_skylight') return buildM1NorthSkylightArchitecture(group, layout, centerZ, hallLength, spec, disposables);
  if (spec.kind === 'm2_west_karolin') return buildM2WestKarolinArchitecture(group, station, layout, centerZ, hallLength, spec, maxAnisotropy, disposables);
  if (spec.kind === 'm3_goclaw_futuristic') return buildM3FuturisticArchitecture(group, station, layout, centerZ, hallLength, spec, maxAnisotropy, disposables);
  if (spec.kind === 'centrum') buildCentrumMezzanineGalleries(group, layout, centerZ, hallLength, spec, disposables);
  else if (spec.kind === 'stadion_narodowy') buildStadionSpatialCeilingTruss(group, layout, centerZ, hallLength, spec, disposables);
  else if (spec.kind === 'm2_central') buildM2CentralSupergraphicsAndPanels(group, station, layout, centerZ, hallLength, spec, maxAnisotropy, disposables);
  else if (spec.kind === 'm2_east_modern') buildM2EastModernArchitecture(group, station, layout, centerZ, hallLength, spec, maxAnisotropy, disposables);
  return null;
}

function buildPlacWilsonaUfoDome(
  group: THREE.Group, layout: PlatformLayout, centerZ: number, heightBonusM: number, disposables: Array<{ dispose(): void }>,
): IWilsonaDomeController {
  const domeGroup = new THREE.Group();
  domeGroup.name = 'PlacWilsonaUfoDome';
  domeGroup.position.set(layout === 'island' ? ISLAND_PLATFORM_CENTER_X : -2.2, 5.45 + heightBonusM, centerZ);
  domeGroup.scale.set(1.0, 0.34, 2.35);
  const shellGeo = new THREE.SphereGeometry(4.4, 36, 20, 0, Math.PI * 2, 0, Math.PI * 0.55);
  const coreGeo = new THREE.SphereGeometry(2.85, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const outerRingGeo = new THREE.TorusGeometry(4.25, 0.14, 14, 48);
  const innerRingGeo = new THREE.TorusGeometry(2.9, 0.11, 12, 40);
  const shellMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, emissive: 0xd97706, emissiveIntensity: 0.35, roughness: 0.42, metalness: 0.28, side: THREE.DoubleSide });
  const coreMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xf59e0b, emissiveIntensity: 0.58, roughness: 0.28, side: THREE.DoubleSide });
  const ringMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xfbbf24, emissiveIntensity: 0.52, roughness: 0.3, metalness: 0.45 });
  disposables.push(shellGeo, coreGeo, outerRingGeo, innerRingGeo, shellMat, coreMat, ringMat);
  attachWilsonaDomeMeshes(domeGroup, shellGeo, coreGeo, outerRingGeo, innerRingGeo, shellMat, coreMat, ringMat);
  group.add(domeGroup);
  return createWilsonaDomeController(shellMat, coreMat, ringMat);
}

function attachWilsonaDomeMeshes(
  domeGroup: THREE.Group, shellGeo: THREE.BufferGeometry, coreGeo: THREE.BufferGeometry,
  outerRingGeo: THREE.BufferGeometry, innerRingGeo: THREE.BufferGeometry,
  shellMat: THREE.Material, coreMat: THREE.Material, ringMat: THREE.Material,
): void {
  const shell = new THREE.Mesh(shellGeo, shellMat);
  const core = new THREE.Mesh(coreGeo, coreMat); core.position.y = 0.18;
  const outerRing = new THREE.Mesh(outerRingGeo, ringMat); outerRing.rotation.x = Math.PI / 2;
  const innerRing = new THREE.Mesh(innerRingGeo, ringMat); innerRing.rotation.x = Math.PI / 2; innerRing.position.y = 0.28;
  domeGroup.add(shell, core, outerRing, innerRing);
}

function createWilsonaDomeController(
  shellMat: THREE.MeshStandardMaterial, coreMat: THREE.MeshStandardMaterial, ringMat: THREE.MeshStandardMaterial,
): IWilsonaDomeController {
  return {
    updateTimeOfDay(clockSec: number, nightServiceActive: boolean): void {
      const pal = computeWilsonaDomePalette(clockSec, nightServiceActive);
      const capped = Math.min(0.6, pal.emissiveIntensity * 0.45);
      shellMat.emissive.setHex(pal.coreHex);
      shellMat.emissiveIntensity = capped * 0.55;
      coreMat.emissive.setHex(pal.coreHex);
      coreMat.emissiveIntensity = capped;
      ringMat.emissive.setHex(pal.rimHex);
      ringMat.emissiveIntensity = capped * 0.85;
    },
  };
}

function buildCentrumMezzanineGalleries(
  group: THREE.Group, layout: PlatformLayout, centerZ: number, _hallLength: number,
  spec: IStationSignatureSpec, disposables: Array<{ dispose(): void }>,
): void {
  const leftWallX = layout === 'island' ? ISLAND_HALL_LEFT_WALL_X : SIDE_HALL_LEFT_WALL_X;
  const rightWallX = layout === 'island' ? ISLAND_HALL_RIGHT_WALL_X : SIDE_HALL_RIGHT_WALL_X;
  const galleryLen = 78;
  const deckGeo = new RoundedBoxGeometry(2.35, 0.28, galleryLen, 2, 0.05);
  const railGeo = new RoundedBoxGeometry(0.1, 1.05, galleryLen, 2, 0.02);
  const topBarGeo = new THREE.CylinderGeometry(0.055, 0.055, galleryLen, 12).rotateX(Math.PI / 2);
  const colGeo = new THREE.CylinderGeometry(0.21, 0.24, 3.2, 18);
  const deckMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.45, metalness: 0.22 });
  const steelMat = new THREE.MeshStandardMaterial({ color: spec.primaryHex, roughness: 0.32, metalness: 0.58 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x93c5fd, emissive: spec.secondaryHex, emissiveIntensity: 0.35, roughness: 0.18, transparent: true, opacity: 0.52 });
  disposables.push(deckGeo, railGeo, topBarGeo, colGeo, deckMat, steelMat, glassMat);
  [-1, 1].forEach((dir) => {
    const wallX = dir < 0 ? leftWallX : rightWallX;
    const edgeX = wallX - dir * 2.32;
    const deck = new THREE.Mesh(deckGeo, deckMat); deck.position.set(wallX - dir * 1.22, 4.45, centerZ);
    const balustrade = new THREE.Mesh(railGeo, glassMat); balustrade.position.set(edgeX, 5.08, centerZ);
    const topRail = new THREE.Mesh(topBarGeo, steelMat); topRail.position.set(edgeX, 5.62, centerZ);
    group.add(deck, balustrade, topRail);
    for (let zOff = -36; zOff <= 36; zOff += 24) {
      const col = new THREE.Mesh(colGeo, steelMat); col.position.set(edgeX, 6.05, centerZ + zOff);
      group.add(col);
    }
  });
}

function buildStadionSpatialCeilingTruss(
  group: THREE.Group, layout: PlatformLayout, centerZ: number, _hallLength: number,
  spec: IStationSignatureSpec, disposables: Array<{ dispose(): void }>,
): void {
  const leftWallX = layout === 'island' ? ISLAND_HALL_LEFT_WALL_X : SIDE_HALL_LEFT_WALL_X;
  const rightWallX = layout === 'island' ? ISLAND_HALL_RIGHT_WALL_X : SIDE_HALL_RIGHT_WALL_X;
  const midX = (leftWallX + rightWallX) * 0.5;
  const chordGeo = new THREE.CylinderGeometry(0.14, 0.14, 78, 14).rotateX(Math.PI / 2);
  const crossGeo = new THREE.CylinderGeometry(0.12, 0.12, rightWallX - leftWallX - 1.2, 14).rotateZ(Math.PI / 2);
  const diagGeo = new THREE.CylinderGeometry(0.085, 0.085, 2.6, 12).rotateZ(Math.PI / 2);
  const crimsonMat = new THREE.MeshStandardMaterial({ color: spec.primaryHex, emissive: spec.primaryHex, emissiveIntensity: 0.28, roughness: 0.32, metalness: 0.48 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: spec.secondaryHex, roughness: 0.28, metalness: 0.38 });
  disposables.push(chordGeo, crossGeo, diagGeo, crimsonMat, whiteMat);
  [-4.6, -1.5, 1.6].forEach((cx, idx) => {
    const chord = new THREE.Mesh(chordGeo, idx % 2 === 0 ? crimsonMat : whiteMat); chord.position.set(cx, 5.52, centerZ);
    group.add(chord);
  });
  for (let zOff = -36; zOff <= 36; zOff += 12) {
    const cross = new THREE.Mesh(crossGeo, zOff % 24 === 0 ? crimsonMat : whiteMat); cross.position.set(midX, 5.38, centerZ + zOff);
    const diagL = new THREE.Mesh(diagGeo, crimsonMat); diagL.position.set(midX - 2.6, 5.15, centerZ + zOff); diagL.rotation.z = 0.34;
    const diagR = new THREE.Mesh(diagGeo, whiteMat); diagR.position.set(midX + 2.6, 5.15, centerZ + zOff); diagR.rotation.z = -0.34;
    group.add(cross, diagL, diagR);
  }
}

function buildM2CentralSupergraphicsAndPanels(
  group: THREE.Group, station: IStationSpec, layout: PlatformLayout, centerZ: number, hallLength: number,
  spec: IStationSignatureSpec, maxAnisotropy: number, disposables: Array<{ dispose(): void }>,
): void {
  const leftWallX = layout === 'island' ? ISLAND_HALL_LEFT_WALL_X : SIDE_HALL_LEFT_WALL_X;
  const rightWallX = layout === 'island' ? ISLAND_HALL_RIGHT_WALL_X : SIDE_HALL_RIGHT_WALL_X;
  const muralTex = createM2WallSupergraphicTexture(station.name, spec.primaryHex, spec.secondaryHex, 0xffffff, maxAnisotropy);
  const muralGeo = new THREE.PlaneGeometry(hallLength - 8, 3.25);
  const muralMat = new THREE.MeshStandardMaterial({ map: muralTex, emissiveMap: muralTex, emissive: 0xffffff, emissiveIntensity: 0.42, roughness: 0.34, metalness: 0.12 });
  const baffleGeo = new RoundedBoxGeometry(1.35, 0.14, 7.5, 2, 0.04);
  const baffleMat = new THREE.MeshStandardMaterial({ color: spec.ceilingPanelHex, emissive: spec.secondaryHex, emissiveIntensity: 0.25, roughness: 0.36, metalness: 0.3 });
  disposables.push(muralTex, muralGeo, muralMat, baffleGeo, baffleMat);
  const leftMural = new THREE.Mesh(muralGeo, muralMat); leftMural.position.set(leftWallX + 0.24, 2.85, centerZ); leftMural.rotation.y = Math.PI / 2;
  const rightMural = new THREE.Mesh(muralGeo, muralMat); rightMural.position.set(rightWallX - 0.24, 2.85, centerZ); rightMural.rotation.y = -Math.PI / 2;
  group.add(leftMural, rightMural);
  const panelXs = layout === 'island' ? [-7.4, -2.4] : [-5.2, 0.9];
  for (let zOff = -32; zOff <= 32; zOff += 16) {
    panelXs.forEach((px) => {
      const panel = new THREE.Mesh(baffleGeo, baffleMat); panel.position.set(px, 5.18, centerZ + zOff);
      group.add(panel);
    });
  }
}
