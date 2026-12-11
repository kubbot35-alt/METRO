import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { IM2StationArchitectureProfile } from '../../domain/m2StationArchitectureCatalog';
import {
  ISLAND_HALL_LEFT_WALL_X,
  ISLAND_HALL_RIGHT_WALL_X,
  ISLAND_PLATFORM_CENTER_X,
} from '../stationHallPortals';

const V_PILLAR_Z_OFFSETS = [-36, -24, -12, 0, 12, 24, 36];

export function buildM2CentralFangorArchitecture(
  group: THREE.Group,
  centerZ: number,
  hallLength: number,
  profile: IM2StationArchitectureProfile,
  disposables: Array<{ dispose(): void }>,
): void {
  const ceilY = 5.42 + profile.hallHeightBoostM;
  buildFangorVYPillars(group, centerZ, ceilY, profile, disposables);
  buildFangorColoredCeilingPanels(group, centerZ, ceilY, profile, disposables);
  if (profile.styleId === 'stadion_fangor_lime_m3') {
    buildStadionNarodowyTwinPlatformM3Bay(group, centerZ, hallLength, ceilY, profile, disposables);
  }
}

function buildFangorVYPillars(
  group: THREE.Group,
  centerZ: number,
  ceilY: number,
  profile: IM2StationArchitectureProfile,
  disposables: Array<{ dispose(): void }>,
): void {
  const pillarMat = new THREE.MeshStandardMaterial({ color: profile.columnHex, roughness: 0.34, metalness: 0.42 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: profile.accentHex,
    emissive: profile.neonHex,
    emissiveIntensity: 0.32,
    roughness: 0.28,
    metalness: 0.25,
  });
  const baseGeo = new RoundedBoxGeometry(0.72, 0.26, 0.72, 2, 0.04);
  const stemGeo = new THREE.CylinderGeometry(0.24, 0.28, 1.85, 16);
  const armLen = Math.max(2.6, ceilY - 2.45);
  const armGeo = new THREE.CylinderGeometry(0.17, 0.21, armLen, 14);
  const capGeo = new RoundedBoxGeometry(2.65, 0.24, 0.56, 2, 0.04);
  const collarGeo = new THREE.CylinderGeometry(0.285, 0.285, 0.14, 16);
  disposables.push(pillarMat, accentMat, baseGeo, stemGeo, armGeo, capGeo, collarGeo);

  const px = ISLAND_PLATFORM_CENTER_X;
  for (const zOff of V_PILLAR_Z_OFFSETS) {
    const z = centerZ + zOff;
    const base = new THREE.Mesh(baseGeo, pillarMat); base.position.set(px, 1.21, z);
    const stem = new THREE.Mesh(stemGeo, pillarMat); stem.position.set(px, 2.22, z);
    const collar = new THREE.Mesh(collarGeo, accentMat); collar.position.set(px, 3.05, z);
    const armL = new THREE.Mesh(armGeo, pillarMat);
    armL.position.set(px - 0.62, 3.0 + armLen * 0.46, z);
    armL.rotation.z = 0.29;
    const armR = new THREE.Mesh(armGeo, pillarMat);
    armR.position.set(px + 0.62, 3.0 + armLen * 0.46, z);
    armR.rotation.z = -0.29;
    const cap = new THREE.Mesh(capGeo, pillarMat);
    cap.position.set(px, ceilY - 0.08, z);
    group.add(base, stem, collar, armL, armR, cap);
  }
}

function buildFangorColoredCeilingPanels(
  group: THREE.Group,
  centerZ: number,
  ceilY: number,
  profile: IM2StationArchitectureProfile,
  disposables: Array<{ dispose(): void }>,
): void {
  const midX = (ISLAND_HALL_LEFT_WALL_X + ISLAND_HALL_RIGHT_WALL_X) * 0.5;
  const baffleMat = new THREE.MeshStandardMaterial({
    color: profile.ceilingHex,
    emissive: profile.wallBaseHex,
    emissiveIntensity: 0.22,
    roughness: 0.42,
    metalness: 0.28,
  });
  const glowMat = new THREE.MeshStandardMaterial({
    color: profile.lightTintHex,
    emissive: profile.neonHex,
    emissiveIntensity: 0.72,
    roughness: 0.22,
  });
  const baffleGeo = new RoundedBoxGeometry(2.1, 0.16, 8.4, 2, 0.03);
  const glowGeo = new THREE.BoxGeometry(0.28, 0.08, 76);
  const crossRibGeo = new THREE.BoxGeometry(ISLAND_HALL_RIGHT_WALL_X - ISLAND_HALL_LEFT_WALL_X - 1.4, 0.14, 0.24);
  disposables.push(baffleMat, glowMat, baffleGeo, glowGeo, crossRibGeo);

  for (const gx of [-8.8, -4.9, -1.0]) {
    const strip = new THREE.Mesh(glowGeo, glowMat);
    strip.position.set(gx, ceilY - 0.02, centerZ);
    group.add(strip);
  }
  for (let zOff = -32; zOff <= 32; zOff += 16) {
    for (const bx of [-7.2, -2.6]) {
      const baffle = new THREE.Mesh(baffleGeo, baffleMat);
      baffle.position.set(bx, ceilY - 0.14, centerZ + zOff);
      group.add(baffle);
    }
    const rib = new THREE.Mesh(crossRibGeo, baffleMat);
    rib.position.set(midX, ceilY - 0.06, centerZ + zOff + 8);
    group.add(rib);
  }
}

function buildStadionNarodowyTwinPlatformM3Bay(
  group: THREE.Group,
  centerZ: number,
  hallLength: number,
  ceilY: number,
  profile: IM2StationArchitectureProfile,
  disposables: Array<{ dispose(): void }>,
): void {
  const bayLen = Math.min(hallLength - 14, 92);
  const concMat = new THREE.MeshStandardMaterial({ color: 0xb8c0c8, roughness: 0.58, metalness: 0.14 });
  const limeMat = new THREE.MeshStandardMaterial({
    color: profile.accentHex,
    emissive: profile.neonHex,
    emissiveIntensity: 0.42,
    roughness: 0.3,
  });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.35, metalness: 0.78 });
  const deckGeo = new THREE.BoxGeometry(4.4, 0.96, bayLen);
  const fasciaGeo = new THREE.BoxGeometry(0.2, 0.34, bayLen);
  const railGeo = new THREE.BoxGeometry(0.08, 0.14, bayLen);
  const trussGeo = new THREE.CylinderGeometry(0.11, 0.11, 14.5, 10).rotateZ(Math.PI / 2);
  disposables.push(concMat, limeMat, railMat, deckGeo, fasciaGeo, railGeo, trussGeo);

  // Adjacent second island platform & extra M3 reserve track visible to the left of opposite track
  const m3PlatformX = ISLAND_HALL_LEFT_WALL_X + 2.55;
  const deck = new THREE.Mesh(deckGeo, concMat);
  deck.position.set(m3PlatformX, 0.54, centerZ);
  const limeEdge = new THREE.Mesh(fasciaGeo, limeMat);
  limeEdge.position.set(m3PlatformX + 2.15, 0.96, centerZ);
  const m3RailA = new THREE.Mesh(railGeo, railMat);
  m3RailA.position.set(ISLAND_HALL_LEFT_WALL_X + 0.52, 0.09, centerZ);
  const m3RailB = new THREE.Mesh(railGeo, railMat);
  m3RailB.position.set(ISLAND_HALL_LEFT_WALL_X + 1.95, 0.09, centerZ);
  group.add(deck, limeEdge, m3RailA, m3RailB);

  for (let zOff = -36; zOff <= 36; zOff += 18) {
    const truss = new THREE.Mesh(trussGeo, limeMat);
    truss.position.set(ISLAND_PLATFORM_CENTER_X, ceilY - 0.2, centerZ + zOff);
    group.add(truss);
  }
}
