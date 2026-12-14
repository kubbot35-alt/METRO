import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { WarsawSignalCode } from '../domain/types';
import { createAnamorphicGlareTexture } from './effects/lensGlareHelper';
import { createMastStripeTexture, createSpeedStripTexture } from './textures/semaphorePlateTextures';

export const SEMAPHORE_OFF_INTENSITY = 0.04;
export const SEMAPHORE_ON_INTENSITY = 5.4;

export const MAIN_LENS_Y = {
  greenTop: 3.36,
  redMid: 2.94,
  amberLower: 2.52,
} as const;

export const DWARF_LENS_Y = {
  upper: 0.72,
  lower: 0.44,
} as const;

export interface ISemaphoreSharedAssets {
  readonly geos: {
    postGeo: THREE.CylinderGeometry;
    mastStripeGeo: THREE.CylinderGeometry;
    baseGeo: THREE.BufferGeometry;
    headGeo: THREE.BufferGeometry;
    topHoodGeo: THREE.BufferGeometry;
    visorGeo: THREE.CylinderGeometry;
    lensGeo: THREE.CircleGeometry;
    plateGeo: THREE.PlaneGeometry;
    stripBoxGeo: THREE.BufferGeometry;
    stripFaceGeo: THREE.PlaneGeometry;
    dwarfBodyGeo: THREE.BufferGeometry;
    dwarfLensGeo: THREE.CircleGeometry;
    dwarfVisorGeo: THREE.CylinderGeometry;
    tunnelBracketGeo: THREE.BufferGeometry;
    wallFlangeGeo: THREE.BufferGeometry;
  };
  readonly mats: {
    postMat: THREE.MeshStandardMaterial;
    mastStripeMat: THREE.MeshStandardMaterial;
    headMat: THREE.MeshStandardMaterial;
    strip20Mat: THREE.MeshStandardMaterial;
    strip40Mat: THREE.MeshStandardMaterial;
    glowTex: THREE.CanvasTexture;
  };
  readonly disposables: Array<{ dispose(): void }>;
}

export function createSemaphoreAssets(): ISemaphoreSharedAssets {
  const glowTex = createAnamorphicGlareTexture(4);
  const mastStripeTex = createMastStripeTexture();
  const strip20Tex = createSpeedStripTexture(20, true);
  const strip40Tex = createSpeedStripTexture(40, true);
  const geos = {
    postGeo: new THREE.CylinderGeometry(0.062, 0.082, 3.05, 18),
    mastStripeGeo: new THREE.CylinderGeometry(0.068, 0.072, 1.25, 18),
    baseGeo: new RoundedBoxGeometry(0.38, 0.14, 0.38, 2, 0.03),
    headGeo: new RoundedBoxGeometry(0.56, 1.52, 0.34, 3, 0.07),
    topHoodGeo: new RoundedBoxGeometry(0.62, 0.06, 0.48, 2, 0.022),
    visorGeo: new THREE.CylinderGeometry(0.185, 0.185, 0.28, 20, 1, true, -Math.PI * 0.56, Math.PI * 1.12),
    lensGeo: new THREE.CircleGeometry(0.155, 24),
    plateGeo: new THREE.PlaneGeometry(0.46, 0.22),
    stripBoxGeo: new RoundedBoxGeometry(0.48, 0.28, 0.22, 2, 0.035),
    stripFaceGeo: new THREE.PlaneGeometry(0.44, 0.22),
    dwarfBodyGeo: new RoundedBoxGeometry(0.42, 0.72, 0.32, 3, 0.055),
    dwarfLensGeo: new THREE.CircleGeometry(0.105, 20),
    dwarfVisorGeo: new THREE.CylinderGeometry(0.125, 0.125, 0.18, 18, 1, true, -Math.PI * 0.56, Math.PI * 1.12),
    tunnelBracketGeo: new THREE.CylinderGeometry(0.04, 0.04, 0.78, 12).rotateZ(Math.PI / 2),
    wallFlangeGeo: new RoundedBoxGeometry(0.14, 0.92, 0.28, 2, 0.025),
  };
  const mats = {
    postMat: new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.52, metalness: 0.74 }),
    mastStripeMat: new THREE.MeshStandardMaterial({ map: mastStripeTex, roughness: 0.5, metalness: 0.18 }),
    headMat: new THREE.MeshStandardMaterial({ color: 0x090c12, roughness: 0.76, metalness: 0.3 }),
    strip20Mat: new THREE.MeshStandardMaterial({ map: strip20Tex, emissiveMap: strip20Tex, emissive: 0xffffff, emissiveIntensity: 3.2, roughness: 0.25, fog: false }),
    strip40Mat: new THREE.MeshStandardMaterial({ map: strip40Tex, emissiveMap: strip40Tex, emissive: 0xffffff, emissiveIntensity: 3.2, roughness: 0.25, fog: false }),
    glowTex,
  };
  const disposables: Array<{ dispose(): void }> = [
    glowTex, mastStripeTex, strip20Tex, strip40Tex,
    ...Object.values(geos), mats.postMat, mats.mastStripeMat, mats.headMat, mats.strip20Mat, mats.strip40Mat,
  ];
  return { geos, mats, disposables };
}

export function createSemaphoreLensMaterial(hex: number): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    color: hex, emissive: hex, emissiveIntensity: SEMAPHORE_OFF_INTENSITY, roughness: 0.14, metalness: 0.06, fog: false,
  });
}

export function getWarsawHaloHex(code: WarsawSignalCode): number {
  if (code === 'S1') return 0xff3b3b;
  if (code === 'S5') return 0xffb020;
  if (code === 'Ms1') return 0x3b82f6;
  if (code === 'Ms2' || code === 'Sz') return 0xf8fafc;
  if (code === 'S13') return 0xf59e0b;
  return 0x10f59d;
}
