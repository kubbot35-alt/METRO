import * as THREE from 'three';

const TEXTURE_SLOTS = [
  'map',
  'emissiveMap',
  'bumpMap',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'alphaMap',
  'aoMap',
] as const;

type TextureCarrier = Partial<Record<(typeof TEXTURE_SLOTS)[number], THREE.Texture | null | undefined>>;

export function enforceCrispTextureFiltering(
  texture: THREE.Texture | null | undefined,
  maxAnisotropy: number,
): void {
  if (!texture || texture instanceof THREE.DepthTexture) return;
  if ('isRenderTargetTexture' in texture && (texture as { isRenderTargetTexture?: boolean }).isRenderTargetTexture) {
    return;
  }
  texture.generateMipmaps = true;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = Math.max(1, maxAnisotropy);
  texture.needsUpdate = true;
}

function enforceMaterialTextures(material: THREE.Material, maxAnisotropy: number, seen: Set<THREE.Texture>): void {
  const carrier = material as unknown as TextureCarrier;
  for (const slot of TEXTURE_SLOTS) {
    const tex = carrier[slot];
    if (!tex || seen.has(tex)) continue;
    seen.add(tex);
    enforceCrispTextureFiltering(tex, maxAnisotropy);
  }
}

export function enforceSceneTexturesCrisp(root: THREE.Object3D, maxAnisotropy: number): void {
  const seen = new Set<THREE.Texture>();
  const aniso = Math.max(1, maxAnisotropy);
  root.traverse((obj) => {
    const matHolder = obj as { material?: THREE.Material | THREE.Material[] };
    if (!matHolder.material) return;
    if (Array.isArray(matHolder.material)) {
      matHolder.material.forEach((m) => enforceMaterialTextures(m, aniso, seen));
    } else {
      enforceMaterialTextures(matHolder.material, aniso, seen);
    }
  });
}
