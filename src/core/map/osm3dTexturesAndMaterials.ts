import * as THREE from 'three';
import { coreAssetRegistry } from '../assets/assetRegistry';

export interface IOsm3dMaterialPalette {
  readonly glassBuildingMat: THREE.MeshStandardMaterial;
  readonly masonryBuildingMat: THREE.MeshStandardMaterial;
  readonly roofMat: THREE.MeshStandardMaterial;
  readonly primaryRoadMat: THREE.MeshStandardMaterial;
  readonly secondaryRoadMat: THREE.MeshStandardMaterial;
  readonly residentialRoadMat: THREE.MeshStandardMaterial;
  readonly tramTrackMat: THREE.MeshStandardMaterial;
  readonly waterMat: THREE.MeshStandardMaterial;
  readonly parkMat: THREE.MeshStandardMaterial;
  setNightMode(isNight: boolean): void;
}

let osmResourceSeq = 0;

export function registerOsmResource<T extends { dispose(): void }>(
  moduleTag: 'trams' | 'buses',
  kind: 'geometry' | 'material' | 'texture',
  label: string,
  resource: T,
): T {
  osmResourceSeq += 1;
  coreAssetRegistry.register(moduleTag, `osm:${moduleTag}:${label}:${osmResourceSeq}`, resource, kind);
  return resource;
}

function makeFallbackDataTexture(r: number, g: number, b: number, srgb: boolean): THREE.DataTexture {
  const data = new Uint8Array([r, g, b, 255]);
  const tex = new THREE.DataTexture(data, 1, 1);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createFacadeTextures(
  style: 'glass' | 'masonry',
  moduleTag: 'trams' | 'buses',
): { readonly albedo: THREE.Texture; readonly emissive: THREE.Texture } {
  if (typeof document === 'undefined') {
    const a = registerOsmResource(moduleTag, 'texture', `${style}-albedo-fb`, makeFallbackDataTexture(120, 140, 165, true));
    const e = registerOsmResource(moduleTag, 'texture', `${style}-emissive-fb`, makeFallbackDataTexture(40, 35, 20, true));
    return { albedo: a, emissive: e };
  }
  const canvasA = document.createElement('canvas');
  const canvasE = document.createElement('canvas');
  canvasA.width = 1024;
  canvasA.height = 1024;
  canvasE.width = 1024;
  canvasE.height = 1024;
  const ctxA = canvasA.getContext('2d');
  const ctxE = canvasE.getContext('2d');

  if (ctxA && ctxE) {
    ctxA.fillStyle = style === 'glass' ? '#1e293b' : '#b8a99a';
    ctxA.fillRect(0, 0, 1024, 1024);
    ctxE.fillStyle = '#000000';
    ctxE.fillRect(0, 0, 1024, 1024);

    const cols = style === 'glass' ? 16 : 12;
    const rows = style === 'glass' ? 24 : 16;
    const cellW = 1024 / cols;
    const cellH = 1024 / rows;

    for (let r = 0; r < rows; r += 1) {
      for (let c = 0; c < cols; c += 1) {
        const padX = style === 'glass' ? 6 : 14;
        const padY = style === 'glass' ? 8 : 14;
        ctxA.fillStyle = style === 'glass' ? '#38bdf8' : '#334155';
        ctxA.fillRect(c * cellW + padX, r * cellH + padY, cellW - padX * 2, cellH - padY * 2);

        const hash = (r * 31 + c * 17) % 10;
        if (hash < 6) {
          ctxE.fillStyle = style === 'glass' ? '#bae6fd' : '#fde68a';
          ctxE.fillRect(c * cellW + padX + 2, r * cellH + padY + 2, cellW - padX * 2 - 4, cellH - padY * 2 - 4);
        }
      }
    }
  }

  const albedo = new THREE.CanvasTexture(canvasA);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.wrapS = THREE.RepeatWrapping;
  albedo.wrapT = THREE.RepeatWrapping;
  albedo.repeat.set(0.045, 0.045);

  const emissive = new THREE.CanvasTexture(canvasE);
  emissive.colorSpace = THREE.SRGBColorSpace;
  emissive.wrapS = THREE.RepeatWrapping;
  emissive.wrapT = THREE.RepeatWrapping;
  emissive.repeat.set(0.045, 0.045);

  return {
    albedo: registerOsmResource(moduleTag, 'texture', `${style}-albedo`, albedo),
    emissive: registerOsmResource(moduleTag, 'texture', `${style}-emissive`, emissive),
  };
}

function createRoadRibbonTexture(moduleTag: 'trams' | 'buses'): THREE.Texture {
  if (typeof document === 'undefined') {
    return registerOsmResource(moduleTag, 'texture', 'road-ribbon-fb', makeFallbackDataTexture(45, 50, 58, true));
  }
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#1f242d';
    ctx.fillRect(0, 0, 512, 512);
    // Red BUSPAS right lane tint
    ctx.fillStyle = 'rgba(153, 27, 27, 0.45)';
    ctx.fillRect(380, 0, 110, 512);
    // Dashed lane divider
    ctx.fillStyle = '#e2e8f0';
    for (let y = 20; y < 512; y += 64) {
      ctx.fillRect(252, y, 8, 34);
      ctx.fillRect(376, y, 6, 34);
    }
    // Outer curbs
    ctx.fillStyle = '#64748b';
    ctx.fillRect(0, 0, 14, 512);
    ctx.fillRect(498, 0, 14, 512);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return registerOsmResource(moduleTag, 'texture', 'road-ribbon', tex);
}

export function createOsm3dMaterialPalette(moduleTag: 'trams' | 'buses'): IOsm3dMaterialPalette {
  const glassTex = createFacadeTextures('glass', moduleTag);
  const masonryTex = createFacadeTextures('masonry', moduleTag);
  const roadTex = createRoadRibbonTexture(moduleTag);

  const regMat = <T extends THREE.Material>(m: T): T =>
    registerOsmResource(moduleTag, 'material', 'osm-mat', m);

  const glassBuildingMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: glassTex.albedo,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: glassTex.emissive,
      emissiveIntensity: 0.08,
      roughness: 0.25,
      metalness: 0.65,
    }),
  );

  const masonryBuildingMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: masonryTex.albedo,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: masonryTex.emissive,
      emissiveIntensity: 0.06,
      roughness: 0.78,
      metalness: 0.12,
    }),
  );

  const roofMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.85,
      metalness: 0.15,
    }),
  );

  const primaryRoadMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: roadTex,
      roughness: 0.74,
      metalness: 0.08,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    }),
  );

  const secondaryRoadMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xcbd5e1,
      map: roadTex,
      roughness: 0.78,
      metalness: 0.06,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  );

  const residentialRoadMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x94a3b8,
      roughness: 0.84,
      metalness: 0.05,
    }),
  );

  const tramTrackMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x475569,
      roughness: 0.62,
      metalness: 0.35,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    }),
  );

  const waterMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x0369a1,
      roughness: 0.22,
      metalness: 0.45,
    }),
  );

  const parkMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x15803d,
      roughness: 0.9,
      metalness: 0.04,
    }),
  );

  return {
    glassBuildingMat,
    masonryBuildingMat,
    roofMat,
    primaryRoadMat,
    secondaryRoadMat,
    residentialRoadMat,
    tramTrackMat,
    waterMat,
    parkMat,
    setNightMode(isNight: boolean): void {
      glassBuildingMat.emissiveIntensity = isNight ? 0.75 : 0.08;
      masonryBuildingMat.emissiveIntensity = isNight ? 0.65 : 0.06;
    },
  };
}
