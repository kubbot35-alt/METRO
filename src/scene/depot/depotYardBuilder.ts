import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { M1_SURFACE_ELEVATION_M, M1_TUNNEL_PORTAL_M, type TrackAlignment } from '../../domain/trackAlignment';
import { createArchedRoofGeometry, createSculptedBogieFrameGeometry } from '../shared/sculptedGeometryUtils';
import type { IDepotMaterials } from './depotMaterials';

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
  addParkedDepotTrain(root, -9.6, ySurf, -118, 3, mats, disposables);
  addParkedDepotTrain(root, -14.2, ySurf, -95, 3, mats, disposables);
  addParkedDepotTrain(root, 6.4, ySurf, -148, 3, mats, disposables);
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

interface IParkedCarGeos {
  readonly body: THREE.BufferGeometry;
  readonly roof: THREE.BufferGeometry;
  readonly win: THREE.BufferGeometry;
  readonly red: THREE.BufferGeometry;
  readonly hvac: THREE.BufferGeometry;
  readonly bogie: THREE.BufferGeometry;
}

function createParkedCarMeshes(cz: number, geos: IParkedCarGeos, mats: IDepotMaterials): THREE.Mesh[] {
  const body = new THREE.Mesh(geos.body, mats.trainBody); body.position.set(0, 2.08, cz); body.receiveShadow = true;
  const roof = new THREE.Mesh(geos.roof, mats.trainBody); roof.position.set(0, 3.45, cz);
  const win = new THREE.Mesh(geos.win, mats.trainGlass); win.position.set(0, 2.45, cz);
  const red = new THREE.Mesh(geos.red, mats.trainRed); red.position.set(0, 1.05, cz);
  const hvacA = new THREE.Mesh(geos.hvac, mats.steel); hvacA.position.set(0, 3.74, cz - 4.0);
  const hvacB = new THREE.Mesh(geos.hvac, mats.steel); hvacB.position.set(0, 3.74, cz + 4.0);
  const bogieA = new THREE.Mesh(geos.bogie, mats.darkConcrete); bogieA.position.set(0, 0.55, cz - 5.2);
  const bogieB = new THREE.Mesh(geos.bogie, mats.darkConcrete); bogieB.position.set(0, 0.55, cz + 5.2);
  return [body, roof, win, red, hvacA, hvacB, bogieA, bogieB];
}

function addParkedDepotTrain(
  root: THREE.Group, x: number, ySurf: number, frontZ: number, carCount: number, mats: IDepotMaterials, disposables: Array<{ dispose(): void }>,
): void {
  const [carLen, gap] = [17.2, 0.9];
  const geos: IParkedCarGeos = {
    body: new RoundedBoxGeometry(2.74, 2.86, carLen, 3, 0.14),
    roof: createArchedRoofGeometry(2.7, carLen - 0.12, 0.16, 0.24),
    win: new RoundedBoxGeometry(2.78, 1.05, carLen - 0.8, 2, 0.08),
    red: new RoundedBoxGeometry(2.78, 0.52, carLen - 0.2, 2, 0.06),
    hvac: new RoundedBoxGeometry(1.75, 0.28, 3.4, 2, 0.08),
    bogie: createSculptedBogieFrameGeometry(),
  };
  const yellowNoseGeo = new RoundedBoxGeometry(2.72, 0.65, 0.28, 3, 0.09);
  disposables.push(...Object.values(geos), yellowNoseGeo);
  const trainGroup = new THREE.Group();
  trainGroup.position.set(x, ySurf, frontZ);
  for (let i = 0; i < carCount; i += 1) {
    trainGroup.add(...createParkedCarMeshes(i * (carLen + gap) + carLen * 0.5, geos, mats));
  }
  const frontYellow = new THREE.Mesh(yellowNoseGeo, mats.trainYellow); frontYellow.position.set(0, 1.48, -0.05);
  const rearYellow = new THREE.Mesh(yellowNoseGeo, mats.trainYellow); rearYellow.position.set(0, 1.48, carCount * (carLen + gap) - gap + 0.05);
  trainGroup.add(frontYellow, rearYellow);
  root.add(trainGroup);
}
