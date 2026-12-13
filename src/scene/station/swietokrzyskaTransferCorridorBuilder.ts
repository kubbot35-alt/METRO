import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  SWIETOKRZYSKA_M1_CORRIDOR_FLOOR_Y,
  SWIETOKRZYSKA_M1_CORRIDOR_Z,
  SWIETOKRZYSKA_M1_DESCENT_HALF_W,
  SWIETOKRZYSKA_M1_DESCENT_Z_END,
  SWIETOKRZYSKA_M1_DESCENT_Z_START,
  SWIETOKRZYSKA_M2_MEZZ_FLOOR_Y,
  SWIETOKRZYSKA_M2_UPPER_GALLERY_Y,
  SWIETOKRZYSKA_M2_UPPER_GALLERY_Z,
  type SwietokrzyskaHubVariant,
} from '../../domain/swietokrzyskaTransferHub';
import {
  STATION_PLATFORM_FLOOR_Y,
} from '../../domain/stationMezzanineGeometry';
import { ISLAND_PLATFORM_CENTER_X } from '../stationHallPortals';
import {
  createSwietokrzyskaDirectionLightboxTexture,
  createTransferCorridorWallTexture,
} from '../textures/swietokrzyskaTransferTextures';
import {
  buildSwietokrzyskaTransferNpcStream,
  type ITransferNpcStreamAnimator,
} from './swietokrzyskaTransferNpcStream';

/**
 * Animator handle returned by `buildSwietokrzyskaTransferCorridor3D` and ticked
 * exclusively while Świętokrzyska station is within the active culling window.
 */
export interface ISwietokrzyskaTransferCorridorAnimator {
  update(dtSec: number, elapsedSec: number): void;
}

/**
 * Build options for the Świętokrzyska M1 ↔ M2 underground transfer hub.
 */
export interface ISwietokrzyskaTransferBuildOptions {
  readonly variant: SwietokrzyskaHubVariant;
  readonly maxAnisotropy: number;
  readonly disposables: Array<{ dispose(): void }>;
}

/**
 * Result bundle containing the 3D station-local group and its lightweight animator.
 */
export interface ISwietokrzyskaTransferCorridorBuildResult {
  readonly group: THREE.Group;
  readonly animator: ISwietokrzyskaTransferCorridorAnimator;
}

interface ICorridorMaterials {
  readonly silverPanel: THREE.MeshStandardMaterial;
  readonly navySteel: THREE.MeshStandardMaterial;
  readonly m2Yellow: THREE.MeshStandardMaterial;
  readonly m1Blue: THREE.MeshStandardMaterial;
  readonly corridorWall: THREE.MeshStandardMaterial;
  readonly graniteFloor: THREE.MeshStandardMaterial;
  readonly stairNosing: THREE.MeshStandardMaterial;
  readonly glass: THREE.MeshPhysicalMaterial;
  readonly handrailBlack: THREE.MeshStandardMaterial;
  readonly ledStrip: THREE.MeshStandardMaterial;
  readonly signM2Mat: THREE.MeshStandardMaterial;
  readonly signM1Mat: THREE.MeshStandardMaterial;
  readonly signDualMat: THREE.MeshStandardMaterial;
}

interface IMovingStepBand {
  readonly steps: THREE.InstancedMesh;
  readonly count: number;
  readonly startY: number;
  readonly endY: number;
  readonly startZ: number;
  readonly endZ: number;
  readonly direction: 1 | -1;
  phase: number;
}

const STEP_DUMMY = new THREE.Object3D();

/**
 * Builds the realistic Świętokrzyska M1 ↔ M2 underground transfer hub geometry and
 * bidirectional AI passenger stream without intruding into M1/M2 running tunnels.
 *
 * - Variant `'M1'` (A14 Świętokrzyska): South-end under-platform descent (granite stairs
 *   + adjacent animated escalator) leading into a silver/navy/M2-yellow transverse corridor
 *   beneath the platform, with illuminated directional lightboxes.
 * - Variant `'M2'` (C11 Świętokrzyska): Visible upward mezzanine exit portal, upper transfer
 *   escalators/stairs, and WTP M1/M2 wayfinding signage leading up toward line M1.
 *
 * @param options - Variant, anisotropy, and disposal registry.
 * @returns 3D group mounted in station-local space and per-frame animator.
 */
export function buildSwietokrzyskaTransferCorridor3D(
  options: ISwietokrzyskaTransferBuildOptions,
): ISwietokrzyskaTransferCorridorBuildResult {
  const { variant, maxAnisotropy, disposables } = options;
  const group = new THREE.Group();
  group.name = `SwietokrzyskaTransferHub_${variant}`;

  const mats = createCorridorMaterials(maxAnisotropy, disposables);
  const stepBands: IMovingStepBand[] = [];

  if (variant === 'M1') {
    buildM1UnderPlatformDescentAndCorridor(group, mats, stepBands, disposables);
  } else {
    buildM2MezzanineUpwardTransferHub(group, mats, stepBands, disposables);
  }

  const npcStream: ITransferNpcStreamAnimator = buildSwietokrzyskaTransferNpcStream(variant, disposables);
  group.add(npcStream.group);

  const animator: ISwietokrzyskaTransferCorridorAnimator = {
    update(dtSec: number, elapsedSec: number): void {
      const dt = Math.max(0, Math.min(dtSec, 0.05));
      updateMovingStepBands(stepBands, dt);
      npcStream.update(elapsedSec);
    },
  };

  return { group, animator };
}

function createCorridorMaterials(
  maxAnisotropy: number,
  disposables: Array<{ dispose(): void }>,
): ICorridorMaterials {
  const signM2Tex = createSwietokrzyskaDirectionLightboxTexture('M2', maxAnisotropy);
  const signM1Tex = createSwietokrzyskaDirectionLightboxTexture('M1', maxAnisotropy);
  const signDualTex = createSwietokrzyskaDirectionLightboxTexture('BOTH', maxAnisotropy);
  const wallTex = createTransferCorridorWallTexture(maxAnisotropy);

  const silverPanel = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.32, metalness: 0.72 });
  const navySteel = new THREE.MeshStandardMaterial({ color: 0x10203a, roughness: 0.42, metalness: 0.52 });
  const m2Yellow = new THREE.MeshStandardMaterial({
    color: 0xf5c71a,
    emissive: 0xd9a107,
    emissiveIntensity: 0.24,
    roughness: 0.34,
    metalness: 0.16,
  });
  const m1Blue = new THREE.MeshStandardMaterial({
    color: 0x1d4ed8,
    emissive: 0x1e40af,
    emissiveIntensity: 0.26,
    roughness: 0.34,
    metalness: 0.18,
  });
  const corridorWall = new THREE.MeshStandardMaterial({
    map: wallTex,
    roughness: 0.38,
    metalness: 0.44,
    side: THREE.DoubleSide,
  });
  const graniteFloor = new THREE.MeshStandardMaterial({ color: 0x3b4759, roughness: 0.58, metalness: 0.12 });
  const stairNosing = new THREE.MeshStandardMaterial({ color: 0xf5c71a, roughness: 0.42, metalness: 0.15 });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xbfdbfe,
    roughness: 0.14,
    metalness: 0.05,
    transparent: true,
    opacity: 0.34,
  });
  const handrailBlack = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.48, metalness: 0.15 });
  const ledStrip = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: 0xfef3c7,
    emissiveIntensity: 0.95,
    roughness: 0.2,
  });
  const signM2Mat = new THREE.MeshStandardMaterial({
    map: signM2Tex,
    emissiveMap: signM2Tex,
    emissive: 0xffffff,
    emissiveIntensity: 0.62,
    roughness: 0.28,
  });
  const signM1Mat = new THREE.MeshStandardMaterial({
    map: signM1Tex,
    emissiveMap: signM1Tex,
    emissive: 0xffffff,
    emissiveIntensity: 0.62,
    roughness: 0.28,
  });
  const signDualMat = new THREE.MeshStandardMaterial({
    map: signDualTex,
    emissiveMap: signDualTex,
    emissive: 0xffffff,
    emissiveIntensity: 0.58,
    roughness: 0.28,
  });

  disposables.push(
    signM2Tex, signM1Tex, signDualTex, wallTex,
    silverPanel, navySteel, m2Yellow, m1Blue, corridorWall, graniteFloor,
    stairNosing, glass, handrailBlack, ledStrip, signM2Mat, signM1Mat, signDualMat,
  );

  return {
    silverPanel, navySteel, m2Yellow, m1Blue, corridorWall, graniteFloor,
    stairNosing, glass, handrailBlack, ledStrip, signM2Mat, signM1Mat, signDualMat,
  };
}

function addSuspendedLightbox(
  group: THREE.Group,
  x: number,
  y: number,
  z: number,
  width: number,
  height: number,
  frontMat: THREE.MeshStandardMaterial,
  backMat: THREE.MeshStandardMaterial,
  mats: ICorridorMaterials,
  disposables: Array<{ dispose(): void }>,
  yawRad = 0,
  rodLen = 0.9,
): void {
  const signGroup = new THREE.Group();
  signGroup.position.set(x, y, z);
  signGroup.rotation.y = yawRad;

  const frameGeo = new RoundedBoxGeometry(width, height, 0.16, 2, 0.025);
  const faceGeo = new THREE.PlaneGeometry(width - 0.12, height - 0.1);
  const frame = new THREE.Mesh(frameGeo, mats.navySteel);
  const front = new THREE.Mesh(faceGeo, frontMat);
  front.position.z = 0.088;
  const back = new THREE.Mesh(faceGeo, backMat);
  back.position.z = -0.088;
  back.rotation.y = Math.PI;
  signGroup.add(frame, front, back);
  disposables.push(frameGeo, faceGeo);

  if (rodLen > 0.05) {
    const rodGeo = new THREE.CylinderGeometry(0.024, 0.024, rodLen, 8);
    const rodL = new THREE.Mesh(rodGeo, mats.silverPanel);
    rodL.position.set(-width * 0.38, height * 0.5 + rodLen * 0.5, 0);
    const rodR = new THREE.Mesh(rodGeo, mats.silverPanel);
    rodR.position.set(width * 0.38, height * 0.5 + rodLen * 0.5, 0);
    signGroup.add(rodL, rodR);
    disposables.push(rodGeo);
  }
  group.add(signGroup);
}

function addAnimatedEscalatorLane(
  group: THREE.Group,
  laneX: number,
  laneWidth: number,
  startZ: number,
  endZ: number,
  startY: number,
  endY: number,
  direction: 1 | -1,
  mats: ICorridorMaterials,
  stepBands: IMovingStepBand[],
  disposables: Array<{ dispose(): void }>,
): void {
  const dz = endZ - startZ;
  const dy = endY - startY;
  const slopeLen = Math.hypot(dz, dy);
  const pitchRad = Math.atan2(dy, dz);
  const midZ = (startZ + endZ) * 0.5;
  const midY = (startY + endY) * 0.5;

  // Stainless steel sloped truss beneath steps
  const trussGeo = new THREE.BoxGeometry(laneWidth, 0.36, slopeLen);
  const truss = new THREE.Mesh(trussGeo, mats.silverPanel);
  truss.position.set(laneX, midY - 0.24, midZ);
  truss.rotation.x = -pitchRad;
  group.add(truss);

  // Tempered glass balustrades & black handrails on left and right sides of the escalator
  const balGeo = new THREE.BoxGeometry(0.045, 0.92, slopeLen);
  const railCurve = new THREE.LineCurve3(
    new THREE.Vector3(0, startY + 0.98, startZ),
    new THREE.Vector3(0, endY + 0.98, endZ),
  );
  const railGeo = new THREE.TubeGeometry(railCurve, 12, 0.038, 10, false);
  [-laneWidth * 0.5, laneWidth * 0.5].forEach((ox) => {
    const bal = new THREE.Mesh(balGeo, mats.glass);
    bal.position.set(laneX + ox, midY + 0.48, midZ);
    bal.rotation.x = -pitchRad;
    const rail = new THREE.Mesh(railGeo, mats.handrailBlack);
    rail.position.x = laneX + ox;
    group.add(bal, rail);
  });

  // Yellow safety comb plates at top & bottom landings
  const combGeo = new THREE.BoxGeometry(laneWidth - 0.08, 0.03, 0.32);
  const combA = new THREE.Mesh(combGeo, mats.m2Yellow);
  combA.position.set(laneX, startY + 0.015, startZ);
  const combB = new THREE.Mesh(combGeo, mats.m2Yellow);
  combB.position.set(laneX, endY + 0.015, endZ);
  group.add(combA, combB);

  // Instanced moving escalator steps
  const count = 22;
  const stepGeo = new THREE.BoxGeometry(laneWidth - 0.16, 0.14, 0.42);
  const steps = new THREE.InstancedMesh(stepGeo, mats.navySteel, count);
  steps.position.x = laneX;
  steps.frustumCulled = false;
  group.add(steps);

  disposables.push(trussGeo, balGeo, railGeo, combGeo, stepGeo);
  const band: IMovingStepBand = { steps, count, startY, endY, startZ, endZ, direction, phase: 0 };
  stepBands.push(band);
  updateMovingStepBands([band], 0);
}

function updateMovingStepBands(bands: readonly IMovingStepBand[], dtSec: number): void {
  for (let b = 0; b < bands.length; b += 1) {
    const band = bands[b];
    band.phase = (band.phase + dtSec * 0.58 * band.direction + 1) % 1;
    for (let i = 0; i < band.count; i += 1) {
      const t = (i + band.phase) / band.count;
      const y = band.startY + (band.endY - band.startY) * t;
      const z = band.startZ + (band.endZ - band.startZ) * t;
      STEP_DUMMY.position.set(0, y, z);
      STEP_DUMMY.rotation.set(0, 0, 0);
      STEP_DUMMY.scale.set(1, 1, 1);
      STEP_DUMMY.updateMatrix();
      band.steps.setMatrixAt(i, STEP_DUMMY.matrix);
    }
    band.steps.instanceMatrix.needsUpdate = true;
  }
}

/**
 * A14 Świętokrzyska (M1): South-end recessed under-platform descent + transverse
 * silver/navy/M2-yellow corridor with illuminated M1/M2 directional lightboxes.
 */
function buildM1UnderPlatformDescentAndCorridor(
  group: THREE.Group,
  mats: ICorridorMaterials,
  stepBands: IMovingStepBand[],
  disposables: Array<{ dispose(): void }>,
): void {
  const cx = ISLAND_PLATFORM_CENTER_X;
  const halfW = SWIETOKRZYSKA_M1_DESCENT_HALF_W;
  const z0 = SWIETOKRZYSKA_M1_DESCENT_Z_START;
  const z1 = SWIETOKRZYSKA_M1_DESCENT_Z_END;
  const floorY = SWIETOKRZYSKA_M1_CORRIDOR_FLOOR_Y;
  const platY = STATION_PLATFORM_FLOOR_Y;
  const stairwellLen = z1 - z0;
  const stairwellMidZ = (z0 + z1) * 0.5;

  // 1. Platform Entrance Arch Portal (Silver + Navy + M2 Yellow Accent Pillars)
  const pillarGeo = new RoundedBoxGeometry(0.28, 3.35, 0.34, 2, 0.03);
  const yellowTrimGeo = new THREE.BoxGeometry(0.09, 3.15, 0.38);
  const beamGeo = new RoundedBoxGeometry(halfW * 2 + 0.5, 0.34, 0.42, 2, 0.03);
  [-halfW - 0.1, halfW + 0.1].forEach((ox) => {
    const pillar = new THREE.Mesh(pillarGeo, mats.navySteel);
    pillar.position.set(cx + ox, platY + 1.68, z0 - 0.25);
    const trim = new THREE.Mesh(yellowTrimGeo, mats.m2Yellow);
    trim.position.set(cx + ox + (ox < 0 ? 0.14 : -0.14), platY + 1.66, z0 - 0.25);
    group.add(pillar, trim);
  });
  const headerBeam = new THREE.Mesh(beamGeo, mats.silverPanel);
  headerBeam.position.set(cx, platY + 3.32, z0 - 0.25);
  group.add(headerBeam);
  disposables.push(pillarGeo, yellowTrimGeo, beamGeo);

  // Double-sided overhead directional lightbox right above the descent entrance
  addSuspendedLightbox(
    group, cx, platY + 2.84, z0 - 0.25, 3.9, 0.82,
    mats.signM1Mat, mats.signM2Mat, mats, disposables, 0, 0,
  );
  // Secondary advance directional sign on M1 platform (visible from incoming train cab)
  addSuspendedLightbox(
    group, cx, 4.32, 66.0, 3.8, 0.84,
    mats.signM1Mat, mats.signM2Mat, mats, disposables, 0, 1.05,
  );

  // 2. Tempered Glass Safety Balustrades around the recessed stairwell opening
  const sideGlassGeo = new THREE.BoxGeometry(0.055, 1.06, stairwellLen);
  const sideRailGeo = new THREE.BoxGeometry(0.11, 0.055, stairwellLen + 0.12);
  [-halfW, halfW].forEach((ox) => {
    const glass = new THREE.Mesh(sideGlassGeo, mats.glass);
    glass.position.set(cx + ox, platY + 0.54, stairwellMidZ);
    const rail = new THREE.Mesh(sideRailGeo, mats.silverPanel);
    rail.position.set(cx + ox, platY + 1.09, stairwellMidZ);
    group.add(glass, rail);
  });
  const backGlassGeo = new THREE.BoxGeometry(halfW * 2 + 0.06, 1.06, 0.055);
  const backGlass = new THREE.Mesh(backGlassGeo, mats.glass);
  backGlass.position.set(cx, platY + 0.54, z1);
  const backRailGeo = new THREE.BoxGeometry(halfW * 2 + 0.16, 0.055, 0.11);
  const backRail = new THREE.Mesh(backRailGeo, mats.silverPanel);
  backRail.position.set(cx, platY + 1.09, z1);
  group.add(backGlass, backRail);
  disposables.push(sideGlassGeo, sideRailGeo, backGlassGeo, backRailGeo);

  // 3. Recessed Stairwell Side Enclosure Walls (between platform Y and corridor floor Y)
  const wellWallH = platY - floorY + 0.1;
  const wellWallGeo = new THREE.BoxGeometry(0.24, wellWallH, stairwellLen + 0.6);
  [-halfW - 0.12, halfW + 0.12].forEach((ox) => {
    const wall = new THREE.Mesh(wellWallGeo, mats.corridorWall);
    wall.position.set(cx + ox, (platY + floorY) * 0.5, stairwellMidZ);
    group.add(wall);
  });
  // Center divider separating fixed granite stairs (left) from moving escalator (right)
  const dividerGeo = new THREE.BoxGeometry(0.16, 1.12, 12.6);
  const divider = new THREE.Mesh(dividerGeo, mats.silverPanel);
  divider.position.set(cx, (platY + floorY) * 0.5 + 0.4, (z0 + 94.5) * 0.5);
  divider.rotation.x = Math.atan2(platY - floorY, 94.5 - z0);
  group.add(divider);
  disposables.push(wellWallGeo, dividerGeo);

  // 4. Downward Granite Staircase (left half: x = cx - 1.05, z = 81.8 -> 94.5)
  const stepCount = 22;
  const stairWidth = halfW - 0.24;
  const stepGeo = new THREE.BoxGeometry(stairWidth, 0.22, 0.62);
  const nosingGeo = new THREE.BoxGeometry(stairWidth - 0.06, 0.025, 0.06);
  const stairs = new THREE.InstancedMesh(stepGeo, mats.graniteFloor, stepCount);
  const nosings = new THREE.InstancedMesh(nosingGeo, mats.stairNosing, stepCount);
  for (let i = 0; i < stepCount; i += 1) {
    const t = (i + 0.5) / stepCount;
    const sy = platY + (floorY - platY) * t;
    const sz = z0 + 0.3 + t * (94.5 - (z0 + 0.3));
    STEP_DUMMY.position.set(cx - halfW * 0.5 - 0.04, sy - 0.09, sz);
    STEP_DUMMY.rotation.set(0, 0, 0);
    STEP_DUMMY.scale.set(1, 1, 1);
    STEP_DUMMY.updateMatrix();
    stairs.setMatrixAt(i, STEP_DUMMY.matrix);
    STEP_DUMMY.position.set(cx - halfW * 0.5 - 0.04, sy + 0.024, sz - 0.27);
    STEP_DUMMY.updateMatrix();
    nosings.setMatrixAt(i, STEP_DUMMY.matrix);
  }
  stairs.instanceMatrix.needsUpdate = true;
  nosings.instanceMatrix.needsUpdate = true;
  stairs.frustumCulled = false;
  nosings.frustumCulled = false;
  group.add(stairs, nosings);
  disposables.push(stepGeo, nosingGeo);

  // 5. Adjacent Moving Escalator (right half: x = cx + 1.02, ascending M2 -> M1)
  addAnimatedEscalatorLane(
    group,
    cx + halfW * 0.5 + 0.02,
    halfW - 0.26,
    94.6,
    z0 + 0.3,
    floorY,
    platY,
    1,
    mats,
    stepBands,
    disposables,
  );

  // 6. Transverse Underground Transfer Corridor (Silver, Navy & M2 Yellow)
  // Positioned cleanly below track level (floorY = -3.45, ceilingY = -0.65 -> clear of y=0 rails!)
  const corrLenX = 32.0;
  const corrDepthZ = 5.8;
  const corrHeight = 2.8;
  const corrCenterX = cx - 4.0;
  const corrCenterZ = SWIETOKRZYSKA_M1_CORRIDOR_Z;

  const corrFloorGeo = new THREE.BoxGeometry(corrLenX, 0.24, corrDepthZ);
  const corrFloor = new THREE.Mesh(corrFloorGeo, mats.graniteFloor);
  corrFloor.position.set(corrCenterX, floorY - 0.12, corrCenterZ);

  const corrCeilGeo = new THREE.BoxGeometry(corrLenX, 0.24, corrDepthZ);
  const corrCeil = new THREE.Mesh(corrCeilGeo, mats.navySteel);
  corrCeil.position.set(corrCenterX, floorY + corrHeight + 0.12, corrCenterZ);

  const corrBackWallGeo = new THREE.BoxGeometry(corrLenX, corrHeight + 0.2, 0.28);
  const corrBackWall = new THREE.Mesh(corrBackWallGeo, mats.corridorWall);
  corrBackWall.position.set(corrCenterX, floorY + corrHeight * 0.5, corrCenterZ + corrDepthZ * 0.5);

  // Front corridor wall split on left & right of stairwell opening so entrance stays fully open
  const openLeftX = cx - halfW - 0.1;
  const openRightX = cx + halfW + 0.1;
  const leftSpan = Math.max(1, openLeftX - (corrCenterX - corrLenX * 0.5));
  const rightSpan = Math.max(1, corrCenterX + corrLenX * 0.5 - openRightX);
  const frontLeftGeo = new THREE.BoxGeometry(leftSpan, corrHeight + 0.2, 0.28);
  const frontRightGeo = new THREE.BoxGeometry(rightSpan, corrHeight + 0.2, 0.28);
  const frontLeft = new THREE.Mesh(frontLeftGeo, mats.corridorWall);
  frontLeft.position.set(corrCenterX - corrLenX * 0.5 + leftSpan * 0.5, floorY + corrHeight * 0.5, corrCenterZ - corrDepthZ * 0.5);
  const frontRight = new THREE.Mesh(frontRightGeo, mats.corridorWall);
  frontRight.position.set(openRightX + rightSpan * 0.5, floorY + corrHeight * 0.5, corrCenterZ - corrDepthZ * 0.5);

  // End portal bulkheads with warm M2 yellow glow frames
  const endWallGeo = new THREE.BoxGeometry(0.32, corrHeight + 0.2, corrDepthZ);
  const endLeft = new THREE.Mesh(endWallGeo, mats.navySteel);
  endLeft.position.set(corrCenterX - corrLenX * 0.5, floorY + corrHeight * 0.5, corrCenterZ);
  const endRight = new THREE.Mesh(endWallGeo, mats.navySteel);
  endRight.position.set(corrCenterX + corrLenX * 0.5, floorY + corrHeight * 0.5, corrCenterZ);

  // Continuous ceiling LED strips + tactile yellow guide strips on corridor floor
  const ledGeo = new THREE.BoxGeometry(corrLenX - 1.5, 0.08, 0.28);
  const ledNorth = new THREE.Mesh(ledGeo, mats.ledStrip);
  ledNorth.position.set(corrCenterX, floorY + corrHeight - 0.04, corrCenterZ - 1.35);
  const ledSouth = new THREE.Mesh(ledGeo, mats.ledStrip);
  ledSouth.position.set(corrCenterX, floorY + corrHeight - 0.04, corrCenterZ + 1.35);

  const guideGeo = new THREE.BoxGeometry(corrLenX - 1.2, 0.02, 0.14);
  const guide = new THREE.Mesh(guideGeo, mats.m2Yellow);
  guide.position.set(corrCenterX, floorY + 0.012, corrCenterZ);

  // Illuminated directional lightboxes inside the transverse corridor
  addSuspendedLightbox(
    group, cx - 5.2, floorY + 2.28, corrCenterZ, 3.1, 0.66,
    mats.signM2Mat, mats.signM1Mat, mats, disposables, Math.PI / 2, 0.28,
  );
  addSuspendedLightbox(
    group, cx - 12.2, floorY + 2.28, corrCenterZ, 3.1, 0.66,
    mats.signM2Mat, mats.signM1Mat, mats, disposables, Math.PI / 2, 0.28,
  );
  addSuspendedLightbox(
    group, cx, floorY + 2.32, corrCenterZ + 2.35, 3.8, 0.72,
    mats.signDualMat, mats.signDualMat, mats, disposables, 0, 0.25,
  );

  // Dedicated corridor point light (subtle, short distance) so the underground corridor looks vibrant in FPP walkthrough
  const corridorLight = new THREE.PointLight(0xfef3c7, 9.5, 22, 1.6);
  corridorLight.position.set(cx - 4.5, floorY + 2.35, corrCenterZ);

  group.add(
    corrFloor, corrCeil, corrBackWall, frontLeft, frontRight, endLeft, endRight,
    ledNorth, ledSouth, guide, corridorLight,
  );
  disposables.push(
    corrFloorGeo, corrCeilGeo, corrBackWallGeo, frontLeftGeo, frontRightGeo,
    endWallGeo, ledGeo, guideGeo,
  );
}

/**
 * C11 Świętokrzyska (M2): Visible upward mezzanine transfer exit toward Line M1
 * with escalator bank, granite stairs, elevated M1 gallery, and WTP signage.
 */
function buildM2MezzanineUpwardTransferHub(
  group: THREE.Group,
  mats: ICorridorMaterials,
  stepBands: IMovingStepBand[],
  disposables: Array<{ dispose(): void }>,
): void {
  const cx = ISLAND_PLATFORM_CENTER_X;
  const mezzY = SWIETOKRZYSKA_M2_MEZZ_FLOOR_Y;
  const upperY = SWIETOKRZYSKA_M2_UPPER_GALLERY_Y;
  const upperZ = SWIETOKRZYSKA_M2_UPPER_GALLERY_Z;

  // 1. Platform-level overhead WTP wayfinding lightboxes pointing to M1 transfer escalators
  addSuspendedLightbox(
    group, cx, 4.35, 26.0, 3.8, 0.84,
    mats.signM1Mat, mats.signM2Mat, mats, disposables, 0, 1.05,
  );
  addSuspendedLightbox(
    group, cx, 4.35, 56.0, 3.8, 0.84,
    mats.signM1Mat, mats.signM2Mat, mats, disposables, 0, 1.05,
  );

  // 2. Monumental Mezzanine-Edge M1 Transfer Portal Arch (clearly visible from M2 platform & driver cab!)
  const portalZ = 3.2;
  const pillarGeo = new RoundedBoxGeometry(0.36, 3.45, 0.42, 2, 0.04);
  const blueAccentGeo = new THREE.BoxGeometry(0.11, 3.3, 0.46);
  const archBeamGeo = new RoundedBoxGeometry(5.6, 0.42, 0.52, 2, 0.04);
  [-2.55, 2.55].forEach((ox) => {
    const pillar = new THREE.Mesh(pillarGeo, mats.navySteel);
    pillar.position.set(cx + ox, mezzY + 1.74, portalZ);
    const blueBar = new THREE.Mesh(blueAccentGeo, mats.m1Blue);
    blueBar.position.set(cx + ox + (ox < 0 ? 0.18 : -0.18), mezzY + 1.74, portalZ);
    group.add(pillar, blueBar);
  });
  const archBeam = new THREE.Mesh(archBeamGeo, mats.silverPanel);
  archBeam.position.set(cx, mezzY + 3.42, portalZ);
  group.add(archBeam);
  disposables.push(pillarGeo, blueAccentGeo, archBeamGeo);

  // Main illuminated M1 Transfer Lightbox suspended across the mezzanine portal
  addSuspendedLightbox(
    group, cx, mezzY + 2.86, portalZ + 0.12, 4.5, 0.92,
    mats.signM1Mat, mats.signM2Mat, mats, disposables, 0, 0,
  );

  // 3. Upward Transfer Escalator (left lane) & Adjacent Granite Staircase (right lane)
  // Rising from mezzanine deck (z = -1.4, y = 5.28) up into upper M1 gallery (z = -9.6, y = 8.15)
  addAnimatedEscalatorLane(
    group,
    cx - 1.05,
    1.75,
    -1.4,
    upperZ + 1.1,
    mezzY,
    upperY,
    1,
    mats,
    stepBands,
    disposables,
  );

  // Adjacent granite staircase for returning/upward commuters
  const stairCount = 16;
  const stairGeo = new THREE.BoxGeometry(1.75, 0.2, 0.56);
  const nosingGeo = new THREE.BoxGeometry(1.7, 0.024, 0.06);
  const stairs = new THREE.InstancedMesh(stairGeo, mats.graniteFloor, stairCount);
  const nosings = new THREE.InstancedMesh(nosingGeo, mats.m1Blue, stairCount);
  for (let i = 0; i < stairCount; i += 1) {
    const t = (i + 0.5) / stairCount;
    const sy = mezzY + (upperY - mezzY) * t;
    const sz = -1.4 + (upperZ + 1.1 - -1.4) * t;
    STEP_DUMMY.position.set(cx + 1.05, sy - 0.08, sz);
    STEP_DUMMY.rotation.set(0, 0, 0);
    STEP_DUMMY.scale.set(1, 1, 1);
    STEP_DUMMY.updateMatrix();
    stairs.setMatrixAt(i, STEP_DUMMY.matrix);
    STEP_DUMMY.position.set(cx + 1.05, sy + 0.025, sz + 0.24);
    STEP_DUMMY.updateMatrix();
    nosings.setMatrixAt(i, STEP_DUMMY.matrix);
  }
  stairs.instanceMatrix.needsUpdate = true;
  nosings.instanceMatrix.needsUpdate = true;
  stairs.frustumCulled = false;
  nosings.frustumCulled = false;
  group.add(stairs, nosings);
  disposables.push(stairGeo, nosingGeo);

  // 4. Elevated Transverse M1 Transfer Gallery (safely above M2 mezzanine at y = 8.15..10.6)
  const galW = 15.6;
  const galDepth = 3.8;
  const galH = 2.45;
  const galFloorGeo = new THREE.BoxGeometry(galW, 0.22, galDepth);
  const galFloor = new THREE.Mesh(galFloorGeo, mats.graniteFloor);
  galFloor.position.set(cx, upperY - 0.11, upperZ - 0.6);

  const galBackGeo = new THREE.BoxGeometry(galW, galH, 0.26);
  const galBack = new THREE.Mesh(galBackGeo, mats.corridorWall);
  galBack.position.set(cx, upperY + galH * 0.5, upperZ - galDepth * 0.5 - 0.6);

  const galLedGeo = new THREE.BoxGeometry(galW - 1.2, 0.08, 0.24);
  const galLed = new THREE.Mesh(galLedGeo, mats.ledStrip);
  galLed.position.set(cx, upperY + galH - 0.15, upperZ - 0.6);

  const galGuideGeo = new THREE.BoxGeometry(galW - 1.0, 0.02, 0.14);
  const galGuide = new THREE.Mesh(galGuideGeo, mats.m1Blue);
  galGuide.position.set(cx, upperY + 0.015, upperZ - 0.6);

  addSuspendedLightbox(
    group, cx, upperY + 1.98, upperZ + 0.75, 4.1, 0.76,
    mats.signDualMat, mats.signDualMat, mats, disposables, 0, 0.22,
  );

  group.add(galFloor, galBack, galLed, galGuide);
  disposables.push(galFloorGeo, galBackGeo, galLedGeo, galGuideGeo);
}
