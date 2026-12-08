import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { computeSkylightDaylightState, type IStationSignatureSpec } from '../../domain/stationSignatureCatalog';
import type { IStationSpec, PlatformLayout, TimeOfDayId } from '../../domain/types';
import { getGlobalAssetRegistry } from '../shared/assetRegistry';
import {
  ISLAND_HALL_LEFT_WALL_X,
  ISLAND_HALL_RIGHT_WALL_X,
  ISLAND_PLATFORM_CENTER_X,
  SIDE_HALL_LEFT_WALL_X,
  SIDE_HALL_RIGHT_WALL_X,
} from '../stationHallPortals';
import { createM2WallSupergraphicTexture } from '../textures/m2WallSupergraphicTexture';
import { getConcreteTubbingPbrSet } from '../textures/pbrProceduralLibrary';
import type { IStationDynamicLightController } from './stationWave2Architecture';

const WARM_BAND_HEX = 0xf59e0b;
const COOL_BAND_HEX = 0x38bdf8;

export function buildM2WestKarolinArchitecture(
  group: THREE.Group,
  station: IStationSpec,
  layout: PlatformLayout,
  centerZ: number,
  hallLength: number,
  spec: IStationSignatureSpec,
  maxAnisotropy: number,
  disposables: Array<{ dispose(): void }>,
): IStationDynamicLightController {
  const reg = getGlobalAssetRegistry();
  const concretePbr = getConcreteTubbingPbrSet(maxAnisotropy);
  const leftWallX = layout === 'island' ? ISLAND_HALL_LEFT_WALL_X : SIDE_HALL_LEFT_WALL_X;
  const rightWallX = layout === 'island' ? ISLAND_HALL_RIGHT_WALL_X : SIDE_HALL_RIGHT_WALL_X;
  addKarolinSupergraphicMurals(group, station.name, leftWallX, rightWallX, centerZ, hallLength, spec, maxAnisotropy, disposables);
  addSculptedConcreteGlassColumns(group, layout, centerZ, spec, concretePbr, reg);
  addAcousticCeilingAndColorBands(group, leftWallX, rightWallX, centerZ, hallLength, spec, reg);
  return addEntranceSkylightShafts(group, layout, centerZ, hallLength, spec, reg, disposables);
}

function addKarolinSupergraphicMurals(
  group: THREE.Group,
  stationName: string,
  leftWallX: number,
  rightWallX: number,
  centerZ: number,
  hallLength: number,
  spec: IStationSignatureSpec,
  maxAnisotropy: number,
  disposables: Array<{ dispose(): void }>,
): void {
  const tex = createM2WallSupergraphicTexture(stationName, spec.primaryHex, spec.secondaryHex, 0xf8fafc, maxAnisotropy);
  const geo = new THREE.PlaneGeometry(hallLength - 8, 3.15);
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    emissiveMap: tex,
    emissive: 0xffffff,
    emissiveIntensity: 0.38,
    roughness: 0.32,
    metalness: 0.14,
  });
  disposables.push(tex, geo, mat);
  const leftMural = new THREE.Mesh(geo, mat);
  leftMural.position.set(leftWallX + 0.23, 2.8, centerZ);
  leftMural.rotation.y = Math.PI / 2;
  const rightMural = new THREE.Mesh(geo, mat);
  rightMural.position.set(rightWallX - 0.23, 2.8, centerZ);
  rightMural.rotation.y = -Math.PI / 2;
  group.add(leftMural, rightMural);
}

function addSculptedConcreteGlassColumns(
  group: THREE.Group,
  layout: PlatformLayout,
  centerZ: number,
  spec: IStationSignatureSpec,
  concretePbr: { readonly normalMap: THREE.Texture; readonly roughnessMap: THREE.Texture },
  reg: ReturnType<typeof getGlobalAssetRegistry>,
): void {
  const colX = layout === 'island' ? ISLAND_PLATFORM_CENTER_X : -2.1;
  const coreGeo = reg.getOrCreateGeometry('m2_west_col_core', () => new THREE.CylinderGeometry(0.36, 0.42, 4.9, 24));
  const glassFinGeo = reg.getOrCreateGeometry('m2_west_col_glass_fin', () => new RoundedBoxGeometry(0.92, 4.4, 0.12, 3, 0.04));
  const capitalGeo = reg.getOrCreateGeometry('m2_west_col_capital', () => new THREE.CylinderGeometry(0.88, 0.44, 0.45, 24));
  const concreteMat = reg.getOrCreateMaterial('m2_west_col_concrete', () => new THREE.MeshStandardMaterial({
    color: 0xcbd5e1, roughness: 0.62, metalness: 0.12,
    normalMap: concretePbr.normalMap, roughnessMap: concretePbr.roughnessMap,
  }));
  const glassMat = reg.getOrCreateMaterial(`m2_west_col_glass_${spec.primaryHex}`, () => new THREE.MeshStandardMaterial({
    color: spec.primaryHex, emissive: spec.primaryHex, emissiveIntensity: 0.34,
    roughness: 0.14, metalness: 0.25, transparent: true, opacity: 0.64,
  }));
  for (let zOff = -48; zOff <= 48; zOff += 16) {
    const z = centerZ + zOff;
    const core = new THREE.Mesh(coreGeo, concreteMat); core.position.set(colX, 3.05, z);
    const fin = new THREE.Mesh(glassFinGeo, glassMat); fin.position.set(colX, 3.05, z);
    const cap = new THREE.Mesh(capitalGeo, concreteMat); cap.position.set(colX, 5.42, z);
    group.add(core, fin, cap);
  }
}

function addAcousticCeilingAndColorBands(
  group: THREE.Group,
  leftWallX: number,
  rightWallX: number,
  centerZ: number,
  hallLength: number,
  spec: IStationSignatureSpec,
  reg: ReturnType<typeof getGlobalAssetRegistry>,
): void {
  const baffleGeo = reg.getOrCreateGeometry('m2_west_acoustic_baffle', () => new RoundedBoxGeometry(1.42, 0.14, 6.8, 3, 0.04));
  const bandGeo = reg.getOrCreateGeometry(`m2_west_band_${hallLength}`, () => new RoundedBoxGeometry(0.18, 0.16, hallLength - 8, 3, 0.04));
  const baffleMat = reg.getOrCreateMaterial(`m2_west_baffle_mat_${spec.ceilingPanelHex}`, () => new THREE.MeshStandardMaterial({
    color: spec.ceilingPanelHex, roughness: 0.48, metalness: 0.28,
  }));
  const warmMat = reg.getOrCreateMaterial('m2_west_warm_band', () => new THREE.MeshStandardMaterial({
    color: WARM_BAND_HEX, emissive: WARM_BAND_HEX, emissiveIntensity: 0.48, roughness: 0.28,
  }));
  const coolMat = reg.getOrCreateMaterial('m2_west_cool_band', () => new THREE.MeshStandardMaterial({
    color: COOL_BAND_HEX, emissive: COOL_BAND_HEX, emissiveIntensity: 0.48, roughness: 0.28,
  }));
  const warmBand = new THREE.Mesh(bandGeo, warmMat); warmBand.position.set(leftWallX + 1.85, 5.36, centerZ);
  const coolBand = new THREE.Mesh(bandGeo, coolMat); coolBand.position.set(rightWallX - 1.85, 5.36, centerZ);
  group.add(warmBand, coolBand);
  for (let zOff = -52; zOff <= 52; zOff += 13) {
    [-7.1, -4.9, -2.7].forEach((px) => {
      const b = new THREE.Mesh(baffleGeo, baffleMat); b.position.set(px, 5.48, centerZ + zOff);
      group.add(b);
    });
  }
}

function addEntranceSkylightShafts(
  group: THREE.Group,
  layout: PlatformLayout,
  centerZ: number,
  hallLength: number,
  spec: IStationSignatureSpec,
  reg: ReturnType<typeof getGlobalAssetRegistry>,
  disposables: Array<{ dispose(): void }>,
): IStationDynamicLightController {
  const shaftX = layout === 'island' ? ISLAND_PLATFORM_CENTER_X : -2.1;
  const ringGeo = reg.getOrCreateGeometry('m2_west_skylight_ring', () => new THREE.CylinderGeometry(2.15, 2.35, 0.72, 28, 1, true));
  const paneGeo = reg.getOrCreateGeometry('m2_west_skylight_pane', () => new THREE.CylinderGeometry(2.1, 2.1, 0.08, 28));
  const ringMat = reg.getOrCreateMaterial(`m2_west_ring_mat_${spec.secondaryHex}`, () => new THREE.MeshStandardMaterial({
    color: spec.secondaryHex, roughness: 0.38, metalness: 0.45, side: THREE.DoubleSide,
  }));
  const paneMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe, emissive: 0x38bdf8, emissiveIntensity: 0.55, roughness: 0.16,
  });
  disposables.push(paneMat);
  const endOff = hallLength * 0.5 - 14;
  [-endOff, endOff].forEach((zOff) => {
    const ring = new THREE.Mesh(ringGeo, ringMat); ring.position.set(shaftX, 5.82, centerZ + zOff);
    const pane = new THREE.Mesh(paneGeo, paneMat); pane.position.set(shaftX, 6.14, centerZ + zOff);
    group.add(ring, pane);
  });
  return {
    updateTimeOfDay(clockSec: number, nightServiceActive: boolean, timeOfDayId?: TimeOfDayId, dynamicTimeActive?: boolean): void {
      const state = computeSkylightDaylightState(clockSec, nightServiceActive, timeOfDayId, dynamicTimeActive);
      paneMat.color.setHex(state.glassTintHex);
      paneMat.emissive.setHex(state.glassEmissiveHex);
      paneMat.emissiveIntensity = Math.min(0.65, state.glassEmissiveIntensity * 0.52);
    },
  };
}
