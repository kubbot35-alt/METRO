import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { TrackAlignment } from '../../domain/trackAlignment';
import { getOppositeTrackX } from '../../domain/trackGeometry';
import type { ITurnoutChamberSpec } from '../../domain/turnoutChamberCatalog';
import type { IStationSpec } from '../../domain/types';

export interface IJunctionHardwareAssets {
  readonly frogBodyGeo: THREE.BufferGeometry;
  readonly guardRailGeo: THREE.BufferGeometry;
  readonly driveHousingGeo: THREE.BufferGeometry;
  readonly driveBaseGeo: THREE.BufferGeometry;
  readonly driveRodGeo: THREE.BufferGeometry;
  readonly driveCapGeo: THREE.BufferGeometry;
  readonly sidingArchWallGeo: THREE.BufferGeometry;
  readonly sidingStripLampGeo: THREE.BufferGeometry;
  readonly bufferBeamGeo: THREE.BufferGeometry;
  readonly bufferLampGeo: THREE.BufferGeometry;
  readonly steelMat: THREE.MeshStandardMaterial;
  readonly darkSteelMat: THREE.MeshStandardMaterial;
  readonly driveYellowMat: THREE.MeshStandardMaterial;
  readonly sidingWallMat: THREE.MeshStandardMaterial;
  readonly sidingLampMat: THREE.MeshStandardMaterial;
  readonly redBufferLampMat: THREE.MeshStandardMaterial;
}

export function createJunctionHardwareAssets(
  disposables: Array<{ dispose(): void }>,
): IJunctionHardwareAssets {
  const frogBodyGeo = new RoundedBoxGeometry(0.46, 0.13, 3.6, 2, 0.02);
  const guardRailGeo = new THREE.BoxGeometry(0.08, 0.12, 4.2);
  const driveHousingGeo = new RoundedBoxGeometry(0.62, 0.34, 0.96, 2, 0.035);
  const driveBaseGeo = new THREE.BoxGeometry(0.76, 0.08, 1.12);
  const driveRodGeo = new THREE.CylinderGeometry(0.026, 0.026, 1.35, 8).rotateZ(Math.PI / 2);
  const driveCapGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.12, 10);
  const sidingArchWallGeo = new THREE.BoxGeometry(0.32, 4.9, 24);
  const sidingStripLampGeo = new THREE.BoxGeometry(0.26, 0.09, 5.4);
  const bufferBeamGeo = new RoundedBoxGeometry(2.1, 0.56, 0.38, 2, 0.04);
  const bufferLampGeo = new THREE.SphereGeometry(0.11, 10, 10);

  const steelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.86 });
  const darkSteelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.58, metalness: 0.65 });
  const driveYellowMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.56, metalness: 0.45 });
  const sidingWallMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78, metalness: 0.16 });
  const sidingLampMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xfef3c7,
    emissiveIntensity: 0.42,
    roughness: 0.24,
  });
  const redBufferLampMat = new THREE.MeshStandardMaterial({
    color: 0xfee2e2,
    emissive: 0xef4444,
    emissiveIntensity: 0.55,
    roughness: 0.24,
  });

  disposables.push(
    frogBodyGeo, guardRailGeo, driveHousingGeo, driveBaseGeo, driveRodGeo, driveCapGeo,
    sidingArchWallGeo, sidingStripLampGeo, bufferBeamGeo, bufferLampGeo,
    steelMat, darkSteelMat, driveYellowMat, sidingWallMat, sidingLampMat, redBufferLampMat,
  );
  return {
    frogBodyGeo, guardRailGeo, driveHousingGeo, driveBaseGeo, driveRodGeo, driveCapGeo,
    sidingArchWallGeo, sidingStripLampGeo, bufferBeamGeo, bufferLampGeo,
    steelMat, darkSteelMat, driveYellowMat, sidingWallMat, sidingLampMat, redBufferLampMat,
  };
}

function buildPointMachineGroup(assets: IJunctionHardwareAssets, branchSign: number): THREE.Group {
  const drive = new THREE.Group();
  const base = new THREE.Mesh(assets.driveBaseGeo, assets.darkSteelMat);
  base.position.set(0, 0.04, 0);
  const housing = new THREE.Mesh(assets.driveHousingGeo, assets.driveYellowMat);
  housing.position.set(0, 0.24, 0);
  const rodA = new THREE.Mesh(assets.driveRodGeo, assets.steelMat);
  rodA.position.set(-branchSign * 0.72, 0.16, -0.22);
  const rodB = new THREE.Mesh(assets.driveRodGeo, assets.steelMat);
  rodB.position.set(-branchSign * 0.72, 0.16, 0.22);
  const cap = new THREE.Mesh(assets.driveCapGeo, assets.darkSteelMat);
  cap.position.set(0, 0.45, 0.26);
  drive.add(base, housing, rodA, rodB, cap);
  return drive;
}

function appendFrogAndDrive(
  chamberGroup: THREE.Group,
  chamber: ITurnoutChamberSpec,
  alignment: TrackAlignment,
  assets: IJunctionHardwareAssets,
): void {
  const branchSign = chamber.branchSide === 'left' ? -1 : 1;
  const s = alignment.sample(chamber.frogM);
  const frogPt = alignment.toWorldPoint(chamber.frogM, branchSign * 0.72, 0.11, false);
  const frogGroup = new THREE.Group();
  frogGroup.position.set(frogPt.x, frogPt.y, frogPt.z);
  frogGroup.rotation.order = 'YXZ';
  frogGroup.rotation.set(s.pitch, s.yaw, 0);

  const frogBody = new THREE.Mesh(assets.frogBodyGeo, assets.steelMat);
  const guardLeft = new THREE.Mesh(assets.guardRailGeo, assets.darkSteelMat);
  guardLeft.position.set(-branchSign * 1.44, 0.02, 0.4);
  const guardRight = new THREE.Mesh(assets.guardRailGeo, assets.darkSteelMat);
  guardRight.position.set(branchSign * 0.34, 0.02, -0.3);
  frogGroup.add(frogBody, guardLeft, guardRight);
  chamberGroup.add(frogGroup);

  const driveD = chamber.frogM - 8.2;
  const driveSample = alignment.sample(driveD);
  const drivePt = alignment.toWorldPoint(driveD, branchSign * 1.92, 0.04, false);
  const drive = buildPointMachineGroup(assets, branchSign);
  drive.position.set(drivePt.x, drivePt.y, drivePt.z);
  drive.rotation.order = 'YXZ';
  drive.rotation.set(driveSample.pitch, driveSample.yaw, 0);
  chamberGroup.add(drive);
}

function appendLitPocketSiding(
  chamberGroup: THREE.Group,
  chamber: ITurnoutChamberSpec,
  alignment: TrackAlignment,
  stations: readonly IStationSpec[],
  assets: IJunctionHardwareAssets,
): void {
  const oppX = getOppositeTrackX(chamber.frogM, stations);
  const sidingLatX = chamber.branchSide === 'right' ? 5.15 : oppX - 4.95;
  const s = alignment.sample(chamber.frogM + 8);
  const anchor = alignment.toWorldPoint(chamber.frogM + 8, sidingLatX, 0, false);

  const pocket = new THREE.Group();
  pocket.position.set(anchor.x, anchor.y, anchor.z);
  pocket.rotation.order = 'YXZ';
  pocket.rotation.set(s.pitch, s.yaw, 0);

  const outerWall = new THREE.Mesh(assets.sidingArchWallGeo, assets.sidingWallMat);
  outerWall.position.set(chamber.branchSide === 'right' ? 1.85 : -1.85, 2.45, -4);
  const ceilingLampA = new THREE.Mesh(assets.sidingStripLampGeo, assets.sidingLampMat);
  ceilingLampA.position.set(0, 4.75, 2.5);
  const ceilingLampB = new THREE.Mesh(assets.sidingStripLampGeo, assets.sidingLampMat);
  ceilingLampB.position.set(0, 4.75, -8.5);
  const bufferBeam = new THREE.Mesh(assets.bufferBeamGeo, assets.driveYellowMat);
  bufferBeam.position.set(0, 0.92, -14.8);
  const bufferLamp = new THREE.Mesh(assets.bufferLampGeo, assets.redBufferLampMat);
  bufferLamp.position.set(0, 1.38, -14.55);

  pocket.add(outerWall, ceilingLampA, ceilingLampB, bufferBeam, bufferLamp);
  chamberGroup.add(pocket);
}

export function appendJunctionTurnoutHardware(
  chamberGroup: THREE.Group,
  chamber: ITurnoutChamberSpec,
  alignment: TrackAlignment,
  stations: readonly IStationSpec[],
  assets: IJunctionHardwareAssets,
): void {
  appendFrogAndDrive(chamberGroup, chamber, alignment, assets);
  if (chamber.hasLitSidingTunnel) {
    appendLitPocketSiding(chamberGroup, chamber, alignment, stations, assets);
  }
}
