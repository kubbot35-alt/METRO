import * as THREE from 'three';
import type { ITrainVisualProfile } from '../domain/types';
import { enforceCrispTextureFiltering } from '../scene/shared/textureSharpness';
import type { IDisposableAsset } from './siemensInspiroAssets';
import type { ISeria81Materials } from './seria81Types';

export function createCorrugatedBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, 64, 256);
    for (let y = 0; y < 256; y += 16) {
      ctx.fillStyle = '#ececec';
      ctx.fillRect(0, y + 2, 64, 5);
      ctx.fillStyle = '#303030';
      ctx.fillRect(0, y + 7, 64, 4);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 3);
  enforceCrispTextureFiltering(tex, 8);
  return tex;
}

export function createSeria81HeadsignTexture(text: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#101418';
    ctx.fillRect(0, 0, 512, 96);
    ctx.font = 'bold 44px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fde68a';
    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = 8;
    ctx.fillText(text, 256, 48);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  enforceCrispTextureFiltering(tex, 8);
  return tex;
}

function createExteriorMaterials(bumpTex: THREE.CanvasTexture): Pick<
  ISeria81Materials,
  'bodyNavy' | 'bodyRedBelt' | 'bodyWhiteChevron' | 'roofSteel' | 'rubberGasket' | 'chromeMetal' | 'windowGlass' | 'bogieDark'
> {
  return {
    bodyNavy: new THREE.MeshPhysicalMaterial({
      color: 0x16325c, roughness: 0.28, metalness: 0.2, clearcoat: 0.85, clearcoatRoughness: 0.14,
      envMapIntensity: 1.25, bumpMap: bumpTex, bumpScale: 0.028,
    }),
    bodyRedBelt: new THREE.MeshPhysicalMaterial({
      color: 0xc81e24, roughness: 0.24, metalness: 0.16, clearcoat: 0.85, clearcoatRoughness: 0.12,
      envMapIntensity: 1.25, bumpMap: bumpTex, bumpScale: 0.018,
    }),
    bodyWhiteChevron: new THREE.MeshPhysicalMaterial({ color: 0xf1f5f9, roughness: 0.26, metalness: 0.1, clearcoat: 0.8, clearcoatRoughness: 0.14 }),
    roofSteel: new THREE.MeshStandardMaterial({ color: 0x64707d, roughness: 0.58, metalness: 0.38 }),
    rubberGasket: new THREE.MeshStandardMaterial({ color: 0x11151c, roughness: 0.88, metalness: 0.08 }),
    chromeMetal: new THREE.MeshStandardMaterial({ color: 0xdbe4ee, roughness: 0.14, metalness: 0.94, envMapIntensity: 1.35 }),
    windowGlass: new THREE.MeshPhysicalMaterial({
      color: 0x0e1924, roughness: 0.05, metalness: 0.14, transparent: true, opacity: 0.42,
      clearcoat: 1.0, clearcoatRoughness: 0.04, envMapIntensity: 1.45,
    }),
    bogieDark: new THREE.MeshStandardMaterial({ color: 0x1a1e24, roughness: 0.82, metalness: 0.45 }),
  };
}

function createInteriorAndLampMaterials(headsignTex: THREE.CanvasTexture): Omit<
  ISeria81Materials,
  'bodyNavy' | 'bodyRedBelt' | 'bodyWhiteChevron' | 'roofSteel' | 'rubberGasket' | 'chromeMetal' | 'windowGlass' | 'bogieDark'
> {
  return {
    interiorFloor: new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.86, metalness: 0.05 }),
    interiorWallCream: new THREE.MeshStandardMaterial({ color: 0xefe6d5, roughness: 0.56, metalness: 0.04, side: THREE.DoubleSide }),
    sofaBlueBrown: new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.62, metalness: 0.06 }),
    sofaBackrest: new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.6, metalness: 0.06 }),
    ceilingWarmLamp: new THREE.MeshStandardMaterial({ color: 0xfff7ed, emissive: 0xfde68a, emissiveIntensity: 1.45, roughness: 0.25 }),
    frontHalogen: new THREE.MeshStandardMaterial({ color: 0xfffbeb, emissive: 0xfde047, emissiveIntensity: 3.3, roughness: 0.18 }),
    frontRedMarker: new THREE.MeshStandardMaterial({ color: 0x450a0a, emissive: 0xef4444, emissiveIntensity: 0, roughness: 0.28 }),
    rearHalogen: new THREE.MeshStandardMaterial({ color: 0xfffbeb, emissive: 0xfde047, emissiveIntensity: 0, roughness: 0.18 }),
    rearRedMarker: new THREE.MeshStandardMaterial({ color: 0x450a0a, emissive: 0xef4444, emissiveIntensity: 2.2, roughness: 0.28 }),
    headsignBoard: new THREE.MeshStandardMaterial({ map: headsignTex, emissive: 0xffffff, emissiveMap: headsignTex, emissiveIntensity: 1.25, roughness: 0.3 }),
  };
}

export function createSeria81Materials(
  bumpTex: THREE.CanvasTexture,
  headsignTex: THREE.CanvasTexture,
  disposables: IDisposableAsset[],
): ISeria81Materials {
  const mats: ISeria81Materials = {
    ...createExteriorMaterials(bumpTex),
    ...createInteriorAndLampMaterials(headsignTex),
  };
  disposables.push(...Object.values(mats));
  return mats;
}

export function applySeria81LiveryProfile(
  mats: ISeria81Materials,
  profile: ITrainVisualProfile,
): void {
  mats.bodyNavy.color.setHex(profile.bodyHex);
  mats.bodyRedBelt.color.setHex(profile.stripeHex);
  mats.roofSteel.color.setHex(profile.roofHex);
  if (profile.liveryId && profile.liveryId !== 'default') {
    mats.bodyWhiteChevron.color.setHex(profile.cabAccentHex);
  } else {
    mats.bodyWhiteChevron.color.setHex(0xf1f5f9);
  }
}
