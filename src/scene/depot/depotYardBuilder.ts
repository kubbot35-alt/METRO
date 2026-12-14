import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { M1_SURFACE_ELEVATION_M, M1_TUNNEL_PORTAL_M, type TrackAlignment } from '../../domain/trackAlignment';
import type { IDepotMaterials } from './depotMaterials';
import { buildDetailedParkedConsist } from './depotParkedConsistBuilder';

export function addOutdoorTerrainAndEmbankment(
  root: THREE.Group, alignment: TrackAlignment, mats: IDepotMaterials, disposables: Array<{ dispose(): void }>,
): void {
  const ySurf = M1_SURFACE_ELEVATION_M;
  const grassLeftGeo = new THREE.PlaneGeometry(420, 960);
  const grassRightGeo = new THREE.PlaneGeometry(420, 960);
  const yardGravelGeo = new THREE.PlaneGeometry(62, 480);
  const portalHillGeo = new RoundedBoxGeometry(360, 4.6, 190, 2, 1.4);
  const fenceGeo = new RoundedBoxGeometry(0.32, 2.8, 520, 1, 0.08);
  disposables.push(grassLeftGeo, grassRightGeo, yardGravelGeo, portalHillGeo, fenceGeo);
  const grassLeft = new THREE.Mesh(grassLeftGeo, mats.grass); grassLeft.rotation.x = -Math.PI / 2; grassLeft.position.set(-220, ySurf - 0.16, -90); grassLeft.receiveShadow = true;
  const grassRight = new THREE.Mesh(grassRightGeo, mats.grass); grassRight.rotation.x = -Math.PI / 2; grassRight.position.set(215, ySurf - 0.16, -90); grassRight.receiveShadow = true;
  const yardGravel = new THREE.Mesh(yardGravelGeo, mats.gravel); yardGravel.rotation.x = -Math.PI / 2; yardGravel.position.set(-1.5, ySurf - 0.08, -20); yardGravel.receiveShadow = true;
  const portalFrame = alignment.sample(M1_TUNNEL_PORTAL_M);
  const portalHill = new THREE.Mesh(portalHillGeo, mats.grass); portalHill.position.set(portalFrame.x - 2, portalFrame.y + 7.7, portalFrame.z - 95); portalHill.receiveShadow = true;
  const fenceRight = new THREE.Mesh(fenceGeo, mats.concrete); fenceRight.position.set(20.5, ySurf + 1.4, -40); fenceRight.receiveShadow = true;
  const fenceLeft = new THREE.Mesh(fenceGeo, mats.concrete); fenceLeft.position.set(-23.5, ySurf + 1.4, -40); fenceLeft.receiveShadow = true;
  root.add(grassLeft, grassRight, yardGravel, portalHill, fenceRight, fenceLeft);
}

export function addStablingSidingsAndTrains(root: THREE.Group, mats: IDepotMaterials, disposables: Array<{ dispose(): void }>): void {
  const ySurf = M1_SURFACE_ELEVATION_M;
  const sidingXs = [-9.6, -14.2, 6.4];
  const railGeo = new RoundedBoxGeometry(0.08, 0.14, 250, 1, 0.015);
  const sleeperGeo = new RoundedBoxGeometry(2.1, 0.08, 0.24, 2, 0.016);
  const bufferBarGeo = new RoundedBoxGeometry(2.1, 0.42, 0.22, 2, 0.04);
  const bufferLegGeo = new RoundedBoxGeometry(0.18, 1.05, 1.35, 2, 0.035);
  const stripeGeo = new RoundedBoxGeometry(0.65, 0.44, 0.24, 2, 0.03);
  disposables.push(railGeo, sleeperGeo, bufferBarGeo, bufferLegGeo, stripeGeo);
  const sleepers = new THREE.InstancedMesh(sleeperGeo, mats.darkConcrete, sidingXs.length * 110);
  sleepers.receiveShadow = true;
  const dummy = new THREE.Object3D();
  let idx = 0;
  sidingXs.forEach((sx) => {
    idx = buildSingleSiding(root, sx, ySurf, railGeo, bufferBarGeo, bufferLegGeo, stripeGeo, mats, sleepers, dummy, idx);
  });
  sleepers.instanceMatrix.needsUpdate = true;
  sleepers.frustumCulled = false;
  root.add(sleepers);
  buildDetailedParkedConsist(root, -9.6, -118, ySurf, 3, { body: 0xe2e8f0, stripe: 0xdc2626, lower: 0xfacc15, roof: 0x475569 }, disposables);
  buildDetailedParkedConsist(root, -14.2, -95, ySurf, 3, { body: 0xf1f5f9, stripe: 0xe11d48, lower: 0xfacc15, roof: 0x334155 }, disposables);
  buildDetailedParkedConsist(root, 6.4, -148, ySurf, 3, { body: 0xdbeafe, stripe: 0xdc2626, lower: 0xeab308, roof: 0x475569 }, disposables);
}

function buildSingleSiding(
  root: THREE.Group, sx: number, ySurf: number, railGeo: THREE.BufferGeometry, bufferBarGeo: THREE.BufferGeometry,
  bufferLegGeo: THREE.BufferGeometry, stripeGeo: THREE.BufferGeometry, mats: IDepotMaterials,
  sleepers: THREE.InstancedMesh, dummy: THREE.Object3D, startIdx: number,
): number {
  const railL = new THREE.Mesh(railGeo, mats.steel); railL.position.set(sx - 0.72, ySurf + 0.14, -75); railL.receiveShadow = true;
  const railR = new THREE.Mesh(railGeo, mats.steel); railR.position.set(sx + 0.72, ySurf + 0.14, -75); railR.receiveShadow = true;
  root.add(railL, railR);
  let idx = startIdx;
  for (let i = 0; i < 110; i += 1) {
    dummy.position.set(sx, ySurf + 0.04, 48 - i * 2.25);
    dummy.updateMatrix();
    sleepers.setMatrixAt(idx, dummy.matrix);
    idx += 1;
  }
  const bufGroup = new THREE.Group(); bufGroup.position.set(sx, ySurf, -200);
  const bar = new THREE.Mesh(bufferBarGeo, mats.redBuffer); bar.position.set(0, 0.95, 0);
  const stripe = new THREE.Mesh(stripeGeo, mats.whiteStripe); stripe.position.set(0, 0.95, 0);
  const legL = new THREE.Mesh(bufferLegGeo, mats.steel); legL.position.set(-0.75, 0.52, -0.35);
  const legR = new THREE.Mesh(bufferLegGeo, mats.steel); legR.position.set(0.75, 0.52, -0.35);
  bufGroup.add(bar, stripe, legL, legR);
  root.add(bufGroup);
  return idx;
}
