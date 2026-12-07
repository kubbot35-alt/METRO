import * as THREE from 'three';
import {
  buildConcreteTubbingBuffers,
  buildCorrugatedMetalBuffers,
  buildPolishedGraniteBuffers,
  buildRailwayBallastBuffers,
  buildTactileWarningBuffers,
  type IRawPbrBuffers,
} from './pbrProceduralBuilders';

export interface ICachedPbrTextureSet {
  readonly map: THREE.DataTexture;
  readonly bumpMap: THREE.DataTexture;
  readonly normalMap: THREE.DataTexture;
  readonly roughnessMap: THREE.DataTexture;
  dispose(): void;
}

const PBR_TEXTURE_SIZE = 1024;
const rawBufferCache = new Map<string, IRawPbrBuffers>();
const pbrCache = new Map<string, ICachedPbrTextureSet>();

function createRepeatDataTexture(
  data: Uint8Array,
  size: number,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number,
  isColor: boolean,
): THREE.DataTexture {
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.max(1, Math.min(8, maxAnisotropy));
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function getOrBuildCachedSet(
  rawKey: string,
  cacheKey: string,
  builder: (size: number) => IRawPbrBuffers,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number,
): ICachedPbrTextureSet {
  const existing = pbrCache.get(cacheKey);
  if (existing) return existing;
  let raw = rawBufferCache.get(rawKey);
  if (!raw) {
    raw = builder(PBR_TEXTURE_SIZE);
    rawBufferCache.set(rawKey, raw);
  }
  const map = createRepeatDataTexture(raw.albedo, raw.size, repeatX, repeatY, maxAnisotropy, true);
  const normalMap = createRepeatDataTexture(raw.normal, raw.size, repeatX, repeatY, maxAnisotropy, false);
  const roughnessMap = createRepeatDataTexture(raw.roughness, raw.size, repeatX, repeatY, maxAnisotropy, false);
  const bumpMap = createRepeatDataTexture(raw.height, raw.size, repeatX, repeatY, maxAnisotropy, false);
  const set: ICachedPbrTextureSet = {
    map,
    bumpMap,
    normalMap,
    roughnessMap,
    dispose: () => { /* cached singleton */ },
  };
  pbrCache.set(cacheKey, set);
  return set;
}

export function getConcreteTubbingPbrSet(maxAnisotropy: number): ICachedPbrTextureSet {
  return getOrBuildCachedSet('concrete', 'concrete_tubbing_1024', buildConcreteTubbingBuffers, 1, 1, maxAnisotropy);
}

export function getPolishedGranitePbrSet(maxAnisotropy: number): ICachedPbrTextureSet {
  return getOrBuildCachedSet('granite', 'polished_granite_1024', buildPolishedGraniteBuffers, 2, 24, maxAnisotropy);
}

export function getRailwayBallastPbrSet(maxAnisotropy: number, repeatY = 1): ICachedPbrTextureSet {
  return getOrBuildCachedSet('ballast', `railway_ballast_1024_${repeatY}`, buildRailwayBallastBuffers, 2, repeatY, maxAnisotropy);
}

export function getCorrugatedMetalPbrSet(maxAnisotropy: number): ICachedPbrTextureSet {
  return getOrBuildCachedSet('corrugated', 'corrugated_metal_1024', buildCorrugatedMetalBuffers, 6, 3, maxAnisotropy);
}

export function getTactileWarningPbrSet(maxAnisotropy: number): ICachedPbrTextureSet {
  return getOrBuildCachedSet('tactile', 'tactile_warning_1024', buildTactileWarningBuffers, 1, 68, maxAnisotropy);
}

export function clearCachedPbrLibrary(): void {
  pbrCache.forEach((set) => {
    set.map.dispose();
    set.bumpMap.dispose();
    set.normalMap.dispose();
    set.roughnessMap.dispose();
  });
  pbrCache.clear();
}
