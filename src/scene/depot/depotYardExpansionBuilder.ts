import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { evaluateDepotHallLateralX } from '../../domain/depotHallSystem';
import { M1_SURFACE_ELEVATION_M, M1_TUNNEL_PORTAL_M } from '../../domain/trackAlignment';
import type { IDepotMaterials } from './depotMaterials';

function addYardPointMachinesAndFrogs(
  root: THREE.Group, surfY: number, mats: IDepotMaterials, disposables: Array<{ dispose(): void }>,
): void {
  const motorGeo = new RoundedBoxGeometry(0.62, 0.24, 0.88, 2, 0.03);
  const rodGeo = new RoundedBoxGeometry(1.75, 0.06, 0.09, 1, 0.01);
  const frogGeo = new RoundedBoxGeometry(0.32, 0.14, 2.8, 2, 0.02);
  const motorMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.42, metalness: 0.32 });
  const frogMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.88 });
  disposables.push(motorGeo, rodGeo, frogGeo, motorMat, frogMat);

  const turnoutDistances = [6, 18, 30, 44];
  const motors = new THREE.InstancedMesh(motorGeo, motorMat, turnoutDistances.length);
  const rods = new THREE.InstancedMesh(rodGeo, mats.steel, turnoutDistances.length);
  const frogs = new THREE.InstancedMesh(frogGeo, frogMat, turnoutDistances.length);
  const dummy = new THREE.Object3D();

  turnoutDistances.forEach((d, idx) => {
    const cx = evaluateDepotHallLateralX(d, true);
    dummy.position.set(cx + 1.55, yPlus(surfY, 0.16), -d);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    motors.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(cx + 0.35, yPlus(surfY, 0.1), -d);
    dummy.updateMatrix();
    rods.setMatrixAt(idx, dummy.matrix);

    dummy.position.set(cx - 0.12, yPlus(surfY, 0.12), -d - 2.4);
    dummy.rotation.set(0, 0.09, 0);
    dummy.updateMatrix();
    frogs.setMatrixAt(idx, dummy.matrix);
  });
  [motors, rods, frogs].forEach((m) => { m.frustumCulled = false; m.computeBoundingSphere(); });
  root.add(motors, rods, frogs);
}

function addYardDwarfShuntSignals(
  root: THREE.Group, surfY: number, disposables: Array<{ dispose(): void }>,
): void {
  const bodyGeo = new RoundedBoxGeometry(0.38, 0.64, 0.28, 2, 0.04);
  const lensGeo = new THREE.CircleGeometry(0.085, 16);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.65, metalness: 0.35 });
  const blueMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, emissive: 0x2563eb, emissiveIntensity: 3.4, fog: false });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xe2e8f0, emissiveIntensity: 3.0, fog: false });
  disposables.push(bodyGeo, lensGeo, bodyMat, blueMat, whiteMat);

  const spots: ReadonlyArray<readonly [number, number, boolean]> = [
    [-11.2, 26, false],
    [-15.8, 20, false],
    [4.8, -28, true],
    [-7.9, -22, true],
  ];
  const bodies = new THREE.InstancedMesh(bodyGeo, bodyMat, spots.length);
  const lenses = new THREE.InstancedMesh(lensGeo, blueMat, 2);
  const whiteLenses = new THREE.InstancedMesh(lensGeo, whiteMat, 2);
  const dummy = new THREE.Object3D();
  let bIdx = 0;
  let wIdx = 0;

  spots.forEach(([x, z, clearMs2], i) => {
    dummy.position.set(x, surfY + 0.34, z);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    bodies.setMatrixAt(i, dummy.matrix);

    dummy.position.set(x, surfY + 0.46, z - 0.145);
    dummy.rotation.set(0, Math.PI, 0);
    dummy.updateMatrix();
    if (clearMs2) { whiteLenses.setMatrixAt(wIdx, dummy.matrix); wIdx += 1; }
    else { lenses.setMatrixAt(bIdx, dummy.matrix); bIdx += 1; }
  });
  [bodies, lenses, whiteLenses].forEach((m) => { m.frustumCulled = false; m.computeBoundingSphere(); });
  root.add(bodies, lenses, whiteLenses);
}

function addWalkwaysThirdRailAndPortalMarkers(
  root: THREE.Group, surfY: number, mats: IDepotMaterials, disposables: Array<{ dispose(): void }>,
): void {
  const plankGeo = new RoundedBoxGeometry(24.0, 0.06, 0.34, 1, 0.01);
  const shroudGeo = new RoundedBoxGeometry(0.22, 0.24, 16.0, 2, 0.02);
  const markerPostGeo = new RoundedBoxGeometry(0.12, 1.35, 0.12, 1, 0.02);
  const beaconGeo = new THREE.SphereGeometry(0.11, 10, 10);
  const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.48, metalness: 0.15 });
  const portalCyanMat = new THREE.MeshStandardMaterial({ color: 0x38bdf8, emissive: 0x0ea5e9, emissiveIntensity: 2.2, fog: false });
  disposables.push(plankGeo, shroudGeo, markerPostGeo, beaconGeo, yellowMat, portalCyanMat);

  const plankZs = [57.2, 57.7, 58.2, -52.2, -52.7, -53.2];
  const planks = new THREE.InstancedMesh(plankGeo, yellowMat, plankZs.length);
  const dummy = new THREE.Object3D();
  plankZs.forEach((pz, i) => {
    dummy.position.set(-4.2, surfY + 0.03, pz);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    planks.setMatrixAt(i, dummy.matrix);
  });

  const shroudCount = 14;
  const shrouds = new THREE.InstancedMesh(shroudGeo, yellowMat, shroudCount);
  for (let i = 0; i < shroudCount; i += 1) {
    const distM = 58 + i * 17.5;
    const cx = evaluateDepotHallLateralX(distM, true);
    dummy.position.set(cx + 1.15, surfY + 0.18, -distM);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    shrouds.setMatrixAt(i, dummy.matrix);
  }

  const approachOffsets = [220, 255, 286];
  const posts = new THREE.InstancedMesh(markerPostGeo, mats.concrete, approachOffsets.length * 2);
  const beacons = new THREE.InstancedMesh(beaconGeo, portalCyanMat, approachOffsets.length * 2);
  let idx = 0;
  approachOffsets.forEach((d) => {
    const yDip = Math.max(0, (d - 200) / Math.max(1, M1_TUNNEL_PORTAL_M - 200));
    const py = surfY - yDip * 1.4;
    for (const side of [-2.45, 2.45]) {
      dummy.position.set(side, py + 0.68, -d);
      dummy.updateMatrix();
      posts.setMatrixAt(idx, dummy.matrix);
      dummy.position.set(side, py + 1.42, -d);
      dummy.updateMatrix();
      beacons.setMatrixAt(idx, dummy.matrix);
      idx += 1;
    }
  });
  [planks, shrouds, posts, beacons].forEach((m) => { m.frustumCulled = false; m.computeBoundingSphere(); });
  root.add(planks, shrouds, posts, beacons);
}

function yPlus(y: number, offset: number): number {
  return y + offset;
}

export function addDepotYardExpansion(
  root: THREE.Group, mats: IDepotMaterials, disposables: Array<{ dispose(): void }>,
): void {
  const surfY = M1_SURFACE_ELEVATION_M;
  addYardPointMachinesAndFrogs(root, surfY, mats, disposables);
  addYardDwarfShuntSignals(root, surfY, disposables);
  addWalkwaysThirdRailAndPortalMarkers(root, surfY, mats, disposables);
}
