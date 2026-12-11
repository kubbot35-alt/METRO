import * as THREE from 'three';
import type { IM2StationArchitectureProfile } from '../../domain/m2StationArchitectureCatalog';
import type { IStationSpec, PlatformLayout } from '../../domain/types';
import {
  ISLAND_HALL_LEFT_WALL_X,
  ISLAND_HALL_RIGHT_WALL_X,
  SIDE_HALL_LEFT_WALL_X,
  SIDE_HALL_RIGHT_WALL_X,
} from '../stationHallPortals';
import { createM2StationWallMuralTexture } from '../textures/m2StationWallMuralTexture';
import { buildM2CentralFangorArchitecture } from './m2CentralFangorBuilder';
import { buildM2WestEastArchitecture } from './m2WestEastArchitectureBuilder';

export function buildM2StationArchitecture(
  group: THREE.Group,
  _station: IStationSpec,
  layout: PlatformLayout,
  centerZ: number,
  hallLength: number,
  profile: IM2StationArchitectureProfile,
  maxAnisotropy: number,
  disposables: Array<{ dispose(): void }>,
): void {
  addM2TracksideWallMurals(group, layout, centerZ, hallLength, profile, maxAnisotropy, disposables);
  if (profile.section === 'central_fangor') {
    buildM2CentralFangorArchitecture(group, centerZ, hallLength, profile, disposables);
  } else {
    buildM2WestEastArchitecture(group, centerZ, hallLength, profile, disposables);
  }
}

function addM2TracksideWallMurals(
  group: THREE.Group,
  layout: PlatformLayout,
  centerZ: number,
  hallLength: number,
  profile: IM2StationArchitectureProfile,
  maxAnisotropy: number,
  disposables: Array<{ dispose(): void }>,
): void {
  const leftWallX = layout === 'island' ? ISLAND_HALL_LEFT_WALL_X : SIDE_HALL_LEFT_WALL_X;
  const rightWallX = layout === 'island' ? ISLAND_HALL_RIGHT_WALL_X : SIDE_HALL_RIGHT_WALL_X;
  const muralTex = createM2StationWallMuralTexture(profile, maxAnisotropy);
  const muralGeo = new THREE.PlaneGeometry(hallLength - 6, 3.45);
  const isFangor = profile.muralMode === 'fangor_blur';
  const muralMat = new THREE.MeshStandardMaterial({
    map: muralTex,
    emissiveMap: muralTex,
    emissive: 0xffffff,
    emissiveIntensity: isFangor ? 0.44 : 0.28,
    roughness: profile.wallPattern === 'corten_steel' ? 0.58 : 0.36,
    metalness: profile.wallPattern === 'corten_steel' ? 0.48 : 0.14,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  disposables.push(muralTex, muralGeo, muralMat);

  const leftMural = new THREE.Mesh(muralGeo, muralMat);
  leftMural.position.set(leftWallX + 0.26, 2.85, centerZ);
  leftMural.rotation.y = Math.PI / 2;

  const rightMural = new THREE.Mesh(muralGeo, muralMat);
  rightMural.position.set(rightWallX - 0.26, 2.85, centerZ);
  rightMural.rotation.y = -Math.PI / 2;

  group.add(leftMural, rightMural);
}
