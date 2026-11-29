import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { SignalAspect } from '../domain/types';
import { createAnamorphicGlareTexture } from './effects/lensGlareHelper';

export const SEMAPHORE_OFF_INTENSITY = 0.04;
export const SEMAPHORE_ON_INTENSITY = 5.0;
export const SEMAPHORE_LENS_Y: Record<SignalAspect, number> = { red: 3.18, yellow: 2.75, green: 2.32 };

export interface ISemaphoreSharedAssets {
  readonly geos: {
    postGeo: THREE.CylinderGeometry;
    baseGeo: THREE.BufferGeometry;
    headGeo: THREE.BufferGeometry;
    visorGeo: THREE.CylinderGeometry;
    lensGeo: THREE.CircleGeometry;
  };
  readonly mats: {
    postMat: THREE.MeshStandardMaterial;
    headMat: THREE.MeshStandardMaterial;
    glowTex: THREE.CanvasTexture;
  };
  readonly disposables: Array<{ dispose(): void }>;
}

export function createSemaphoreAssets(): ISemaphoreSharedAssets {
  const glowTex = createAnamorphicGlareTexture(4);
  const geos = {
    postGeo: new THREE.CylinderGeometry(0.06, 0.08, 2.9, 12),
    baseGeo: new RoundedBoxGeometry(0.36, 0.12, 0.36, 2, 0.025),
    headGeo: new RoundedBoxGeometry(0.54, 1.44, 0.3, 2, 0.06),
    visorGeo: new THREE.CylinderGeometry(0.19, 0.19, 0.22, 14, 1, true, -Math.PI * 0.55, Math.PI * 1.1),
    lensGeo: new THREE.CircleGeometry(0.165, 18),
  };
  const mats = {
    postMat: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.52, metalness: 0.72 }),
    headMat: new THREE.MeshStandardMaterial({ color: 0x090c12, roughness: 0.78, metalness: 0.26 }),
    glowTex,
  };
  const disposables: Array<{ dispose(): void }> = [
    glowTex, geos.postGeo, geos.baseGeo, geos.headGeo, geos.visorGeo, geos.lensGeo, mats.postMat, mats.headMat,
  ];
  return { geos, mats, disposables };
}

export function createSemaphoreLensMaterial(hex: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: hex, emissive: hex, emissiveIntensity: SEMAPHORE_OFF_INTENSITY, roughness: 0.15, metalness: 0.05, fog: false,
  });
}

export function getSemaphoreAspectColor(aspect: SignalAspect): number {
  if (aspect === 'red') return 0xff3b3b;
  if (aspect === 'yellow') return 0xffb020;
  return 0x10f59d;
}
