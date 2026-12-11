import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  computeWilsonaDynamicDomeColor,
  type IM1StationArchitectureProfile,
} from '../../domain/m1StationArchitectureCatalog';
import type { IStationSpec, PlatformLayout } from '../../domain/types';
import {
  ISLAND_HALL_LEFT_WALL_X,
  ISLAND_HALL_RIGHT_WALL_X,
  ISLAND_PLATFORM_CENTER_X,
  SIDE_HALL_LEFT_WALL_X,
  SIDE_HALL_RIGHT_WALL_X,
} from '../stationHallPortals';
import {
  buildGdanskiGlassSteelHall,
  buildMarymontSingleMezzanineHall,
  buildMlocinyInterchangeHall,
  buildPolitechnikaBarrelVaultHall,
  buildStareBielanySkylightCoffers,
  buildWilanowskaMezzanineHall,
} from './m1LandmarkStationsBuilder';
import type { IStationDynamicLightController } from './stationWave2Architecture';

export interface IM1DynamicStationController extends IStationDynamicLightController {
  updateAnimation?(elapsedSec: number, nightServiceActive: boolean): void;
}

function hallBounds(layout: PlatformLayout) {
  const leftWallX = layout === 'island' ? ISLAND_HALL_LEFT_WALL_X : SIDE_HALL_LEFT_WALL_X;
  const rightWallX = layout === 'island' ? ISLAND_HALL_RIGHT_WALL_X : SIDE_HALL_RIGHT_WALL_X;
  return { leftWallX, rightWallX, midX: (leftWallX + rightWallX) * 0.5, spanW: rightWallX - leftWallX };
}

export function buildM1StationArchitecture(
  group: THREE.Group,
  station: IStationSpec,
  layout: PlatformLayout,
  centerZ: number,
  hallLength: number,
  profile: IM1StationArchitectureProfile,
  disposables: Array<{ dispose(): void }>,
): IM1DynamicStationController | null {
  switch (profile.styleId) {
    case 'kabaty_low_stp': buildKabatyLowFluorescentHall(group, layout, centerZ, hallLength, disposables); return null;
    case 'wilanowska_mezzanine': buildWilanowskaMezzanineHall(group, layout, centerZ, profile, disposables); return null;
    case 'pole_mokotowskie_span': buildPoleMokotowskieOpenSpan(group, layout, centerZ, profile, disposables); return null;
    case 'politechnika_vault': buildPolitechnikaBarrelVaultHall(group, layout, centerZ, profile, disposables); return null;
    case 'centrum_side_mezzanine': buildCentrumCrossBridges(group, layout, centerZ, disposables); return null;
    case 'swietokrzyska_slats': buildSwietokrzyskaAluminumSlats(group, layout, centerZ, profile, disposables); return null;
    case 'ratusz_led_cassettes': buildRatuszLedCassettes(group, layout, centerZ, profile, disposables); return null;
    case 'gdanski_glass_steel': buildGdanskiGlassSteelHall(group, layout, centerZ, disposables); return null;
    case 'wilsona_elliptical_dome': return buildWilsonaColorCyclingDome(group, layout, centerZ, profile.hallHeightBoostM, disposables);
    case 'marymont_single_mezzanine': buildMarymontSingleMezzanineHall(group, layout, centerZ, profile, disposables); return null;
    case 'slodowiec_wood_acoustic': buildSlodowiecWoodAcousticCeiling(group, layout, centerZ, disposables); return null;
    case 'bielany_skylight_coffers': return buildStareBielanySkylightCoffers(group, layout, centerZ, profile, disposables);
    case 'wawrzyszew_metal_louvers': buildWawrzyszewMetalLouvers(group, station, layout, centerZ, profile, disposables); return null;
    case 'mlociny_glass_interchange': return buildMlocinyInterchangeHall(group, layout, centerZ, disposables);
    default: buildClassicM1ColorAccents(group, layout, centerZ, profile, disposables); return null;
  }
}

function buildKabatyLowFluorescentHall(
  group: THREE.Group, layout: PlatformLayout, centerZ: number, hallLength: number, disposables: Array<{ dispose(): void }>,
): void {
  const { midX } = hallBounds(layout);
  const tubeMat = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xf8fafc, emissiveIntensity: 0.72, roughness: 0.18 });
  const housingMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.35, metalness: 0.45 });
  const portalMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x38bdf8, emissiveIntensity: 0.45, roughness: 0.35 });
  const housingGeo = new THREE.BoxGeometry(0.42, 0.14, 78);
  const tubeGeo = new THREE.BoxGeometry(0.24, 0.06, 77);
  const stpHeaderGeo = new RoundedBoxGeometry(6.8, 0.62, 0.24, 2, 0.04);
  disposables.push(tubeMat, housingMat, portalMat, housingGeo, tubeGeo, stpHeaderGeo);
  [-8.6, -4.9, -1.2].forEach((x) => {
    const h = new THREE.Mesh(housingGeo, housingMat); h.position.set(x, 5.36, centerZ);
    const t = new THREE.Mesh(tubeGeo, tubeMat); t.position.set(x, 5.27, centerZ);
    group.add(h, t);
  });
  const stpBanner = new THREE.Mesh(stpHeaderGeo, portalMat);
  stpBanner.position.set(midX, 4.78, centerZ + hallLength * 0.5 - 0.6);
  group.add(stpBanner);
}

function buildClassicM1ColorAccents(
  group: THREE.Group, layout: PlatformLayout, centerZ: number, profile: IM1StationArchitectureProfile,
  disposables: Array<{ dispose(): void }>,
): void {
  const { leftWallX, rightWallX, midX, spanW } = hallBounds(layout);
  const pilasterMat = new THREE.MeshStandardMaterial({ color: profile.wallSecondaryHex, roughness: 0.42, metalness: 0.28 });
  const accentMat = new THREE.MeshStandardMaterial({ color: profile.accentHex, emissive: profile.accentHex, emissiveIntensity: 0.22, roughness: 0.36 });
  const pilasterGeo = new THREE.BoxGeometry(0.22, 4.9, 0.65);
  const cofferGeo = new THREE.BoxGeometry(spanW - 1.4, 0.16, 0.48);
  const collarGeo = new THREE.CylinderGeometry(0.36, 0.38, 1.35, 16);
  disposables.push(pilasterMat, accentMat, pilasterGeo, cofferGeo, collarGeo);
  for (let zOff = -36; zOff <= 36; zOff += 12) {
    const lp = new THREE.Mesh(pilasterGeo, pilasterMat); lp.position.set(leftWallX + 0.26, 2.55, centerZ + zOff);
    const rp = new THREE.Mesh(pilasterGeo, pilasterMat); rp.position.set(rightWallX - 0.26, 2.55, centerZ + zOff);
    const cof = new THREE.Mesh(cofferGeo, pilasterMat); cof.position.set(midX, 5.42 + profile.hallHeightBoostM, centerZ + zOff);
    group.add(lp, rp, cof);
    if (profile.columnLayout === 'center_row') {
      const collar = new THREE.Mesh(collarGeo, accentMat);
      collar.position.set(ISLAND_PLATFORM_CENTER_X, 2.65, centerZ + zOff);
      group.add(collar);
    }
  }
}

function buildPoleMokotowskieOpenSpan(
  group: THREE.Group, layout: PlatformLayout, centerZ: number, profile: IM1StationArchitectureProfile,
  disposables: Array<{ dispose(): void }>,
): void {
  const { midX, spanW } = hallBounds(layout);
  const ribMat = new THREE.MeshStandardMaterial({ color: profile.accentHex, roughness: 0.34, metalness: 0.62 });
  const panelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55, metalness: 0.16 });
  const ribGeo = new RoundedBoxGeometry(spanW - 0.8, 0.28, 0.38, 2, 0.04);
  const panelGeo = new THREE.BoxGeometry(spanW - 2.4, 0.12, 6.2);
  disposables.push(ribMat, panelMat, ribGeo, panelGeo);
  for (let zOff = -36; zOff <= 36; zOff += 8) {
    const rib = new THREE.Mesh(ribGeo, ribMat); rib.position.set(midX, 6.45, centerZ + zOff);
    group.add(rib);
    if (zOff < 36) {
      const p = new THREE.Mesh(panelGeo, panelMat); p.position.set(midX, 6.56, centerZ + zOff + 4);
      group.add(p);
    }
  }
}

function buildCentrumCrossBridges(
  group: THREE.Group, layout: PlatformLayout, centerZ: number, disposables: Array<{ dispose(): void }>,
): void {
  const { midX, spanW } = hallBounds(layout);
  const graphiteMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.44, metalness: 0.58 });
  const alumMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.78 });
  const bridgeGeo = new RoundedBoxGeometry(spanW - 1.2, 0.34, 4.2, 2, 0.04);
  const railGeo = new THREE.BoxGeometry(spanW - 1.4, 1.05, 0.12);
  disposables.push(graphiteMat, alumMat, bridgeGeo, railGeo);
  [-22, 22].forEach((zOff) => {
    const bridge = new THREE.Mesh(bridgeGeo, graphiteMat); bridge.position.set(midX, 4.52, centerZ + zOff);
    const railF = new THREE.Mesh(railGeo, alumMat); railF.position.set(midX, 5.18, centerZ + zOff + 2.0);
    const railB = new THREE.Mesh(railGeo, alumMat); railB.position.set(midX, 5.18, centerZ + zOff - 2.0);
    group.add(bridge, railF, railB);
  });
}

function buildSwietokrzyskaAluminumSlats(
  group: THREE.Group, layout: PlatformLayout, centerZ: number, profile: IM1StationArchitectureProfile,
  disposables: Array<{ dispose(): void }>,
): void {
  const { leftWallX, rightWallX, midX, spanW } = hallBounds(layout);
  const alumMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.28, metalness: 0.82 });
  const navyMat = new THREE.MeshStandardMaterial({ color: profile.wallSecondaryHex, roughness: 0.36, metalness: 0.48 });
  const slatGeo = new THREE.BoxGeometry(0.16, 0.14, 80);
  const bandGeo = new THREE.BoxGeometry(0.14, 0.52, 82);
  disposables.push(alumMat, navyMat, slatGeo, bandGeo);
  const slatCount = 12;
  for (let i = 0; i < slatCount; i += 1) {
    const x = leftWallX + 1.0 + (i / (slatCount - 1)) * (spanW - 2.0);
    const slat = new THREE.Mesh(slatGeo, alumMat); slat.position.set(x, 5.34, centerZ);
    group.add(slat);
  }
  const lb = new THREE.Mesh(bandGeo, navyMat); lb.position.set(leftWallX + 0.26, 4.65, centerZ);
  const rb = new THREE.Mesh(bandGeo, navyMat); rb.position.set(rightWallX - 0.26, 4.65, centerZ);
  const portal = new THREE.Mesh(new RoundedBoxGeometry(4.2, 0.32, 0.32, 2, 0.04), navyMat);
  portal.position.set(midX, 4.88, centerZ + 12);
  disposables.push(portal.geometry);
  group.add(lb, rb, portal);
}

function buildRatuszLedCassettes(
  group: THREE.Group, layout: PlatformLayout, centerZ: number, profile: IM1StationArchitectureProfile,
  disposables: Array<{ dispose(): void }>,
): void {
  const { midX, spanW } = hallBounds(layout);
  const frameMat = new THREE.MeshStandardMaterial({ color: profile.wallBaseHex, roughness: 0.38, metalness: 0.56 });
  const ledMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0xbae6fd, emissiveIntensity: 0.62, roughness: 0.22 });
  const cassetteGeo = new RoundedBoxGeometry(3.2, 0.12, 3.2, 2, 0.03);
  const barGeo = new THREE.BoxGeometry(spanW - 1.2, 0.14, 0.22);
  disposables.push(frameMat, ledMat, cassetteGeo, barGeo);
  for (let zOff = -32; zOff <= 32; zOff += 8) {
    const bar = new THREE.Mesh(barGeo, frameMat); bar.position.set(midX, 5.56, centerZ + zOff);
    group.add(bar);
    [-4.2, 0, 4.2].forEach((dx) => {
      const c = new THREE.Mesh(cassetteGeo, ledMat); c.position.set(midX + dx, 5.66, centerZ + zOff + 4);
      group.add(c);
    });
  }
}

function buildWilsonaColorCyclingDome(
  group: THREE.Group, layout: PlatformLayout, centerZ: number, heightBonusM: number,
  disposables: Array<{ dispose(): void }>,
): IM1DynamicStationController {
  const { midX } = hallBounds(layout);
  const domeGroup = new THREE.Group();
  domeGroup.name = 'PlacWilsonaEllipticalDomeM1';
  domeGroup.position.set(layout === 'island' ? ISLAND_PLATFORM_CENTER_X : midX, 5.5 + heightBonusM, centerZ);
  domeGroup.scale.set(1.08, 0.36, 2.5);
  const shellGeo = new THREE.SphereGeometry(4.5, 36, 18, 0, Math.PI * 2, 0, Math.PI * 0.55);
  const coreGeo = new THREE.SphereGeometry(2.95, 32, 16, 0, Math.PI * 2, 0, Math.PI * 0.5);
  const ringGeo = new THREE.TorusGeometry(4.35, 0.16, 14, 48);
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x64748b, emissive: 0x38bdf8, emissiveIntensity: 0.38, roughness: 0.52, metalness: 0.22, side: THREE.DoubleSide });
  const coreMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x8b5cf6, emissiveIntensity: 0.68, roughness: 0.24, side: THREE.DoubleSide });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, emissive: 0xf59e0b, emissiveIntensity: 0.45, roughness: 0.26, metalness: 0.78 });
  disposables.push(shellGeo, coreGeo, ringGeo, concreteMat, coreMat, steelMat);
  const shell = new THREE.Mesh(shellGeo, concreteMat);
  const core = new THREE.Mesh(coreGeo, coreMat); core.position.y = 0.2;
  const ring = new THREE.Mesh(ringGeo, steelMat); ring.rotation.x = Math.PI / 2;
  domeGroup.add(shell, core, ring);
  group.add(domeGroup);
  const applyCycle = (tSec: number, nightActive: boolean): void => {
    const pal = computeWilsonaDynamicDomeColor(tSec, nightActive);
    concreteMat.emissive.setHex(pal.coreHex);
    concreteMat.emissiveIntensity = pal.emissiveIntensity * 0.52;
    coreMat.emissive.setHex(pal.coreHex);
    coreMat.emissiveIntensity = pal.emissiveIntensity;
    steelMat.emissive.setHex(pal.rimHex);
    steelMat.emissiveIntensity = pal.emissiveIntensity * 0.65;
  };
  return {
    updateTimeOfDay(clockSec: number, nightActive: boolean): void { applyCycle(clockSec * 0.15, nightActive); },
    updateAnimation(elapsedSec: number, nightActive: boolean): void { applyCycle(elapsedSec, nightActive); },
  };
}

function buildSlodowiecWoodAcousticCeiling(
  group: THREE.Group, layout: PlatformLayout, centerZ: number, disposables: Array<{ dispose(): void }>,
): void {
  const { midX, spanW } = hallBounds(layout);
  const woodMat = new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.68, metalness: 0.06 });
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.84, metalness: 0.08 });
  const slatGeo = new RoundedBoxGeometry(spanW - 1.6, 0.14, 1.35, 2, 0.03);
  const beamGeo = new THREE.BoxGeometry(0.42, 0.34, 80);
  disposables.push(woodMat, concreteMat, slatGeo, beamGeo);
  for (let zOff = -36; zOff <= 36; zOff += 2.6) {
    const panel = new THREE.Mesh(slatGeo, woodMat);
    panel.position.set(midX, 5.74, centerZ + zOff);
    group.add(panel);
  }
  [-4.2, 4.2].forEach((dx) => {
    const beam = new THREE.Mesh(beamGeo, concreteMat);
    beam.position.set(midX + dx, 5.56, centerZ);
    group.add(beam);
  });
}

function buildWawrzyszewMetalLouvers(
  group: THREE.Group, _station: IStationSpec, layout: PlatformLayout, centerZ: number,
  profile: IM1StationArchitectureProfile, disposables: Array<{ dispose(): void }>,
): void {
  const { leftWallX, rightWallX, midX, spanW } = hallBounds(layout);
  const louverMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.32, metalness: 0.78 });
  const navyBandMat = new THREE.MeshStandardMaterial({ color: profile.wallSecondaryHex, roughness: 0.36, metalness: 0.32 });
  const louverGeo = new THREE.BoxGeometry(spanW - 1.0, 0.24, 0.09);
  const navyBandGeo = new THREE.BoxGeometry(0.14, 0.68, 84);
  disposables.push(louverMat, navyBandMat, louverGeo, navyBandGeo);
  for (let zOff = -38; zOff <= 38; zOff += 1.9) {
    const louver = new THREE.Mesh(louverGeo, louverMat);
    louver.position.set(midX, 5.88, centerZ + zOff);
    louver.rotation.x = 0.26;
    group.add(louver);
  }
  const lb = new THREE.Mesh(navyBandGeo, navyBandMat); lb.position.set(leftWallX + 0.26, 3.25, centerZ);
  const rb = new THREE.Mesh(navyBandGeo, navyBandMat); rb.position.set(rightWallX - 0.26, 3.25, centerZ);
  group.add(lb, rb);
}
