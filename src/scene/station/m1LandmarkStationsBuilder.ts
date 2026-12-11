import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { IM1StationArchitectureProfile } from '../../domain/m1StationArchitectureCatalog';
import { computeSkylightDaylightState } from '../../domain/stationSignatureCatalog';
import type { PlatformLayout, TimeOfDayId } from '../../domain/types';
import {
  ISLAND_HALL_LEFT_WALL_X,
  ISLAND_HALL_RIGHT_WALL_X,
  ISLAND_PLATFORM_CENTER_X,
  SIDE_HALL_LEFT_WALL_X,
  SIDE_HALL_RIGHT_WALL_X,
} from '../stationHallPortals';
import type { IStationDynamicLightController } from './stationWave2Architecture';

function hallBounds(layout: PlatformLayout) {
  const leftWallX = layout === 'island' ? ISLAND_HALL_LEFT_WALL_X : SIDE_HALL_LEFT_WALL_X;
  const rightWallX = layout === 'island' ? ISLAND_HALL_RIGHT_WALL_X : SIDE_HALL_RIGHT_WALL_X;
  return { leftWallX, rightWallX, midX: (leftWallX + rightWallX) * 0.5, spanW: rightWallX - leftWallX };
}

export function buildWilanowskaMezzanineHall(
  group: THREE.Group, layout: PlatformLayout, centerZ: number, profile: IM1StationArchitectureProfile,
  disposables: Array<{ dispose(): void }>,
): void {
  const { leftWallX, rightWallX, midX, spanW } = hallBounds(layout);
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.45, metalness: 0.35 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.82 });
  const navyMat = new THREE.MeshStandardMaterial({ color: profile.wallSecondaryHex, roughness: 0.4, metalness: 0.48 });
  const deckGeo = new RoundedBoxGeometry(2.4, 0.26, 76, 2, 0.04);
  const railGeo = new RoundedBoxGeometry(0.1, 1.08, 76, 2, 0.02);
  const bridgeGeo = new RoundedBoxGeometry(spanW - 1.2, 0.32, 3.6, 2, 0.04);
  const stairGeo = new THREE.BoxGeometry(2.1, 0.28, 8.8);
  disposables.push(deckMat, steelMat, navyMat, deckGeo, railGeo, bridgeGeo, stairGeo);
  [-1, 1].forEach((dir) => {
    const wx = dir < 0 ? leftWallX : rightWallX;
    const deck = new THREE.Mesh(deckGeo, deckMat); deck.position.set(wx - dir * 1.3, 4.75, centerZ);
    const rail = new THREE.Mesh(railGeo, navyMat); rail.position.set(wx - dir * 2.42, 5.42, centerZ);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.08, 76), steelMat);
    cap.position.set(wx - dir * 2.42, 5.98, centerZ);
    disposables.push(cap.geometry);
    group.add(deck, rail, cap);
  });
  [-24, 24].forEach((zOff) => {
    const bridge = new THREE.Mesh(bridgeGeo, navyMat); bridge.position.set(midX, 4.82, centerZ + zOff);
    const stair = new THREE.Mesh(stairGeo, steelMat);
    stair.position.set(ISLAND_PLATFORM_CENTER_X, 2.95, centerZ + zOff + (zOff < 0 ? 5.2 : -5.2));
    stair.rotation.x = zOff < 0 ? 0.44 : -0.44;
    group.add(bridge, stair);
  });
}

export function buildPolitechnikaBarrelVaultHall(
  group: THREE.Group, layout: PlatformLayout, centerZ: number, profile: IM1StationArchitectureProfile,
  disposables: Array<{ dispose(): void }>,
): void {
  const { midX, spanW } = hallBounds(layout);
  const radius = spanW * 0.52;
  const vaultGeo = new THREE.CylinderGeometry(radius, radius, 82, 28, 1, true, 0, Math.PI);
  vaultGeo.rotateZ(Math.PI / 2);
  vaultGeo.rotateY(Math.PI / 2);
  const ribGeo = new THREE.TorusGeometry(radius - 0.14, 0.14, 10, 28, Math.PI);
  const tealBandGeo = new THREE.BoxGeometry(0.24, 0.42, 82);
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.72, metalness: 0.08, side: THREE.DoubleSide });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.3, metalness: 0.78 });
  const tealMat = new THREE.MeshStandardMaterial({ color: profile.accentHex, emissive: profile.wallSecondaryHex, emissiveIntensity: 0.34, roughness: 0.32, metalness: 0.35 });
  disposables.push(vaultGeo, ribGeo, tealBandGeo, stoneMat, steelMat, tealMat);
  const vault = new THREE.Mesh(vaultGeo, stoneMat);
  vault.position.set(midX, 4.15, centerZ);
  vault.scale.set(1, 0.44, 1);
  group.add(vault);
  for (let zOff = -36; zOff <= 36; zOff += 8) {
    const rib = new THREE.Mesh(ribGeo, steelMat);
    rib.position.set(midX, 4.12, centerZ + zOff);
    rib.scale.set(1, 0.44, 1);
    group.add(rib);
  }
  [-1, 1].forEach((dir) => {
    const band = new THREE.Mesh(tealBandGeo, tealMat);
    band.position.set(midX + dir * (spanW * 0.5 - 0.25), 4.25, centerZ);
    group.add(band);
  });
}

export function buildGdanskiGlassSteelHall(
  group: THREE.Group, layout: PlatformLayout, centerZ: number, disposables: Array<{ dispose(): void }>,
): void {
  const { leftWallX, rightWallX, midX, spanW } = hallBounds(layout);
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.9 });
  const graphiteMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.48, metalness: 0.58 });
  const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xcffafe, roughness: 0.12, metalness: 0.1, transparent: true, opacity: 0.42 });
  const deckGeo = new THREE.BoxGeometry(2.2, 0.24, 78);
  const glassWallGeo = new THREE.BoxGeometry(0.08, 2.35, 78);
  const trussGeo = new THREE.BoxGeometry(spanW - 0.8, 0.28, 0.32);
  disposables.push(steelMat, graphiteMat, glassMat, deckGeo, glassWallGeo, trussGeo);
  [-1, 1].forEach((dir) => {
    const wx = dir < 0 ? leftWallX : rightWallX;
    const deck = new THREE.Mesh(deckGeo, graphiteMat); deck.position.set(wx - dir * 1.15, 4.55, centerZ);
    const glass = new THREE.Mesh(glassWallGeo, glassMat); glass.position.set(wx - dir * 2.2, 5.82, centerZ);
    group.add(deck, glass);
  });
  for (let zOff = -36; zOff <= 36; zOff += 12) {
    const truss = new THREE.Mesh(trussGeo, steelMat);
    truss.position.set(midX, 7.1, centerZ + zOff);
    group.add(truss);
  }
}

export function buildMarymontSingleMezzanineHall(
  group: THREE.Group, layout: PlatformLayout, centerZ: number, profile: IM1StationArchitectureProfile,
  disposables: Array<{ dispose(): void }>,
): void {
  const { leftWallX, rightWallX, midX, spanW } = hallBounds(layout);
  const alumMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.3, metalness: 0.78 });
  const greenMat = new THREE.MeshStandardMaterial({ color: profile.accentHex, emissive: profile.wallSecondaryHex, emissiveIntensity: 0.32, roughness: 0.36 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xd1fae5, transparent: true, opacity: 0.44, roughness: 0.18 });
  const deckGeo = new RoundedBoxGeometry(3.4, 0.26, 76, 2, 0.04);
  const glassGeo = new THREE.BoxGeometry(0.08, 1.15, 76);
  const waveGeo = new THREE.CylinderGeometry(0.32, 0.32, spanW - 0.8, 12, 1, true, 0, Math.PI);
  waveGeo.rotateZ(Math.PI / 2);
  const greenStripGeo = new THREE.BoxGeometry(0.14, 0.36, 78);
  disposables.push(alumMat, greenMat, glassMat, deckGeo, glassGeo, waveGeo, greenStripGeo);
  // Single-side mezzanine ONLY over the left/opposite track
  const deck = new THREE.Mesh(deckGeo, alumMat); deck.position.set(leftWallX + 1.8, 4.65, centerZ);
  const rail = new THREE.Mesh(glassGeo, glassMat); rail.position.set(leftWallX + 3.45, 5.32, centerZ);
  const greenRail = new THREE.Mesh(greenStripGeo, greenMat); greenRail.position.set(rightWallX - 0.28, 3.6, centerZ);
  group.add(deck, rail, greenRail);
  for (let zOff = -36; zOff <= 36; zOff += 3.6) {
    const wave = new THREE.Mesh(waveGeo, alumMat);
    wave.position.set(midX, 7.05, centerZ + zOff);
    group.add(wave);
  }
}

export function buildStareBielanySkylightCoffers(
  group: THREE.Group, layout: PlatformLayout, centerZ: number, profile: IM1StationArchitectureProfile,
  disposables: Array<{ dispose(): void }>,
): IStationDynamicLightController {
  const { midX, spanW } = hallBounds(layout);
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.82, metalness: 0.06 });
  const greenMat = new THREE.MeshStandardMaterial({ color: profile.accentHex, emissive: profile.wallSecondaryHex, emissiveIntensity: 0.28, roughness: 0.38 });
  const skyMat = new THREE.MeshStandardMaterial({ color: 0xf0fdf4, emissive: 0xdcfce7, emissiveIntensity: 0.58, roughness: 0.2, side: THREE.DoubleSide });
  const frameGeo = new THREE.BoxGeometry(spanW - 1.4, 0.38, 1.4);
  const cofferGeo = new THREE.PlaneGeometry(5.6, 5.2);
  const trimGeo = new THREE.BoxGeometry(0.14, 0.22, 80);
  disposables.push(concreteMat, greenMat, skyMat, frameGeo, cofferGeo, trimGeo);
  for (let zOff = -36; zOff <= 36; zOff += 8) {
    const beam = new THREE.Mesh(frameGeo, concreteMat); beam.position.set(midX, 6.22, centerZ + zOff);
    group.add(beam);
    if (zOff < 36) {
      const glass = new THREE.Mesh(cofferGeo, skyMat);
      glass.position.set(midX, 6.36, centerZ + zOff + 4);
      glass.rotation.x = Math.PI / 2;
      group.add(glass);
    }
  }
  [-1, 1].forEach((dir) => {
    const trim = new THREE.Mesh(trimGeo, greenMat);
    trim.position.set(midX + dir * (spanW * 0.5 - 0.32), 4.65, centerZ);
    group.add(trim);
  });
  return {
    updateTimeOfDay(clockSec: number, nightActive: boolean, tod?: TimeOfDayId, dyn = false): void {
      const st = computeSkylightDaylightState(clockSec, nightActive, tod, dyn);
      skyMat.emissive.setHex(st.isDaylight ? 0xdcfce7 : 0x1e3a8a);
      skyMat.emissiveIntensity = st.isDaylight ? 0.58 : 0.18;
    },
  };
}

export function buildMlocinyInterchangeHall(
  group: THREE.Group, layout: PlatformLayout, centerZ: number, disposables: Array<{ dispose(): void }>,
): IStationDynamicLightController {
  const { leftWallX, rightWallX, midX, spanW } = hallBounds(layout);
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.38, metalness: 0.68 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0xbae6fd, emissiveIntensity: 0.65, roughness: 0.16, transparent: true, opacity: 0.62, side: THREE.DoubleSide });
  const tramBodyMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.38, metalness: 0.25 });
  const redStripeMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.38, metalness: 0.2 });
  const beamGeo = new THREE.BoxGeometry(spanW - 0.6, 0.34, 0.36);
  const roofGlassGeo = new THREE.PlaneGeometry(spanW - 2.2, 74);
  const canopyGeo = new THREE.BoxGeometry(3.2, 0.16, 42);
  const railGeo = new THREE.BoxGeometry(0.1, 0.12, 126);
  const vehicleGeo = new RoundedBoxGeometry(2.3, 1.4, 14, 2, 0.12);
  disposables.push(steelMat, glassMat, tramBodyMat, redStripeMat, beamGeo, roofGlassGeo, canopyGeo, railGeo, vehicleGeo);
  const roofGlass = new THREE.Mesh(roofGlassGeo, glassMat);
  roofGlass.position.set(midX, 8.15, centerZ);
  roofGlass.rotation.x = Math.PI / 2;
  group.add(roofGlass);
  for (let zOff = -36; zOff <= 36; zOff += 9) {
    const beam = new THREE.Mesh(beamGeo, steelMat);
    beam.position.set(midX, 8.05, centerZ + zOff);
    group.add(beam);
  }
  // Upper-level tram & bus interchange silhouettes visible through the glazed roof
  [-3.8, 1.4].forEach((vx, idx) => {
    const canopy = new THREE.Mesh(canopyGeo, steelMat); canopy.position.set(midX + vx, 10.6, centerZ);
    const veh = new THREE.Mesh(vehicleGeo, idx === 0 ? tramBodyMat : redStripeMat);
    veh.position.set(midX + vx, 9.25, centerZ + (idx === 0 ? -12 : 14));
    group.add(canopy, veh);
  });
  // Flanking terminus siding rails alongside the outer side-platform walls
  [leftWallX + 1.0, rightWallX - 1.0].forEach((rx) => {
    const r = new THREE.Mesh(railGeo, steelMat);
    r.position.set(rx, 0.14, centerZ);
    group.add(r);
  });
  return {
    updateTimeOfDay(clockSec: number, nightActive: boolean, tod?: TimeOfDayId, dyn = false): void {
      const st = computeSkylightDaylightState(clockSec, nightActive, tod, dyn);
      glassMat.color.setHex(st.glassTintHex);
      glassMat.emissive.setHex(st.glassEmissiveHex);
      glassMat.emissiveIntensity = st.isDaylight ? 0.65 : 0.2;
    },
  };
}
