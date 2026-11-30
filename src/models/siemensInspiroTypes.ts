import type * as THREE from 'three';

export type InspiroDoorSide = 'left' | 'right' | 'both';

export interface ISiemensInspiroConfig {
  readonly carCount: number;
  readonly carLength: number;
  readonly carWidth: number;
  readonly carHeight: number;
  readonly gangwayGap: number;
  readonly doorsPerSide: number;
  readonly doorWidth: number;
  readonly doorHeight: number;
}

export const DEFAULT_INSPIRO_CONFIG: ISiemensInspiroConfig = {
  carCount: 6,
  carLength: 19.2,
  carWidth: 2.75,
  carHeight: 3.65,
  gangwayGap: 0.4,
  doorsPerSide: 4,
  doorWidth: 1.4,
  doorHeight: 1.95,
};

export interface ISiemensInspiroMaterials {
  readonly bodyPrimary: THREE.MeshPhysicalMaterial;
  readonly bodyRedWedge: THREE.MeshPhysicalMaterial;
  readonly bodyYellowStripe: THREE.MeshStandardMaterial;
  readonly roofSilver: THREE.MeshStandardMaterial;
  readonly darkMask: THREE.MeshPhysicalMaterial;
  readonly windowGlass: THREE.MeshPhysicalMaterial;
  readonly bogieDark: THREE.MeshStandardMaterial;
  readonly springYellow: THREE.MeshStandardMaterial;
  readonly rubberBellows: THREE.MeshStandardMaterial;
  readonly interiorFloor: THREE.MeshStandardMaterial;
  readonly interiorWall: THREE.MeshStandardMaterial;
  readonly seatRed: THREE.MeshStandardMaterial;
  readonly handrailYellow: THREE.MeshStandardMaterial;
  readonly ceilingLed: THREE.MeshStandardMaterial;
  readonly lcdScreen: THREE.MeshStandardMaterial;
  readonly frontHeadlight: THREE.MeshStandardMaterial;
  readonly frontTaillight: THREE.MeshStandardMaterial;
  readonly rearHeadlight: THREE.MeshStandardMaterial;
  readonly rearTaillight: THREE.MeshStandardMaterial;
  readonly ledBoard: THREE.MeshStandardMaterial;
}

export interface IInspiroDoorInstance {
  readonly instanceIndex: number;
  readonly carIndex: number;
  readonly basePosition: THREE.Vector3;
  readonly sideSign: -1 | 1;
  readonly leafDirection: -1 | 1;
}
