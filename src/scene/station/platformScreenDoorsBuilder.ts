import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { computeDoorWarningLampVisual, computePsdEaseOutProgress } from '../../domain/metroAnimationsMath';
import type { IPsdState } from '../../domain/platformScreenDoorsSystem';
import type { PlatformLayout } from '../../domain/types';
import { getGlobalAssetRegistry } from '../shared/assetRegistry';
import {
  ISLAND_PLATFORM_CENTER_X,
  ISLAND_PLATFORM_WIDTH,
  SIDE_LEFT_PLATFORM_CENTER_X,
  SIDE_PLATFORM_WIDTH,
  SIDE_RIGHT_PLATFORM_CENTER_X,
} from '../stationHallPortals';

export interface IPsd3dController {
  update(psdState: IPsdState | undefined, elapsedSec: number, dtSec?: number, doorWarningRemainingSec?: number): void;
}

const PSD_DOOR_PAIR_COUNT = 24;
const PSD_FIRST_PAIR_OFFSET_Z = -55.2;
const PSD_PAIR_SPACING_Z = 4.8;
const PSD_LEAF_SLIDE_TRAVEL_M = 0.68;

export function buildPlatformScreenDoors3d(
  group: THREE.Group,
  layout: PlatformLayout,
  centerZ: number,
  platformLengthM: number,
  disposables: Array<{ dispose(): void }>,
): IPsd3dController {
  const reg = getGlobalAssetRegistry();
  const psdGroup = new THREE.Group();
  psdGroup.name = 'PlatformScreenDoors3D';
  const edgeXs = resolvePlatformEdgeXs(layout);
  const frameMat = reg.getOrCreateMaterial('psd_alum_frame_mat', () => new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    roughness: 0.34,
    metalness: 0.74,
  }));
  const fixedGlassMat = reg.getOrCreateMaterial('psd_fixed_glass_mat', () => new THREE.MeshStandardMaterial({
    color: 0xa7f3d0,
    roughness: 0.18,
    metalness: 0.08,
    envMapIntensity: 0.06,
    transparent: true,
    opacity: 0.26,
  }));
  const doorGlassMat = reg.getOrCreateMaterial('psd_door_glass_mat', () => new THREE.MeshStandardMaterial({
    color: 0xd1fae5,
    roughness: 0.16,
    metalness: 0.12,
    envMapIntensity: 0.07,
    transparent: true,
    opacity: 0.34,
  }));
  const ledStripMat = new THREE.MeshStandardMaterial({
    color: 0xef4444,
    emissive: 0xef4444,
    emissiveIntensity: 0.62,
    roughness: 0.25,
  });
  disposables.push(ledStripMat);

  addStaticHeadersAndPosts(psdGroup, edgeXs, centerZ, platformLengthM, frameMat, fixedGlassMat, ledStripMat, reg);
  const { leftLeavesMesh, rightLeavesMesh } = addSlidingDoorLeafInstances(
    psdGroup,
    edgeXs,
    centerZ,
    doorGlassMat,
    frameMat,
    reg,
  );
  group.add(psdGroup);

  return createPsd3dAnimator(leftLeavesMesh, rightLeavesMesh, ledStripMat);
}

function resolvePlatformEdgeXs(layout: PlatformLayout): readonly [number, number] {
  if (layout === 'island') {
    const rightEdge = ISLAND_PLATFORM_CENTER_X + ISLAND_PLATFORM_WIDTH * 0.5 - 0.16;
    const leftEdge = ISLAND_PLATFORM_CENTER_X - ISLAND_PLATFORM_WIDTH * 0.5 + 0.16;
    return [rightEdge, leftEdge];
  }
  const rightEdge = SIDE_RIGHT_PLATFORM_CENTER_X - SIDE_PLATFORM_WIDTH * 0.5 + 0.16;
  const leftEdge = SIDE_LEFT_PLATFORM_CENTER_X + SIDE_PLATFORM_WIDTH * 0.5 - 0.16;
  return [rightEdge, leftEdge];
}

function addStaticHeadersAndPosts(
  psdGroup: THREE.Group,
  edgeXs: readonly [number, number],
  centerZ: number,
  platformLengthM: number,
  frameMat: THREE.Material,
  fixedGlassMat: THREE.Material,
  ledStripMat: THREE.Material,
  reg: ReturnType<typeof getGlobalAssetRegistry>,
): void {
  const headerGeo = reg.getOrCreateGeometry(
    `psd_header_${platformLengthM}`,
    () => new RoundedBoxGeometry(0.16, 0.24, platformLengthM - 1.2, 3, 0.04),
  );
  const ledGeo = reg.getOrCreateGeometry(
    `psd_led_strip_${platformLengthM}`,
    () => new RoundedBoxGeometry(0.19, 0.055, platformLengthM - 2.0, 2, 0.02),
  );
  const postGeo = reg.getOrCreateGeometry('psd_vertical_post', () => new THREE.CylinderGeometry(0.055, 0.06, 2.52, 16));
  const fixedPaneGeo = reg.getOrCreateGeometry('psd_fixed_pane', () => new RoundedBoxGeometry(0.05, 2.24, 1.92, 2, 0.015));

  const postCountPerEdge = PSD_DOOR_PAIR_COUNT + 1;
  const postsInst = new THREE.InstancedMesh(postGeo, frameMat, postCountPerEdge * 2);
  const fixedInst = new THREE.InstancedMesh(fixedPaneGeo, fixedGlassMat, postCountPerEdge * 2);
  const dummy = new THREE.Object3D();
  let instIdx = 0;

  edgeXs.forEach((edgeX) => {
    const header = new THREE.Mesh(headerGeo, frameMat);
    header.position.set(edgeX, 3.56, centerZ);
    const led = new THREE.Mesh(ledGeo, ledStripMat);
    led.position.set(edgeX, 3.41, centerZ);
    psdGroup.add(header, led);

    for (let i = 0; i < postCountPerEdge; i += 1) {
      const z = centerZ + PSD_FIRST_PAIR_OFFSET_Z - PSD_PAIR_SPACING_Z * 0.5 + i * PSD_PAIR_SPACING_Z;
      dummy.position.set(edgeX, 2.34, z);
      dummy.updateMatrix();
      postsInst.setMatrixAt(instIdx, dummy.matrix);
      dummy.position.set(edgeX, 2.24, z);
      dummy.updateMatrix();
      fixedInst.setMatrixAt(instIdx, dummy.matrix);
      instIdx += 1;
    }
  });
  postsInst.instanceMatrix.needsUpdate = true;
  postsInst.frustumCulled = false;
  fixedInst.instanceMatrix.needsUpdate = true;
  fixedInst.frustumCulled = false;
  psdGroup.add(postsInst, fixedInst);
}

function addSlidingDoorLeafInstances(
  psdGroup: THREE.Group,
  edgeXs: readonly [number, number],
  centerZ: number,
  doorGlassMat: THREE.Material,
  frameMat: THREE.Material,
  reg: ReturnType<typeof getGlobalAssetRegistry>,
): { leftLeavesMesh: THREE.Group; rightLeavesMesh: THREE.Group } {
  const leafGlassGeo = reg.getOrCreateGeometry('psd_leaf_glass', () => new RoundedBoxGeometry(0.065, 2.18, 0.88, 2, 0.02));
  const leafStileGeo = reg.getOrCreateGeometry('psd_leaf_stile', () => new RoundedBoxGeometry(0.08, 2.2, 0.07, 2, 0.02));
  const totalPairs = PSD_DOOR_PAIR_COUNT * 2;

  const leftGlassInst = new THREE.InstancedMesh(leafGlassGeo, doorGlassMat, totalPairs);
  const rightGlassInst = new THREE.InstancedMesh(leafGlassGeo, doorGlassMat, totalPairs);
  const leftStileInst = new THREE.InstancedMesh(leafStileGeo, frameMat, totalPairs);
  const rightStileInst = new THREE.InstancedMesh(leafStileGeo, frameMat, totalPairs);
  const dummy = new THREE.Object3D();
  let idx = 0;

  edgeXs.forEach((edgeX) => {
    for (let i = 0; i < PSD_DOOR_PAIR_COUNT; i += 1) {
      const pairZ = centerZ + PSD_FIRST_PAIR_OFFSET_Z + i * PSD_PAIR_SPACING_Z;
      dummy.position.set(edgeX, 2.22, pairZ - 0.45);
      dummy.updateMatrix();
      leftGlassInst.setMatrixAt(idx, dummy.matrix);
      dummy.position.set(edgeX, 2.22, pairZ - 0.04);
      dummy.updateMatrix();
      leftStileInst.setMatrixAt(idx, dummy.matrix);

      dummy.position.set(edgeX, 2.22, pairZ + 0.45);
      dummy.updateMatrix();
      rightGlassInst.setMatrixAt(idx, dummy.matrix);
      dummy.position.set(edgeX, 2.22, pairZ + 0.04);
      dummy.updateMatrix();
      rightStileInst.setMatrixAt(idx, dummy.matrix);
      idx += 1;
    }
  });

  [leftGlassInst, rightGlassInst, leftStileInst, rightStileInst].forEach((inst) => {
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
  });

  const leftLeavesMesh = new THREE.Group();
  leftLeavesMesh.add(leftGlassInst, leftStileInst);
  const rightLeavesMesh = new THREE.Group();
  rightLeavesMesh.add(rightGlassInst, rightStileInst);
  psdGroup.add(leftLeavesMesh, rightLeavesMesh);
  return { leftLeavesMesh, rightLeavesMesh };
}

function createPsd3dAnimator(
  leftLeavesMesh: THREE.Group,
  rightLeavesMesh: THREE.Group,
  ledStripMat: THREE.MeshStandardMaterial,
): IPsd3dController {
  let visualOpen01 = 0;
  return {
    update(
      psdState: IPsdState | undefined,
      elapsedSec: number,
      dtSec = 0.016,
      doorWarningRemainingSec = 0,
    ): void {
      const safeDt = Math.max(0.001, Math.min(dtSec, 0.1));
      const rawTarget = psdState?.equippedOnLine ? psdState.openProgress01 : 0;
      const holdingForWarning = doorWarningRemainingSec > 0.001 && visualOpen01 > 0.25;
      const targetOpen = holdingForWarning ? Math.max(rawTarget, visualOpen01) : rawTarget;
      visualOpen01 = THREE.MathUtils.damp(visualOpen01, targetOpen, 9.5, safeDt);
      const easedSlide = computePsdEaseOutProgress(visualOpen01) * PSD_LEAF_SLIDE_TRAVEL_M;
      leftLeavesMesh.position.z = -easedSlide;
      rightLeavesMesh.position.z = easedSlide;

      if (doorWarningRemainingSec > 0.001) {
        const warn = computeDoorWarningLampVisual(doorWarningRemainingSec, elapsedSec, false);
        ledStripMat.color.setHex(warn.colorHex);
        ledStripMat.emissive.setHex(warn.colorHex);
        ledStripMat.emissiveIntensity = warn.intensity * 0.65;
        return;
      }

      const ledColor = psdState?.ledColor ?? 'red';
      if (ledColor === 'green') {
        ledStripMat.color.setHex(0x10b981);
        ledStripMat.emissive.setHex(0x10b981);
        ledStripMat.emissiveIntensity = 0.72;
      } else if (ledColor === 'amber_blink') {
        const pulse = Math.sin(elapsedSec * 10.5) > 0 ? 0.85 : 0.18;
        ledStripMat.color.setHex(0xf59e0b);
        ledStripMat.emissive.setHex(0xf59e0b);
        ledStripMat.emissiveIntensity = pulse;
      } else {
        ledStripMat.color.setHex(0xef4444);
        ledStripMat.emissive.setHex(0xef4444);
        ledStripMat.emissiveIntensity = 0.52;
      }
    },
  };
}
