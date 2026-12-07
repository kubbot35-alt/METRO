import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { createSculptedBogieFrameGeometry } from '../scene/shared/sculptedGeometryUtils';
import {
  VARSOVIA_DIMENSIONS,
  type ISkodaDoorInstanceGroup,
  type ISkodaDoorLeafSpec,
  type ISkodaVarsoviaGeometries,
  type ISkodaVarsoviaMaterials,
} from './skodaVarsoviaTypes';

const PIER_CENTERS_Z = [-4.8, 0, 4.8] as const;

export function buildSkodaCarInterior(
  car: THREE.Group, g: ISkodaVarsoviaGeometries, m: ISkodaVarsoviaMaterials,
): void {
  const intGroup = new THREE.Group();
  intGroup.name = 'CarInteriorDetails';
  const { halfW, floorY, doorCentersZ } = VARSOVIA_DIMENSIONS;
  const dummy = new THREE.Object3D();
  // Ergonomic curved S-profile seat shells (one sculpted extrusion per bay)
  const seatIM = new THREE.InstancedMesh(g.seatBase, m.seatRed, 6);
  let idx = 0;
  for (const s of [-1, 1] as const) {
    for (const pz of PIER_CENTERS_Z) {
      dummy.position.set(s * (halfW - 0.32), floorY + 0.44, pz);
      dummy.rotation.set(0, s > 0 ? Math.PI : 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      seatIM.setMatrixAt(idx++, dummy.matrix);
    }
  }
  seatIM.frustumCulled = false;
  seatIM.computeBoundingSphere();
  intGroup.add(seatIM);
  addOverheadLcdPanels(intGroup, g, m);
  addInteriorHandrails(intGroup, g, m, doorCentersZ, dummy);
  car.add(intGroup);
}

function addOverheadLcdPanels(intGroup: THREE.Group, g: ISkodaVarsoviaGeometries, m: ISkodaVarsoviaMaterials): void {
  for (const pz of [-4.2, 4.2]) {
    const casing = new THREE.Mesh(g.lcdCasing, m.blackBand);
    casing.position.set(0, 3.02, pz);
    const front = new THREE.Mesh(g.lcdScreenPlane, m.lcdScreen);
    front.position.set(0, 3.02, pz + 0.032);
    const back = new THREE.Mesh(g.lcdScreenPlane, m.lcdScreen);
    back.position.set(0, 3.02, pz - 0.032);
    back.rotation.y = Math.PI;
    intGroup.add(casing, front, back);
  }
}

function addInteriorHandrails(
  car: THREE.Group, g: ISkodaVarsoviaGeometries, m: ISkodaVarsoviaMaterials,
  doorCentersZ: readonly number[], dummy: THREE.Object3D,
): void {
  const { halfW, floorY } = VARSOVIA_DIMENSIONS;
  const poles: Array<[number, number, number]> = doorCentersZ.map((dz) => [0, floorY + 1.14, dz]);
  for (const s of [-1, 1] as const) {
    for (const pz of PIER_CENTERS_Z) {
      poles.push([s * (halfW - 0.56), floorY + 1.14, pz - 1.56], [s * (halfW - 0.56), floorY + 1.14, pz + 1.56]);
    }
    const topRail = new THREE.Mesh(g.horizRail, m.handrailYellow);
    topRail.position.set(s * 0.56, 3.04, 0);
    car.add(topRail);
  }
  const polesIM = new THREE.InstancedMesh(g.verticalPole, m.handrailYellow, poles.length);
  poles.forEach(([x, y, z], i) => {
    dummy.position.set(x, y, z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    polesIM.setMatrixAt(i, dummy.matrix);
  });
  polesIM.frustumCulled = false;
  polesIM.computeBoundingSphere();
  car.add(polesIM);
}

function collectDoorLeafSpecs(doorCentersZ: readonly number[], halfW: number): ISkodaDoorLeafSpec[] {
  const leaves: ISkodaDoorLeafSpec[] = [];
  for (const side of ['left', 'right'] as const) {
    const sideSign: 1 | -1 = side === 'left' ? 1 : -1;
    for (const centerZ of doorCentersZ) {
      for (const leafDir of [-1, 1] as const) {
        leaves.push({ side, sideSign, baseX: sideSign * (halfW - 0.03), baseY: 2.13, baseZ: centerZ + leafDir * 0.33, leafDir });
      }
    }
  }
  return leaves;
}

export function buildSkodaCarDoors(
  car: THREE.Group, g: ISkodaVarsoviaGeometries, m: ISkodaVarsoviaMaterials,
): ISkodaDoorInstanceGroup {
  const { doorCentersZ, halfW } = VARSOVIA_DIMENSIONS;
  const leafCount = doorCentersZ.length * 4;
  const frameMesh = new THREE.InstancedMesh(g.doorFrame, m.blackBand, leafCount);
  const glassMesh = new THREE.InstancedMesh(g.doorGlass, m.windowGlass, leafCount);
  frameMesh.frustumCulled = false;
  glassMesh.frustumCulled = false;
  const leaves = collectDoorLeafSpecs(doorCentersZ, halfW);
  car.add(frameMesh, glassMesh);
  return { frameMesh, glassMesh, leaves };
}

function createSingleSkodaBogie(
  bz: number, bogieFrameGeo: THREE.BufferGeometry,
  g: ISkodaVarsoviaGeometries, m: ISkodaVarsoviaMaterials, dummy: THREE.Object3D,
): THREE.Group {
  const bogie = new THREE.Group();
  bogie.position.set(0, 0, bz);
  const frame = new THREE.Mesh(bogieFrameGeo, m.underframe);
  frame.position.set(0, 0.44, 0);
  // g.wheel is now a complete merged flanged wheelset (2 LatheGeometry wheels + axle + brake discs)
  const wheelSetIM = new THREE.InstancedMesh(g.wheel, m.steelWheel, 2);
  let idx = 0;
  for (const dz of [-0.92, 0.92]) {
    dummy.position.set(0, 0.425, dz);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    wheelSetIM.setMatrixAt(idx++, dummy.matrix);
  }
  wheelSetIM.frustumCulled = false;
  bogie.add(frame, wheelSetIM);
  return bogie;
}

export function buildSkodaCarUnderframe(
  car: THREE.Group, g: ISkodaVarsoviaGeometries, m: ISkodaVarsoviaMaterials, extraGeos: THREE.BufferGeometry[],
): [THREE.Group, THREE.Group] {
  const dummy = new THREE.Object3D();
  const bogieFrameGeo = createSculptedBogieFrameGeometry();
  const eqBoxGeo = new RoundedBoxGeometry(2.08, 0.44, 2.74, 2, 0.055);
  extraGeos.push(bogieFrameGeo, eqBoxGeo);
  const frontBogie = createSingleSkodaBogie(6.2, bogieFrameGeo, g, m, dummy);
  const rearBogie = createSingleSkodaBogie(-6.2, bogieFrameGeo, g, m, dummy);
  car.add(frontBogie, rearBogie);
  for (const eqZ of [-2.0, 2.0]) {
    const box = new THREE.Mesh(eqBoxGeo, m.underframe);
    box.position.set(0, 0.68, eqZ);
    car.add(box);
  }
  return [frontBogie, rearBogie];
}
