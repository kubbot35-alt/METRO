import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  STATION_GATE_ROW_HALF_W,
  STATION_MEZZANINE_FLOOR_Y,
  STATION_NORTH_ESC_TOP_Z,
  STATION_NORTH_GATE_Z,
  STATION_SOUTH_ESC_TOP_Z,
  STATION_SOUTH_GATE_Z,
} from '../../domain/stationMezzanineGeometry';
import type { IStationMicroDetailMaterials } from './stationMicroDetailsBuilder';

const DUMMY = new THREE.Object3D();

export interface IBarrierWallSide {
  readonly x0: number;
  readonly x1: number;
  readonly z: number;
}

export function addGateSideSecurityWalls(
  group: THREE.Group,
  leftWallX: number,
  rightWallX: number,
  midX: number,
  microMats: IStationMicroDetailMaterials,
  disposables: Array<{ dispose(): void }>,
): void {
  const leftEdge = midX - STATION_GATE_ROW_HALF_W;
  const rightEdge = midX + STATION_GATE_ROW_HALF_W;
  const spans: IBarrierWallSide[] = [];
  [STATION_NORTH_GATE_Z, STATION_SOUTH_GATE_Z].forEach((z) => {
    if (leftEdge - (leftWallX + 0.08) > 0.25) spans.push({ x0: leftWallX + 0.08, x1: leftEdge, z });
    if (rightWallX - 0.08 - rightEdge > 0.25) spans.push({ x0: rightEdge, x1: rightWallX - 0.08, z });
  });
  const postCoords: Array<{ x: number; z: number }> = [];
  spans.forEach((seg) => {
    const len = seg.x1 - seg.x0;
    const cx = (seg.x0 + seg.x1) * 0.5;
    const plinthGeo = new THREE.BoxGeometry(len, 0.32, 0.16);
    const glassGeo = new THREE.BoxGeometry(len, 1.64, 0.055);
    const topRailGeo = new THREE.BoxGeometry(len, 0.08, 0.1);
    const midBarGeo = new THREE.BoxGeometry(len, 0.05, 0.085);
    const plinth = new THREE.Mesh(plinthGeo, microMats.darkFrame);
    plinth.position.set(cx, STATION_MEZZANINE_FLOOR_Y + 0.16, seg.z);
    const glass = new THREE.Mesh(glassGeo, microMats.mezzGlass);
    glass.position.set(cx, STATION_MEZZANINE_FLOOR_Y + 1.14, seg.z);
    const topRail = new THREE.Mesh(topRailGeo, microMats.gateSteel);
    topRail.position.set(cx, STATION_MEZZANINE_FLOOR_Y + 1.98, seg.z);
    const midBar = new THREE.Mesh(midBarGeo, microMats.gateSteel);
    midBar.position.set(cx, STATION_MEZZANINE_FLOOR_Y + 1.02, seg.z);
    group.add(plinth, glass, topRail, midBar);
    disposables.push(plinthGeo, glassGeo, topRailGeo, midBarGeo);
    const count = Math.max(2, Math.ceil(len / 1.35) + 1);
    for (let i = 0; i < count; i += 1) {
      postCoords.push({ x: seg.x0 + (len * i) / (count - 1), z: seg.z });
    }
  });
  if (postCoords.length === 0) return;
  const postGeo = new THREE.BoxGeometry(0.075, 2.02, 0.11);
  const posts = new THREE.InstancedMesh(postGeo, microMats.gateSteel, postCoords.length);
  postCoords.forEach((p, idx) => {
    DUMMY.position.set(p.x, STATION_MEZZANINE_FLOOR_Y + 1.01, p.z);
    DUMMY.rotation.set(0, 0, 0);
    DUMMY.scale.set(1, 1, 1);
    DUMMY.updateMatrix();
    posts.setMatrixAt(idx, DUMMY.matrix);
  });
  posts.instanceMatrix.needsUpdate = true;
  posts.frustumCulled = false;
  posts.computeBoundingSphere();
  group.add(posts);
  disposables.push(postGeo);
}

export function addGroundedMezzanineTotemsAndMachines(
  group: THREE.Group,
  midX: number,
  width: number,
  microMats: IStationMicroDetailMaterials,
  disposables: Array<{ dispose(): void }>,
): void {
  const ztmBodyGeo = new RoundedBoxGeometry(0.86, 1.92, 0.62, 3, 0.045);
  const ztmTopGeo = new RoundedBoxGeometry(0.88, 0.34, 0.64, 2, 0.04);
  const ztmScrGeo = new THREE.PlaneGeometry(0.56, 0.56);
  const ztmHitGeo = new THREE.BoxGeometry(1.15, 2.15, 0.92);
  const ztmHitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false });
  const mapFrameGeo = new RoundedBoxGeometry(1.9, 1.25, 0.14, 2, 0.03);
  const mapFaceGeo = new THREE.PlaneGeometry(1.74, 0.96);
  const mapPlinthGeo = new RoundedBoxGeometry(0.42, 0.14, 1.98, 2, 0.025);
  const mapPostGeo = new THREE.CylinderGeometry(0.044, 0.052, 0.92, 12);
  const flankX = Math.min(width * 0.42, 6.4);

  const ztmBodies = new THREE.InstancedMesh(ztmBodyGeo, microMats.ztmBlue, 4);
  const ztmTops = new THREE.InstancedMesh(ztmTopGeo, microMats.sosYellow, 4);
  const ztmScreens = new THREE.InstancedMesh(ztmScrGeo, microMats.ztmScreen, 4);
  const mapFrames = new THREE.InstancedMesh(mapFrameGeo, microMats.darkFrame, 4);
  const mapFrontFaces = new THREE.InstancedMesh(mapFaceGeo, microMats.routeMapFace, 4);
  const mapBackFaces = new THREE.InstancedMesh(mapFaceGeo, microMats.routeMapFace, 4);
  const mapPlinths = new THREE.InstancedMesh(mapPlinthGeo, microMats.darkFrame, 4);
  const mapPosts = new THREE.InstancedMesh(mapPostGeo, microMats.gateSteel, 8);

  let zi = 0;
  let pi = 0;
  [
    { z: STATION_NORTH_ESC_TOP_Z - 11.5, dir: -1 as const },
    { z: STATION_SOUTH_ESC_TOP_Z + 11.5, dir: 1 as const },
  ].forEach(({ z, dir }) => {
    const facing = dir > 0 ? Math.PI : 0;
    [-flankX, flankX].forEach((ox) => {
      const mx = midX + ox;
      DUMMY.position.set(mx, STATION_MEZZANINE_FLOOR_Y + 0.96, z);
      DUMMY.rotation.set(0, facing, 0);
      DUMMY.scale.set(1, 1, 1);
      DUMMY.updateMatrix();
      ztmBodies.setMatrixAt(zi, DUMMY.matrix);
      DUMMY.position.set(mx, STATION_MEZZANINE_FLOOR_Y + 1.88, z);
      DUMMY.updateMatrix();
      ztmTops.setMatrixAt(zi, DUMMY.matrix);
      DUMMY.position.set(mx, STATION_MEZZANINE_FLOOR_Y + 1.15, z - dir * 0.325);
      DUMMY.updateMatrix();
      ztmScreens.setMatrixAt(zi, DUMMY.matrix);

      // Invisible raycast click hitbox so clicking directly on any biletomat opens it
      const hitMesh = new THREE.Mesh(ztmHitGeo, ztmHitMat);
      hitMesh.position.set(mx, STATION_MEZZANINE_FLOOR_Y + 1.08, z);
      hitMesh.userData.walkInteractableId = 'ticket_machine';
      group.add(hitMesh);

      // Grounded double-sided illuminated route map totem with dark floor plinth + twin steel legs
      const mapZ = z + dir * 2.4;
      const mapRotY = ox < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      DUMMY.position.set(mx, STATION_MEZZANINE_FLOOR_Y + 1.48, mapZ);
      DUMMY.rotation.set(0, mapRotY, 0);
      DUMMY.updateMatrix();
      mapFrames.setMatrixAt(zi, DUMMY.matrix);
      DUMMY.position.set(mx + (ox < 0 ? 0.08 : -0.08), STATION_MEZZANINE_FLOOR_Y + 1.48, mapZ);
      DUMMY.updateMatrix();
      mapFrontFaces.setMatrixAt(zi, DUMMY.matrix);
      DUMMY.position.set(mx + (ox < 0 ? -0.08 : 0.08), STATION_MEZZANINE_FLOOR_Y + 1.48, mapZ);
      DUMMY.rotation.set(0, mapRotY + Math.PI, 0);
      DUMMY.updateMatrix();
      mapBackFaces.setMatrixAt(zi, DUMMY.matrix);

      // Floor plinth resting flush on mezzanine granite deck
      DUMMY.position.set(mx, STATION_MEZZANINE_FLOOR_Y + 0.07, mapZ);
      DUMMY.rotation.set(0, 0, 0);
      DUMMY.updateMatrix();
      mapPlinths.setMatrixAt(zi, DUMMY.matrix);

      // Twin brushed-steel stanchion legs connecting plinth into map housing
      [-0.68, 0.68].forEach((legZ) => {
        DUMMY.position.set(mx, STATION_MEZZANINE_FLOOR_Y + 0.48, mapZ + legZ);
        DUMMY.rotation.set(0, 0, 0);
        DUMMY.updateMatrix();
        mapPosts.setMatrixAt(pi++, DUMMY.matrix);
      });
      zi += 1;
    });
  });

  [ztmBodies, ztmTops, ztmScreens, mapFrames, mapFrontFaces, mapBackFaces, mapPlinths, mapPosts].forEach((m) => {
    m.instanceMatrix.needsUpdate = true;
    m.frustumCulled = false;
    m.computeBoundingSphere();
    group.add(m);
  });
  disposables.push(
    ztmBodyGeo, ztmTopGeo, ztmScrGeo, ztmHitGeo, ztmHitMat,
    mapFrameGeo, mapFaceGeo, mapPlinthGeo, mapPostGeo,
  );
}
