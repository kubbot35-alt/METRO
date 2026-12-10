import * as THREE from 'three';
import { registerOsmResource } from './osm3dTexturesAndMaterials';

export type WarsawSidewalkStyle = 'paving_slabs' | 'grey_pavers' | 'royal_granite';

export interface IStreetscapeTextureBundle {
  readonly sidewalkAlbedo: THREE.Texture;
  readonly sidewalkRoughness: THREE.Texture;
  readonly curbAlbedo: THREE.Texture;
  readonly cycleLaneAlbedo: THREE.Texture;
  readonly crosswalkAlbedo: THREE.Texture;
  readonly roadArrowAlbedo: THREE.Texture;
  readonly drainGrateAlbedo: THREE.Texture;
  readonly signPedestrianTex: THREE.Texture;
  readonly signStopTex: THREE.Texture;
  readonly signSpeed50Tex: THREE.Texture;
  readonly lampHaloSpriteTex: THREE.Texture;
  readonly msiTextures: readonly THREE.Texture[];
}

export interface IMsiSignSpec {
  readonly districtPl: string;
  readonly streetPl: string;
}

const DEFAULT_MSI_SIGNS: readonly IMsiSignSpec[] = [
  { districtPl: 'ŚRÓDMIEŚCIE', streetPl: 'AL. JEROZOLIMSKIE' },
  { districtPl: 'MOKOTÓW', streetPl: 'UL. PUŁAWSKA' },
  { districtPl: 'ŚRÓDMIEŚCIE', streetPl: 'NOWY ŚWIAT' },
  { districtPl: 'OCHOTA', streetPl: 'AL. ŻWIRKI I WIGURY' },
  { districtPl: 'URSYNÓW', streetPl: 'AL. KOMISJI ED. NAR.' },
  { districtPl: 'PRAGA-PŁD.', streetPl: 'AL. WASZYNGTONA' },
];

function makeFallbackTex(r: number, g: number, b: number, srgb: boolean): THREE.DataTexture {
  const tex = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function drawCanvas(
  width: number,
  height: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  srgb: boolean,
  repeatX = 1,
  repeatY = 1,
): THREE.Texture {
  if (typeof document === 'undefined') {
    return makeFallbackTex(145, 148, 152, srgb);
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    draw(ctx, width, height);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = 4;
  return tex;
}

/**
 * Generates 1024px procedural PBR sidewalk textures (albedo + roughness) tailored to Warsaw districts.
 *
 * @param style - Warsaw district pavement style (`paving_slabs`, `grey_pavers`, or `royal_granite`).
 * @param moduleTag - Active surface module owning the VRAM lifecycle.
 * @returns Albedo and roughness textures registered in the asset registry.
 */
export function createSidewalkPbrTextures(
  style: WarsawSidewalkStyle,
  moduleTag: 'trams' | 'buses',
): { readonly albedo: THREE.Texture; readonly roughness: THREE.Texture } {
  const albedo = drawCanvas(
    1024,
    1024,
    (ctx, w, h) => {
      if (style === 'paving_slabs') {
        ctx.fillStyle = '#94989e';
        ctx.fillRect(0, 0, w, h);
        const cells = 8;
        const step = w / cells;
        for (let gy = 0; gy < cells; gy += 1) {
          for (let gx = 0; gx < cells; gx += 1) {
            const shade = 142 + (((gx * 19 + gy * 37) % 16) - 8);
            ctx.fillStyle = `rgb(${shade}, ${shade + 2}, ${shade + 4})`;
            ctx.fillRect(gx * step + 4, gy * step + 4, step - 8, step - 8);
            ctx.fillStyle = 'rgba(42, 48, 56, 0.35)';
            ctx.fillRect(gx * step, gy * step, step, 4);
            ctx.fillRect(gx * step, gy * step, 4, step);
          }
        }
      } else if (style === 'grey_pavers') {
        ctx.fillStyle = '#7b828d';
        ctx.fillRect(0, 0, w, h);
        const rows = 24;
        const cols = 12;
        const cw = w / cols;
        const ch = h / rows;
        for (let r = 0; r < rows; r += 1) {
          const offset = (r % 2) * (cw * 0.5);
          for (let c = -1; c <= cols; c += 1) {
            const tint = 126 + (((r * 23 + c * 41) % 24) - 12);
            ctx.fillStyle = `rgb(${tint}, ${tint + 3}, ${tint + 8})`;
            ctx.fillRect(c * cw + offset + 2, r * ch + 2, cw - 4, ch - 4);
          }
        }
      } else {
        ctx.fillStyle = '#9c8f83';
        ctx.fillRect(0, 0, w, h);
        const rows = 10;
        const cols = 6;
        const cw = w / cols;
        const ch = h / rows;
        for (let r = 0; r < rows; r += 1) {
          const off = (r % 2) * (cw * 0.45);
          for (let c = -1; c <= cols; c += 1) {
            const warm = 152 + (((r * 17 + c * 29) % 22) - 11);
            ctx.fillStyle = `rgb(${warm + 10}, ${warm}, ${warm - 10})`;
            ctx.fillRect(c * cw + off + 3, r * ch + 3, cw - 6, ch - 6);
          }
        }
      }
      // Subtle micro-grain weathering
      for (let i = 0; i < 4000; i += 1) {
        const px = (i * 197) % w;
        const py = (i * 313) % h;
        ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.08)';
        ctx.fillRect(px, py, 3, 3);
      }
    },
    true,
    1,
    1,
  );

  const roughness = drawCanvas(
    1024,
    1024,
    (ctx, w, h) => {
      ctx.fillStyle = style === 'royal_granite' ? '#a5a5a5' : '#c8c8c8';
      ctx.fillRect(0, 0, w, h);
      const step = 128;
      ctx.strokeStyle = '#555555';
      ctx.lineWidth = 5;
      for (let i = 0; i <= w; i += step) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i, h);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(0, i);
        ctx.lineTo(w, i);
        ctx.stroke();
      }
    },
    false,
    1,
    1,
  );

  return {
    albedo: registerOsmResource(moduleTag, 'texture', `sidewalk-albedo-${style}`, albedo),
    roughness: registerOsmResource(moduleTag, 'texture', `sidewalk-roughness-${style}`, roughness),
  };
}

function createMsiPlateTexture(spec: IMsiSignSpec): THREE.Texture {
  return drawCanvas(
    512,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(0, 0, w, h);
      // Rounded navy & red Warsaw MSI header/footer
      ctx.fillStyle = '#0c2c66';
      ctx.fillRect(10, 10, w - 20, 96);
      ctx.fillStyle = '#c81e2b';
      ctx.fillRect(10, 106, w - 20, h - 116);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6;
      ctx.strokeRect(10, 10, w - 20, h - 20);

      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 34px sans-serif';
      ctx.fillText(spec.districtPl, w * 0.5, 58);
      ctx.font = 'bold 42px sans-serif';
      ctx.fillText(spec.streetPl, w * 0.5, 178);
    },
    true,
  );
}

/**
 * Builds the complete Warsaw Streetscape procedural texture bundle and registers it under the given module.
 *
 * @param style - Pavement aesthetic matching the active Warsaw district.
 * @param moduleTag - Active surface module tag for VRAM cleanup.
 * @param msiSpecs - Optional custom Warsaw MSI street plate labels.
 * @returns Full texture bundle ready for materials and instanced props.
 */
export function createStreetscapeTextureBundle(
  style: WarsawSidewalkStyle,
  moduleTag: 'trams' | 'buses',
  msiSpecs: readonly IMsiSignSpec[] = DEFAULT_MSI_SIGNS,
): IStreetscapeTextureBundle {
  const sidewalk = createSidewalkPbrTextures(style, moduleTag);

  const curbAlbedo = registerOsmResource(
    moduleTag,
    'texture',
    'curb-albedo',
    drawCanvas(
      512,
      512,
      (ctx, w, h) => {
        ctx.fillStyle = '#8b9199';
        ctx.fillRect(0, 0, w, h);
        // Granite grain speckle
        for (let i = 0; i < 3200; i += 1) {
          const px = (i * 157) % w;
          const py = (i * 283) % h;
          ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.09)' : 'rgba(20,24,30,0.12)';
          ctx.fillRect(px, py, 3, 3);
        }
        // Curb block joints
        for (let y = 0; y < h; y += 128) {
          ctx.fillStyle = '#3f4752';
          ctx.fillRect(0, y, w, 6);
          ctx.fillStyle = 'rgba(255,255,255,0.12)';
          ctx.fillRect(0, y + 6, w, 10);
        }
        // Fake Ambient Occlusion along road-gutter contact edge (u = 0 side)
        const aoGrad = ctx.createLinearGradient(0, 0, 170, 0);
        aoGrad.addColorStop(0, 'rgba(15, 18, 22, 0.78)');
        aoGrad.addColorStop(0.55, 'rgba(24, 28, 34, 0.28)');
        aoGrad.addColorStop(1, 'rgba(24, 28, 34, 0)');
        ctx.fillStyle = aoGrad;
        ctx.fillRect(0, 0, 170, h);
      },
      true,
    ),
  );

  const cycleLaneAlbedo = registerOsmResource(
    moduleTag,
    'texture',
    'cycle-ddr-albedo',
    drawCanvas(
      512,
      1024,
      (ctx, w, h) => {
        ctx.fillStyle = '#8f2529';
        ctx.fillRect(0, 0, w, h);
        // Edge solid white lines
        ctx.fillStyle = '#f1f5f9';
        ctx.fillRect(10, 0, 14, h);
        ctx.fillRect(w - 24, 0, 14, h);
        // Bike pictogram in white
        ctx.strokeStyle = '#f8fafc';
        ctx.lineWidth = 14;
        ctx.beginPath();
        ctx.arc(170, 560, 56, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(342, 560, 56, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(170, 560);
        ctx.lineTo(250, 470);
        ctx.lineTo(342, 560);
        ctx.lineTo(240, 560);
        ctx.closePath();
        ctx.stroke();
        // Forward directional arrow
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(244, 240, 24, 110);
        ctx.beginPath();
        ctx.moveTo(256, 170);
        ctx.lineTo(196, 250);
        ctx.lineTo(316, 250);
        ctx.closePath();
        ctx.fill();
      },
      true,
    ),
  );

  const crosswalkAlbedo = registerOsmResource(
    moduleTag,
    'texture',
    'p10-crosswalk',
    drawCanvas(
      512,
      512,
      (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = '#f8fafc';
        const stripes = 6;
        const pitch = w / stripes;
        for (let i = 0; i < stripes; i += 1) {
          ctx.fillRect(i * pitch + 14, 18, pitch - 28, h - 36);
        }
      },
      true,
    ),
  );

  const roadArrowAlbedo = registerOsmResource(
    moduleTag,
    'texture',
    'p8-lane-arrow',
    drawCanvas(
      256,
      512,
      (ctx, w, h) => {
        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = '#f1f5f9';
        ctx.fillRect(w * 0.5 - 16, 160, 32, 290);
        ctx.beginPath();
        ctx.moveTo(w * 0.5, 45);
        ctx.lineTo(w * 0.5 - 58, 175);
        ctx.lineTo(w * 0.5 + 58, 175);
        ctx.closePath();
        ctx.fill();
      },
      true,
    ),
  );

  const drainGrateAlbedo = registerOsmResource(
    moduleTag,
    'texture',
    'drain-grate',
    drawCanvas(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#272c35';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#525b68';
        ctx.lineWidth = 10;
        ctx.strokeRect(8, 8, w - 16, h - 16);
        ctx.fillStyle = '#0f141c';
        for (let i = 28; i < w - 28; i += 28) {
          ctx.fillRect(i, 24, 14, h - 48);
        }
      },
      true,
    ),
  );

  const signPedestrianTex = registerOsmResource(
    moduleTag,
    'texture',
    'sign-d6',
    drawCanvas(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#0f4c9c';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 10;
        ctx.strokeRect(8, 8, w - 16, h - 16);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(28, 226);
        ctx.lineTo(128, 42);
        ctx.lineTo(228, 226);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(128, 122, 12, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(116, 138, 24, 46);
        ctx.fillRect(72, 200, 24, 14);
        ctx.fillRect(116, 200, 24, 14);
        ctx.fillRect(160, 200, 24, 14);
      },
      true,
    ),
  );

  const signStopTex = registerOsmResource(
    moduleTag,
    'texture',
    'sign-d15',
    drawCanvas(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#0f4c9c';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 10;
        ctx.strokeRect(8, 8, w - 16, h - 16);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(42, 42, w - 84, h - 84);
        ctx.fillStyle = '#dc2626';
        ctx.fillRect(66, 72, w - 132, 88);
        ctx.fillStyle = '#f8fafc';
        ctx.fillRect(82, 88, w - 164, 34);
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 28px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('WTP', w * 0.5, 202);
      },
      true,
    ),
  );

  const signSpeed50Tex = registerOsmResource(
    moduleTag,
    'texture',
    'sign-b33-50',
    drawCanvas(
      256,
      256,
      (ctx, w, h) => {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.5, 118, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#dc2626';
        ctx.lineWidth = 26;
        ctx.beginPath();
        ctx.arc(w * 0.5, h * 0.5, 102, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#0f172a';
        ctx.font = 'bold 96px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('50', w * 0.5, h * 0.5 + 4);
      },
      true,
    ),
  );

  const lampHaloSpriteTex = registerOsmResource(
    moduleTag,
    'texture',
    'lamp-halo-sprite',
    drawCanvas(
      128,
      128,
      (ctx, w, h) => {
        const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 4, w * 0.5, h * 0.5, w * 0.48);
        grad.addColorStop(0, 'rgba(255, 236, 179, 0.92)');
        grad.addColorStop(0.35, 'rgba(253, 224, 71, 0.38)');
        grad.addColorStop(1, 'rgba(253, 224, 71, 0.0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
      },
      true,
    ),
  );

  const msiTextures = msiSpecs.map((spec, idx) =>
    registerOsmResource(moduleTag, 'texture', `msi-plate-${idx}`, createMsiPlateTexture(spec)),
  );

  return {
    sidewalkAlbedo: sidewalk.albedo,
    sidewalkRoughness: sidewalk.roughness,
    curbAlbedo,
    cycleLaneAlbedo,
    crosswalkAlbedo,
    roadArrowAlbedo,
    drainGrateAlbedo,
    signPedestrianTex,
    signStopTex,
    signSpeed50Tex,
    lampHaloSpriteTex,
    msiTextures,
  };
}
