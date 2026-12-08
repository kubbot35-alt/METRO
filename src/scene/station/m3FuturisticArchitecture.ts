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
import { getConcreteTubbingPbrSet, getCorrugatedMetalPbrSet } from '../textures/pbrProceduralLibrary';
import type { IStationDynamicLightController } from './stationWave2Architecture';

const M3_EMERALD_HEX = 0x10b981;
const M3_TURQUOISE_HEX = 0x14b8a6;

export function buildM3FuturisticArchitecture(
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
  const steelPbr = getCorrugatedMetalPbrSet(maxAnisotropy);
  const leftWallX = layout === 'island' ? ISLAND_HALL_LEFT_WALL_X : SIDE_HALL_LEFT_WALL_X;
  const rightWallX = layout === 'island' ? ISLAND_HALL_RIGHT_WALL_X : SIDE_HALL_RIGHT_WALL_X;
  addM3SupergraphicMurals(group, station.name, leftWallX, rightWallX, centerZ, hallLength, spec, maxAnisotropy, disposables);
  addSculptedArchedCeilingRibs(group, leftWallX, rightWallX, centerZ, spec, steelPbr, reg);
  addFuturisticAluminumColumns(group, layout, centerZ, spec, concretePbr, steelPbr, reg);
  addEmeraldIdentificationBands(group, leftWallX, rightWallX, centerZ, hallLength, spec, reg);
  return addM3DaylightSkylights(group, layout, centerZ, hallLength, spec, reg, disposables);
}

function addM3SupergraphicMurals(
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
  const tex = createM2WallSupergraphicTexture(stationName, spec.primaryHex, spec.secondaryHex, 0xecfdf5, maxAnisotropy);
  const geo = new THREE.PlaneGeometry(hallLength - 8, 3.15);
  const mat = new THREE.MeshStandardMaterial({
    map: tex,
    emissiveMap: tex,
    emissive: 0xffffff,
    emissiveIntensity: 0.36,
    roughness: 0.3,
    metalness: 0.16,
  });
  disposables.push(tex, geo, mat);
  const leftMural = new THREE.Mesh(geo, mat);
  leftMural.position.set(leftWallX + 0.23, 2.82, centerZ);
  leftMural.rotation.y = Math.PI / 2;
  const rightMural = new THREE.Mesh(geo, mat);
  rightMural.position.set(rightWallX - 0.23, 2.82, centerZ);
  rightMural.rotation.y = -Math.PI / 2;
  group.add(leftMural, rightMural);
}

function addSculptedArchedCeilingRibs(
  group: THREE.Group,
  leftWallX: number,
  rightWallX: number,
  centerZ: number,
  spec: IStationSignatureSpec,
  steelPbr: { readonly normalMap: THREE.Texture; readonly roughnessMap: THREE.Texture },
  reg: ReturnType<typeof getGlobalAssetRegistry>,
): void {
  const midX = (leftWallX + rightWallX) * 0.5;
  const spanRadius = (rightWallX - leftWallX) * 0.46;
  const archGeo = reg.getOrCreateGeometry(
    `m3_ceiling_arch_${spanRadius.toFixed(2)}`,
    () => new THREE.TorusGeometry(spanRadius, 0.14, 14, 36, Math.PI),
  );
  const archMat = reg.getOrCreateMaterial(`m3_arch_steel_${spec.ceilingPanelHex}`, () => new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.32,
    metalness: 0.72,
    normalMap: steelPbr.normalMap,
    roughnessMap: steelPbr.roughnessMap,
  }));
  const glowArchGeo = reg.getOrCreateGeometry(
    `m3_ceiling_arch_glow_${spanRadius.toFixed(2)}`,
    () => new THREE.TorusGeometry(spanRadius - 0.16, 0.05, 10, 32, Math.PI),
  );
  const glowMat = reg.getOrCreateMaterial(`m3_arch_glow_${spec.primaryHex}`, () => new THREE.MeshStandardMaterial({
    color: spec.primaryHex,
    emissive: spec.primaryHex,
    emissiveIntensity: 0.45,
    roughness: 0.24,
  }));
  for (let zOff = -54; zOff <= 54; zOff += 12) {
    const arch = new THREE.Mesh(archGeo, archMat);
    arch.position.set(midX, 3.65, centerZ + zOff);
    arch.scale.set(1.0, 0.32, 1.0);
    const glow = new THREE.Mesh(glowArchGeo, glowMat);
    glow.position.set(midX, 3.62, centerZ + zOff);
    glow.scale.set(1.0, 0.32, 1.0);
    group.add(arch, glow);
  }
}

function addFuturisticAluminumColumns(
  group: THREE.Group,
  layout: PlatformLayout,
  centerZ: number,
  spec: IStationSignatureSpec,
  concretePbr: { readonly normalMap: THREE.Texture; readonly roughnessMap: THREE.Texture },
  steelPbr: { readonly normalMap: THREE.Texture; readonly roughnessMap: THREE.Texture },
  reg: ReturnType<typeof getGlobalAssetRegistry>,
): void {
  const colX = layout === 'island' ? ISLAND_PLATFORM_CENTER_X : -2.1;
  const shaftGeo = reg.getOrCreateGeometry('m3_col_shaft', () => new THREE.CylinderGeometry(0.32, 0.38, 4.95, 24));
  const collarGeo = reg.getOrCreateGeometry('m3_col_collar', () => new THREE.CylinderGeometry(0.76, 0.38, 0.48, 24));
  const finGeo = reg.getOrCreateGeometry('m3_col_fin', () => new RoundedBoxGeometry(0.84, 4.35, 0.12, 3, 0.04));
  const alumMat = reg.getOrCreateMaterial('m3_col_alum', () => new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    roughness: 0.34,
    metalness: 0.68,
    normalMap: steelPbr.normalMap,
    roughnessMap: steelPbr.roughnessMap,
  }));
  const concreteMat = reg.getOrCreateMaterial('m3_col_concrete', () => new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.58,
    metalness: 0.14,
    normalMap: concretePbr.normalMap,
    roughnessMap: concretePbr.roughnessMap,
  }));
  const emeraldMat = reg.getOrCreateMaterial(`m3_col_emerald_${spec.primaryHex}`, () => new THREE.MeshStandardMaterial({
    color: spec.primaryHex,
    emissive: spec.primaryHex,
    emissiveIntensity: 0.38,
    roughness: 0.16,
    metalness: 0.24,
    transparent: true,
    opacity: 0.68,
  }));
  for (let zOff = -48; zOff <= 48; zOff += 16) {
    const z = centerZ + zOff;
    const shaft = new THREE.Mesh(shaftGeo, alumMat); shaft.position.set(colX, 3.08, z);
    const collar = new THREE.Mesh(collarGeo, concreteMat); collar.position.set(colX, 5.44, z);
    const fin = new THREE.Mesh(finGeo, emeraldMat); fin.position.set(colX, 3.08, z);
    group.add(shaft, collar, fin);
  }
}

function addEmeraldIdentificationBands(
  group: THREE.Group,
  leftWallX: number,
  rightWallX: number,
  centerZ: number,
  hallLength: number,
  spec: IStationSignatureSpec,
  reg: ReturnType<typeof getGlobalAssetRegistry>,
): void {
  const bandGeo = reg.getOrCreateGeometry(`m3_id_band_${hallLength}`, () => new RoundedBoxGeometry(0.18, 0.16, hallLength - 8, 3, 0.04));
  const baffleGeo = reg.getOrCreateGeometry('m3_acoustic_baffle', () => new RoundedBoxGeometry(1.36, 0.13, 6.4, 3, 0.04));
  const emeraldBandMat = reg.getOrCreateMaterial('m3_emerald_band_mat', () => new THREE.MeshStandardMaterial({
    color: M3_EMERALD_HEX, emissive: M3_EMERALD_HEX, emissiveIntensity: 0.5, roughness: 0.25,
  }));
  const turquoiseBandMat = reg.getOrCreateMaterial('m3_turquoise_band_mat', () => new THREE.MeshStandardMaterial({
    color: M3_TURQUOISE_HEX, emissive: M3_TURQUOISE_HEX, emissiveIntensity: 0.48, roughness: 0.25,
  }));
  const baffleMat = reg.getOrCreateMaterial(`m3_baffle_mat_${spec.ceilingPanelHex}`, () => new THREE.MeshStandardMaterial({
    color: spec.ceilingPanelHex, roughness: 0.42, metalness: 0.35,
  }));
  const bandL = new THREE.Mesh(bandGeo, emeraldBandMat); bandL.position.set(leftWallX + 1.75, 5.38, centerZ);
  const bandR = new THREE.Mesh(bandGeo, turquoiseBandMat); bandR.position.set(rightWallX - 1.75, 5.38, centerZ);
  group.add(bandL, bandR);
  for (let zOff = -52; zOff <= 52; zOff += 13) {
    [-6.9, -4.9, -2.9].forEach((px) => {
      const b = new THREE.Mesh(baffleGeo, baffleMat); b.position.set(px, 5.5, centerZ + zOff);
      group.add(b);
    });
  }
}

function addM3DaylightSkylights(
  group: THREE.Group,
  layout: PlatformLayout,
  centerZ: number,
  hallLength: number,
  spec: IStationSignatureSpec,
  reg: ReturnType<typeof getGlobalAssetRegistry>,
  disposables: Array<{ dispose(): void }>,
): IStationDynamicLightController {
  const shaftX = layout === 'island' ? ISLAND_PLATFORM_CENTER_X : -2.1;
  const ringGeo = reg.getOrCreateGeometry('m3_skylight_ring', () => new THREE.CylinderGeometry(2.2, 2.4, 0.7, 28, 1, true));
  const paneGeo = reg.getOrCreateGeometry('m3_skylight_pane', () => new THREE.CylinderGeometry(2.15, 2.15, 0.08, 28));
  const ringMat = reg.getOrCreateMaterial(`m3_ring_mat_${spec.secondaryHex}`, () => new THREE.MeshStandardMaterial({
    color: spec.secondaryHex, roughness: 0.34, metalness: 0.5, side: THREE.DoubleSide,
  }));
  const paneMat = new THREE.MeshStandardMaterial({
    color: 0xd1fae5, emissive: 0x10b981, emissiveIntensity: 0.5, roughness: 0.16,
  });
  disposables.push(paneMat);
  const endOff = hallLength * 0.5 - 15;
  [-endOff, 0, endOff].forEach((zOff) => {
    const ring = new THREE.Mesh(ringGeo, ringMat); ring.position.set(shaftX, 5.84, centerZ + zOff);
    const pane = new THREE.Mesh(paneGeo, paneMat); pane.position.set(shaftX, 6.16, centerZ + zOff);
    group.add(ring, pane);
  });
  return {
    updateTimeOfDay(clockSec: number, nightServiceActive: boolean, timeOfDayId?: TimeOfDayId, dynamicTimeActive?: boolean): void {
      const state = computeSkylightDaylightState(clockSec, nightServiceActive, timeOfDayId, dynamicTimeActive);
      paneMat.color.setHex(state.glassTintHex);
      paneMat.emissive.setHex(state.glassEmissiveHex);
      paneMat.emissiveIntensity = Math.min(0.62, state.glassEmissiveIntensity * 0.5);
    },
  };
}
