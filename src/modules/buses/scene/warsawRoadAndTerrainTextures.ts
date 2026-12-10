import * as THREE from 'three';
import { registerBusVram } from '../vehicles/busVehicleAssets';

export interface IAsphaltPbrSet {
  readonly albedo: THREE.Texture;
  readonly roughnessMap: THREE.Texture;
  readonly bumpMap: THREE.Texture;
}

export interface IBusPbrTextureSuite {
  readonly asphalt: IAsphaltPbrSet;
  readonly buspas: IAsphaltPbrSet;
  readonly cobble: IAsphaltPbrSet;
  readonly terrain: IAsphaltPbrSet;
}

function makeFallbackTex(r: number, g: number, b: number, srgb: boolean): THREE.DataTexture {
  const tex = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function deterministicRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function buildCanvasTex(
  width: number,
  height: number,
  srgb: boolean,
  anisotropy: number,
  repeatX: number,
  repeatY: number,
  label: string,
  paint: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
): THREE.Texture {
  if (typeof document === 'undefined') {
    return registerBusVram(makeFallbackTex(72, 76, 82, srgb), 'texture', `${label}-fb`);
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    paint(ctx, width, height);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = anisotropy;
  return registerBusVram(tex, 'texture', label);
}

/**
 * Generates high-resolution 1024px procedural PBR textures for Warsaw asphalt carriageways,
 * weathered BUSPAS lanes, Royal Route cobblestones, and lush urban grass/earth terrain.
 *
 * @param maxAnisotropy - Maximum texture anisotropy supported by active WebGL context (capped at 8).
 * @returns Full PBR texture suite registered under the `buses` VRAM namespace.
 */
export function createWarsawRoadAndTerrainTextures(maxAnisotropy = 8): IBusPbrTextureSuite {
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));

  // 1. Photorealistic Warsaw Asphalt PBR (1024x1024: aggregate grain, tire tracks, cracks, weathered lanes, gutter AO)
  const asphaltAlbedo = buildCanvasTex(1024, 1024, true, aniso, 1, 1, 'pbr-asphalt-albedo', (ctx, w, h) => {
    const rand = deterministicRand(17509);
    ctx.fillStyle = '#333840';
    ctx.fillRect(0, 0, w, h);

    // Subtle asphalt patch variation
    for (let i = 0; i < 36; i += 1) {
      const px = rand() * w;
      const py = rand() * h;
      const pw = 60 + rand() * 170;
      const ph = 90 + rand() * 240;
      const shade = 44 + Math.floor(rand() * 18);
      ctx.fillStyle = `rgba(${shade}, ${shade + 3}, ${shade + 7}, 0.22)`;
      ctx.fillRect(px, py, pw, ph);
    }

    // Mineral aggregate speckle grain
    for (let i = 0; i < 24000; i += 1) {
      const x = Math.floor(rand() * w);
      const y = Math.floor(rand() * h);
      const sz = rand() > 0.72 ? 2 : 1;
      const v = 32 + Math.floor(rand() * 58);
      ctx.fillStyle = `rgba(${v}, ${v + 2}, ${v + 5}, 0.42)`;
      ctx.fillRect(x, y, sz, sz);
    }

    // Darker polished tire track ruts across 4 lanes
    const wheelTrackXs = [155, 295, 420, 560, 685, 825];
    for (const tx of wheelTrackXs) {
      const grad = ctx.createLinearGradient(tx - 44, 0, tx + 44, 0);
      grad.addColorStop(0, 'rgba(18, 21, 26, 0)');
      grad.addColorStop(0.5, 'rgba(18, 21, 26, 0.34)');
      grad.addColorStop(1, 'rgba(18, 21, 26, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(tx - 44, 0, 88, h);
    }

    // Fine tarred hairline cracks
    ctx.strokeStyle = 'rgba(14, 16, 20, 0.62)';
    ctx.lineWidth = 1.6;
    for (let c = 0; c < 18; c += 1) {
      let cx = 70 + rand() * (w - 140);
      let cy = rand() * h;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      for (let seg = 0; seg < 7; seg += 1) {
        cx += (rand() - 0.5) * 44;
        cy += 18 + rand() * 34;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }

    // Outer curb gutter fake AO (darkened strip where road meets curb)
    const leftAo = ctx.createLinearGradient(0, 0, 74, 0);
    leftAo.addColorStop(0, 'rgba(10, 12, 16, 0.76)');
    leftAo.addColorStop(0.45, 'rgba(18, 20, 24, 0.28)');
    leftAo.addColorStop(1, 'rgba(18, 20, 24, 0)');
    ctx.fillStyle = leftAo;
    ctx.fillRect(0, 0, 74, h);

    const rightAo = ctx.createLinearGradient(w - 74, 0, w, 0);
    rightAo.addColorStop(0, 'rgba(18, 20, 24, 0)');
    rightAo.addColorStop(0.55, 'rgba(18, 20, 24, 0.28)');
    rightAo.addColorStop(1, 'rgba(10, 12, 16, 0.76)');
    ctx.fillStyle = rightAo;
    ctx.fillRect(w - 74, 0, 74, h);

    // Weathered white road markings: double center line + dashed lane lines + outer solid lines
    const drawWeatheredRect = (rx: number, ry: number, rw: number, rh: number) => {
      ctx.fillStyle = 'rgba(226, 230, 232, 0.84)';
      ctx.fillRect(rx, ry, rw, rh);
      // Wear scuffs over paint
      ctx.fillStyle = 'rgba(42, 46, 52, 0.34)';
      for (let k = 0; k < 48; k += 1) {
        ctx.fillRect(rx + rand() * rw, ry + rand() * rh, 2 + rand() * 3, 2 + rand() * 4);
      }
    };

    // Outer edge lines
    drawWeatheredRect(34, 0, 10, h);
    drawWeatheredRect(w - 44, 0, 10, h);

    // Double center divider
    drawWeatheredRect(w * 0.5 - 12, 0, 8, h);
    drawWeatheredRect(w * 0.5 + 4, 0, 8, h);

    // Dashed lane dividers
    for (let y = 26; y < h; y += 170) {
      drawWeatheredRect(w * 0.25 - 4, y, 8, 88);
      drawWeatheredRect(w * 0.75 - 4, y, 8, 88);
    }
  });

  const asphaltRoughness = buildCanvasTex(1024, 1024, false, aniso, 1, 1, 'pbr-asphalt-rough', (ctx, w, h) => {
    const rand = deterministicRand(17510);
    // High matte roughness (~0.84 -> rgb 215) with smoother polished wheel ruts (~0.58 -> rgb 148)
    ctx.fillStyle = '#d4d4d4';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 16000; i += 1) {
      const v = 185 + Math.floor(rand() * 55);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(rand() * w, rand() * h, 2, 2);
    }
    for (const tx of [155, 295, 420, 560, 685, 825]) {
      const grad = ctx.createLinearGradient(tx - 46, 0, tx + 46, 0);
      grad.addColorStop(0, 'rgba(135, 135, 135, 0)');
      grad.addColorStop(0.5, 'rgba(135, 135, 135, 0.55)');
      grad.addColorStop(1, 'rgba(135, 135, 135, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(tx - 46, 0, 92, h);
    }
  });

  const asphaltBump = buildCanvasTex(512, 512, false, aniso, 2, 2, 'pbr-asphalt-bump', (ctx, w, h) => {
    const rand = deterministicRand(17511);
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 18000; i += 1) {
      const v = 70 + Math.floor(rand() * 120);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(rand() * w, rand() * h, 2, 2);
    }
  });

  // 2. Weathered Warsaw BUSPAS Red-Mineral Asphalt (muted realistic crimson-terracotta, tire tracks, BUS stencil)
  const buspasAlbedo = buildCanvasTex(512, 1024, true, aniso, 1, 1, 'pbr-buspas-albedo', (ctx, w, h) => {
    const rand = deterministicRand(17522);
    ctx.fillStyle = '#6d2a2d';
    ctx.fillRect(0, 0, w, h);

    for (let i = 0; i < 12000; i += 1) {
      const v = Math.floor(rand() * 44) - 22;
      ctx.fillStyle = `rgb(${Math.max(40, 106 + v)}, ${Math.max(24, 42 + Math.floor(v * 0.5))}, ${Math.max(26, 46 + Math.floor(v * 0.5))})`;
      ctx.fillRect(rand() * w, rand() * h, 2, 2);
    }

    // Tire wear tracks exposing darker aggregate
    for (const tx of [125, 385]) {
      const grad = ctx.createLinearGradient(tx - 58, 0, tx + 58, 0);
      grad.addColorStop(0, 'rgba(32, 26, 28, 0)');
      grad.addColorStop(0.5, 'rgba(32, 26, 28, 0.44)');
      grad.addColorStop(1, 'rgba(32, 26, 28, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(tx - 58, 0, 116, h);
    }

    // Left separator solid white line + right curb AO shadow
    ctx.fillStyle = 'rgba(228, 232, 235, 0.85)';
    ctx.fillRect(10, 0, 16, h);
    const rAo = ctx.createLinearGradient(w - 64, 0, w, 0);
    rAo.addColorStop(0, 'rgba(14, 14, 16, 0)');
    rAo.addColorStop(1, 'rgba(10, 12, 14, 0.68)');
    ctx.fillStyle = rAo;
    ctx.fillRect(w - 64, 0, 64, h);

    // Subtle weathered "BUS" pavement marking
    ctx.save();
    ctx.fillStyle = 'rgba(232, 234, 236, 0.72)';
    ctx.font = 'bold 116px "Chakra Petch", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.translate(w * 0.5, h * 0.5);
    ctx.scale(0.85, 1.8);
    ctx.fillText('BUS', 0, 0);
    ctx.restore();
  });

  // 3. Historic Royal Route Granite Cobblestone PBR
  const cobbleAlbedo = buildCanvasTex(512, 512, true, aniso, 2, 4, 'pbr-cobble-albedo', (ctx, w, h) => {
    const rand = deterministicRand(17533);
    ctx.fillStyle = '#3c4047';
    ctx.fillRect(0, 0, w, h);
    const rows = 20;
    const cols = 12;
    const cw = w / cols;
    const ch = h / rows;
    for (let r = 0; r < rows; r += 1) {
      const off = (r % 2) * (cw * 0.48);
      for (let c = -1; c <= cols; c += 1) {
        const base = 78 + Math.floor(rand() * 34);
        const warm = Math.floor((rand() - 0.4) * 14);
        ctx.fillStyle = `rgb(${base + warm}, ${base + Math.floor(warm * 0.5)}, ${base - Math.floor(warm * 0.3)})`;
        ctx.fillRect(c * cw + off + 2.5, r * ch + 2.5, cw - 5, ch - 5);
      }
    }
  });

  const cobbleBump = buildCanvasTex(512, 512, false, aniso, 2, 4, 'pbr-cobble-bump', (ctx, w, h) => {
    ctx.fillStyle = '#383838';
    ctx.fillRect(0, 0, w, h);
    const rows = 20;
    const cols = 12;
    const cw = w / cols;
    const ch = h / rows;
    for (let r = 0; r < rows; r += 1) {
      const off = (r % 2) * (cw * 0.48);
      for (let c = -1; c <= cols; c += 1) {
        ctx.fillStyle = '#d4d4d4';
        ctx.fillRect(c * cw + off + 3, r * ch + 3, cw - 6, ch - 6);
      }
    }
  });

  // 4. Natural Warsaw Urban Lawn / Park Grass & Earth PBR (NO flat grey void!)
  const terrainAlbedo = buildCanvasTex(1024, 1024, true, aniso, 38, 220, 'pbr-warsaw-grass-albedo', (ctx, w, h) => {
    const rand = deterministicRand(17999);
    ctx.fillStyle = '#475b39';
    ctx.fillRect(0, 0, w, h);

    // Organic large-scale meadow & soil patches in muted realistic Central European tones
    const patchPalette = [
      'rgba(62, 82, 48, 0.36)',
      'rgba(82, 97, 58, 0.34)',
      'rgba(92, 86, 62, 0.28)',
      'rgba(52, 70, 42, 0.38)',
      'rgba(104, 112, 70, 0.22)',
    ];
    for (let i = 0; i < 240; i += 1) {
      const px = rand() * w;
      const py = rand() * h;
      const rad = 28 + rand() * 110;
      const g = ctx.createRadialGradient(px, py, 4, px, py, rad);
      const col = patchPalette[Math.floor(rand() * patchPalette.length)] ?? patchPalette[0];
      g.addColorStop(0, col);
      g.addColorStop(1, 'rgba(62, 82, 48, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(px, py, rad, 0, Math.PI * 2);
      ctx.fill();
    }

    // Fine grass blades & clover speckle
    for (let i = 0; i < 28000; i += 1) {
      const gx = rand() * w;
      const gy = rand() * h;
      const tint = Math.floor(rand() * 34) - 17;
      ctx.fillStyle = `rgba(${72 + tint}, ${94 + tint}, ${54 + Math.floor(tint * 0.6)}, 0.46)`;
      ctx.fillRect(gx, gy, 2, 4);
    }
  });

  const terrainRoughness = buildCanvasTex(512, 512, false, aniso, 38, 220, 'pbr-warsaw-grass-rough', (ctx, w, h) => {
    const rand = deterministicRand(18000);
    ctx.fillStyle = '#e6e6e6';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i += 1) {
      const v = 205 + Math.floor(rand() * 48);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(rand() * w, rand() * h, 3, 3);
    }
  });

  const terrainBump = buildCanvasTex(512, 512, false, aniso, 38, 220, 'pbr-warsaw-grass-bump', (ctx, w, h) => {
    const rand = deterministicRand(18001);
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 12000; i += 1) {
      const v = 80 + Math.floor(rand() * 100);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(rand() * w, rand() * h, 2, 3);
    }
  });

  return {
    asphalt: { albedo: asphaltAlbedo, roughnessMap: asphaltRoughness, bumpMap: asphaltBump },
    buspas: { albedo: buspasAlbedo, roughnessMap: asphaltRoughness, bumpMap: asphaltBump },
    cobble: { albedo: cobbleAlbedo, roughnessMap: asphaltRoughness, bumpMap: cobbleBump },
    terrain: { albedo: terrainAlbedo, roughnessMap: terrainRoughness, bumpMap: terrainBump },
  };
}

/**
 * Creates a dark automotive matte-vinyl & stitched-leather PBR texture pair for bus dashboards & steering wheels.
 */
export function createCockpitVinylPbrTextures(
  labelPrefix: string,
  maxAnisotropy = 4,
): { readonly albedo: THREE.Texture; readonly roughnessMap: THREE.Texture; readonly bumpMap: THREE.Texture } {
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));

  const albedo = buildCanvasTex(512, 512, true, aniso, 3, 3, `${labelPrefix}-vinyl-albedo`, (ctx, w, h) => {
    const rand = deterministicRand(9011);
    ctx.fillStyle = '#1b1f26';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 18000; i += 1) {
      const v = 22 + Math.floor(rand() * 16);
      ctx.fillStyle = `rgb(${v}, ${v + 2}, ${v + 5})`;
      ctx.fillRect(rand() * w, rand() * h, 2, 2);
    }
  });

  const roughnessMap = buildCanvasTex(512, 512, false, aniso, 3, 3, `${labelPrefix}-vinyl-rough`, (ctx, w, h) => {
    const rand = deterministicRand(9012);
    ctx.fillStyle = '#b4b4b4';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 14000; i += 1) {
      const v = 155 + Math.floor(rand() * 65);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(rand() * w, rand() * h, 2, 2);
    }
  });

  const bumpMap = buildCanvasTex(512, 512, false, aniso, 3, 3, `${labelPrefix}-vinyl-bump`, (ctx, w, h) => {
    const rand = deterministicRand(9013);
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 20000; i += 1) {
      const v = 90 + Math.floor(rand() * 80);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(rand() * w, rand() * h, 2, 2);
    }
  });

  return { albedo, roughnessMap, bumpMap };
}
