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
  readonly sidewalkRibbonMat: THREE.MeshStandardMaterial;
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
): {
  readonly albedo: THREE.Texture;
  readonly roughnessMap: THREE.Texture;
  readonly emissive: THREE.Texture;
} {
  if (typeof document === 'undefined') {
    const a = registerOsmResource(moduleTag, 'texture', `${style}-albedo-fb`, makeFallbackDataTexture(120, 140, 165, true));
    const r = registerOsmResource(moduleTag, 'texture', `${style}-rough-fb`, makeFallbackDataTexture(180, 180, 180, false));
    const e = registerOsmResource(moduleTag, 'texture', `${style}-emissive-fb`, makeFallbackDataTexture(40, 35, 20, true));
    return { albedo: a, roughnessMap: r, emissive: e };
  }
  const canvasA = document.createElement('canvas');
  const canvasR = document.createElement('canvas');
  const canvasE = document.createElement('canvas');
  canvasA.width = 1024;
  canvasA.height = 1024;
  canvasR.width = 1024;
  canvasR.height = 1024;
  canvasE.width = 1024;
  canvasE.height = 1024;
  const ctxA = canvasA.getContext('2d');
  const ctxR = canvasR.getContext('2d');
  const ctxE = canvasE.getContext('2d');

  if (ctxA && ctxR && ctxE) {
    // Matte plaster (0.85 -> rgb 217) vs reflective window glass (0.15 -> rgb 38)
    ctxA.fillStyle = style === 'glass' ? '#24303f' : '#c6bfb2';
    ctxA.fillRect(0, 0, 1024, 1024);
    ctxR.fillStyle = style === 'glass' ? '#707070' : '#dadada';
    ctxR.fillRect(0, 0, 1024, 1024);
    ctxE.fillStyle = '#000000';
    ctxE.fillRect(0, 0, 1024, 1024);

    const cols = style === 'glass' ? 14 : 10;
    const rows = style === 'glass' ? 20 : 14;
    const cellW = 1024 / cols;
    const cellH = 1024 / rows;

    // Subtle horizontal floor slabs / cornices
    for (let r = 0; r < rows; r += 1) {
      const y0 = r * cellH;
      ctxA.fillStyle = style === 'glass' ? '#19222d' : '#a9a192';
      ctxA.fillRect(0, y0, 1024, style === 'glass' ? 5 : 7);
      if (style === 'masonry' && r % 2 === 1) {
        ctxA.fillStyle = 'rgba(0,0,0,0.06)';
        ctxA.fillRect(0, y0 + 7, 1024, 6);
      }
      for (let c = 0; c < cols; c += 1) {
        const x0 = c * cellW;
        const padX = style === 'glass' ? 5 : 13;
        const padY = style === 'glass' ? 7 : 13;
        const ww = cellW - padX * 2;
        const wh = cellH - padY * 2;

        // Window frame recess
        ctxA.fillStyle = style === 'glass' ? '#131b26' : '#57534e';
        ctxA.fillRect(x0 + padX - 2, y0 + padY - 2, ww + 4, wh + 4);

        // Sky-reflecting realistic architectural glass gradient
        const grad = ctxA.createLinearGradient(x0 + padX, y0 + padY, x0 + padX, y0 + padY + wh);
        const shadeVar = ((r * 13 + c * 7) % 3) * 10;
        if (style === 'glass') {
          grad.addColorStop(0, `rgb(${68 + shadeVar}, ${102 + shadeVar}, ${134 + shadeVar})`);
          grad.addColorStop(0.55, `rgb(${40 + shadeVar}, ${62 + shadeVar}, ${88 + shadeVar})`);
          grad.addColorStop(1, '#1d2938');
        } else {
          grad.addColorStop(0, `rgb(${56 + shadeVar}, ${74 + shadeVar}, ${94 + shadeVar})`);
          grad.addColorStop(1, '#232c38');
        }
        ctxA.fillStyle = grad;
        ctxA.fillRect(x0 + padX, y0 + padY, ww, wh);

        // Window mullions
        ctxA.fillStyle = style === 'glass' ? '#1f2937' : '#d6d3cb';
        ctxA.fillRect(x0 + padX + ww * 0.5 - 1.5, y0 + padY, 3, wh);

        // Low roughness (0.15 -> #262626) on glass panes so sky PMREM reflections pop
        ctxR.fillStyle = '#262626';
        ctxR.fillRect(x0 + padX, y0 + padY, ww, wh);

        // Occasional balcony slab & railing on masonry residential blocks
        if (style === 'masonry' && (c + r) % 3 === 0) {
          ctxA.fillStyle = '#9ca0a6';
          ctxA.fillRect(x0 + 6, y0 + cellH - 18, cellW - 12, 14);
          ctxA.fillStyle = '#334155';
          ctxA.fillRect(x0 + 8, y0 + cellH - 22, cellW - 16, 4);
        }

        const hash = (r * 31 + c * 17) % 10;
        if (hash < 5) {
          ctxE.fillStyle = style === 'glass' ? '#d8eefc' : '#fde6a8';
          ctxE.fillRect(x0 + padX + 2, y0 + padY + 2, ww - 4, wh - 4);
        }
      }
    }
  }

  const setup = (canvas: HTMLCanvasElement, srgb: boolean, tag: string): THREE.Texture => {
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(0.055, 0.055);
    tex.anisotropy = 4;
    return registerOsmResource(moduleTag, 'texture', tag, tex);
  };

  return {
    albedo: setup(canvasA, true, `${style}-albedo`),
    roughnessMap: setup(canvasR, false, `${style}-rough`),
    emissive: setup(canvasE, true, `${style}-emissive`),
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
    ctx.fillStyle = '#2c3139';
    ctx.fillRect(0, 0, 512, 512);
    // Dashed lane divider
    ctx.fillStyle = '#d8dde3';
    for (let y = 20; y < 512; y += 64) {
      ctx.fillRect(252, y, 8, 34);
    }
    // Outer curbs
    ctx.fillStyle = '#6b7280';
    ctx.fillRect(0, 0, 14, 512);
    ctx.fillRect(498, 0, 14, 512);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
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
      roughnessMap: glassTex.roughnessMap,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: glassTex.emissive,
      emissiveIntensity: 0.05,
      roughness: 1.0,
      metalness: 0.42,
    }),
  );

  const masonryBuildingMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: masonryTex.albedo,
      roughnessMap: masonryTex.roughnessMap,
      emissive: new THREE.Color(0xffffff),
      emissiveMap: masonryTex.emissive,
      emissiveIntensity: 0.04,
      roughness: 1.0,
      metalness: 0.08,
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

  const sidewalkRibbonMat = regMat(
    new THREE.MeshStandardMaterial({
      color: 0x949aa3,
      roughness: 0.85,
      metalness: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: 1,
      polygonOffsetUnits: 1,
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
    sidewalkRibbonMat,
    waterMat,
    parkMat,
    setNightMode(isNight: boolean): void {
      glassBuildingMat.emissiveIntensity = isNight ? 0.75 : 0.08;
      masonryBuildingMat.emissiveIntensity = isNight ? 0.65 : 0.06;
    },
  };
}
