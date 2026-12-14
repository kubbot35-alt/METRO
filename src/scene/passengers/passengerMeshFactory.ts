import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { computeEffectivePassengers } from '../../domain/timeOfDayCatalog';
import type { TrackAlignment } from '../../domain/trackAlignment';
import { getStationPlatformLayout } from '../../domain/trackGeometry';
import type { IStationSpec } from '../../domain/types';
import { safeMergeGeometries } from '../shared/sculptedGeometryUtils';

export const PLATFORM_TOP_Y = 1.08;
const COAT_COLORS = [0x1e3a5f, 0x334155, 0x7c2d12, 0x3f3f46, 0x1e40af, 0x4c1d95, 0x0f766e, 0x9a3412, 0x374151, 0x831843];
const HAIR_COLORS = [0x1c1917, 0x451a03, 0x713f12, 0x3f3f46];
const SKIN_COLORS = [0xe2c3a5, 0xd4ad89, 0xc89a74];
const TRAIN_DOOR_Z_OFFSETS = [7, 15, 25, 34, 44, 53, 63, 72, 82, 91, 101, 110];

export interface IArticulatedPassengerRig {
  readonly group: THREE.Group;
  readonly torsoMesh: THREE.Mesh;
  readonly leftArmMesh: THREE.Mesh;
  readonly rightArmMesh: THREE.Mesh;
  readonly coatIdx: number;
  readonly leftLeg: THREE.Group; readonly rightLeg: THREE.Group;
  readonly leftArm: THREE.Group; readonly rightArm: THREE.Group;
}

export interface IPassengerUnit extends IArticulatedPassengerRig {
  readonly waitX: number; readonly doorEntryX: number;
  readonly baseZ: number; readonly targetDoorZ: number;
  readonly faceYaw: number; readonly startProgress: number;
  readonly endProgress: number; readonly phaseOffset: number;
}

export interface IAlightingPassengerUnit extends IArticulatedPassengerRig {
  readonly doorEntryX: number; readonly disperseX: number;
  readonly doorZ: number; readonly disperseZ: number;
  readonly startProgress: number; readonly endProgress: number;
  readonly phaseOffset: number;
}

export interface IStationCrowd {
  readonly stationIndex: number; readonly stationName: string; readonly stationDistanceM: number;
  readonly stationGroup: THREE.Group; readonly baseWaiting: number;
  readonly playerUnits: readonly IPassengerUnit[];
  readonly alightingUnits: readonly IAlightingPassengerUnit[];
  readonly oppositeUnits: readonly IPassengerUnit[];
  cleared: boolean; aiBoardingProgress: number; aiCleared: boolean; appliedFanMode: boolean;
}

export interface IPassengerAssets {
  readonly legGeo: THREE.BufferGeometry; readonly armGeo: THREE.CapsuleGeometry;
  readonly torsoGeo: THREE.CapsuleGeometry; readonly headGeo: THREE.BufferGeometry;
  readonly hairGeo: THREE.SphereGeometry; readonly bagGeo: THREE.BufferGeometry;
  readonly trousersMat: THREE.MeshStandardMaterial; readonly bagMat: THREE.MeshStandardMaterial;
  readonly skinMats: readonly THREE.MeshStandardMaterial[];
  readonly hairMats: readonly THREE.MeshStandardMaterial[];
  readonly coatMats: readonly THREE.MeshStandardMaterial[];
  readonly fanCoatMats: readonly THREE.MeshStandardMaterial[];
}

export function createPassengerAssets(disposables: Array<{ dispose(): void }>): IPassengerAssets {
  const legShaft = new THREE.CapsuleGeometry(0.068, 0.56, 6, 12);
  const shoe = new THREE.CapsuleGeometry(0.048, 0.11, 5, 10);
  shoe.rotateX(Math.PI / 2);
  shoe.translate(0, -0.32, 0.045);
  const legGeo = safeMergeGeometries([legShaft, shoe]);
  const armGeo = new THREE.CapsuleGeometry(0.052, 0.44, 6, 12);
  const torsoGeo = new THREE.CapsuleGeometry(0.185, 0.42, 8, 16);
  const cranium = new THREE.SphereGeometry(0.128, 16, 14);
  const neck = new THREE.CylinderGeometry(0.052, 0.062, 0.11, 12);
  neck.translate(0, -0.14, 0);
  const headGeo = safeMergeGeometries([cranium, neck]);
  const hairGeo = new THREE.SphereGeometry(0.133, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58);
  const bagGeo = new RoundedBoxGeometry(0.24, 0.34, 0.12, 3, 0.042);
  const trousersMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.88, metalness: 0.04 });
  const bagMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.72, metalness: 0.12 });
  const skinMats = SKIN_COLORS.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.72, metalness: 0.02 }));
  const hairMats = HAIR_COLORS.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.82, metalness: 0.05 }));
  const coatMats = COAT_COLORS.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.78, metalness: 0.06 }));
  const fanCoatMats = [0xf8fafc, 0xdc2626, 0xf8fafc, 0xb91c1c].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.72, metalness: 0.06 }));
  disposables.push(legGeo, armGeo, torsoGeo, headGeo, hairGeo, bagGeo, trousersMat, bagMat, ...skinMats, ...hairMats, ...coatMats, ...fanCoatMats);
  return { legGeo, armGeo, torsoGeo, headGeo, hairGeo, bagGeo, trousersMat, bagMat, skinMats, hairMats, coatMats, fanCoatMats };
}

export function createStationCrowd(
  root: THREE.Group, alignment: TrackAlignment, station: IStationSpec, stationIndex: number, assets: IPassengerAssets,
): IStationCrowd {
  const frame = alignment.sample(station.distanceM);
  const stationGroup = new THREE.Group();
  stationGroup.position.set(frame.x, frame.y, frame.z);
  stationGroup.rotation.set(0, frame.yaw, 0);
  root.add(stationGroup);
  const isIsland = getStationPlatformLayout(station) === 'island';
  const maxPlayerCount = Math.min(46, computeEffectivePassengers(station.waitingPassengers, 1.7));
  const maxOppCount = Math.max(6, Math.round(maxPlayerCount * 0.6));
  const playerUnits = spawnPlatformUnits(
    stationGroup, station.id, maxPlayerCount,
    isIsland ? -2.54 : 2.64, isIsland ? -1 : 1, isIsland ? -1.48 : 1.48, isIsland ? Math.PI / 2 : -Math.PI / 2, 17, assets,
  );
  const alightingUnits = spawnAlightingUnits(
    stationGroup, station.id, isIsland ? -1.48 : 1.48, isIsland ? -1 : 1, isIsland ? -Math.PI / 2 : Math.PI / 2, assets,
  );
  const oppositeUnits = spawnPlatformUnits(
    stationGroup, station.id, maxOppCount,
    isIsland ? -7.25 : -6.95, isIsland ? 1 : -1, isIsland ? -8.28 : -5.92, isIsland ? -Math.PI / 2 : Math.PI / 2, 29, assets,
  );
  return {
    stationIndex, stationName: station.name, stationDistanceM: station.distanceM, stationGroup, baseWaiting: station.waitingPassengers,
    playerUnits, alightingUnits, oppositeUnits, cleared: false, aiBoardingProgress: 0, aiCleared: false, appliedFanMode: false,
  };
}

function findNearestDoorZ(zPos: number): number {
  let nearest = TRAIN_DOOR_Z_OFFSETS[0];
  let bestDist = Math.abs(zPos - nearest);
  for (let i = 1; i < TRAIN_DOOR_Z_OFFSETS.length; i += 1) {
    const candidate = TRAIN_DOOR_Z_OFFSETS[i];
    const dist = Math.abs(zPos - candidate);
    if (dist < bestDist) { bestDist = dist; nearest = candidate; }
  }
  return nearest;
}

function spawnPlatformUnits(
  root: THREE.Group, stationId: number, maxCount: number, waitBaseX: number, spreadDir: -1 | 1,
  doorEntryX: number, faceYaw: number, seedPrime: number, assets: IPassengerAssets,
): readonly IPassengerUnit[] {
  const units: IPassengerUnit[] = [];
  for (let i = 0; i < maxCount; i += 1) {
    const seed = stationId * 31 + i * seedPrime;
    const laneOffsetX = (i % 3) * 0.34 + ((seed % 5) * 0.04);
    const waitX = waitBaseX + spreadDir * laneOffsetX;
    const spanT = maxCount > 1 ? i / (maxCount - 1) : 0.5;
    const baseZ = 18.0 + spanT * 82 + ((i % 2 === 0 ? 1 : -1) * 0.32);
    const targetDoorZ = findNearestDoorZ(baseZ);
    const rig = buildArticulatedPassenger(assets, seed, 0.92 + ((seed * 7) % 16) * 0.01);
    rig.group.position.set(waitX, PLATFORM_TOP_Y, baseZ);
    rig.group.rotation.y = faceYaw + (((seed % 9) - 4) * 0.06);
    root.add(rig.group);
    const startProgress = (i / Math.max(maxCount, 1)) * 0.55;
    units.push({
      ...rig, waitX, doorEntryX, baseZ, targetDoorZ, faceYaw,
      startProgress, endProgress: Math.min(0.98, startProgress + 0.4), phaseOffset: seed * 0.4,
    });
  }
  return units;
}

function spawnAlightingUnits(
  root: THREE.Group, stationId: number, doorEntryX: number, spreadDir: -1 | 1,
  awayYaw: number, assets: IPassengerAssets,
): readonly IAlightingPassengerUnit[] {
  const units: IAlightingPassengerUnit[] = [];
  for (let i = 0; i < 10; i += 1) {
    const seed = stationId * 43 + i * 23;
    const doorZ = TRAIN_DOOR_Z_OFFSETS[(i * 2 + (seed % 2)) % TRAIN_DOOR_Z_OFFSETS.length];
    const disperseX = doorEntryX + spreadDir * (1.85 + ((seed * 11) % 10) * 0.14);
    const disperseZ = doorZ + ((i % 2 === 0 ? 1 : -1) * (2.4 + ((seed % 5) * 0.7)));
    const rig = buildArticulatedPassenger(assets, seed + 5, 0.93 + ((seed * 5) % 14) * 0.01);
    rig.group.position.set(doorEntryX, PLATFORM_TOP_Y, doorZ);
    rig.group.rotation.y = awayYaw + (((seed % 7) - 3) * 0.12);
    rig.group.visible = false;
    root.add(rig.group);
    const startProgress = 0.04 + (i / 10) * 0.36;
    units.push({
      ...rig, doorEntryX, disperseX, doorZ, disperseZ,
      startProgress, endProgress: Math.min(0.95, startProgress + 0.48), phaseOffset: seed * 0.35,
    });
  }
  return units;
}

function makeLimbPivot(geo: THREE.BufferGeometry, mat: THREE.Material, pivotX: number, pivotY: number, meshOffsetY: number): { pivot: THREE.Group; mesh: THREE.Mesh } {
  const pivot = new THREE.Group();
  pivot.position.set(pivotX, pivotY, 0);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = meshOffsetY;
  pivot.add(mesh);
  return { pivot, mesh };
}

function buildArticulatedPassenger(assets: IPassengerAssets, seed: number, scaleY: number): IArticulatedPassengerRig {
  const group = new THREE.Group();
  const coatIdx = seed % assets.coatMats.length;
  const coatMat = assets.coatMats[coatIdx];
  const leftLeg = makeLimbPivot(assets.legGeo, assets.trousersMat, -0.095, 0.74, -0.37).pivot;
  const rightLeg = makeLimbPivot(assets.legGeo, assets.trousersMat, 0.095, 0.74, -0.37).pivot;
  const la = makeLimbPivot(assets.armGeo, coatMat, -0.235, 1.32, -0.25);
  const ra = makeLimbPivot(assets.armGeo, coatMat, 0.235, 1.32, -0.25);
  const torsoMesh = new THREE.Mesh(assets.torsoGeo, coatMat);
  torsoMesh.position.y = 1.08;
  torsoMesh.scale.set(1.06, 1.0, 0.76);
  const head = new THREE.Mesh(assets.headGeo, assets.skinMats[seed % assets.skinMats.length]);
  head.position.y = 1.59;
  const hair = new THREE.Mesh(assets.hairGeo, assets.hairMats[seed % assets.hairMats.length]);
  hair.position.set(0, 1.605, -0.01);
  group.add(leftLeg, rightLeg, la.pivot, ra.pivot, torsoMesh, head, hair);
  if (seed % 3 !== 0) {
    const bag = new THREE.Mesh(assets.bagGeo, assets.bagMat);
    bag.position.set(0, 1.12, -0.185);
    group.add(bag);
  }
  group.scale.set(1, scaleY, 1);
  return { group, torsoMesh, leftArmMesh: la.mesh, rightArmMesh: ra.mesh, coatIdx, leftLeg, rightLeg, leftArm: la.pivot, rightArm: ra.pivot };
}
