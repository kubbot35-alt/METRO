import * as THREE from 'three';
import {
  createDepotBuildingTexture,
  createDepotPortalSignTexture,
  createDepotSignboardTexture,
  createSleeperConcretePbrSet,
  createTrackBallastPbrSet,
  type IPbrTextureSet,
} from '../proceduralTextures';

export interface IDepotMaterials {
  readonly gravel: THREE.MeshStandardMaterial;
  readonly grass: THREE.MeshStandardMaterial;
  readonly concrete: THREE.MeshStandardMaterial;
  readonly darkConcrete: THREE.MeshStandardMaterial;
  readonly portalArch: THREE.MeshStandardMaterial;
  readonly portalSign: THREE.MeshStandardMaterial;
  readonly hangarWall: THREE.MeshStandardMaterial;
  readonly hangarSign: THREE.MeshStandardMaterial;
  readonly hangarRoof: THREE.MeshStandardMaterial;
  readonly hangarWindow: THREE.MeshStandardMaterial;
  readonly steel: THREE.MeshStandardMaterial;
  readonly mastLamp: THREE.MeshStandardMaterial;
  readonly redBuffer: THREE.MeshStandardMaterial;
  readonly whiteStripe: THREE.MeshStandardMaterial;
  readonly trainBody: THREE.MeshStandardMaterial;
  readonly trainGlass: THREE.MeshStandardMaterial;
  readonly trainRed: THREE.MeshStandardMaterial;
  readonly trainYellow: THREE.MeshStandardMaterial;
  readonly trunk: THREE.MeshStandardMaterial;
  readonly foliage: THREE.MeshStandardMaterial;
  readonly cityBlock: THREE.MeshStandardMaterial;
}

function stdMat(color: number, roughness: number, metalness: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness });
}

function createDepotGroundAndTrainMaterials(ballastPbr: IPbrTextureSet, concretePbr: IPbrTextureSet) {
  return {
    gravel: new THREE.MeshStandardMaterial({
      color: 0xb8c0ca,
      map: ballastPbr.map,
      normalMap: ballastPbr.normalMap ?? null,
      normalScale: new THREE.Vector2(1.1, 1.1),
      bumpMap: ballastPbr.normalMap ? null : ballastPbr.bumpMap,
      bumpScale: 0.045,
      roughnessMap: ballastPbr.roughnessMap,
      roughness: 0.92,
      metalness: 0.06,
    }),
    grass: stdMat(0x3b6036, 0.95, 0.02),
    concrete: new THREE.MeshStandardMaterial({
      color: 0x8b929b, bumpMap: concretePbr.bumpMap, bumpScale: 0.022, roughnessMap: concretePbr.roughnessMap, roughness: 0.85, metalness: 0.08,
    }),
    darkConcrete: new THREE.MeshStandardMaterial({
      color: 0x383f4a, map: concretePbr.map, bumpMap: concretePbr.bumpMap, bumpScale: 0.026, roughnessMap: concretePbr.roughnessMap, roughness: 0.88, metalness: 0.1,
    }),
    portalArch: new THREE.MeshStandardMaterial({
      color: 0x737b86, bumpMap: concretePbr.bumpMap, bumpScale: 0.02, roughnessMap: concretePbr.roughnessMap, roughness: 0.8, metalness: 0.12,
    }),
    hangarRoof: stdMat(0x334155, 0.55, 0.45),
    steel: stdMat(0xcbd5e1, 0.22, 0.88),
    redBuffer: stdMat(0xdc2626, 0.44, 0.24),
    whiteStripe: stdMat(0xf1f5f9, 0.48, 0.12),
    trainBody: stdMat(0xdbe3ec, 0.24, 0.62),
    trainGlass: stdMat(0x0b1322, 0.08, 0.85),
    trainRed: stdMat(0xc81e1e, 0.28, 0.28),
    trainYellow: stdMat(0xfacc15, 0.28, 0.22),
    trunk: stdMat(0x4b3621, 0.92, 0.02),
    foliage: stdMat(0x8fbc8b, 0.86, 0.02),
    cityBlock: stdMat(0x5c6b7e, 0.82, 0.12),
  };
}

export function createDepotMaterials(maxAnisotropy: number, disposables: Array<{ dispose(): void }>): IDepotMaterials {
  const portalSignTex = createDepotPortalSignTexture(maxAnisotropy);
  const hangarTex = createDepotBuildingTexture(maxAnisotropy);
  const hangarSignTex = createDepotSignboardTexture(maxAnisotropy);
  const ballastPbr = createTrackBallastPbrSet(maxAnisotropy, 18);
  const concretePbr = createSleeperConcretePbrSet(maxAnisotropy);
  const mats: IDepotMaterials = {
    ...createDepotGroundAndTrainMaterials(ballastPbr, concretePbr),
    portalSign: new THREE.MeshStandardMaterial({ map: portalSignTex, emissiveMap: portalSignTex, emissive: 0xffffff, emissiveIntensity: 0.45, roughness: 0.32 }),
    hangarWall: new THREE.MeshStandardMaterial({ map: hangarTex, bumpMap: concretePbr.bumpMap, bumpScale: 0.015, roughness: 0.52, metalness: 0.32 }),
    hangarSign: new THREE.MeshStandardMaterial({ map: hangarSignTex, emissiveMap: hangarSignTex, emissive: 0xffffff, emissiveIntensity: 0.3, roughness: 0.32 }),
    hangarWindow: new THREE.MeshStandardMaterial({ color: 0xfef3c7, emissive: 0xf59e0b, emissiveIntensity: 0.4, roughness: 0.14, metalness: 0.4 }),
    mastLamp: new THREE.MeshStandardMaterial({ color: 0xfff7ed, emissive: 0xfbbf24, emissiveIntensity: 0.55, roughness: 0.2 }),
  };
  disposables.push(portalSignTex, hangarTex, hangarSignTex, ballastPbr, concretePbr, ...Object.values(mats));
  return mats;
}
