import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { M1_SURFACE_ELEVATION_M } from '../../domain/trackAlignment';
import { createArchedRoofGeometry, safeMergeGeometries } from '../shared/sculptedGeometryUtils';
import type { IDepotMaterials } from './depotMaterials';

function buildTubularGantryTrussGeo(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  for (const [yOff, zOff] of [[-0.26, -0.2], [-0.26, 0.2], [0.26, -0.2], [0.26, 0.2]] as const) {
    const chord = new THREE.CylinderGeometry(0.065, 0.065, 15.2, 12);
    chord.rotateZ(Math.PI / 2);
    chord.translate(0, yOff, zOff);
    parts.push(chord);
  }
  for (let x = -6.8; x <= 6.8; x += 1.7) {
    const strut = new THREE.CylinderGeometry(0.036, 0.036, 0.62, 8);
    strut.translate(x, 0, 0);
    parts.push(strut);
  }
  return safeMergeGeometries(parts);
}

function addSignalGantry(root: THREE.Group, ySurf: number, mats: IDepotMaterials, disposables: Array<{ dispose(): void }>): void {
  const legGeo = new THREE.CylinderGeometry(0.18, 0.24, 7.8, 16);
  const trussGeo = buildTubularGantryTrussGeo();
  disposables.push(legGeo, trussGeo);
  const gantryGroup = new THREE.Group();
  gantryGroup.position.set(-2.2, ySurf, -122);
  const legL = new THREE.Mesh(legGeo, mats.steel); legL.position.set(-7.4, 3.9, 0);
  const legR = new THREE.Mesh(legGeo, mats.steel); legR.position.set(7.4, 3.9, 0);
  const truss = new THREE.Mesh(trussGeo, mats.steel); truss.position.set(0, 7.55, 0);
  gantryGroup.add(legL, legR, truss);
  root.add(gantryGroup);
}

export function addDepotHangarAndGantry(root: THREE.Group, mats: IDepotMaterials, disposables: Array<{ dispose(): void }>): void {
  const ySurf = M1_SURFACE_ELEVATION_M;
  const hangarGroup = new THREE.Group();
  hangarGroup.position.set(-29, ySurf, -88);
  const mainGeo = new RoundedBoxGeometry(16, 10.5, 118, 2, 0.22);
  const roofGeo = createArchedRoofGeometry(17.0, 120, 0.55, 1.15);
  const windowStripGeo = new RoundedBoxGeometry(0.18, 1.35, 106, 2, 0.05);
  const signBoardGeo = new THREE.PlaneGeometry(36, 4.2);
  const ventGeo = new RoundedBoxGeometry(5.2, 1.35, 16, 2, 0.24);
  disposables.push(mainGeo, roofGeo, windowStripGeo, signBoardGeo, ventGeo);
  const main = new THREE.Mesh(mainGeo, mats.hangarWall); main.position.set(0, 5.25, 0); main.castShadow = true; main.receiveShadow = true;
  const roof = new THREE.Mesh(roofGeo, mats.hangarRoof); roof.position.set(0, 10.55, 0); roof.castShadow = true; roof.receiveShadow = true;
  const winStrip = new THREE.Mesh(windowStripGeo, mats.hangarWindow); winStrip.position.set(8.08, 8.65, 0);
  const signBoard = new THREE.Mesh(signBoardGeo, mats.hangarSign); signBoard.rotation.y = Math.PI / 2; signBoard.position.set(8.12, 6.0, 26);
  hangarGroup.add(main, roof, winStrip, signBoard);
  [-38, -12, 14, 40].forEach((vz) => { const vent = new THREE.Mesh(ventGeo, mats.steel); vent.position.set(0, 11.75, vz); hangarGroup.add(vent); });
  root.add(hangarGroup);
  addSignalGantry(root, ySurf, mats, disposables);
}

export function addFloodlightMasts(root: THREE.Group, mats: IDepotMaterials, disposables: Array<{ dispose(): void }>): void {
  const ySurf = M1_SURFACE_ELEVATION_M;
  const poleGeo = new THREE.CylinderGeometry(0.1, 0.22, 13.1, 16);
  const baseGeo = new THREE.CylinderGeometry(0.36, 0.46, 0.62, 12);
  const armCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 12.8, 0),
    new THREE.Vector3(0.35, 13.55, 0),
    new THREE.Vector3(1.55, 13.68, 0),
  ]);
  const armGeo = new THREE.TubeGeometry(armCurve, 14, 0.075, 10, false);
  const lampGeo = new RoundedBoxGeometry(0.58, 0.22, 0.34, 2, 0.05);
  disposables.push(poleGeo, baseGeo, armGeo, lampGeo);
  const mastCoords: ReadonlyArray<[number, number]> = [[-17.2, -32], [10.2, -32], [-17.2, -96], [10.2, -96], [-17.2, -162], [10.2, -162], [-12.5, -228], [7.8, -228], [-11.8, -284], [7.2, -284]];
  mastCoords.forEach(([mx, mz]) => {
    const mast = new THREE.Group(); mast.position.set(mx, ySurf, mz);
    const dir = mx < 0 ? 1 : -1;
    const base = new THREE.Mesh(baseGeo, mats.concrete); base.position.y = 0.31; base.receiveShadow = true;
    const pole = new THREE.Mesh(poleGeo, mats.steel); pole.position.y = 6.7;
    const arm = new THREE.Mesh(armGeo, mats.steel); arm.scale.x = dir;
    const lampA = new THREE.Mesh(lampGeo, mats.mastLamp); lampA.position.set(dir * 1.48, 13.5, -0.2); lampA.rotation.z = dir * -0.18;
    const lampB = new THREE.Mesh(lampGeo, mats.mastLamp); lampB.position.set(dir * 1.48, 13.5, 0.2); lampB.rotation.z = dir * -0.18;
    mast.add(base, pole, arm, lampA, lampB);
    root.add(mast);
  });
}
