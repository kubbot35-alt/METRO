import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { M1_SURFACE_ELEVATION_M, M1_TUNNEL_PORTAL_M, type TrackAlignment } from '../../domain/trackAlignment';
import { safeMergeGeometries } from '../shared/sculptedGeometryUtils';
import type { IDepotMaterials } from './depotMaterials';

export function addTreesAndHorizonBlocks(root: THREE.Group, mats: IDepotMaterials, disposables: Array<{ dispose(): void }>): void {
  const ySurf = M1_SURFACE_ELEVATION_M;
  addDepotForest(root, ySurf, mats, disposables);
  const blockGeo = new RoundedBoxGeometry(22, 24, 14, 2, 0.45);
  const winBandGeo = new RoundedBoxGeometry(22.2, 1.1, 14.2, 1, 0.18);
  disposables.push(blockGeo, winBandGeo);
  ([[-58, -375, 1.15], [-22, -395, 0.95], [18, -388, 1.25], [56, -370, 1.0], [48, -210, 0.88], [54, -120, 0.92], [-76, -160, 0.96], [-82, 40, 0.88], [72, 35, 0.94], [-42, 240, 1.05], [26, 255, 0.92]] as ReadonlyArray<[number, number, number]>).forEach(([bx, bz, sc]) => {
    const bGroup = new THREE.Group(); bGroup.position.set(bx, ySurf, bz);
    const b = new THREE.Mesh(blockGeo, mats.cityBlock); b.scale.set(1, sc, 1); b.position.y = 12 * sc;
    bGroup.add(b);
    [5, 10, 15, 20].forEach((wy) => { const w = new THREE.Mesh(winBandGeo, mats.hangarWindow); w.position.y = wy * sc; bGroup.add(w); });
    root.add(bGroup);
  });
}

function buildOrganicTreeCanopyGeo(): THREE.BufferGeometry {
  const lobes: THREE.BufferGeometry[] = [];
  const specs: ReadonlyArray<readonly [number, number, number, number, number, number]> = [
    [0, 1.2, 0, 2.05, 1.15, 1.0],
    [-1.15, 0.55, 0.65, 1.48, 1.0, 0.96],
    [1.1, 0.65, -0.55, 1.52, 1.02, 0.94],
    [0.35, 0.45, 1.15, 1.38, 0.95, 0.95],
    [-0.45, 0.75, -1.05, 1.42, 0.98, 0.92],
    [0.12, 2.45, -0.1, 1.42, 1.12, 0.96],
  ];
  for (const [x, y, z, r, sy, sz] of specs) {
    const lobe = new THREE.IcosahedronGeometry(r, 1);
    lobe.scale(1.0, sy, sz);
    lobe.translate(x, y, z);
    lobes.push(lobe);
  }
  return safeMergeGeometries(lobes);
}

function buildTaperedTreeTrunkGeo(): THREE.BufferGeometry {
  const stem = new THREE.CylinderGeometry(0.14, 0.28, 3.6, 12);
  stem.translate(0, 1.8, 0);
  const branchA = new THREE.CylinderGeometry(0.06, 0.12, 1.45, 8);
  branchA.rotateZ(0.55);
  branchA.translate(-0.45, 3.1, 0.15);
  const branchB = new THREE.CylinderGeometry(0.06, 0.12, 1.35, 8);
  branchB.rotateZ(-0.5);
  branchB.rotateX(0.25);
  branchB.translate(0.42, 3.25, -0.12);
  return safeMergeGeometries([stem, branchA, branchB]);
}

function populateForestInstances(
  trunks: THREE.InstancedMesh, canopies: THREE.InstancedMesh, ySurf: number, treeCount: number,
): void {
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();
  for (let i = 0; i < treeCount; i += 1) {
    const lateral = (i % 2 === 0 ? 1 : -1) * (i % 2 === 0 ? 20 + ((i * 19) % 36) : 26 + ((i * 23) % 36));
    const z = -15 - i * 8.2;
    const scale = 0.85 + ((i * 11) % 7) * 0.07;
    const baseY = z < -298 ? ySurf + 3.0 : ySurf;
    dummy.scale.set(scale, scale * (0.94 + (i % 3) * 0.08), scale);
    dummy.rotation.set(0, (i * 1.17) % (Math.PI * 2), 0);
    dummy.position.set(lateral, baseY, z);
    dummy.updateMatrix();
    trunks.setMatrixAt(i, dummy.matrix);
    dummy.position.set(lateral, baseY + 3.6 * scale, z);
    dummy.updateMatrix();
    canopies.setMatrixAt(i, dummy.matrix);
    const shade = 0.78 + ((i * 13) % 5) * 0.09;
    color.setRGB(0.28 * shade, 0.56 * shade, 0.26 * shade);
    canopies.setColorAt(i, color);
  }
}

function addDepotForest(root: THREE.Group, ySurf: number, mats: IDepotMaterials, disposables: Array<{ dispose(): void }>): void {
  const trunkGeo = buildTaperedTreeTrunkGeo();
  const canopyGeo = buildOrganicTreeCanopyGeo();
  disposables.push(trunkGeo, canopyGeo);
  const treeCount = 48;
  const trunks = new THREE.InstancedMesh(trunkGeo, mats.trunk, treeCount);
  const canopies = new THREE.InstancedMesh(canopyGeo, mats.foliage, treeCount);
  populateForestInstances(trunks, canopies, ySurf, treeCount);
  [trunks, canopies].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    inst.frustumCulled = false;
    inst.computeBoundingSphere();
    root.add(inst);
  });
}

export function addDescentRetainingWalls(root: THREE.Group, alignment: TrackAlignment, mats: IDepotMaterials, disposables: Array<{ dispose(): void }>): void {
  const segLen = 8;
  const wallGeo = new RoundedBoxGeometry(0.65, 5.4, segLen + 0.12, 2, 0.08);
  const capGeo = new RoundedBoxGeometry(0.95, 0.24, segLen + 0.16, 2, 0.06);
  disposables.push(wallGeo, capGeo);
  const wallTopY = M1_SURFACE_ELEVATION_M + 0.72;
  for (let distM = 216; distM < M1_TUNNEL_PORTAL_M; distM += segLen) {
    const s = alignment.sample(distM);
    [-7.8, 3.45].forEach((latX) => {
      const w = new THREE.Mesh(wallGeo, mats.concrete); w.position.set(s.x + latX, wallTopY - 2.7, s.z);
      const cap = new THREE.Mesh(capGeo, mats.darkConcrete); cap.position.set(s.x + latX, wallTopY + 0.12, s.z);
      root.add(w, cap);
    });
  }
}

export function addConcreteTunnelPortal(root: THREE.Group, alignment: TrackAlignment, mats: IDepotMaterials, disposables: Array<{ dispose(): void }>): void {
  const frame = alignment.sample(M1_TUNNEL_PORTAL_M);
  const portal = new THREE.Group();
  portal.position.set(frame.x, frame.y, frame.z);
  portal.rotation.set(0, frame.yaw, 0);
  attachPortalWallsAndWings(portal, mats, disposables);
  attachPortalMarkersAndSign(portal, mats, disposables);
  root.add(portal);
}

function attachPortalWallsAndWings(portal: THREE.Group, mats: IDepotMaterials, disposables: Array<{ dispose(): void }>): void {
  const pierGeo = new RoundedBoxGeometry(2.8, 7.8, 2.2, 3, 0.16);
  const centerPierGeo = new RoundedBoxGeometry(0.75, 5.6, 2.1, 3, 0.14);
  const lintelGeo = new RoundedBoxGeometry(17.8, 2.8, 2.6, 3, 0.18);
  const corniceGeo = new RoundedBoxGeometry(18.6, 0.45, 3.0, 2, 0.1);
  const wingGeo = new RoundedBoxGeometry(0.9, 6.2, 10.5, 2, 0.14);
  disposables.push(pierGeo, centerPierGeo, lintelGeo, corniceGeo, wingGeo);
  const leftPier = new THREE.Mesh(pierGeo, mats.concrete); leftPier.position.set(-9.1, 3.8, 0);
  const rightPier = new THREE.Mesh(pierGeo, mats.concrete); rightPier.position.set(4.7, 3.8, 0);
  const centerPier = new THREE.Mesh(centerPierGeo, mats.portalArch); centerPier.position.set(-2.2, 2.75, 0);
  const lintel = new THREE.Mesh(lintelGeo, mats.portalArch); lintel.position.set(-2.2, 6.55, 0);
  const cornice = new THREE.Mesh(corniceGeo, mats.darkConcrete); cornice.position.set(-2.2, 8.02, 0.15);
  const wingL = new THREE.Mesh(wingGeo, mats.concrete); wingL.position.set(-9.8, 3.2, 5.6); wingL.rotation.y = -0.22;
  const wingR = new THREE.Mesh(wingGeo, mats.concrete); wingR.position.set(5.4, 3.2, 5.6); wingR.rotation.y = 0.22;
  portal.add(leftPier, rightPier, centerPier, lintel, cornice, wingL, wingR);
}

function attachPortalMarkersAndSign(portal: THREE.Group, mats: IDepotMaterials, disposables: Array<{ dispose(): void }>): void {
  const chevronGeo = new RoundedBoxGeometry(0.32, 2.4, 0.14, 2, 0.03);
  const stripeGeo = new RoundedBoxGeometry(0.34, 0.65, 0.16, 2, 0.025);
  const signGeo = new RoundedBoxGeometry(6.8, 1.35, 0.18, 2, 0.04);
  const lightGeo = new THREE.CapsuleGeometry(0.11, 0.9, 6, 12).rotateZ(Math.PI / 2);
  disposables.push(chevronGeo, stripeGeo, signGeo, lightGeo);
  const markerL = new THREE.Mesh(chevronGeo, mats.redBuffer); markerL.position.set(-2.2, 2.2, 1.12);
  const markerR = new THREE.Mesh(chevronGeo, mats.redBuffer); markerR.position.set(3.38, 2.2, 1.12);
  const markerStripeL = new THREE.Mesh(stripeGeo, mats.whiteStripe); markerStripeL.position.set(-2.2, 2.2, 1.14);
  const markerStripeR = new THREE.Mesh(stripeGeo, mats.whiteStripe); markerStripeR.position.set(3.38, 2.2, 1.14);
  const sign = new THREE.Mesh(signGeo, mats.portalSign); sign.position.set(-2.2, 6.55, 1.38);
  const lampPlayer = new THREE.Mesh(lightGeo, mats.mastLamp); lampPlayer.position.set(0, 5.26, 1.25);
  const lampOpp = new THREE.Mesh(lightGeo, mats.mastLamp); lampOpp.position.set(-4.4, 5.26, 1.25);
  portal.add(markerL, markerR, markerStripeL, markerStripeR, sign, lampPlayer, lampOpp);
}
