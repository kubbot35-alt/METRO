import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  getEscalatorBankSpecs,
  getStationHallWallBounds,
  STATION_EXIT_CORRIDOR_DEPTH_M,
  STATION_EXIT_CORRIDOR_HALF_W,
  STATION_EXIT_STAIRS_RISE_M,
  STATION_MEZZ_NORTH_BACK_Z,
  STATION_MEZZ_SOUTH_BACK_Z,
  STATION_MEZZANINE_CEILING_Y,
  STATION_MEZZANINE_FLOOR_Y,
  STATION_NORTH_ESC_TOP_Z,
  STATION_SOUTH_ESC_TOP_Z,
  type IEscalatorBankSpec,
} from '../../domain/stationMezzanineGeometry';
import type { PlatformLayout } from '../../domain/types';
import type { IHallMaterials } from '../stationHallPortals';
import type { IStationMicroDetailMaterials } from './stationMicroDetailsBuilder';
import { addGateSideSecurityWalls, addGroundedMezzanineTotemsAndMachines } from './stationMezzanineBarriersAndTotems';

const DUMMY = new THREE.Object3D();

export interface IMezzanineBuildDeps {
  readonly hallMats: IHallMaterials;
  readonly wallMat: THREE.MeshStandardMaterial;
  readonly exitSignMat: THREE.MeshStandardMaterial;
  readonly microMats: IStationMicroDetailMaterials;
  readonly heightBonusM: number;
}

interface IBalustradeSegment {
  readonly x0: number;
  readonly x1: number;
  readonly z: number;
}

function computeBalustradeSegments(
  leftWallX: number,
  rightWallX: number,
  edgeZ: number,
  banks: readonly IEscalatorBankSpec[],
): IBalustradeSegment[] {
  const sorted = [...banks].sort((a, b) => a.centerX - b.centerX);
  const segs: IBalustradeSegment[] = [];
  let cursor = leftWallX + 0.24;
  for (const bank of sorted) {
    const gapStart = bank.centerX - bank.width * 0.5 - 0.06;
    const gapEnd = bank.centerX + bank.width * 0.5 + 0.06;
    if (gapStart - cursor > 0.35) segs.push({ x0: cursor, x1: gapStart, z: edgeZ });
    cursor = gapEnd;
  }
  if (rightWallX - 0.24 - cursor > 0.35) segs.push({ x0: cursor, x1: rightWallX - 0.24, z: edgeZ });
  return segs;
}

function createMezzanineGraniteMaterial(
  basePlatformMat: THREE.MeshStandardMaterial,
  disposables: Array<{ dispose(): void }>,
): THREE.MeshStandardMaterial {
  const mapClone = basePlatformMat.map ? basePlatformMat.map.clone() : null;
  if (mapClone) {
    mapClone.wrapS = THREE.RepeatWrapping;
    mapClone.wrapT = THREE.RepeatWrapping;
    mapClone.repeat.set(5, 6);
    mapClone.needsUpdate = true;
    disposables.push(mapClone);
  }
  const mat = new THREE.MeshStandardMaterial({
    map: mapClone,
    color: 0xd8dee9,
    roughness: 0.66,
    metalness: 0.06,
  });
  disposables.push(mat);
  return mat;
}

function addMezzanineDecks(
  group: THREE.Group,
  leftWallX: number,
  rightWallX: number,
  deckMat: THREE.MeshStandardMaterial,
  disposables: Array<{ dispose(): void }>,
): void {
  const width = rightWallX - leftWallX + 0.4;
  const midX = (leftWallX + rightWallX) * 0.5;
  const northDepth = STATION_NORTH_ESC_TOP_Z - STATION_MEZZ_NORTH_BACK_Z + 0.6;
  const southDepth = STATION_MEZZ_SOUTH_BACK_Z - STATION_SOUTH_ESC_TOP_Z + 0.6;
  const northGeo = new THREE.BoxGeometry(width, 0.34, northDepth);
  const southGeo = new THREE.BoxGeometry(width, 0.34, southDepth);
  const deckY = STATION_MEZZANINE_FLOOR_Y - 0.17;
  const northDeck = new THREE.Mesh(northGeo, deckMat);
  northDeck.position.set(midX, deckY, (STATION_NORTH_ESC_TOP_Z + STATION_MEZZ_NORTH_BACK_Z) * 0.5 - 0.3);
  const southDeck = new THREE.Mesh(southGeo, deckMat);
  southDeck.position.set(midX, deckY, (STATION_SOUTH_ESC_TOP_Z + STATION_MEZZ_SOUTH_BACK_Z) * 0.5 + 0.3);
  group.add(northDeck, southDeck);
  disposables.push(northGeo, southGeo);
}

function addSculptedGlassBalustrades(
  group: THREE.Group,
  leftWallX: number,
  rightWallX: number,
  banks: readonly IEscalatorBankSpec[],
  deps: IMezzanineBuildDeps,
  disposables: Array<{ dispose(): void }>,
): void {
  const allSegs = [
    ...computeBalustradeSegments(leftWallX, rightWallX, STATION_NORTH_ESC_TOP_Z, banks),
    ...computeBalustradeSegments(leftWallX, rightWallX, STATION_SOUTH_ESC_TOP_Z, banks),
  ];
  const postPositions: Array<{ x: number; z: number }> = [];
  allSegs.forEach((seg) => {
    const len = seg.x1 - seg.x0;
    const cx = (seg.x0 + seg.x1) * 0.5;
    const glassGeo = new THREE.BoxGeometry(len, 1.02, 0.045);
    const glass = new THREE.Mesh(glassGeo, deps.microMats.mezzGlass);
    glass.position.set(cx, STATION_MEZZANINE_FLOOR_Y + 0.54, seg.z);
    const railCurve = new THREE.LineCurve3(
      new THREE.Vector3(seg.x0, STATION_MEZZANINE_FLOOR_Y + 1.08, seg.z),
      new THREE.Vector3(seg.x1, STATION_MEZZANINE_FLOOR_Y + 1.08, seg.z),
    );
    const railGeo = new THREE.TubeGeometry(railCurve, 8, 0.036, 12, false);
    const rail = new THREE.Mesh(railGeo, deps.microMats.gateSteel);
    group.add(glass, rail);
    disposables.push(glassGeo, railGeo);
    const count = Math.max(2, Math.ceil(len / 1.8) + 1);
    for (let i = 0; i < count; i += 1) {
      postPositions.push({ x: seg.x0 + (len * i) / (count - 1), z: seg.z });
    }
  });
  const postGeo = new THREE.CylinderGeometry(0.026, 0.028, 1.08, 10);
  const posts = new THREE.InstancedMesh(postGeo, deps.microMats.gateSteel, postPositions.length);
  postPositions.forEach((p, idx) => {
    DUMMY.position.set(p.x, STATION_MEZZANINE_FLOOR_Y + 0.54, p.z);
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

function addMezzanineGatesAndEquipment(
  group: THREE.Group,
  leftWallX: number,
  rightWallX: number,
  midX: number,
  deps: IMezzanineBuildDeps,
  disposables: Array<{ dispose(): void }>,
): void {
  // Authentic Warsaw Metro ZTM gates: 4 cabinets left + wide 1.4m accessible central aisle + 4 cabinets right
  const cabinetOffsetsX = [-3.9, -2.85, -1.8, -0.75, 0.75, 1.8, 2.85, 3.9];
  // Barrier flaps sit strictly INSIDE the 6 narrow passages between adjacent cabinets
  const lanePairs: ReadonlyArray<readonly [number, number]> = [
    [-3.9, -2.85], [-2.85, -1.8], [-1.8, -0.75],
    [0.75, 1.8], [1.8, 2.85], [2.85, 3.9],
  ];
  const ends: readonly { z: number; dir: -1 | 1 }[] = [
    { z: STATION_NORTH_ESC_TOP_Z - 7.8, dir: -1 },
    { z: STATION_SOUTH_ESC_TOP_Z + 7.8, dir: 1 },
  ];
  const cabGeo = new RoundedBoxGeometry(0.24, 0.96, 1.36, 3, 0.04);
  const topCapGeo = new RoundedBoxGeometry(0.26, 0.06, 1.38, 2, 0.02);
  const readerGeo = new RoundedBoxGeometry(0.18, 0.025, 0.22, 2, 0.008);
  const ledGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.04, 16).rotateX(Math.PI / 2);
  const flapGeo = new RoundedBoxGeometry(0.32, 0.66, 0.028, 2, 0.012);
  const totalCabs = cabinetOffsetsX.length * ends.length;
  const totalFlaps = lanePairs.length * 2 * ends.length;
  const cabs = new THREE.InstancedMesh(cabGeo, deps.microMats.gateSteel, totalCabs);
  const caps = new THREE.InstancedMesh(topCapGeo, deps.microMats.darkFrame, totalCabs);
  const readers = new THREE.InstancedMesh(readerGeo, deps.microMats.sosYellow, totalCabs);
  const leds = new THREE.InstancedMesh(ledGeo, deps.microMats.gateGreenLed, totalCabs);
  const flaps = new THREE.InstancedMesh(flapGeo, deps.microMats.gatePaddleRed, totalFlaps);
  let ci = 0;
  let fi = 0;
  ends.forEach(({ z, dir }) => {
    cabinetOffsetsX.forEach((ox) => {
      const gx = midX + ox;
      DUMMY.rotation.set(0, 0, 0);
      DUMMY.scale.set(1, 1, 1);
      DUMMY.position.set(gx, STATION_MEZZANINE_FLOOR_Y + 0.48, z);
      DUMMY.updateMatrix();
      cabs.setMatrixAt(ci, DUMMY.matrix);
      DUMMY.position.set(gx, STATION_MEZZANINE_FLOOR_Y + 0.98, z);
      DUMMY.updateMatrix();
      caps.setMatrixAt(ci, DUMMY.matrix);
      DUMMY.position.set(gx, STATION_MEZZANINE_FLOOR_Y + 1.02, z - dir * 0.42);
      DUMMY.updateMatrix();
      readers.setMatrixAt(ci, DUMMY.matrix);
      DUMMY.position.set(gx, STATION_MEZZANINE_FLOOR_Y + 0.82, z - dir * 0.69);
      DUMMY.updateMatrix();
      leds.setMatrixAt(ci, DUMMY.matrix);
      ci += 1;
    });
    lanePairs.forEach(([xL, xR]) => {
      DUMMY.rotation.set(0, 0, 0);
      DUMMY.scale.set(1, 1, 1);
      DUMMY.position.set(midX + xL + 0.28, STATION_MEZZANINE_FLOOR_Y + 0.54, z);
      DUMMY.updateMatrix();
      flaps.setMatrixAt(fi++, DUMMY.matrix);
      DUMMY.position.set(midX + xR - 0.28, STATION_MEZZANINE_FLOOR_Y + 0.54, z);
      DUMMY.updateMatrix();
      flaps.setMatrixAt(fi++, DUMMY.matrix);
    });
  });
  [cabs, caps, readers, leds, flaps].forEach((m) => {
    m.instanceMatrix.needsUpdate = true; m.frustumCulled = false; m.computeBoundingSphere(); group.add(m);
  });
  disposables.push(cabGeo, topCapGeo, readerGeo, ledGeo, flapGeo);
  addGateSideSecurityWalls(group, leftWallX, rightWallX, midX, deps.microMats, disposables);
  addGroundedMezzanineTotemsAndMachines(group, midX, rightWallX - leftWallX, deps.microMats, disposables);
  addMezzanineExitSignboxes(group, midX, deps, disposables);
}

function addMezzanineExitSignboxes(
  group: THREE.Group,
  midX: number,
  deps: IMezzanineBuildDeps,
  disposables: Array<{ dispose(): void }>,
): void {
  // Single clean suspended WYJSCIE / EXIT signbox per mezzanine above the ZTM ticket gate line (zero duplicate signs)
  const signY = STATION_MEZZANINE_FLOOR_Y + 2.75;
  const rodH = Math.max(0.5, STATION_MEZZANINE_CEILING_Y + deps.heightBonusM - signY - 0.25);
  const frameGeo = new RoundedBoxGeometry(2.9, 0.64, 0.18, 2, 0.03);
  const faceGeo = new THREE.PlaneGeometry(2.74, 0.54);
  const rodGeo = new THREE.CylinderGeometry(0.024, 0.024, rodH, 8);
  const zs = [STATION_NORTH_ESC_TOP_Z - 7.8, STATION_SOUTH_ESC_TOP_Z + 7.8];
  zs.forEach((z) => {
    const frame = new THREE.Mesh(frameGeo, deps.microMats.darkFrame);
    frame.position.set(midX, signY, z);
    const front = new THREE.Mesh(faceGeo, deps.exitSignMat);
    front.position.set(midX, signY, z + 0.1);
    const back = new THREE.Mesh(faceGeo, deps.exitSignMat);
    back.position.set(midX, signY, z - 0.1);
    back.rotation.y = Math.PI;
    const rodL = new THREE.Mesh(rodGeo, deps.microMats.gateSteel);
    rodL.position.set(midX - 1.15, signY + rodH * 0.5 + 0.28, z);
    const rodR = new THREE.Mesh(rodGeo, deps.microMats.gateSteel);
    rodR.position.set(midX + 1.15, signY + rodH * 0.5 + 0.28, z);
    group.add(frame, front, back, rodL, rodR);
  });
  disposables.push(frameGeo, faceGeo, rodGeo);
}

function addOpenExitCorridorsAndStairs(
  group: THREE.Group,
  leftWallX: number,
  rightWallX: number,
  midX: number,
  deckMat: THREE.MeshStandardMaterial,
  deps: IMezzanineBuildDeps,
  disposables: Array<{ dispose(): void }>,
): void {
  const ceilY = STATION_MEZZANINE_CEILING_Y + deps.heightBonusM;
  const mezzWallH = ceilY - STATION_MEZZANINE_FLOOR_Y + 0.2;
  const portalHalfW = STATION_EXIT_CORRIDOR_HALF_W;
  const leftFlankW = Math.max(0.5, midX - portalHalfW - leftWallX);
  const rightFlankW = Math.max(0.5, rightWallX - (midX + portalHalfW));
  const leftFlankGeo = new THREE.BoxGeometry(leftFlankW, mezzWallH, 0.42);
  const rightFlankGeo = new THREE.BoxGeometry(rightFlankW, mezzWallH, 0.42);
  const lintelH = Math.max(0.4, ceilY - (STATION_MEZZANINE_FLOOR_Y + 3.45));
  const lintelGeo = new THREE.BoxGeometry(portalHalfW * 2 + 0.4, lintelH, 0.42);
  const portalTrimGeo = new RoundedBoxGeometry(portalHalfW * 2 + 0.22, 0.14, 0.48, 2, 0.025);
  const corrWallGeo = new THREE.BoxGeometry(0.36, mezzWallH + 2.2, STATION_EXIT_CORRIDOR_DEPTH_M);
  const corrRoofGeo = new THREE.BoxGeometry(portalHalfW * 2 + 0.8, 0.36, STATION_EXIT_CORRIDOR_DEPTH_M + 0.6);
  const backWallGeo = new THREE.BoxGeometry(portalHalfW * 2 + 0.8, mezzWallH + 2.4, 0.38);
  // Realistic framed street-exit pavilion frosted daylight glass (balanced emissive, zero white bloom blowout)
  const skylightGlowGeo = new THREE.PlaneGeometry(portalHalfW * 1.88, 2.55);
  const skylightMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe, emissive: 0x93c5fd, emissiveIntensity: 0.24, roughness: 0.35, metalness: 0.08,
  });
  const mullionVGeo = new THREE.BoxGeometry(0.08, 2.65, 0.1);
  const mullionHGeo = new THREE.BoxGeometry(portalHalfW * 1.92, 0.08, 0.1);
  const stepCount = 14;
  const stepGeo = new THREE.BoxGeometry(portalHalfW * 2 - 0.16, 0.2, 0.56);
  const nosingGeo = new THREE.BoxGeometry(portalHalfW * 2 - 0.18, 0.025, 0.06);
  const steps = new THREE.InstancedMesh(stepGeo, deckMat, stepCount * 2);
  const nosings = new THREE.InstancedMesh(nosingGeo, deps.microMats.darkFrame, stepCount * 2);
  let si = 0;
  [
    { backZ: STATION_MEZZ_NORTH_BACK_Z, dir: -1 as const },
    { backZ: STATION_MEZZ_SOUTH_BACK_Z, dir: 1 as const },
  ].forEach(({ backZ, dir }) => {
    const wallY = STATION_MEZZANINE_FLOOR_Y + mezzWallH * 0.5 - 0.08;
    const lf = new THREE.Mesh(leftFlankGeo, deps.wallMat);
    lf.position.set(leftWallX + leftFlankW * 0.5, wallY, backZ);
    const rf = new THREE.Mesh(rightFlankGeo, deps.wallMat);
    rf.position.set(rightWallX - rightFlankW * 0.5, wallY, backZ);
    const lintel = new THREE.Mesh(lintelGeo, deps.wallMat);
    lintel.position.set(midX, ceilY - lintelH * 0.5 + 0.05, backZ);
    const portalTrim = new THREE.Mesh(portalTrimGeo, deps.microMats.darkFrame);
    portalTrim.position.set(midX, STATION_MEZZANINE_FLOOR_Y + 3.46, backZ);
    const corrCenterZ = backZ + dir * (STATION_EXIT_CORRIDOR_DEPTH_M * 0.5);
    const cwL = new THREE.Mesh(corrWallGeo, deps.wallMat);
    cwL.position.set(midX - portalHalfW - 0.16, wallY + 0.9, corrCenterZ);
    const cwR = new THREE.Mesh(corrWallGeo, deps.wallMat);
    cwR.position.set(midX + portalHalfW + 0.16, wallY + 0.9, corrCenterZ);
    const roof = new THREE.Mesh(corrRoofGeo, deps.hallMats.ceiling);
    roof.position.set(midX, ceilY + 1.55, corrCenterZ);
    const backWall = new THREE.Mesh(backWallGeo, deps.wallMat);
    backWall.position.set(midX, wallY + 0.95, backZ + dir * STATION_EXIT_CORRIDOR_DEPTH_M);
    const glassZ = backZ + dir * (STATION_EXIT_CORRIDOR_DEPTH_M - 0.24);
    const glassY = STATION_MEZZANINE_FLOOR_Y + STATION_EXIT_STAIRS_RISE_M + 1.45;
    const glow = new THREE.Mesh(skylightGlowGeo, skylightMat);
    glow.position.set(midX, glassY, glassZ);
    glow.rotation.y = dir < 0 ? 0 : Math.PI;
    group.add(lf, rf, lintel, portalTrim, cwL, cwR, roof, backWall, glow);
    [-1.6, 0, 1.6].forEach((mx) => {
      const mv = new THREE.Mesh(mullionVGeo, deps.microMats.darkFrame);
      mv.position.set(midX + mx, glassY, glassZ - dir * 0.04);
      group.add(mv);
    });
    const mh = new THREE.Mesh(mullionHGeo, deps.microMats.darkFrame);
    mh.position.set(midX, glassY + 0.15, glassZ - dir * 0.04);
    group.add(mh);
    [-1, 1].forEach((side) => {
      const rx = midX + side * (portalHalfW - 0.14);
      const curve = new THREE.LineCurve3(
        new THREE.Vector3(rx, STATION_MEZZANINE_FLOOR_Y + 0.95, backZ + dir * 0.3),
        new THREE.Vector3(rx, STATION_MEZZANINE_FLOOR_Y + STATION_EXIT_STAIRS_RISE_M + 0.95, backZ + dir * (STATION_EXIT_CORRIDOR_DEPTH_M - 0.8)),
      );
      const railGeo = new THREE.TubeGeometry(curve, 8, 0.032, 10, false);
      group.add(new THREE.Mesh(railGeo, deps.microMats.gateSteel));
      disposables.push(railGeo);
    });
    for (let i = 0; i < stepCount; i += 1) {
      const t = (i + 0.5) / stepCount;
      const stepY = STATION_MEZZANINE_FLOOR_Y + t * STATION_EXIT_STAIRS_RISE_M - 0.04;
      const stepZ = backZ + dir * (0.4 + t * (STATION_EXIT_CORRIDOR_DEPTH_M - 1.2));
      DUMMY.position.set(midX, stepY, stepZ);
      DUMMY.rotation.set(0, 0, 0);
      DUMMY.scale.set(1, 1, 1);
      DUMMY.updateMatrix();
      steps.setMatrixAt(si, DUMMY.matrix);
      DUMMY.position.set(midX, stepY + 0.105, stepZ - dir * 0.24);
      DUMMY.updateMatrix();
      nosings.setMatrixAt(si, DUMMY.matrix);
      si += 1;
    }
  });
  [steps, nosings].forEach((m) => { m.instanceMatrix.needsUpdate = true; m.frustumCulled = false; m.computeBoundingSphere(); group.add(m); });
  disposables.push(leftFlankGeo, rightFlankGeo, lintelGeo, portalTrimGeo, corrWallGeo, corrRoofGeo, backWallGeo, skylightGlowGeo, skylightMat, mullionVGeo, mullionHGeo, stepGeo, nosingGeo);
}

export function buildStationMezzanineHalls(
  group: THREE.Group,
  layout: PlatformLayout,
  deps: IMezzanineBuildDeps,
  disposables: Array<{ dispose(): void }>,
): void {
  const { leftWallX, rightWallX, midX } = getStationHallWallBounds(layout);
  const banks = getEscalatorBankSpecs(layout);
  const deckMat = createMezzanineGraniteMaterial(deps.hallMats.platform, disposables);
  addMezzanineDecks(group, leftWallX, rightWallX, deckMat, disposables);
  addSculptedGlassBalustrades(group, leftWallX, rightWallX, banks, deps, disposables);
  addMezzanineGatesAndEquipment(group, leftWallX, rightWallX, midX, deps, disposables);
  addOpenExitCorridorsAndStairs(group, leftWallX, rightWallX, midX, deckMat, deps, disposables);
}
