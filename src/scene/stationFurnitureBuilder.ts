import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { IStationSpec, PlatformLayout } from '../domain/types';
import { addEscalatorStructure, type IEscalatorAnimator, type IStationFurnitureMaterials } from './stationEscalatorBuilder';
import { ISLAND_PLATFORM_CENTER_X } from './stationHallBuilder';
import {
  addInstancedBenches,
  addInstancedCeilingBaffles,
  addInstancedIslandColumns,
  addInstancedSideColumns,
  addInstancedTrashBins,
} from './stationInstancedFurniture';

import {
  getEscalatorBankSpecs,
  STATION_ESCALATOR_CENTER_OFFSET_Z,
} from '../domain/stationMezzanineGeometry';

export type { IStationFurnitureMaterials };

const COLUMN_OFFSETS = [-36, -24, -12, 0, 12, 24, 36];
const BENCH_OFFSETS = [-30, -15.5, -4.5, 4.5, 15.5, 30];
const BIN_OFFSETS = [-35.0, -23.0, -11.0, 1.0, 13.0, 25.0, 37.0];
const SIP_CLOCK_OFFSETS = [-34, -12, 12, 34];
const ESCALATOR_END_OFFSET = STATION_ESCALATOR_CENTER_OFFSET_Z;

export interface IStationSipMaterialPair {
  readonly playerMat: THREE.MeshStandardMaterial;
  readonly oppMat: THREE.MeshStandardMaterial;
}

export interface IPlatformFurnitureOptions {
  readonly omitCentralColumns?: boolean;
  readonly suppressDefaultBaffles?: boolean;
  readonly southCutoutMinZ?: number;
}

export function addPlatformFurniture(
  group: THREE.Group,
  station: IStationSpec,
  layout: PlatformLayout,
  centerZ: number,
  mats: IStationFurnitureMaterials,
  disposables: Array<{ dispose(): void }>,
  sipMats?: IStationSipMaterialPair,
  animatorsOut?: IEscalatorAnimator[],
  options?: IPlatformFurnitureOptions,
): void {
  if (!options?.suppressDefaultBaffles) {
    addInstancedCeilingBaffles(group, layout, centerZ, mats, disposables);
  }
  if (layout === 'island') {
    addIslandFurniture(
      group,
      station.platformLengthM,
      centerZ,
      mats,
      disposables,
      sipMats,
      animatorsOut,
      options?.omitCentralColumns,
      options?.southCutoutMinZ,
    );
  } else {
    addSidePlatformsFurniture(group, station.platformLengthM, centerZ, mats, disposables, sipMats, animatorsOut);
  }
}

function addIslandFurniture(
  group: THREE.Group, platformLengthM: number, centerZ: number, mats: IStationFurnitureMaterials, disposables: Array<{ dispose(): void }>, sipMats?: IStationSipMaterialPair, animatorsOut?: IEscalatorAnimator[], omitCentralColumns = false, southCutoutMinZ?: number,
): void {
  const filterOffsets = (offsets: readonly number[]): readonly number[] =>
    southCutoutMinZ === undefined ? offsets : offsets.filter((o) => centerZ + o < southCutoutMinZ);
  const colOffsets = filterOffsets(COLUMN_OFFSETS);
  const benchOffsets = filterOffsets(BENCH_OFFSETS);
  const binOffsets = filterOffsets(BIN_OFFSETS);

  addSafetyEdgeStrip(group, -1.68, platformLengthM, centerZ, mats.safetyYellow, disposables);
  addSafetyEdgeStrip(group, -8.12, platformLengthM, centerZ, mats.safetyYellow, disposables);
  if (!omitCentralColumns && colOffsets.length > 0) {
    addInstancedIslandColumns(group, centerZ, colOffsets, mats, disposables);
  }
  for (const bank of getEscalatorBankSpecs('island')) {
    addEscalatorStructure(group, bank.centerX, centerZ - ESCALATOR_END_OFFSET, bank.width, mats, disposables, 1, animatorsOut);
    addEscalatorStructure(group, bank.centerX, centerZ + ESCALATOR_END_OFFSET, bank.width, mats, disposables, -1, animatorsOut);
  }
  addInstancedBenches(
    group,
    [
      { xPos: ISLAND_PLATFORM_CENTER_X + 0.56, facingDirX: 1, offsets: benchOffsets },
      { xPos: ISLAND_PLATFORM_CENTER_X - 0.56, facingDirX: -1, offsets: benchOffsets },
    ],
    centerZ, mats, disposables,
  );
  addInstancedTrashBins(group, [{ xPos: ISLAND_PLATFORM_CENTER_X, offsets: binOffsets }], centerZ, mats, disposables);
  addDepartureClockBoards(group, -3.15, SIP_CLOCK_OFFSETS, centerZ, sipMats?.playerMat ?? mats.clockScreenPlayer, mats, disposables);
  addDepartureClockBoards(group, -6.65, SIP_CLOCK_OFFSETS, centerZ, sipMats?.oppMat ?? mats.clockScreenOpposite, mats, disposables);
}

function addSidePlatformsFurniture(
  group: THREE.Group, platformLengthM: number, centerZ: number, mats: IStationFurnitureMaterials, disposables: Array<{ dispose(): void }>, sipMats?: IStationSipMaterialPair, animatorsOut?: IEscalatorAnimator[],
): void {
  addSafetyEdgeStrip(group, 1.68, platformLengthM, centerZ, mats.safetyYellow, disposables);
  addSafetyEdgeStrip(group, -6.08, platformLengthM, centerZ, mats.safetyYellow, disposables);
  addInstancedSideColumns(group, centerZ, COLUMN_OFFSETS, mats, disposables);
  for (const bank of getEscalatorBankSpecs('side')) {
    addEscalatorStructure(group, bank.centerX, centerZ - ESCALATOR_END_OFFSET, bank.width, mats, disposables, 1, animatorsOut);
    addEscalatorStructure(group, bank.centerX, centerZ + ESCALATOR_END_OFFSET, bank.width, mats, disposables, -1, animatorsOut);
  }
  addInstancedBenches(
    group,
    [
      { xPos: 5.65, facingDirX: -1, offsets: BENCH_OFFSETS },
      { xPos: -10.05, facingDirX: 1, offsets: BENCH_OFFSETS },
    ],
    centerZ, mats, disposables,
  );
  addInstancedTrashBins(
    group,
    [
      { xPos: 5.1, offsets: BIN_OFFSETS },
      { xPos: -9.5, offsets: BIN_OFFSETS },
    ],
    centerZ, mats, disposables,
  );
  addDepartureClockBoards(group, 3.35, SIP_CLOCK_OFFSETS, centerZ, sipMats?.playerMat ?? mats.clockScreenPlayer, mats, disposables);
  addDepartureClockBoards(group, -7.75, SIP_CLOCK_OFFSETS, centerZ, sipMats?.oppMat ?? mats.clockScreenOpposite, mats, disposables);
}

function addSafetyEdgeStrip(
  group: THREE.Group, xPos: number, platformLengthM: number, centerZ: number, yellowMat: THREE.MeshStandardMaterial, disposables: Array<{ dispose(): void }>,
): void {
  const stripGeo = new THREE.BoxGeometry(0.2, 0.026, platformLengthM - 0.6);
  const strip = new THREE.Mesh(stripGeo, yellowMat);
  strip.position.set(xPos, 1.104, centerZ);
  group.add(strip);
  disposables.push(stripGeo);
}

function addDepartureClockBoards(
  group: THREE.Group, xPos: number, offsets: readonly number[], centerZ: number, screenMat: THREE.MeshStandardMaterial, mats: IStationFurnitureMaterials, disposables: Array<{ dispose(): void }>,
): void {
  const rodGeo = new THREE.CylinderGeometry(0.03, 0.03, 1.15, 10);
  const housingGeo = new RoundedBoxGeometry(2.35, 0.72, 0.22, 2, 0.035);
  const faceGeo = new THREE.PlaneGeometry(2.22, 0.62);
  const clockBoxGeo = new RoundedBoxGeometry(1.18, 0.46, 0.22, 2, 0.03);
  const clockFaceGeo = new THREE.PlaneGeometry(1.08, 0.38);
  disposables.push(rodGeo, housingGeo, faceGeo, clockBoxGeo, clockFaceGeo);
  offsets.forEach((offset) => {
    const z = centerZ + offset;
    addSingleSipAndClockUnit(group, xPos, z, screenMat, mats, rodGeo, housingGeo, faceGeo, clockBoxGeo, clockFaceGeo);
  });
}

function addSingleSipAndClockUnit(
  group: THREE.Group, xPos: number, z: number, screenMat: THREE.MeshStandardMaterial, mats: IStationFurnitureMaterials,
  rodGeo: THREE.CylinderGeometry, housingGeo: THREE.BufferGeometry, faceGeo: THREE.PlaneGeometry,
  clockBoxGeo: THREE.BufferGeometry, clockFaceGeo: THREE.PlaneGeometry,
): void {
  const housing = new THREE.Mesh(housingGeo, mats.clockFrame);
  housing.position.set(xPos, 4.3, z);
  const frontFace = new THREE.Mesh(faceGeo, screenMat);
  frontFace.position.set(xPos, 4.3, z + 0.132);
  const rearFace = new THREE.Mesh(faceGeo, screenMat);
  rearFace.position.set(xPos, 4.3, z - 0.132);
  rearFace.rotation.y = Math.PI;
  const clockBox = new THREE.Mesh(clockBoxGeo, mats.clockFrame);
  clockBox.position.set(xPos, 3.66, z);
  const clockFront = new THREE.Mesh(clockFaceGeo, mats.liveDigitalClock);
  clockFront.position.set(xPos, 3.66, z + 0.132);
  const clockRear = new THREE.Mesh(clockFaceGeo, mats.liveDigitalClock);
  clockRear.position.set(xPos, 3.66, z - 0.132);
  clockRear.rotation.y = Math.PI;
  const rodL = new THREE.Mesh(rodGeo, mats.benchMetal);
  rodL.position.set(xPos - 0.9, 5.05, z);
  const rodR = new THREE.Mesh(rodGeo, mats.benchMetal);
  rodR.position.set(xPos + 0.9, 5.05, z);
  group.add(housing, frontFace, rearFace, clockBox, clockFront, clockRear, rodL, rodR);
}
