import * as THREE from 'three';
import type { ITrainVisualProfile } from '../domain/types';
import { enforceCrispTextureFiltering } from '../scene/shared/textureSharpness';
import type { ISiemensInspiroMaterials } from './siemensInspiroTypes';

export interface IDisposableAsset {
  dispose(): void;
}

export function createInspiroLedTexture(text: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#07090e';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#151b26';
    for (let x = 6; x < canvas.width; x += 8) {
      for (let y = 6; y < canvas.height; y += 8) ctx.fillRect(x, y, 3, 3);
    }
    ctx.font = 'bold 42px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = 10;
    ctx.fillStyle = '#fbbf24';
    ctx.fillText(text, canvas.width / 2, canvas.height / 2);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  enforceCrispTextureFiltering(texture, 8);
  return texture;
}

function createExteriorMaterials(): Pick<
  ISiemensInspiroMaterials,
  'bodyPrimary' | 'bodyRedWedge' | 'bodyYellowStripe' | 'roofSilver' | 'darkMask' | 'windowGlass' | 'bogieDark' | 'springYellow' | 'rubberBellows'
> {
  return {
    bodyPrimary: new THREE.MeshPhysicalMaterial({ color: 0xecedf2, roughness: 0.22, metalness: 0.14, clearcoat: 0.72, clearcoatRoughness: 0.16, envMapIntensity: 0.65 }),
    bodyRedWedge: new THREE.MeshPhysicalMaterial({ color: 0xd41920, roughness: 0.24, metalness: 0.12, clearcoat: 0.72, clearcoatRoughness: 0.16, envMapIntensity: 0.65 }),
    bodyYellowStripe: new THREE.MeshPhysicalMaterial({ color: 0xfacc15, roughness: 0.26, metalness: 0.12, clearcoat: 0.68, clearcoatRoughness: 0.18 }),
    roofSilver: new THREE.MeshStandardMaterial({ color: 0x9ca3af, roughness: 0.42, metalness: 0.48 }),
    darkMask: new THREE.MeshPhysicalMaterial({ color: 0x101319, roughness: 0.18, metalness: 0.28, clearcoat: 0.72, clearcoatRoughness: 0.14, envMapIntensity: 0.65 }),
    windowGlass: new THREE.MeshPhysicalMaterial({ color: 0x0b1522, roughness: 0.1, metalness: 0.06, transparent: true, opacity: 0.16, clearcoat: 0.1, clearcoatRoughness: 0.1, envMapIntensity: 0.1 }),
    bogieDark: new THREE.MeshStandardMaterial({ color: 0x1c2026, roughness: 0.78, metalness: 0.46 }),
    springYellow: new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.4, metalness: 0.3 }),
    rubberBellows: new THREE.MeshStandardMaterial({ color: 0x1f242c, roughness: 0.9, metalness: 0.08 }),
  };
}

function createInteriorAndLightMaterials(ledTexture: THREE.CanvasTexture, lcdTexture?: THREE.Texture): Omit<
  ISiemensInspiroMaterials,
  'bodyPrimary' | 'bodyRedWedge' | 'bodyYellowStripe' | 'roofSilver' | 'darkMask' | 'windowGlass' | 'bogieDark' | 'springYellow' | 'rubberBellows'
> {
  return {
    interiorFloor: new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.82, metalness: 0.08 }),
    interiorWall: new THREE.MeshStandardMaterial({ color: 0xe5e9f0, roughness: 0.52, metalness: 0.06, side: THREE.DoubleSide }),
    seatRed: new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.48, metalness: 0.08 }),
    handrailYellow: new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.24, metalness: 0.35 }),
    ceilingLed: new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0xe2e8f0, emissiveIntensity: 0.5, roughness: 0.2 }),
    lcdScreen: new THREE.MeshStandardMaterial({ map: lcdTexture ?? null, emissiveMap: lcdTexture ?? null, color: 0xffffff, emissive: 0xffffff, emissiveIntensity: 0.52, roughness: 0.22 }),
    frontHeadlight: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe0f2fe, emissiveIntensity: 1.5, roughness: 0.15 }),
    frontTaillight: new THREE.MeshStandardMaterial({ color: 0x3a0808, emissive: 0xff1a1a, emissiveIntensity: 0, roughness: 0.25 }),
    rearHeadlight: new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: 0xe0f2fe, emissiveIntensity: 0, roughness: 0.15 }),
    rearTaillight: new THREE.MeshStandardMaterial({ color: 0x3a0808, emissive: 0xff1a1a, emissiveIntensity: 1.3, roughness: 0.25 }),
    ledBoard: new THREE.MeshStandardMaterial({ map: ledTexture, emissive: 0xffffff, emissiveMap: ledTexture, emissiveIntensity: 0.58, roughness: 0.25 }),
  };
}

export function createSiemensInspiroMaterials(
  ledTexture: THREE.CanvasTexture,
  disposables: IDisposableAsset[],
  lcdTexture?: THREE.Texture,
): ISiemensInspiroMaterials {
  const mats: ISiemensInspiroMaterials = {
    ...createExteriorMaterials(),
    ...createInteriorAndLightMaterials(ledTexture, lcdTexture),
  };
  disposables.push(...Object.values(mats));
  return mats;
}

export function applyInspiroLiveryProfile(
  mats: ISiemensInspiroMaterials,
  profile: ITrainVisualProfile,
): void {
  mats.bodyPrimary.color.setHex(profile.bodyHex);
  mats.bodyRedWedge.color.setHex(profile.stripeHex);
  mats.bodyYellowStripe.color.setHex(profile.cabAccentHex);
  mats.roofSilver.color.setHex(profile.roofHex);
  mats.darkMask.color.setHex(profile.noseHex);
}
