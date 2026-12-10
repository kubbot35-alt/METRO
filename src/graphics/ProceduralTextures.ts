import * as THREE from 'three';

export interface IProceduralTextureSet {
  readonly map: THREE.CanvasTexture;
  readonly bumpMap?: THREE.CanvasTexture;
  readonly roughnessMap?: THREE.CanvasTexture;
  dispose(): void;
}

const textureCache = new Map<string, THREE.CanvasTexture>();

function createNoiseCanvas(size = 512, drawFn: (ctx: CanvasRenderingContext2D, w: number, h: number) => void): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    drawFn(ctx, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

export function getProceduralTunnelConcreteTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const key = 'tunnel_concrete_512';
  let tex = textureCache.get(key);
  if (tex) return tex;
  tex = createNoiseCanvas(512, (ctx, w, h) => {
    ctx.fillStyle = '#1e2430';
    ctx.fillRect(0, 0, w, h);
    // Ribbed concrete segments
    const ribCount = 16;
    const ribH = h / ribCount;
    for (let i = 0; i < ribCount; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#262d3d' : '#191f2b';
      ctx.fillRect(0, i * ribH + 2, w, ribH - 4);
      ctx.fillStyle = '#0d1117';
      ctx.fillRect(0, i * ribH, w, 2);
    }
    // Subtle surface speckle noise
    for (let i = 0; i < 3000; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const alpha = Math.random() * 0.08;
      ctx.fillStyle = Math.random() > 0.5 ? `rgba(255,255,255,${alpha})` : `rgba(0,0,0,${alpha * 1.5})`;
      ctx.fillRect(x, y, 2, 2);
    }
  });
  tex.repeat.set(1, 16);
  tex.anisotropy = Math.max(1, Math.min(8, maxAnisotropy));
  textureCache.set(key, tex);
  return tex;
}

export function getProceduralAsphaltTexture(maxAnisotropy: number, wetness01 = 0): THREE.CanvasTexture {
  const wetKey = `asphalt_512_${Math.round(wetness01 * 10)}`;
  let tex = textureCache.get(wetKey);
  if (tex) return tex;
  tex = createNoiseCanvas(512, (ctx, w, h) => {
    const baseCol = wetness01 > 0.3 ? 12 : 28;
    ctx.fillStyle = `rgb(${baseCol}, ${baseCol + 2}, ${baseCol + 6})`;
    ctx.fillRect(0, 0, w, h);
    // Grainy asphalt aggregate
    for (let i = 0; i < 8000; i++) {
      const x = Math.random() * w;
      const y = Math.random() * h;
      const shade = Math.floor(Math.random() * 45 + (wetness01 > 0.3 ? 8 : 20));
      ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
      ctx.fillRect(x, y, 1.5, 1.5);
    }
    // Road lane markings
    if (Math.random() > 0.5) {
      ctx.fillStyle = wetness01 > 0.3 ? 'rgba(234, 179, 8, 0.85)' : 'rgba(234, 179, 8, 0.95)';
      ctx.fillRect(w * 0.48, 0, w * 0.04, h);
    }
  });
  tex.repeat.set(2, 20);
  tex.anisotropy = Math.max(1, Math.min(8, maxAnisotropy));
  textureCache.set(wetKey, tex);
  return tex;
}

export function getProceduralGranitePlatformTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const key = 'granite_platform_512';
  let tex = textureCache.get(key);
  if (tex) return tex;
  tex = createNoiseCanvas(512, (ctx, w, h) => {
    ctx.fillStyle = '#334155';
    ctx.fillRect(0, 0, w, h);
    // Tile grid
    const tiles = 8;
    const tileSz = w / tiles;
    for (let x = 0; x < tiles; x++) {
      for (let y = 0; y < tiles; y++) {
        const shadeVar = Math.floor(Math.random() * 24 - 12);
        ctx.fillStyle = `rgb(${51 + shadeVar}, ${65 + shadeVar}, ${85 + shadeVar})`;
        ctx.fillRect(x * tileSz + 2, y * tileSz + 2, tileSz - 4, tileSz - 4);
      }
    }
  });
  tex.repeat.set(2, 16);
  tex.anisotropy = Math.max(1, Math.min(8, maxAnisotropy));
  textureCache.set(key, tex);
  return tex;
}

export function getProceduralTactileStripTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const key = 'tactile_strip_256';
  let tex = textureCache.get(key);
  if (tex) return tex;
  tex = createNoiseCanvas(256, (ctx, w, h) => {
    ctx.fillStyle = '#ca8a04'; // Safety yellow
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = '#854d0e';
    const rows = 12;
    const rowH = h / rows;
    for (let r = 0; r < rows; r++) {
      ctx.fillRect(0, r * rowH + 2, w, rowH * 0.45);
    }
  });
  tex.repeat.set(1, 32);
  tex.anisotropy = Math.max(1, Math.min(8, maxAnisotropy));
  textureCache.set(key, tex);
  return tex;
}

export function clearProceduralTextureCache(): void {
  textureCache.forEach((tex) => tex.dispose());
  textureCache.clear();
}
