import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { IM2StationArchitectureProfile } from '../../domain/m2StationArchitectureCatalog';
import {
  ISLAND_HALL_LEFT_WALL_X,
  ISLAND_HALL_RIGHT_WALL_X,
  ISLAND_PLATFORM_CENTER_X,
} from '../stationHallPortals';

const EDGE_PILLAR_ZS = [-34, -17, 0, 17, 34];

export function buildM2WestEastArchitecture(
  group: THREE.Group,
  centerZ: number,
  hallLength: number,
  profile: IM2StationArchitectureProfile,
  disposables: Array<{ dispose(): void }>,
): void {
  const ceilY = 5.42 + profile.hallHeightBoostM;
  if (profile.columnStyle === 'edge_slim') {
    buildSlimEdgePillars(group, centerZ, ceilY, profile, disposables);
  }
  switch (profile.styleId) {
    case 'bemowo_corten_coffers':
    case 'ulrychow_corten_black':
      buildCortenCeilingCoffers(group, centerZ, ceilY, profile, disposables);
      break;
    case 'janusza_green_neon':
      buildJanuszaGreenNeons(group, centerZ, ceilY, profile, disposables);
      break;
    case 'mlynow_wave_bubbles':
      buildMlynowWavyNeonsAndBubbles(group, centerZ, ceilY, profile, disposables);
      break;
    case 'plocka_circuit_copper':
      buildPlockaCircuitNeons(group, centerZ, ceilY, profile, disposables);
      break;
    case 'trocka_triangle_led':
      buildTrockaTriangularLeds(group, centerZ, ceilY, profile, disposables);
      break;
    case 'zacisze_green_grid':
      buildZaciszeFluorescentGrid(group, centerZ, ceilY, profile, disposables);
      break;
    case 'brodno_glass_sidings':
      buildBrodnoSkylightsAndSidings(group, centerZ, hallLength, ceilY, profile, disposables);
      break;
    default:
      buildModernEastWestCeiling(group, centerZ, ceilY, profile, disposables);
      break;
  }
}

function buildSlimEdgePillars(
  group: THREE.Group,
  centerZ: number,
  ceilY: number,
  profile: IM2StationArchitectureProfile,
  disposables: Array<{ dispose(): void }>,
): void {
  const h = Math.max(4.1, ceilY - 1.1);
  const colGeo = new THREE.CylinderGeometry(0.16, 0.18, h, 14);
  const ringGeo = new THREE.CylinderGeometry(0.2, 0.2, 0.14, 14);
  const colMat = new THREE.MeshStandardMaterial({ color: profile.columnHex, roughness: 0.34, metalness: 0.56 });
  const accentMat = new THREE.MeshStandardMaterial({
    color: profile.accentHex, emissive: profile.neonHex, emissiveIntensity: 0.45, roughness: 0.28,
  });
  disposables.push(colGeo, ringGeo, colMat, accentMat);
  for (const zOff of EDGE_PILLAR_ZS) {
    for (const dx of [-2.45, 2.45]) {
      const col = new THREE.Mesh(colGeo, colMat);
      col.position.set(ISLAND_PLATFORM_CENTER_X + dx, 1.1 + h * 0.5, centerZ + zOff);
      const ring = new THREE.Mesh(ringGeo, accentMat);
      ring.position.set(ISLAND_PLATFORM_CENTER_X + dx, 3.8, centerZ + zOff);
      group.add(col, ring);
    }
  }
}

function buildCortenCeilingCoffers(
  group: THREE.Group,
  centerZ: number,
  ceilY: number,
  profile: IM2StationArchitectureProfile,
  disposables: Array<{ dispose(): void }>,
): void {
  const isUlrychow = profile.styleId === 'ulrychow_corten_black';
  const frameMat = new THREE.MeshStandardMaterial({ color: profile.ceilingHex, roughness: 0.52, metalness: 0.36 });
  const glowMat = new THREE.MeshStandardMaterial({
    color: profile.lightTintHex, emissive: profile.neonHex, emissiveIntensity: isUlrychow ? 0.92 : 0.72, roughness: 0.2,
  });
  const cofferGeo = new RoundedBoxGeometry(2.4, 0.24, 4.8, 2, 0.04);
  const panelGeo = new THREE.BoxGeometry(1.9, 0.06, 4.1);
  disposables.push(frameMat, glowMat, cofferGeo, panelGeo);
  for (let zOff = -34; zOff <= 34; zOff += 8.5) {
    for (const bx of [-8.2, -4.9, -1.6]) {
      const box = new THREE.Mesh(cofferGeo, frameMat);
      box.position.set(bx, ceilY - 0.14, centerZ + zOff);
      const lit = new THREE.Mesh(panelGeo, glowMat);
      lit.position.set(bx, ceilY - 0.26, centerZ + zOff);
      group.add(box, lit);
    }
  }
}

function buildJanuszaGreenNeons(
  group: THREE.Group, centerZ: number, ceilY: number, _profile: IM2StationArchitectureProfile, disposables: Array<{ dispose(): void }>,
): void {
  const neonMat = new THREE.MeshStandardMaterial({ color: 0xbbf7d0, emissive: 0x22c55e, emissiveIntensity: 1.15, roughness: 0.18 });
  const copperMat = new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.36, metalness: 0.68 });
  const ceilTubeGeo = new THREE.CylinderGeometry(0.06, 0.06, 74, 10).rotateX(Math.PI / 2);
  const diagTubeGeo = new THREE.CylinderGeometry(0.055, 0.055, 5.2, 10).rotateZ(Math.PI / 2);
  const panelGeo = new RoundedBoxGeometry(1.9, 0.12, 6.2, 2, 0.03);
  disposables.push(neonMat, copperMat, ceilTubeGeo, diagTubeGeo, panelGeo);
  for (const x of [-8.6, -6.2, -3.6, -1.2]) {
    const tube = new THREE.Mesh(ceilTubeGeo, neonMat);
    tube.position.set(x, ceilY - 0.14, centerZ);
    group.add(tube);
  }
  for (let zOff = -32; zOff <= 32; zOff += 12) {
    const diag = new THREE.Mesh(diagTubeGeo, neonMat);
    diag.position.set(ISLAND_PLATFORM_CENTER_X, ceilY - 0.24, centerZ + zOff);
    diag.rotation.y = zOff % 24 === 0 ? 0.42 : -0.42;
    const cop = new THREE.Mesh(panelGeo, copperMat);
    cop.position.set(ISLAND_PLATFORM_CENTER_X, ceilY - 0.06, centerZ + zOff);
    group.add(diag, cop);
  }
  addWallNeonRails(group, centerZ, 4.45, 76, neonMat, disposables);
}

function buildMlynowWavyNeonsAndBubbles(
  group: THREE.Group, centerZ: number, ceilY: number, profile: IM2StationArchitectureProfile, disposables: Array<{ dispose(): void }>,
): void {
  const neonMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: profile.neonHex, emissiveIntensity: 1.12, roughness: 0.18 });
  const bubbleMat = new THREE.MeshStandardMaterial({ color: 0x67e8f9, emissive: 0x06b6d4, emissiveIntensity: 0.85, roughness: 0.2 });
  const segGeo = new THREE.CylinderGeometry(0.06, 0.06, 6.4, 10).rotateX(Math.PI / 2);
  const ringGeo = new THREE.TorusGeometry(0.65, 0.05, 10, 24);
  disposables.push(neonMat, bubbleMat, segGeo, ringGeo);
  for (let i = 0; i < 12; i += 1) {
    const z = centerZ - 33 + i * 6;
    for (const lane of [-7.8, -4.9, -2.0]) {
      const wave = new THREE.Mesh(segGeo, neonMat);
      wave.position.set(lane + Math.sin(i * 0.9) * 0.72, ceilY - 0.18, z);
      wave.rotation.y = Math.cos(i * 0.9) * 0.22;
      group.add(wave);
    }
    if (i % 2 === 0) {
      const rL = new THREE.Mesh(ringGeo, bubbleMat); rL.position.set(ISLAND_HALL_LEFT_WALL_X + 0.34, 3.3, z); rL.rotation.y = Math.PI / 2;
      const rR = new THREE.Mesh(ringGeo, bubbleMat); rR.position.set(ISLAND_HALL_RIGHT_WALL_X - 0.34, 3.3, z); rR.rotation.y = -Math.PI / 2;
      group.add(rL, rR);
    }
  }
}

function buildPlockaCircuitNeons(
  group: THREE.Group, centerZ: number, ceilY: number, profile: IM2StationArchitectureProfile, disposables: Array<{ dispose(): void }>,
): void {
  const traceMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: profile.neonHex, emissiveIntensity: 1.15, roughness: 0.18 });
  const copperMat = new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.32, metalness: 0.72 });
  const traceGeo = new THREE.BoxGeometry(0.11, 0.06, 74);
  const jogGeo = new THREE.BoxGeometry(2.8, 0.06, 0.11);
  const nodeGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.09, 14);
  const beamGeo = new RoundedBoxGeometry(1.1, 0.14, 74, 2, 0.03);
  disposables.push(traceMat, copperMat, traceGeo, jogGeo, nodeGeo, beamGeo);
  for (const x of [-8.2, -5.8, -4.0, -1.6]) {
    const trace = new THREE.Mesh(traceGeo, traceMat); trace.position.set(x, ceilY - 0.14, centerZ);
    group.add(trace);
  }
  const copperSpine = new THREE.Mesh(beamGeo, copperMat);
  copperSpine.position.set(ISLAND_PLATFORM_CENTER_X, ceilY - 0.06, centerZ);
  group.add(copperSpine);
  for (let zOff = -30; zOff <= 30; zOff += 12) {
    const jog = new THREE.Mesh(jogGeo, traceMat); jog.position.set(ISLAND_PLATFORM_CENTER_X, ceilY - 0.15, centerZ + zOff); jog.rotation.y = 0.52;
    const node = new THREE.Mesh(nodeGeo, traceMat); node.position.set(ISLAND_PLATFORM_CENTER_X + (zOff % 24 === 0 ? 1.1 : -1.1), ceilY - 0.15, centerZ + zOff);
    group.add(jog, node);
  }
  addWallNeonRails(group, centerZ, 4.35, 76, traceMat, disposables);
}

function buildTrockaTriangularLeds(
  group: THREE.Group, centerZ: number, ceilY: number, profile: IM2StationArchitectureProfile, disposables: Array<{ dispose(): void }>,
): void {
  const triGeo = new THREE.CylinderGeometry(1.45, 1.45, 0.09, 3);
  const frameGeo = new THREE.CylinderGeometry(1.68, 1.68, 0.14, 3);
  const ledMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: profile.neonHex, emissiveIntensity: 0.96, roughness: 0.18 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e232b, roughness: 0.54, metalness: 0.35 });
  disposables.push(triGeo, frameGeo, ledMat, frameMat);
  for (let zOff = -34; zOff <= 34; zOff += 8.5) {
    for (const tx of [-7.9, -4.9, -1.9]) {
      const frame = new THREE.Mesh(frameGeo, frameMat); frame.position.set(tx, ceilY - 0.08, centerZ + zOff); frame.rotation.y = (zOff + tx) * 0.3;
      const led = new THREE.Mesh(triGeo, ledMat); led.position.set(tx, ceilY - 0.13, centerZ + zOff); led.rotation.y = frame.rotation.y;
      group.add(frame, led);
    }
  }
}

function buildZaciszeFluorescentGrid(
  group: THREE.Group, centerZ: number, ceilY: number, profile: IM2StationArchitectureProfile, disposables: Array<{ dispose(): void }>,
): void {
  const tubeMat = new THREE.MeshStandardMaterial({ color: 0xecfdf5, emissive: 0xecfdf5, emissiveIntensity: 0.92, roughness: 0.2 });
  const accentMat = new THREE.MeshStandardMaterial({ color: profile.accentHex, emissive: profile.neonHex, emissiveIntensity: 0.42, roughness: 0.3 });
  const longGeo = new THREE.BoxGeometry(0.14, 0.07, 74);
  const crossGeo = new THREE.BoxGeometry(11.6, 0.07, 0.14);
  disposables.push(tubeMat, accentMat, longGeo, crossGeo);
  for (const x of [-8.8, -6.2, -3.6, -1.0]) {
    const bar = new THREE.Mesh(longGeo, tubeMat); bar.position.set(x, ceilY - 0.12, centerZ);
    group.add(bar);
  }
  for (let zOff = -35; zOff <= 35; zOff += 7) {
    const cross = new THREE.Mesh(crossGeo, zOff % 14 === 0 ? accentMat : tubeMat);
    cross.position.set(ISLAND_PLATFORM_CENTER_X, ceilY - 0.14, centerZ + zOff);
    group.add(cross);
  }
}

function buildBrodnoSkylightsAndSidings(
  group: THREE.Group, centerZ: number, hallLength: number, ceilY: number, _profile: IM2StationArchitectureProfile, disposables: Array<{ dispose(): void }>,
): void {
  const glassMat = new THREE.MeshStandardMaterial({ color: 0xf0f9ff, emissive: 0xe0f2fe, emissiveIntensity: 0.88, roughness: 0.14 });
  const silverMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.28, metalness: 0.62 });
  const railMat = new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.34, metalness: 0.82 });
  const skyGeo = new THREE.BoxGeometry(2.6, 0.08, 7.2);
  const mullionGeo = new THREE.BoxGeometry(12.2, 0.22, 0.24);
  const sidingRailGeo = new THREE.BoxGeometry(0.08, 0.14, 34);
  disposables.push(glassMat, silverMat, railMat, skyGeo, mullionGeo, sidingRailGeo);
  for (let zOff = -32; zOff <= 32; zOff += 10.5) {
    for (const sx of [-7.6, -2.2]) {
      const sky = new THREE.Mesh(skyGeo, glassMat); sky.position.set(sx, ceilY - 0.06, centerZ + zOff);
      group.add(sky);
    }
    const mullion = new THREE.Mesh(mullionGeo, silverMat); mullion.position.set(ISLAND_PLATFORM_CENTER_X, ceilY - 0.16, centerZ + zOff + 5.2);
    group.add(mullion);
  }
  // Visible turnback/stabling siding rails extending beyond platform end
  const sidingZ = centerZ - hallLength * 0.5 - 16;
  for (const trackCenter of [-9.4, -4.9, 0.0]) {
    const rA = new THREE.Mesh(sidingRailGeo, railMat); rA.position.set(trackCenter - 0.72, 0.09, sidingZ);
    const rB = new THREE.Mesh(sidingRailGeo, railMat); rB.position.set(trackCenter + 0.72, 0.09, sidingZ);
    group.add(rA, rB);
  }
}

function buildModernEastWestCeiling(
  group: THREE.Group, centerZ: number, ceilY: number, profile: IM2StationArchitectureProfile, disposables: Array<{ dispose(): void }>,
): void {
  const panelMat = new THREE.MeshStandardMaterial({ color: profile.ceilingHex, roughness: 0.42, metalness: 0.32 });
  const accentMat = new THREE.MeshStandardMaterial({ color: profile.accentHex, emissive: profile.neonHex, emissiveIntensity: 0.68, roughness: 0.24 });
  const panelGeo = new RoundedBoxGeometry(2.2, 0.16, 6.4, 2, 0.03);
  const stripGeo = new THREE.BoxGeometry(0.18, 0.08, 74);
  disposables.push(panelMat, accentMat, panelGeo, stripGeo);
  for (let zOff = -32; zOff <= 32; zOff += 10.5) {
    for (const px of [-7.8, -4.9, -2.0]) {
      const p = new THREE.Mesh(panelGeo, zOff % 21 === 0 ? accentMat : panelMat);
      p.position.set(px, ceilY - 0.12, centerZ + zOff);
      group.add(p);
    }
  }
  for (const lx of [-8.8, -1.0]) {
    const s = new THREE.Mesh(stripGeo, accentMat); s.position.set(lx, ceilY - 0.08, centerZ);
    group.add(s);
  }
}

function addWallNeonRails(
  group: THREE.Group, centerZ: number, y: number, len: number, mat: THREE.MeshStandardMaterial, disposables: Array<{ dispose(): void }>,
): void {
  const railGeo = new THREE.CylinderGeometry(0.045, 0.045, len, 8).rotateX(Math.PI / 2);
  disposables.push(railGeo);
  const left = new THREE.Mesh(railGeo, mat); left.position.set(ISLAND_HALL_LEFT_WALL_X + 0.34, y, centerZ);
  const right = new THREE.Mesh(railGeo, mat); right.position.set(ISLAND_HALL_RIGHT_WALL_X - 0.34, y, centerZ);
  group.add(left, right);
}
