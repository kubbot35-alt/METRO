import * as THREE from 'three';
import type { TrainVisualTheme } from '../../domain/types';
import { createGlowMaterial } from '../shared/canvasTextureFactory';

export const INTERIOR_HALF_W = 1.38;
export const INTERIOR_FLOOR_Y = 0.62;
export const INTERIOR_CEIL_Y = 2.74;

export interface IInteriorMaterials {
  readonly floor: THREE.MeshStandardMaterial;
  readonly wall: THREE.MeshStandardMaterial;
  readonly ceiling: THREE.MeshStandardMaterial;
  readonly trim: THREE.MeshStandardMaterial;
  readonly handrail: THREE.MeshStandardMaterial;
  readonly treeHandrail: THREE.MeshStandardMaterial;
  readonly seatShell: THREE.MeshStandardMaterial;
  readonly seatFabric: THREE.MeshStandardMaterial;
  readonly glass: THREE.MeshStandardMaterial;
  readonly doorLeaf: THREE.MeshStandardMaterial;
  readonly strap: THREE.MeshStandardMaterial;
  readonly ceilingLamp: THREE.MeshStandardMaterial;
  readonly gangway: THREE.MeshStandardMaterial;
}

export function createInteriorMaterials(disposables: Array<{ dispose(): void }>): IInteriorMaterials {
  const mats: IInteriorMaterials = {
    floor: new THREE.MeshStandardMaterial({ color: 0x3b424d, roughness: 0.72, metalness: 0.12 }),
    wall: new THREE.MeshStandardMaterial({ color: 0xe5e9f0, roughness: 0.48, metalness: 0.08 }),
    ceiling: new THREE.MeshStandardMaterial({
      color: 0xf1f5f9, roughness: 0.55, metalness: 0.06, side: THREE.DoubleSide,
    }),
    trim: new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.42, metalness: 0.45 }),
    handrail: new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.24, metalness: 0.35 }),
    treeHandrail: new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.22, metalness: 0.35 }),
    seatShell: new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.45, metalness: 0.15 }),
    seatFabric: new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.65, metalness: 0.05 }),
    glass: new THREE.MeshStandardMaterial({
      color: 0x93c5fd, roughness: 0.12, metalness: 0.25, transparent: true, opacity: 0.24,
      depthWrite: false, side: THREE.DoubleSide,
    }),
    doorLeaf: new THREE.MeshStandardMaterial({ color: 0xd41920, roughness: 0.38, metalness: 0.28 }),
    strap: new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.7, metalness: 0.1 }),
    ceilingLamp: createGlowMaterial(0xfef9c3, 0xfef08a, 0.58, 0.25),
    gangway: new THREE.MeshStandardMaterial({ color: 0x262c34, roughness: 0.85, metalness: 0.1 }),
  };
  disposables.push(...Object.values(mats));
  return mats;
}

export function applyInteriorThemePalette(
  mats: IInteriorMaterials,
  lights: readonly THREE.PointLight[],
  theme: TrainVisualTheme,
): void {
  const isRetro = theme === 'retro';
  const isVarsovia = theme === 'varsovia';
  mats.wall.color.setHex(isRetro ? 0xefe6d5 : isVarsovia ? 0xecf0f5 : 0xe5e9f0);
  mats.floor.color.setHex(isRetro ? 0x57534e : isVarsovia ? 0x2c3440 : 0x3b424d);
  mats.handrail.color.setHex(isRetro ? 0xdbe4ee : isVarsovia ? 0xeab308 : 0xfacc15);
  mats.handrail.metalness = isRetro ? 0.9 : 0.35;
  mats.handrail.roughness = isRetro ? 0.16 : 0.24;
  mats.seatShell.color.setHex(isRetro ? 0x5c3a21 : isVarsovia ? 0x1e293b : 0x7f1d1d);
  mats.seatFabric.color.setHex(isRetro ? 0x1e3a5f : isVarsovia ? 0xb91c1c : 0xdc2626);
  mats.doorLeaf.color.setHex(isRetro ? 0x16325c : isVarsovia ? 0xe2e8f0 : 0xd41920);
  const lightHex = isRetro ? 0xfde68a : 0xf0f9ff;
  mats.ceilingLamp.emissive.setHex(lightHex);
  lights.forEach((light) => light.color.setHex(lightHex));
}
