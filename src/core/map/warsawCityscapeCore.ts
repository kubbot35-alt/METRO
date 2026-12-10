import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  coreAssetRegistry,
  type IVramDisposable,
  type VramResourceKind,
} from '../assets/assetRegistry';
import type { TransportModuleId } from '../contracts/transportModule';

type AssetModuleId = TransportModuleId;
let cityAssetSeq = 0;

function regAsset<T extends IVramDisposable>(
  moduleTag: AssetModuleId,
  kind: VramResourceKind,
  resource: T,
  label: string,
): T {
  cityAssetSeq += 1;
  coreAssetRegistry.register(moduleTag, `${moduleTag}:${label}:${cityAssetSeq}`, resource, kind);
  return resource;
}

export interface IPbrSurfaceTextureSet {
  readonly albedo: THREE.Texture;
  readonly roughnessMap: THREE.Texture;
  readonly bumpMap: THREE.Texture;
}

export interface IWarsawSurfacePbrSuite {
  readonly asphalt: IPbrSurfaceTextureSet;
  readonly buspas: IPbrSurfaceTextureSet;
  readonly cobble: IPbrSurfaceTextureSet;
  readonly sedumTrack: IPbrSurfaceTextureSet;
  readonly bridgeDeck: IPbrSurfaceTextureSet;
  readonly terrain: IPbrSurfaceTextureSet;
}

export interface IWarsawCityscapeCoreRig {
  readonly group: THREE.Group;
  setNightMode(isNight: boolean): void;
  setWinterMode(isWinter: boolean): void;
  dispose(): void;
}

export interface IWarsawCityscapeCoreOptions {
  readonly moduleTag: AssetModuleId;
  readonly profile: 'line_175' | 'line_179' | 'line_n37' | 'line_9' | 'line_17';
  readonly totalLengthM: number;
  readonly sampleSpline: (sM: number) => {
    readonly x: number;
    readonly y: number;
    readonly z: number;
    readonly yawRad: number;
  };
  readonly stops: readonly { readonly distanceM: number }[];
  readonly clearZones?: readonly {
    readonly side: -1 | 1 | 0;
    readonly fromM: number;
    readonly toM: number;
  }[];
  readonly baseSetbackM?: number;
  readonly treeLateralM?: number;
  readonly maxAnisotropy?: number;
}

type FacadeArchetype = 'modernistBlock' | 'historicTenement' | 'glassOffice' | 'servicePavilion';

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeFallbackTex(r: number, g: number, b: number, srgb: boolean): THREE.DataTexture {
  const tex = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function regTex(
  moduleTag: AssetModuleId,
  width: number,
  height: number,
  srgb: boolean,
  aniso: number,
  repeatX: number,
  repeatY: number,
  label: string,
  paint: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
): THREE.Texture {
  if (typeof document === 'undefined') {
    return regAsset(moduleTag, 'texture', makeFallbackTex(90, 96, 102, srgb), `${label}-fb`);
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) paint(ctx, width, height);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = aniso;
  return regAsset(moduleTag, 'texture', tex, label);
}

/**
 * Generates shared 2026 dark matte automotive/rail vinyl PBR textures for all 6 surface cockpits.
 */
export function createSharedCockpitVinylPbr(
  moduleTag: AssetModuleId,
  labelPrefix: string,
  maxAnisotropy = 4,
): IPbrSurfaceTextureSet {
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));

  const albedo = regTex(moduleTag, 512, 512, true, aniso, 3, 3, `${labelPrefix}-vinyl-albedo`, (ctx, w, h) => {
    const rand = seededRand(9101);
    ctx.fillStyle = '#191d24';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 18000; i += 1) {
      const v = 20 + Math.floor(rand() * 17);
      ctx.fillStyle = `rgb(${v}, ${v + 2}, ${v + 5})`;
      ctx.fillRect(rand() * w, rand() * h, 2, 2);
    }
  });

  const roughnessMap = regTex(moduleTag, 512, 512, false, aniso, 3, 3, `${labelPrefix}-vinyl-rough`, (ctx, w, h) => {
    const rand = seededRand(9102);
    ctx.fillStyle = '#c4c4c4'; // ~0.77 matte automotive vinyl
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 14000; i += 1) {
      const v = 165 + Math.floor(rand() * 62);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(rand() * w, rand() * h, 2, 2);
    }
  });

  const bumpMap = regTex(moduleTag, 512, 512, false, aniso, 3, 3, `${labelPrefix}-vinyl-bump`, (ctx, w, h) => {
    const rand = seededRand(9103);
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 20000; i += 1) {
      const v = 86 + Math.floor(rand() * 84);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(rand() * w, rand() * h, 2, 2);
    }
  });

  return { albedo, roughnessMap, bumpMap };
}

/**
 * Generates shared high-resolution 1024px Warsaw surface PBR textures for BOTH trams and buses:
 * weathered asphalt with tire ruts & curb AO, red BUSPAS, Royal Route cobbles, green Warsaw
 * sedum tram trackbed, concrete bridge deck, and natural Warsaw urban grass terrain.
 */
export function createWarsawSurfacePbrSuite(
  moduleTag: AssetModuleId,
  maxAnisotropy = 8,
): IWarsawSurfacePbrSuite {
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));

  const asphaltAlbedo = regTex(moduleTag, 1024, 1024, true, aniso, 1, 1, `${moduleTag}-pbr-asphalt-a`, (ctx, w, h) => {
    const rand = seededRand(27509);
    ctx.fillStyle = '#333840';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 36; i += 1) {
      const shade = 44 + Math.floor(rand() * 18);
      ctx.fillStyle = `rgba(${shade}, ${shade + 3}, ${shade + 7}, 0.22)`;
      ctx.fillRect(rand() * w, rand() * h, 60 + rand() * 170, 90 + rand() * 240);
    }
    for (let i = 0; i < 24000; i += 1) {
      const v = 32 + Math.floor(rand() * 58);
      ctx.fillStyle = `rgba(${v}, ${v + 2}, ${v + 5}, 0.42)`;
      ctx.fillRect(Math.floor(rand() * w), Math.floor(rand() * h), rand() > 0.72 ? 2 : 1, 2);
    }
    for (const tx of [155, 295, 420, 560, 685, 825]) {
      const grad = ctx.createLinearGradient(tx - 44, 0, tx + 44, 0);
      grad.addColorStop(0, 'rgba(18, 21, 26, 0)');
      grad.addColorStop(0.5, 'rgba(18, 21, 26, 0.34)');
      grad.addColorStop(1, 'rgba(18, 21, 26, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(tx - 44, 0, 88, h);
    }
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

    const drawLine = (rx: number, ry: number, rw: number, rh: number) => {
      ctx.fillStyle = 'rgba(226, 230, 232, 0.84)';
      ctx.fillRect(rx, ry, rw, rh);
      ctx.fillStyle = 'rgba(42, 46, 52, 0.34)';
      for (let k = 0; k < 44; k += 1) {
        ctx.fillRect(rx + rand() * rw, ry + rand() * rh, 2 + rand() * 3, 2 + rand() * 4);
      }
    };
    drawLine(34, 0, 10, h);
    drawLine(w - 44, 0, 10, h);
    drawLine(w * 0.5 - 12, 0, 8, h);
    drawLine(w * 0.5 + 4, 0, 8, h);
    for (let y = 26; y < h; y += 170) {
      drawLine(w * 0.25 - 4, y, 8, 88);
      drawLine(w * 0.75 - 4, y, 8, 88);
    }
  });

  const asphaltRoughness = regTex(moduleTag, 512, 512, false, aniso, 1, 1, `${moduleTag}-pbr-asphalt-r`, (ctx, w, h) => {
    const rand = seededRand(27510);
    ctx.fillStyle = '#d4d4d4';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 12000; i += 1) {
      const v = 185 + Math.floor(rand() * 55);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(rand() * w, rand() * h, 2, 2);
    }
  });

  const asphaltBump = regTex(moduleTag, 512, 512, false, aniso, 2, 2, `${moduleTag}-pbr-asphalt-b`, (ctx, w, h) => {
    const rand = seededRand(27511);
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 14000; i += 1) {
      const v = 70 + Math.floor(rand() * 120);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(rand() * w, rand() * h, 2, 2);
    }
  });

  const buspasAlbedo = regTex(moduleTag, 512, 1024, true, aniso, 1, 1, `${moduleTag}-pbr-buspas-a`, (ctx, w, h) => {
    const rand = seededRand(27522);
    ctx.fillStyle = '#6d2a2d';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 10000; i += 1) {
      const v = Math.floor(rand() * 44) - 22;
      ctx.fillStyle = `rgb(${Math.max(40, 106 + v)}, ${Math.max(24, 42 + Math.floor(v * 0.5))}, ${Math.max(26, 46 + Math.floor(v * 0.5))})`;
      ctx.fillRect(rand() * w, rand() * h, 2, 2);
    }
    ctx.fillStyle = 'rgba(228, 232, 235, 0.85)';
    ctx.fillRect(10, 0, 16, h);
  });

  const cobbleAlbedo = regTex(moduleTag, 512, 512, true, aniso, 2, 4, `${moduleTag}-pbr-cobble-a`, (ctx, w, h) => {
    const rand = seededRand(27533);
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

  const cobbleBump = regTex(moduleTag, 512, 512, false, aniso, 2, 4, `${moduleTag}-pbr-cobble-b`, (ctx, w, h) => {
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

  // Authentic Warsaw Green Sedum Tram Trackbed (zielone torowisko z rozchodnikiem + concrete rail guards)
  const sedumAlbedo = regTex(moduleTag, 512, 512, true, aniso, 1, 1, `${moduleTag}-pbr-sedum-a`, (ctx, w, h) => {
    const rand = seededRand(27544);
    ctx.fillStyle = '#425b37';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 16000; i += 1) {
      const t = Math.floor(rand() * 38) - 19;
      ctx.fillStyle = `rgba(${68 + t}, ${94 + t}, ${52 + Math.floor(t * 0.6)}, 0.55)`;
      ctx.fillRect(rand() * w, rand() * h, 2, 3);
    }
    // Concrete rail-side curb strips along the two tram tracks
    ctx.fillStyle = '#8b9096';
    for (const rx of [28, w - 42, w * 0.5 - 10]) {
      ctx.fillRect(rx, 0, 14, h);
    }
    // Subtle dark gravel/ballast strips along rails
    for (const rx of [78, 178, w - 190, w - 90]) {
      ctx.fillStyle = 'rgba(42, 46, 48, 0.52)';
      ctx.fillRect(rx, 0, 18, h);
    }
  });

  // Concrete & stone bridge viaduct deck (Most Poniatowskiego)
  const bridgeAlbedo = regTex(moduleTag, 512, 512, true, aniso, 1, 1, `${moduleTag}-pbr-bridge-a`, (ctx, w, h) => {
    const rand = seededRand(27555);
    ctx.fillStyle = '#5c616a';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 14000; i += 1) {
      const v = 76 + Math.floor(rand() * 36);
      ctx.fillStyle = `rgba(${v}, ${v + 2}, ${v + 4}, 0.45)`;
      ctx.fillRect(rand() * w, rand() * h, 2, 2);
    }
    // Expansion joints every 128px
    ctx.fillStyle = 'rgba(26, 29, 34, 0.65)';
    for (let y = 0; y < h; y += 128) {
      ctx.fillRect(0, y, w, 4);
    }
  });

  const terrainAlbedo = regTex(moduleTag, 1024, 1024, true, aniso, 38, 220, `${moduleTag}-pbr-grass-a`, (ctx, w, h) => {
    const rand = seededRand(27999);
    ctx.fillStyle = '#475b39';
    ctx.fillRect(0, 0, w, h);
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
    for (let i = 0; i < 26000; i += 1) {
      const tint = Math.floor(rand() * 34) - 17;
      ctx.fillStyle = `rgba(${72 + tint}, ${94 + tint}, ${54 + Math.floor(tint * 0.6)}, 0.46)`;
      ctx.fillRect(rand() * w, rand() * h, 2, 4);
    }
  });

  const terrainRoughness = regTex(moduleTag, 512, 512, false, aniso, 38, 220, `${moduleTag}-pbr-grass-r`, (ctx, w, h) => {
    const rand = seededRand(28000);
    ctx.fillStyle = '#e6e6e6';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 8000; i += 1) {
      const v = 205 + Math.floor(rand() * 48);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(rand() * w, rand() * h, 3, 3);
    }
  });

  const terrainBump = regTex(moduleTag, 512, 512, false, aniso, 38, 220, `${moduleTag}-pbr-grass-b`, (ctx, w, h) => {
    const rand = seededRand(28001);
    ctx.fillStyle = '#808080';
    ctx.fillRect(0, 0, w, h);
    for (let i = 0; i < 10000; i += 1) {
      const v = 80 + Math.floor(rand() * 100);
      ctx.fillStyle = `rgb(${v},${v},${v})`;
      ctx.fillRect(rand() * w, rand() * h, 2, 3);
    }
  });

  return {
    asphalt: { albedo: asphaltAlbedo, roughnessMap: asphaltRoughness, bumpMap: asphaltBump },
    buspas: { albedo: buspasAlbedo, roughnessMap: asphaltRoughness, bumpMap: asphaltBump },
    cobble: { albedo: cobbleAlbedo, roughnessMap: asphaltRoughness, bumpMap: cobbleBump },
    sedumTrack: { albedo: sedumAlbedo, roughnessMap: terrainRoughness, bumpMap: terrainBump },
    bridgeDeck: { albedo: bridgeAlbedo, roughnessMap: asphaltRoughness, bumpMap: asphaltBump },
    terrain: { albedo: terrainAlbedo, roughnessMap: terrainRoughness, bumpMap: terrainBump },
  };
}

interface IFacadeMaterialSet {
  readonly material: THREE.MeshStandardMaterial;
  readonly nightEmissive: number;
}

function buildFacadeMaterial(
  moduleTag: AssetModuleId,
  archetype: FacadeArchetype,
  aniso: number,
  keySuffix: string,
): IFacadeMaterialSet {
  const seedMap: Record<FacadeArchetype, number> = {
    modernistBlock: 4101,
    historicTenement: 4202,
    glassOffice: 4303,
    servicePavilion: 4404,
  };
  const rand = seededRand(seedMap[archetype]);
  const cols = archetype === 'glassOffice' ? 12 : archetype === 'servicePavilion' ? 6 : 8;
  const rows = archetype === 'servicePavilion' ? 3 : archetype === 'glassOffice' ? 10 : 8;
  const litMask: number[] = [];
  for (let i = 0; i < cols * rows; i += 1) litMask.push(rand());

  const albedo = regTex(moduleTag, 1024, 1024, true, aniso, 1, 1, `city-${keySuffix}-${archetype}-a`, (ctx, w, h) => {
    const r = seededRand(seedMap[archetype] + 17);
    if (archetype === 'modernistBlock') {
      ctx.fillStyle = '#d3cdc2';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 14000; i += 1) {
        const v = 188 + Math.floor(r() * 34);
        ctx.fillStyle = `rgba(${v}, ${v - 4}, ${v - 11}, 0.35)`;
        ctx.fillRect(r() * w, r() * h, 3, 3);
      }
      const cellW = w / cols;
      const cellH = h / rows;
      ctx.strokeStyle = 'rgba(115, 110, 102, 0.38)';
      ctx.lineWidth = 2;
      for (let c = 0; c <= cols; c += 1) {
        ctx.beginPath();
        ctx.moveTo(c * cellW, 0);
        ctx.lineTo(c * cellW, h);
        ctx.stroke();
      }
      for (let row = 0; row < rows; row += 1) {
        const y = row * cellH;
        ctx.fillStyle = row % 2 === 0 ? '#bcb5a8' : '#c6bfb2';
        ctx.fillRect(0, y, w, 12);
        for (let c = 0; c < cols; c += 1) {
          const wx = c * cellW + 14;
          const wy = y + 20;
          const ww = cellW - 28;
          const wh = cellH - 36;
          if ((c + row) % 3 === 0) {
            ctx.fillStyle = '#474c54';
            ctx.fillRect(wx - 4, wy - 4, ww + 8, wh + 10);
            const g = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
            g.addColorStop(0, '#506478');
            g.addColorStop(0.5, '#2b3948');
            g.addColorStop(1, '#1d2733');
            ctx.fillStyle = g;
            ctx.fillRect(wx + 6, wy + 2, ww - 12, wh * 0.65);
            ctx.fillStyle = '#9ca3af';
            ctx.fillRect(wx - 6, wy + wh * 0.56, ww + 12, wh * 0.44);
            ctx.fillStyle = '#374151';
            ctx.fillRect(wx - 6, wy + wh * 0.54, ww + 12, 6);
          } else {
            ctx.fillStyle = '#e5e7eb';
            ctx.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
            const g = ctx.createLinearGradient(wx, wy, wx, wy + wh);
            g.addColorStop(0, '#6a849e');
            g.addColorStop(0.42, '#3d5166');
            g.addColorStop(1, '#253140');
            ctx.fillStyle = g;
            ctx.fillRect(wx, wy, ww, wh);
            ctx.fillStyle = '#d1d5db';
            ctx.fillRect(wx + ww * 0.5 - 2, wy, 4, wh);
            ctx.fillStyle = '#7b8088';
            ctx.fillRect(wx - 5, wy + wh + 3, ww + 10, 5);
          }
        }
      }
    } else if (archetype === 'historicTenement') {
      ctx.fillStyle = '#cfc1a9';
      ctx.fillRect(0, 0, w, h);
      for (let i = 0; i < 12000; i += 1) {
        const v = 185 + Math.floor(r() * 32);
        ctx.fillStyle = `rgba(${v}, ${v - 14}, ${v - 34}, 0.32)`;
        ctx.fillRect(r() * w, r() * h, 3, 3);
      }
      const cellW = w / cols;
      const cellH = h / rows;
      for (let row = 0; row < rows; row += 1) {
        const y = row * cellH;
        ctx.fillStyle = '#ded4c2';
        ctx.fillRect(0, y, w, 10);
        ctx.fillStyle = 'rgba(85, 72, 54, 0.35)';
        ctx.fillRect(0, y + 10, w, 5);
        for (let c = 0; c < cols; c += 1) {
          const wx = c * cellW + 22;
          const wy = y + 20;
          const ww = cellW - 44;
          const wh = cellH - 34;
          ctx.fillStyle = '#e4dccb';
          ctx.fillRect(wx - 7, wy - 8, ww + 14, wh + 14);
          ctx.fillStyle = '#b9a88e';
          ctx.fillRect(wx - 10, wy - 12, ww + 20, 6);
          const g = ctx.createLinearGradient(wx, wy, wx, wy + wh);
          g.addColorStop(0, '#5b728a');
          g.addColorStop(0.5, '#314254');
          g.addColorStop(1, '#1e2833');
          ctx.fillStyle = g;
          ctx.fillRect(wx, wy, ww, wh);
          ctx.fillStyle = '#ede8dc';
          ctx.fillRect(wx + ww * 0.5 - 2, wy, 4, wh);
          ctx.fillRect(wx, wy + wh * 0.32, ww, 4);
        }
      }
    } else if (archetype === 'glassOffice') {
      ctx.fillStyle = '#253140';
      ctx.fillRect(0, 0, w, h);
      const cellW = w / cols;
      const cellH = h / rows;
      for (let row = 0; row < rows; row += 1) {
        const y = row * cellH;
        ctx.fillStyle = '#334155';
        ctx.fillRect(0, y, w, cellH * 0.24);
        ctx.fillStyle = '#475569';
        ctx.fillRect(0, y, w, 4);
        for (let c = 0; c < cols; c += 1) {
          const wx = c * cellW + 5;
          const wy = y + cellH * 0.24 + 3;
          const ww = cellW - 10;
          const wh = cellH * 0.76 - 6;
          const shift = ((c * 13 + row * 7) % 5) * 6;
          const g = ctx.createLinearGradient(wx, wy, wx + ww * 0.6, wy + wh);
          g.addColorStop(0, `rgb(${96 + shift}, ${128 + shift}, ${158 + shift})`);
          g.addColorStop(0.55, `rgb(${56 + shift}, ${80 + shift}, ${106 + shift})`);
          g.addColorStop(1, '#26384c');
          ctx.fillStyle = g;
          ctx.fillRect(wx, wy, ww, wh);
        }
      }
      ctx.fillStyle = '#1e293b';
      for (let c = 0; c <= cols; c += 1) ctx.fillRect(c * cellW - 3, 0, 6, h);
    } else {
      ctx.fillStyle = '#c8c3ba';
      ctx.fillRect(0, 0, w, h);
      const cellW = w / cols;
      const cellH = h / rows;
      const accents = ['#3d6b52', '#3a577a', '#8c5a3c', '#4c5666', '#3d6b52', '#6b4c5a'];
      for (let row = 0; row < rows; row += 1) {
        const y = row * cellH;
        ctx.fillStyle = row === 0 ? '#2b323c' : '#3a424d';
        ctx.fillRect(0, y, w, cellH * 0.28);
        for (let c = 0; c < cols; c += 1) {
          ctx.fillStyle = accents[c % accents.length];
          ctx.fillRect(c * cellW + 14, y + cellH * 0.08, cellW - 28, cellH * 0.12);
          const vx = c * cellW + 10;
          const vy = y + cellH * 0.32;
          const vw = cellW - 20;
          const vh = cellH * 0.62;
          ctx.fillStyle = '#1f252d';
          ctx.fillRect(vx - 4, vy - 4, vw + 8, vh + 8);
          const g = ctx.createLinearGradient(vx, vy, vx, vy + vh);
          g.addColorStop(0, '#627c94');
          g.addColorStop(0.45, '#3a4d60');
          g.addColorStop(1, '#232e3b');
          ctx.fillStyle = g;
          ctx.fillRect(vx, vy, vw, vh);
        }
      }
    }
  });

  const roughnessMap = regTex(moduleTag, 512, 512, false, aniso, 1, 1, `city-${keySuffix}-${archetype}-r`, (ctx, w, h) => {
    const wallVal = archetype === 'glassOffice' ? 118 : 222;
    ctx.fillStyle = `rgb(${wallVal},${wallVal},${wallVal})`;
    ctx.fillRect(0, 0, w, h);
    const cellW = w / cols;
    const cellH = h / rows;
    ctx.fillStyle = 'rgb(38, 38, 38)';
    for (let row = 0; row < rows; row += 1) {
      for (let c = 0; c < cols; c += 1) {
        ctx.fillRect(c * cellW + 7, row * cellH + 10, cellW - 14, cellH - 18);
      }
    }
  });

  const bumpMap = regTex(moduleTag, 512, 512, false, aniso, 1, 1, `city-${keySuffix}-${archetype}-b`, (ctx, w, h) => {
    ctx.fillStyle = '#a8a8a8';
    ctx.fillRect(0, 0, w, h);
    const cellW = w / cols;
    const cellH = h / rows;
    for (let row = 0; row < rows; row += 1) {
      ctx.fillStyle = '#dcdcdc';
      ctx.fillRect(0, row * cellH, w, 6);
      ctx.fillStyle = '#404040';
      for (let c = 0; c < cols; c += 1) {
        ctx.fillRect(c * cellW + 8, row * cellH + 10, cellW - 16, cellH - 18);
      }
    }
  });

  const emissiveMap = regTex(moduleTag, 512, 512, true, aniso, 1, 1, `city-${keySuffix}-${archetype}-e`, (ctx, w, h) => {
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, w, h);
    const cellW = w / cols;
    const cellH = h / rows;
    for (let row = 0; row < rows; row += 1) {
      for (let c = 0; c < cols; c += 1) {
        const v = litMask[row * cols + c];
        if (v < 0.62) continue;
        ctx.fillStyle =
          archetype === 'glassOffice'
            ? v > 0.82
              ? '#c7def5'
              : '#9dbbd9'
            : v > 0.84
              ? '#ffd89a'
              : '#e6b874';
        ctx.fillRect(c * cellW + 9, row * cellH + 12, cellW - 18, cellH - 22);
      }
    }
  });

  const material = regAsset(
    moduleTag,
    'material',
    new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: albedo,
      roughnessMap,
      bumpMap,
      bumpScale: 0.04,
      emissive: new THREE.Color(0xffffff),
      emissiveMap,
      emissiveIntensity: 0.0,
      roughness: 1.0,
      metalness: archetype === 'glassOffice' ? 0.36 : 0.08,
    }),
    `city-${keySuffix}-${archetype}-mat`,
  );

  return { material, nightEmissive: archetype === 'glassOffice' ? 0.76 : 0.66 };
}

function buildBuildingPrism(
  cx: number,
  baseY: number,
  cz: number,
  widthM: number,
  heightM: number,
  depthM: number,
  yawRad: number,
  tileW: number,
  tileH: number,
  addPenthouse: boolean,
): { readonly walls: THREE.BufferGeometry; readonly roof: THREE.BufferGeometry } {
  const hw = widthM * 0.5;
  const hd = depthM * 0.5;
  const y0 = baseY;
  const y1 = baseY + heightM;

  const pos: number[] = [];
  const norm: number[] = [];
  const uv: number[] = [];
  const pushWall = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    n: [number, number, number],
    spanM: number,
  ): void => {
    const uMax = Math.max(0.5, spanM / tileW);
    const vMax = Math.max(0.5, heightM / tileH);
    pos.push(...p0, ...p1, ...p2, ...p0, ...p2, ...p3);
    for (let k = 0; k < 6; k += 1) norm.push(...n);
    uv.push(0, 0, uMax, 0, uMax, vMax, 0, 0, uMax, vMax, 0, vMax);
  };
  pushWall([-hw, y0, hd], [hw, y0, hd], [hw, y1, hd], [-hw, y1, hd], [0, 0, 1], widthM);
  pushWall([hw, y0, -hd], [-hw, y0, -hd], [-hw, y1, -hd], [hw, y1, -hd], [0, 0, -1], widthM);
  pushWall([hw, y0, hd], [hw, y0, -hd], [hw, y1, -hd], [hw, y1, hd], [1, 0, 0], depthM);
  pushWall([-hw, y0, -hd], [-hw, y0, hd], [-hw, y1, hd], [-hw, y1, -hd], [-1, 0, 0], depthM);

  const walls = new THREE.BufferGeometry();
  walls.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  walls.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  walls.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  walls.rotateY(yawRad);
  walls.translate(cx, 0, cz);

  const rPos: number[] = [];
  const rNorm: number[] = [];
  const rUv: number[] = [];
  const pushRoof = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    n: [number, number, number],
  ): void => {
    rPos.push(...p0, ...p1, ...p2, ...p0, ...p2, ...p3);
    for (let k = 0; k < 6; k += 1) rNorm.push(...n);
    rUv.push(0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1);
  };
  const ry0 = y1;
  const ry1 = y1 + 0.55;
  const phw = hw + 0.12;
  const phd = hd + 0.12;
  pushRoof([-phw, ry1, phd], [phw, ry1, phd], [phw, ry1, -phd], [-phw, ry1, -phd], [0, 1, 0]);
  pushRoof([-phw, ry0, phd], [phw, ry0, phd], [phw, ry1, phd], [-phw, ry1, phd], [0, 0, 1]);
  pushRoof([phw, ry0, -phd], [-phw, ry0, -phd], [-phw, ry1, -phd], [phw, ry1, -phd], [0, 0, -1]);
  pushRoof([phw, ry0, phd], [phw, ry0, -phd], [phw, ry1, -phd], [phw, ry1, phd], [1, 0, 0]);
  pushRoof([-phw, ry0, -phd], [-phw, ry0, phd], [-phw, ry1, phd], [-phw, ry1, -phd], [-1, 0, 0]);

  if (addPenthouse) {
    const pw = Math.min(6.4, widthM * 0.28);
    const pd = Math.min(5.0, depthM * 0.34);
    const py0 = ry1;
    const py1 = ry1 + 2.3;
    const px = widthM * 0.12;
    pushRoof([px - pw * 0.5, py1, pd * 0.5], [px + pw * 0.5, py1, pd * 0.5], [px + pw * 0.5, py1, -pd * 0.5], [px - pw * 0.5, py1, -pd * 0.5], [0, 1, 0]);
    pushRoof([px - pw * 0.5, py0, pd * 0.5], [px + pw * 0.5, py0, pd * 0.5], [px + pw * 0.5, py1, pd * 0.5], [px - pw * 0.5, py1, pd * 0.5], [0, 0, 1]);
    pushRoof([px + pw * 0.5, py0, -pd * 0.5], [px - pw * 0.5, py0, -pd * 0.5], [px - pw * 0.5, py1, -pd * 0.5], [px + pw * 0.5, py1, -pd * 0.5], [0, 0, -1]);
    pushRoof([px + pw * 0.5, py0, pd * 0.5], [px + pw * 0.5, py0, -pd * 0.5], [px + pw * 0.5, py1, -pd * 0.5], [px + pw * 0.5, py1, pd * 0.5], [1, 0, 0]);
    pushRoof([px - pw * 0.5, py0, -pd * 0.5], [px - pw * 0.5, py0, pd * 0.5], [px - pw * 0.5, py1, pd * 0.5], [px - pw * 0.5, py1, -pd * 0.5], [-1, 0, 0]);
  }

  const roof = new THREE.BufferGeometry();
  roof.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
  roof.setAttribute('normal', new THREE.Float32BufferAttribute(rNorm, 3));
  roof.setAttribute('uv', new THREE.Float32BufferAttribute(rUv, 2));
  roof.rotateY(yawRad);
  roof.translate(cx, 0, cz);
  return { walls, roof };
}

function buildNaturalTreeCrownGeo(): THREE.BufferGeometry {
  const lobes: readonly [number, number, number, number, number][] = [
    [0.0, 0.35, 0.0, 1.56, 1.06],
    [0.95, -0.14, 0.48, 1.18, 0.92],
    [-0.90, -0.06, 0.42, 1.24, 0.94],
    [0.36, 0.14, -0.94, 1.16, 0.95],
    [-0.48, 0.78, -0.32, 1.08, 0.96],
    [0.44, 0.82, 0.44, 1.02, 0.94],
  ];
  const parts: THREE.BufferGeometry[] = [];
  for (const [lx, ly, lz, rad, yScale] of lobes) {
    const g = new THREE.SphereGeometry(rad, 9, 7);
    const posAttr = g.getAttribute('position');
    for (let i = 0; i < posAttr.count; i += 1) {
      const vx = posAttr.getX(i);
      const vy = posAttr.getY(i);
      const vz = posAttr.getZ(i);
      const wobble = 0.9 + 0.18 * Math.sin(vx * 2.8 + vy * 2.5 + vz * 3.2);
      posAttr.setXYZ(i, vx * wobble + lx, vy * yScale * wobble + ly, vz * wobble + lz);
    }
    g.computeVertexNormals();
    parts.push(g);
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged ?? new THREE.SphereGeometry(1.7, 10, 8);
}

function buildHedgeGeo(): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(-0.38, 0);
  shape.lineTo(0.38, 0);
  shape.quadraticCurveTo(0.44, 0.55, 0.32, 0.82);
  shape.lineTo(-0.32, 0.82);
  shape.quadraticCurveTo(-0.44, 0.55, -0.38, 0);
  const g = new THREE.ExtrudeGeometry(shape, {
    depth: 5.4,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  g.translate(0, 0, -2.7);
  return g;
}

/**
 * Generalized dense 2026 Warsaw 2-tier cityscape + 320+ multi-lobe natural deciduous trees + urban hedges
 * shared by BOTH Trams (Lines 9 & 17) and Buses (Lines 175 & 179).
 */
export function createWarsawCityscapeCore(opts: IWarsawCityscapeCoreOptions): IWarsawCityscapeCoreRig {
  const aniso = Math.max(1, Math.min(8, opts.maxAnisotropy ?? 8));
  const group = new THREE.Group();
  group.name = `warsaw-cityscape-core-${opts.profile}`;

  const seedMap: Record<typeof opts.profile, number> = {
    line_175: 17588,
    line_179: 17988,
    line_n37: 37988,
    line_9: 90988,
    line_17: 17088,
  };
  const rand = seededRand(seedMap[opts.profile]);
  const baseSetback = opts.baseSetbackM ?? 17.5;
  const treeLatBase = opts.treeLateralM ?? 13.2;

  const isInClearZone = (s: number, side: -1 | 1): boolean => {
    if (!opts.clearZones) return false;
    return opts.clearZones.some(
      (z) => (z.side === 0 || z.side === side) && s >= z.fromM && s <= z.toM,
    );
  };

  const materials: Record<FacadeArchetype, IFacadeMaterialSet> = {
    modernistBlock: buildFacadeMaterial(opts.moduleTag, 'modernistBlock', aniso, opts.profile),
    historicTenement: buildFacadeMaterial(opts.moduleTag, 'historicTenement', aniso, opts.profile),
    glassOffice: buildFacadeMaterial(opts.moduleTag, 'glassOffice', aniso, opts.profile),
    servicePavilion: buildFacadeMaterial(opts.moduleTag, 'servicePavilion', aniso, opts.profile),
  };

  const roofMat = regAsset(
    opts.moduleTag,
    'material',
    new THREE.MeshStandardMaterial({ color: 0x454b54, roughness: 0.9, metalness: 0.08 }),
    `city-roof-${opts.profile}`,
  );

  const wallBuckets: Record<FacadeArchetype, THREE.BufferGeometry[]> = {
    modernistBlock: [],
    historicTenement: [],
    glassOffice: [],
    servicePavilion: [],
  };
  const roofBucket: THREE.BufferGeometry[] = [];

  const chooseArchetype = (s: number, tier: 'front' | 'back'): FacadeArchetype => {
    if (opts.profile === 'line_9') {
      // Ochota / Pl. Narutowicza -> Śródmieście Aleje tenements & glass towers -> Praga / Grochów modernist blocks
      if (s < 520) return rand() < 0.62 ? 'historicTenement' : 'modernistBlock';
      if (s < 1480) return rand() < 0.52 ? 'glassOffice' : 'historicTenement';
      if (tier === 'front' && rand() < 0.2) return 'servicePavilion';
      return rand() < 0.72 ? 'modernistBlock' : 'historicTenement';
    }
    if (opts.profile === 'line_17') {
      // Służewiec Mordor office towers -> Mokotów/Wołoska modernist housing -> Śródmieście Rondo ONZ glass skyline
      if (s < 650) return rand() < 0.68 ? 'glassOffice' : 'modernistBlock';
      if (s < 1950) {
        if (tier === 'front' && rand() < 0.2) return 'servicePavilion';
        return rand() < 0.82 ? 'modernistBlock' : 'glassOffice';
      }
      return rand() < 0.7 ? 'glassOffice' : 'historicTenement';
    }
    if (opts.profile === 'line_n37') {
      // Kabaty/KEN -> Mokotów Puławska tenements -> Śródmieście glass skyline near Dw. Centralny
      if (s < 1350) return rand() < 0.8 ? 'modernistBlock' : 'servicePavilion';
      if (s < 2600) return rand() < 0.6 ? 'historicTenement' : 'modernistBlock';
      return rand() < 0.72 ? 'glassOffice' : 'historicTenement';
    }
    if (opts.profile === 'line_179') {
      if (tier === 'front' && rand() < 0.24) return 'servicePavilion';
      return rand() < 0.86 ? 'modernistBlock' : 'glassOffice';
    }
    if (s < 260) return rand() < 0.68 ? 'glassOffice' : 'modernistBlock';
    if (s < 1450) return rand() < 0.74 ? 'modernistBlock' : 'glassOffice';
    if (s < 2250) return rand() < 0.62 ? 'glassOffice' : 'historicTenement';
    return rand() < 0.82 ? 'historicTenement' : 'servicePavilion';
  };

  const sampleClamped = (s: number) =>
    opts.sampleSpline(Math.max(0, Math.min(opts.totalLengthM, s)));

  // Pre-sample spline spine every 12 m to guarantee ZERO buildings clip into tight curves or terminal loops
  const spineSamples: { readonly x: number; readonly z: number }[] = [];
  for (let sp = 0; sp <= opts.totalLengthM; sp += 12) {
    const smp = sampleClamped(sp);
    spineSamples.push({ x: smp.x, z: smp.z });
  }
  const isClearOfSpline = (bx: number, bz: number, minClearanceM: number): boolean => {
    const minSq = minClearanceM * minClearanceM;
    for (let i = 0; i < spineSamples.length; i += 1) {
      const dx = bx - spineSamples[i].x;
      const dz = bz - spineSamples[i].z;
      if (dx * dx + dz * dz < minSq) return false;
    }
    return true;
  };

  // 1. Front Row Buildings
  for (const side of [-1, 1] as const) {
    let s = -45;
    while (s < opts.totalLengthM + 85) {
      if (isInClearZone(s, side)) {
        s += 28;
        continue;
      }
      const arch = chooseArchetype(s, 'front');
      const smp = sampleClamped(s);
      const extraZ = s < 0 ? -s : s > opts.totalLengthM ? -(s - opts.totalLengthM) : 0;
      const cosY = Math.cos(smp.yawRad);
      const sinY = Math.sin(smp.yawRad);

      const widthM = arch === 'servicePavilion' ? 16 + rand() * 14 : arch === 'modernistBlock' ? 24 + rand() * 20 : 18 + rand() * 16;
      const depthM = arch === 'servicePavilion' ? 11 + rand() * 5 : 13 + rand() * 7;
      const heightM =
        arch === 'servicePavilion'
          ? 6.4 + rand() * 3.4
          : arch === 'modernistBlock'
            ? (4 + Math.floor(rand() * 8)) * 3.1
            : arch === 'historicTenement'
              ? (4 + Math.floor(rand() * 3)) * 3.6
              : (6 + Math.floor(rand() * 13)) * 3.6;

      const nearStop = opts.stops.some((st) => Math.abs(st.distanceM - s) < 28);
      const setback = (nearStop ? baseSetback + 2.8 : baseSetback) + rand() * 4.5 + depthM * 0.5;
      const bx = smp.x + cosY * side * setback - sinY * extraZ;
      const bz = smp.z - sinY * side * setback - cosY * extraZ;

      const minClear = Math.hypot(widthM * 0.5, depthM * 0.5) + 12.5;
      if (!isClearOfSpline(bx, bz, minClear)) {
        s += widthM + 6 + rand() * 8;
        continue;
      }

      const tileW = arch === 'glassOffice' ? 15 : arch === 'servicePavilion' ? 14 : 18;
      const tileH = arch === 'servicePavilion' ? 9.5 : arch === 'glassOffice' ? 30 : 25;
      const { walls, roof } = buildBuildingPrism(
        bx,
        smp.y - 0.2,
        bz,
        widthM,
        heightM,
        depthM,
        smp.yawRad + Math.PI * 0.5,
        tileW,
        tileH,
        heightM > 14,
      );
      wallBuckets[arch].push(walls);
      roofBucket.push(roof);
      s += widthM + 6 + rand() * 10;
    }
  }

  // 2. Deep Background Skyline Tier (2 rows out to 170 m)
  for (const side of [-1, 1] as const) {
    for (const rowIdx of [0, 1] as const) {
      let s = -65 + rowIdx * 24;
      while (s < opts.totalLengthM + 130) {
        if (isInClearZone(s, side)) {
          s += 36;
          continue;
        }
        const arch = chooseArchetype(s, 'back');
        const smp = sampleClamped(s);
        const extraZ = s < 0 ? -s : s > opts.totalLengthM ? -(s - opts.totalLengthM) : 0;
        const cosY = Math.cos(smp.yawRad);
        const sinY = Math.sin(smp.yawRad);

        const widthM = 28 + rand() * 28;
        const depthM = 14 + rand() * 10;
        const heightM =
          arch === 'glassOffice'
            ? 34 + rand() * 58
            : arch === 'historicTenement'
              ? 18 + rand() * 12
              : 18 + rand() * 22;

        const lat = (rowIdx === 0 ? 54 : 110) + rand() * 36;
        const bx = smp.x + cosY * side * lat - sinY * extraZ;
        const bz = smp.z - sinY * side * lat - cosY * extraZ;
        const yawJitter = (rand() - 0.5) * 0.35;

        const minClear = Math.hypot(widthM * 0.5, depthM * 0.5) + 16.0;
        if (!isClearOfSpline(bx, bz, minClear)) {
          s += widthM + 10 + rand() * 14;
          continue;
        }

        const { walls, roof } = buildBuildingPrism(
          bx,
          smp.y - 0.24,
          bz,
          widthM,
          heightM,
          depthM,
          smp.yawRad + Math.PI * 0.5 + yawJitter,
          arch === 'glassOffice' ? 16 : 19,
          arch === 'glassOffice' ? 32 : 26,
          heightM > 20,
        );
        wallBuckets[arch].push(walls);
        roofBucket.push(roof);
        s += widthM + 10 + rand() * 18;
      }
    }
  }

  (Object.keys(wallBuckets) as FacadeArchetype[]).forEach((arch) => {
    const list = wallBuckets[arch];
    if (list.length === 0) return;
    const merged = mergeGeometries(list, false);
    list.forEach((g) => g.dispose());
    if (!merged) return;
    const reg = regAsset(opts.moduleTag, 'geometry', merged, `city-${opts.profile}-${arch}`);
    const mesh = new THREE.Mesh(reg, materials[arch].material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  });

  if (roofBucket.length > 0) {
    const mergedRoofs = mergeGeometries(roofBucket, false);
    roofBucket.forEach((g) => g.dispose());
    if (mergedRoofs) {
      const reg = regAsset(opts.moduleTag, 'geometry', mergedRoofs, `city-${opts.profile}-roofs`);
      const roofMesh = new THREE.Mesh(reg, roofMat);
      roofMesh.castShadow = true;
      roofMesh.receiveShadow = true;
      group.add(roofMesh);
    }
  }

  // 3. Multi-Lobe Natural Deciduous Trees (InstancedMesh, frustumCulled = false)
  const trunkGeo = regAsset(
    opts.moduleTag,
    'geometry',
    new THREE.CylinderGeometry(0.14, 0.26, 3.3, 8),
    `city-trunk-${opts.profile}`,
  );
  const crownGeo = regAsset(
    opts.moduleTag,
    'geometry',
    buildNaturalTreeCrownGeo(),
    `city-crown-${opts.profile}`,
  );
  const trunkMat = regAsset(
    opts.moduleTag,
    'material',
    new THREE.MeshStandardMaterial({ color: 0x4b3a2e, roughness: 0.94, metalness: 0.02 }),
    `city-trunk-mat-${opts.profile}`,
  );
  const crownMat = regAsset(
    opts.moduleTag,
    'material',
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84, metalness: 0.02 }),
    `city-crown-mat-${opts.profile}`,
  );

  const treeTransforms: { trunk: THREE.Matrix4; crown: THREE.Matrix4; color: THREE.Color }[] = [];
  const treePalette = [
    new THREE.Color(0x4b6a37),
    new THREE.Color(0x3c5a30),
    new THREE.Color(0x5a7740),
    new THREE.Color(0x35502c),
    new THREE.Color(0x667f45),
  ];
  const dummy = new THREE.Object3D();

  for (let s = -20; s < opts.totalLengthM + 50; s += 16) {
    const smp = sampleClamped(s);
    const extraZ = s < 0 ? -s : s > opts.totalLengthM ? -(s - opts.totalLengthM) : 0;
    const cosY = Math.cos(smp.yawRad);
    const sinY = Math.sin(smp.yawRad);

    for (const side of [-1, 1] as const) {
      if (isInClearZone(s, side)) continue;
      const nearStop = opts.stops.some((st) => Math.abs(st.distanceM - s) < 16);
      if (nearStop && side === 1) continue;

      const isCourtyard = rand() > 0.62;
      const lat = isCourtyard ? treeLatBase + 20 + rand() * 14 : treeLatBase + rand() * 2.5;
      const jitterS = (rand() - 0.5) * 6;
      const tx = smp.x + cosY * side * lat - sinY * (extraZ + jitterS);
      const tz = smp.z - sinY * side * lat - cosY * (extraZ + jitterS);

      const scale = 0.78 + rand() * 0.56;
      const rotY = rand() * Math.PI * 2;
      const leanX = (rand() - 0.5) * 0.06;
      const leanZ = (rand() - 0.5) * 0.06;

      dummy.position.set(tx, smp.y + 1.55 * scale, tz);
      dummy.rotation.set(leanX, rotY, leanZ);
      dummy.scale.set(scale, scale, scale);
      dummy.updateMatrix();
      const trunkMat4 = dummy.matrix.clone();

      dummy.position.set(tx, smp.y + 3.85 * scale, tz);
      dummy.rotation.set(leanX * 0.5, rotY, leanZ * 0.5);
      dummy.scale.set(scale * (0.94 + rand() * 0.2), scale * (0.92 + rand() * 0.24), scale * (0.94 + rand() * 0.2));
      dummy.updateMatrix();
      const crownMat4 = dummy.matrix.clone();

      const col = treePalette[Math.floor(rand() * treePalette.length)] ?? treePalette[0];
      treeTransforms.push({ trunk: trunkMat4, crown: crownMat4, color: col });
    }
  }

  if (treeTransforms.length > 0) {
    const trunkInst = new THREE.InstancedMesh(trunkGeo, trunkMat, treeTransforms.length);
    const crownInst = new THREE.InstancedMesh(crownGeo, crownMat, treeTransforms.length);
    trunkInst.frustumCulled = false;
    crownInst.frustumCulled = false;
    trunkInst.castShadow = true;
    trunkInst.receiveShadow = true;
    crownInst.castShadow = true;
    crownInst.receiveShadow = true;
    treeTransforms.forEach((t, idx) => {
      trunkInst.setMatrixAt(idx, t.trunk);
      crownInst.setMatrixAt(idx, t.crown);
      crownInst.setColorAt(idx, t.color);
    });
    trunkInst.instanceMatrix.needsUpdate = true;
    crownInst.instanceMatrix.needsUpdate = true;
    if (crownInst.instanceColor) crownInst.instanceColor.needsUpdate = true;
    group.add(trunkInst, crownInst);
  }

  // 4. Clipped Roadside Urban Hedges
  const hedgeGeo = regAsset(opts.moduleTag, 'geometry', buildHedgeGeo(), `city-hedge-${opts.profile}`);
  const hedgeMat = regAsset(
    opts.moduleTag,
    'material',
    new THREE.MeshStandardMaterial({ color: 0x3f5e32, roughness: 0.88, metalness: 0.02 }),
    `city-hedge-mat-${opts.profile}`,
  );
  const hedgeMats: THREE.Matrix4[] = [];
  for (let s = 14; s < opts.totalLengthM - 20; s += 24) {
    if (opts.stops.some((st) => Math.abs(st.distanceM - s) < 22)) continue;
    const smp = sampleClamped(s);
    const cosY = Math.cos(smp.yawRad);
    const sinY = Math.sin(smp.yawRad);
    for (const side of [-1, 1] as const) {
      if (isInClearZone(s, side) || rand() > 0.56) continue;
      const lat = treeLatBase - 0.8;
      dummy.position.set(smp.x + cosY * side * lat, smp.y + 0.05, smp.z - sinY * side * lat);
      dummy.rotation.set(0, smp.yawRad, 0);
      dummy.scale.set(1, 0.85 + rand() * 0.35, 1);
      dummy.updateMatrix();
      hedgeMats.push(dummy.matrix.clone());
    }
  }
  if (hedgeMats.length > 0) {
    const hedgeInst = new THREE.InstancedMesh(hedgeGeo, hedgeMat, hedgeMats.length);
    hedgeInst.frustumCulled = false;
    hedgeInst.castShadow = true;
    hedgeInst.receiveShadow = true;
    hedgeMats.forEach((m, i) => hedgeInst.setMatrixAt(i, m));
    hedgeInst.instanceMatrix.needsUpdate = true;
    group.add(hedgeInst);
  }

  return {
    group,
    setNightMode(isNight: boolean): void {
      (Object.keys(materials) as FacadeArchetype[]).forEach((arch) => {
        materials[arch].material.emissiveIntensity = isNight ? materials[arch].nightEmissive : 0.0;
      });
    },
    setWinterMode(isWinter: boolean): void {
      crownMat.color.setHex(isWinter ? 0xdbe5ef : 0xffffff);
      hedgeMat.color.setHex(isWinter ? 0xcad6df : 0x3f5e32);
      roofMat.color.setHex(isWinter ? 0xcbd5e1 : 0x454b54);
    },
    dispose(): void {
      while (group.children.length > 0) {
        group.remove(group.children[0]);
      }
    },
  };
}
