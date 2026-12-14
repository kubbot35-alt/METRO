import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { DEPOT_HALL_BAY_LATERAL_X_M } from '../../domain/depotHallSystem';

function createServiceBoardTexture(maxAniso: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 384;
  const ctx = c.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 512, 384);
    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(0, 0, 512, 54);
    ctx.fillStyle = '#090d16';
    ctx.font = 'bold 28px "Inter", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('TABLICA SERWISOWA · STP KABATY', 256, 36);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 22px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('KANAŁ REWIZYJNY #1 · PRZEGLĄD P1', 26, 98);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 20px "JetBrains Mono", monospace';
    ctx.fillText('• KLOCKI I TARCZE HAMULCOWE', 26, 148);
    ctx.fillText('• FALOWNIKI I NAPĘD TRAKCYJNY', 26, 188);
    ctx.fillText('• MYJNIA I KONSERWACJA NADWOZIA', 26, 228);
    ctx.fillStyle = '#10b981';
    ctx.fillRect(26, 276, 460, 74);
    ctx.fillStyle = '#052e16';
    ctx.font = 'bold 24px "Inter", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('[E] WYKONAJ PRZEGLĄD TECHNICZNY', 256, 322);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAniso);
  return tex;
}

export function addInspectionPitCraneAndServiceBoard(
  root: THREE.Group,
  surfY: number,
  maxAniso: number,
  disposables: Array<{ dispose(): void }>,
): void {
  const bayX = DEPOT_HALL_BAY_LATERAL_X_M;
  addIlluminatedInspectionPit(root, bayX, surfY, disposables);
  addYellowOverheadBridgeCrane(root, surfY, disposables);
  addInteractiveServiceBoard(root, bayX, surfY, maxAniso, disposables);
}

function addIlluminatedInspectionPit(
  root: THREE.Group,
  bayX: number,
  surfY: number,
  disposables: Array<{ dispose(): void }>,
): void {
  const pitWallMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.76, metalness: 0.16, side: THREE.DoubleSide });
  const pitLedMat = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, emissive: 0x7dd3fc, emissiveIntensity: 0.58, roughness: 0.25 });
  const curbYellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.42, metalness: 0.18, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
  const pitLen = 104;
  const pitZ = 122;
  const pitFloorGeo = new RoundedBoxGeometry(1.16, 0.08, pitLen, 2, 0.015);
  const pitLedGeo = new RoundedBoxGeometry(0.06, 0.06, pitLen - 4, 2, 0.01);
  const curbGeo = new RoundedBoxGeometry(0.14, 0.04, pitLen, 2, 0.01);
  const stepGeo = new RoundedBoxGeometry(1.1, 0.18, 0.36, 2, 0.02);
  disposables.push(pitWallMat, pitLedMat, curbYellowMat, pitFloorGeo, pitLedGeo, curbGeo, stepGeo);

  const floor = new THREE.Mesh(pitFloorGeo, pitWallMat);
  floor.position.set(bayX, surfY - 0.12, pitZ);
  const ledL = new THREE.Mesh(pitLedGeo, pitLedMat);
  ledL.position.set(bayX - 0.56, surfY - 0.02, pitZ);
  const ledR = new THREE.Mesh(pitLedGeo, pitLedMat);
  ledR.position.set(bayX + 0.56, surfY - 0.02, pitZ);
  const curbL = new THREE.Mesh(curbGeo, curbYellowMat);
  curbL.position.set(bayX - 0.96, surfY + 0.015, pitZ);
  const curbR = new THREE.Mesh(curbGeo, curbYellowMat);
  curbR.position.set(bayX + 0.96, surfY + 0.015, pitZ);
  root.add(floor, ledL, ledR, curbL, curbR);

  for (let i = 0; i < 3; i += 1) {
    const step = new THREE.Mesh(stepGeo, pitWallMat);
    step.position.set(bayX, surfY - 0.04 - i * 0.03, 70.5 + i * 0.42);
    root.add(step);
  }
}

function addYellowOverheadBridgeCrane(
  root: THREE.Group,
  surfY: number,
  disposables: Array<{ dispose(): void }>,
): void {
  const craneYellowMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.36, metalness: 0.42 });
  const craneDarkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.45, metalness: 0.68 });
  const beamGeo = new RoundedBoxGeometry(16.8, 0.58, 0.42, 2, 0.04);
  const railGeo = new RoundedBoxGeometry(0.28, 0.32, 106, 2, 0.03);
  const trolleyGeo = new RoundedBoxGeometry(1.5, 0.55, 1.35, 2, 0.04);
  const hookCableGeo = new THREE.CylinderGeometry(0.028, 0.028, 1.4, 8);
  const hookBlockGeo = new RoundedBoxGeometry(0.32, 0.38, 0.22, 2, 0.03);
  disposables.push(craneYellowMat, craneDarkMat, beamGeo, railGeo, trolleyGeo, hookCableGeo, hookBlockGeo);

  const craneZ = 98;
  const craneY = surfY + 6.72;
  const beamA = new THREE.Mesh(beamGeo, craneYellowMat); beamA.position.set(-9.75, craneY, craneZ - 0.6);
  const beamB = new THREE.Mesh(beamGeo, craneYellowMat); beamB.position.set(-9.75, craneY, craneZ + 0.6);
  const railL = new THREE.Mesh(railGeo, craneYellowMat); railL.position.set(-18.0, craneY - 0.36, 122);
  const railR = new THREE.Mesh(railGeo, craneYellowMat); railR.position.set(-1.5, craneY - 0.36, 122);
  const trolley = new THREE.Mesh(trolleyGeo, craneDarkMat); trolley.position.set(DEPOT_HALL_BAY_LATERAL_X_M, craneY + 0.16, craneZ);
  const cable = new THREE.Mesh(hookCableGeo, craneDarkMat); cable.position.set(DEPOT_HALL_BAY_LATERAL_X_M, craneY - 0.82, craneZ);
  const hook = new THREE.Mesh(hookBlockGeo, craneYellowMat); hook.position.set(DEPOT_HALL_BAY_LATERAL_X_M, craneY - 1.56, craneZ);
  root.add(beamA, beamB, railL, railR, trolley, cable, hook);
}

function addInteractiveServiceBoard(
  root: THREE.Group,
  bayX: number,
  surfY: number,
  maxAniso: number,
  disposables: Array<{ dispose(): void }>,
): void {
  const tex = createServiceBoardTexture(maxAniso);
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.42, metalness: 0.64 });
  const faceMat = new THREE.MeshStandardMaterial({
    map: tex,
    emissiveMap: tex,
    emissive: 0xffffff,
    emissiveIntensity: 0.28,
    roughness: 0.34,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  const benchMat = new THREE.MeshStandardMaterial({ color: 0xbe123c, roughness: 0.45, metalness: 0.38 });
  const standGeo = new RoundedBoxGeometry(0.1, 1.9, 0.1, 2, 0.015);
  const boardGeo = new RoundedBoxGeometry(1.75, 1.28, 0.12, 2, 0.025);
  const faceGeo = new THREE.PlaneGeometry(1.62, 1.16);
  const benchGeo = new RoundedBoxGeometry(0.64, 0.88, 1.4, 2, 0.03);
  disposables.push(tex, frameMat, faceMat, benchMat, standGeo, boardGeo, faceGeo, benchGeo);

  const bx = bayX + 3.35; // -1.85m along right hall wall, clear of Track 1 (-3.83) and wall (-1.1)
  const bz = 127.8;
  const boardGroup = new THREE.Group();
  boardGroup.position.set(bx, surfY, bz);
  boardGroup.rotation.y = -Math.PI / 2;
  const postL = new THREE.Mesh(standGeo, frameMat); postL.position.set(-0.68, 0.95, 0);
  const postR = new THREE.Mesh(standGeo, frameMat); postR.position.set(0.68, 0.95, 0);
  const board = new THREE.Mesh(boardGeo, frameMat); board.position.set(0, 1.58, 0);
  const faceA = new THREE.Mesh(faceGeo, faceMat); faceA.position.set(0, 1.58, 0.075);
  const faceB = new THREE.Mesh(faceGeo, faceMat); faceB.position.set(0, 1.58, -0.075); faceB.rotation.y = Math.PI;
  boardGroup.add(postL, postR, board, faceA, faceB);
  const toolBench = new THREE.Mesh(benchGeo, benchMat); toolBench.position.set(bx + 0.15, surfY + 0.44, bz + 1.95);
  root.add(boardGroup, toolBench);
}
