import type * as THREE from 'three';

export type Seria81DoorSide = 'left' | 'right' | 'both';

export interface ISeria81Config {
  readonly carCount: number;
  readonly carLength: number;
  readonly carWidth: number;
  readonly carHeight: number;
  readonly carGap: number;
  readonly doorsPerSide: number;
  readonly doorWidth: number;
  readonly doorHeight: number;
}

export const DEFAULT_SERIA81_CONFIG: ISeria81Config = {
  carCount: 6,
  carLength: 19.2,
  carWidth: 2.72,
  carHeight: 3.65,
  carGap: 0.4,
  doorsPerSide: 4,
  doorWidth: 1.32,
  doorHeight: 1.92,
};

export interface ISeria81Materials {
  readonly bodyNavy: THREE.MeshPhysicalMaterial;
  readonly bodyRedBelt: THREE.MeshPhysicalMaterial;
  readonly bodyWhiteChevron: THREE.MeshStandardMaterial;
  readonly roofSteel: THREE.MeshStandardMaterial;
  readonly rubberGasket: THREE.MeshStandardMaterial;
  readonly chromeMetal: THREE.MeshStandardMaterial;
  readonly windowGlass: THREE.MeshPhysicalMaterial;
  readonly bogieDark: THREE.MeshStandardMaterial;
  readonly interiorFloor: THREE.MeshStandardMaterial;
  readonly interiorWallCream: THREE.MeshStandardMaterial;
  readonly sofaBlueBrown: THREE.MeshStandardMaterial;
  readonly sofaBackrest: THREE.MeshStandardMaterial;
  readonly ceilingWarmLamp: THREE.MeshStandardMaterial;
  readonly frontHalogen: THREE.MeshStandardMaterial;
  readonly frontRedMarker: THREE.MeshStandardMaterial;
  readonly rearHalogen: THREE.MeshStandardMaterial;
  readonly rearRedMarker: THREE.MeshStandardMaterial;
  readonly headsignBoard: THREE.MeshStandardMaterial;
}

export interface ISeria81DoorInstance {
  readonly instanceIndex: number;
  readonly carIndex: number;
  readonly basePosition: THREE.Vector3;
  readonly sideSign: -1 | 1;
  readonly leafDirection: -1 | 1;
}
