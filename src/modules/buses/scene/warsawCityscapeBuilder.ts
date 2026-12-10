import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  LINE_175_STOPS,
  LINE_175_TOTAL_DISTANCE_M,
  LINE_179_STOPS,
  LINE_179_TOTAL_DISTANCE_M,
  LINE_N37_STOPS,
  LINE_N37_TOTAL_DISTANCE_M,
  sampleBusRouteSpline,
  type BusLineId,
} from '../routes';
import { registerBusVram } from '../vehicles/busVehicleAssets';

export interface IWarsawCityscapeRig {
  readonly group: THREE.Group;
  setNightMode(isNight: boolean): void;
  setWinterMode(isWinter: boolean): void;
  dispose(): void;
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

function createCanvasTex(
  size: number,
  srgb: boolean,
  aniso: number,
  label: string,
  paint: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
): THREE.Texture {
  if (typeof document === 'undefined') {
    return registerBusVram(makeFallbackTex(160, 155, 148, srgb), 'texture', `${label}-fb`);
  }
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    paint(ctx, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = aniso;
  return registerBusVram(tex, 'texture', label);
}

interface IFacadeMaterialSet {
  readonly material: THREE.MeshStandardMaterial;
  readonly nightEmissive: number;
}

function buildFacadeMaterial(
  archetype: FacadeArchetype,
  aniso: number,
): IFacadeMaterialSet {
  const seedMap: Record<FacadeArchetype, number> = {
    modernistBlock: 4101,
    historicTenement: 4202,
    glassOffice: 4303,
    servicePavilion: 4404,
  };
  const rand = seededRand(seedMap[archetype]);

  // Precompute window lit pattern deterministically so albedo, roughness, bump, and emissive align 100%
  const cols = archetype === 'glassOffice' ? 12 : archetype === 'servicePavilion' ? 6 : 8;
  const rows = archetype === 'servicePavilion' ? 3 : archetype === 'glassOffice' ? 10 : 8;
  const litMask: number[] = [];
  for (let i = 0; i < cols * rows; i += 1) {
    litMask.push(rand());
  }

  const albedo = createCanvasTex(1024, true, aniso, `warsaw-${archetype}-albedo`, (ctx, w, h) => {
    const r = seededRand(seedMap[archetype] + 17);
    if (archetype === 'modernistBlock') {
      // Authentic Warsaw Ursynów / Mokotów modernist residential block (warm off-white/sand plaster + concrete bands + balconies)
      ctx.fillStyle = '#d3cdc2';
      ctx.fillRect(0, 0, w, h);

      // Subtle architectural plaster speckle & weathering
      for (let i = 0; i < 16000; i += 1) {
        const v = 188 + Math.floor(r() * 34);
        ctx.fillStyle = `rgba(${v}, ${v - 4}, ${v - 11}, 0.35)`;
        ctx.fillRect(r() * w, r() * h, 3, 3);
      }

      // Vertical prefabricated panel joints & horizontal floor slabs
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
        // Concrete floor slab band
        ctx.fillStyle = row % 2 === 0 ? '#bcb5a8' : '#c6bfb2';
        ctx.fillRect(0, y, w, 12);
        // Subtle rain stain under slab
        const stain = ctx.createLinearGradient(0, y + 12, 0, y + 28);
        stain.addColorStop(0, 'rgba(72, 68, 62, 0.24)');
        stain.addColorStop(1, 'rgba(72, 68, 62, 0)');
        ctx.fillStyle = stain;
        ctx.fillRect(0, y + 12, w, 16);

        for (let c = 0; c < cols; c += 1) {
          const wx = c * cellW + 14;
          const wy = y + 20;
          const ww = cellW - 28;
          const wh = cellH - 36;
          const isBalcony = (c + row) % 3 === 0;

          if (isBalcony) {
            // Recessed loggia shadow + balcony balustrade
            ctx.fillStyle = '#474c54';
            ctx.fillRect(wx - 4, wy - 4, ww + 8, wh + 10);
            const glassGrad = ctx.createLinearGradient(wx, wy, wx + ww, wy + wh);
            glassGrad.addColorStop(0, '#506478');
            glassGrad.addColorStop(0.5, '#2b3948');
            glassGrad.addColorStop(1, '#1d2733');
            ctx.fillStyle = glassGrad;
            ctx.fillRect(wx + 6, wy + 2, ww - 12, wh * 0.65);

            // Balcony concrete/metal railing across lower 42%
            ctx.fillStyle = '#9ca3af';
            ctx.fillRect(wx - 6, wy + wh * 0.56, ww + 12, wh * 0.44);
            ctx.fillStyle = '#374151';
            ctx.fillRect(wx - 6, wy + wh * 0.54, ww + 12, 6);
          } else {
            // Window frame (white PVC / dark graphite)
            ctx.fillStyle = '#e5e7eb';
            ctx.fillRect(wx - 3, wy - 3, ww + 6, wh + 6);
            // Sky-reflective double-glazed window with curtains/blinds hint
            const glassGrad = ctx.createLinearGradient(wx, wy, wx, wy + wh);
            glassGrad.addColorStop(0, '#6a849e');
            glassGrad.addColorStop(0.42, '#3d5166');
            glassGrad.addColorStop(1, '#253140');
            ctx.fillStyle = glassGrad;
            ctx.fillRect(wx, wy, ww, wh);
            // Mullion divider
            ctx.fillStyle = '#d1d5db';
            ctx.fillRect(wx + ww * 0.5 - 2, wy, 4, wh);
            // Subtle warm interior blind
            if (litMask[row * cols + c] > 0.58) {
              ctx.fillStyle = 'rgba(218, 206, 185, 0.34)';
              ctx.fillRect(wx + 2, wy + 2, ww - 4, wh * 0.42);
            }
            // Metal sill
            ctx.fillStyle = '#7b8088';
            ctx.fillRect(wx - 5, wy + wh + 3, ww + 10, 5);
          }
        }
      }
    } else if (archetype === 'historicTenement') {
      // Authentic Warsaw Śródmieście / Trakt Królewski historic kamienica (warm cream-ochre stucco + cornices + tall windows)
      ctx.fillStyle = '#cfc1a9';
      ctx.fillRect(0, 0, w, h);

      for (let i = 0; i < 14000; i += 1) {
        const v = 185 + Math.floor(r() * 32);
        ctx.fillStyle = `rgba(${v}, ${v - 14}, ${v - 34}, 0.32)`;
        ctx.fillRect(r() * w, r() * h, 3, 3);
      }

      const cellW = w / cols;
      const cellH = h / rows;
      for (let row = 0; row < rows; row += 1) {
        const y = row * cellH;
        // Molded stone stringcourse / cornice
        ctx.fillStyle = '#ded4c2';
        ctx.fillRect(0, y, w, 10);
        ctx.fillStyle = 'rgba(85, 72, 54, 0.35)';
        ctx.fillRect(0, y + 10, w, 5);

        for (let c = 0; c < cols; c += 1) {
          const wx = c * cellW + 22;
          const wy = y + 20;
          const ww = cellW - 44;
          const wh = cellH - 34;

          // Ornate cream window surround & pediment lintel
          ctx.fillStyle = '#e4dccb';
          ctx.fillRect(wx - 7, wy - 8, ww + 14, wh + 14);
          ctx.fillStyle = '#b9a88e';
          ctx.fillRect(wx - 10, wy - 12, ww + 20, 6);

          // Tall historic multi-pane glass
          const g = ctx.createLinearGradient(wx, wy, wx, wy + wh);
          g.addColorStop(0, '#5b728a');
          g.addColorStop(0.5, '#314254');
          g.addColorStop(1, '#1e2833');
          ctx.fillStyle = g;
          ctx.fillRect(wx, wy, ww, wh);

          // Cross mullions
          ctx.fillStyle = '#ede8dc';
          ctx.fillRect(wx + ww * 0.5 - 2, wy, 4, wh);
          ctx.fillRect(wx, wy + wh * 0.32, ww, 4);
        }
      }
    } else if (archetype === 'glassOffice') {
      // Modern Warsaw glass-and-aluminum curtain wall tower
      ctx.fillStyle = '#253140';
      ctx.fillRect(0, 0, w, h);

      const cellW = w / cols;
      const cellH = h / rows;
      for (let row = 0; row < rows; row += 1) {
        const y = row * cellH;
        // Spandrel metallic slab band
        ctx.fillStyle = '#334155';
        ctx.fillRect(0, y, w, cellH * 0.24);
        ctx.fillStyle = '#475569';
        ctx.fillRect(0, y, w, 4);

        for (let c = 0; c < cols; c += 1) {
          const wx = c * cellW + 5;
          const wy = y + cellH * 0.24 + 3;
          const ww = cellW - 10;
          const wh = cellH * 0.76 - 6;

          const skyShift = ((c * 13 + row * 7) % 5) * 6;
          const g = ctx.createLinearGradient(wx, wy, wx + ww * 0.6, wy + wh);
          g.addColorStop(0, `rgb(${96 + skyShift}, ${128 + skyShift}, ${158 + skyShift})`);
          g.addColorStop(0.55, `rgb(${56 + skyShift}, ${80 + skyShift}, ${106 + skyShift})`);
          g.addColorStop(1, '#26384c');
          ctx.fillStyle = g;
          ctx.fillRect(wx, wy, ww, wh);

          // Faint office ceiling light strip inside upper pane
          if (litMask[row * cols + c] > 0.55) {
            ctx.fillStyle = 'rgba(235, 240, 245, 0.22)';
            ctx.fillRect(wx + 4, wy + 4, ww - 8, 8);
          }
        }
      }

      // Anodized vertical aluminum mullions
      ctx.fillStyle = '#1e293b';
      for (let c = 0; c <= cols; c += 1) {
        ctx.fillRect(c * cellW - 3, 0, 6, h);
      }
    } else {
      // Service & neighborhood retail pavilion (ground-floor glazed shopfronts + muted dark-slate upper fascia)
      ctx.fillStyle = '#c8c3ba';
      ctx.fillRect(0, 0, w, h);

      const cellW = w / cols;
      const cellH = h / rows;
      // Dark architectural aluminum fascia band along top of each row
      for (let row = 0; row < rows; row += 1) {
        const y = row * cellH;
        ctx.fillStyle = row === 0 ? '#2b323c' : '#3a424d';
        ctx.fillRect(0, y, w, cellH * 0.28);

        // Subtle muted signage color accent bar (bakery / pharmacy / retail feel)
        const accents = ['#3d6b52', '#3a577a', '#8c5a3c', '#4c5666', '#3d6b52', '#6b4c5a'];
        for (let c = 0; c < cols; c += 1) {
          ctx.fillStyle = accents[c % accents.length];
          ctx.fillRect(c * cellW + 14, y + cellH * 0.08, cellW - 28, cellH * 0.12);

          // Large street-facing shopfront vitrine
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
          // Subtle warm interior display glow
          ctx.fillStyle = 'rgba(225, 208, 178, 0.2)';
          ctx.fillRect(vx + 6, vy + vh * 0.45, vw - 12, vh * 0.48);
        }
      }
    }
  });

  // PBR Roughness Map: glass panes = 0.15 (rgb ~38), matte plaster/concrete = 0.86 (rgb ~220)
  const roughnessMap = createCanvasTex(512, false, aniso, `warsaw-${archetype}-rough`, (ctx, w, h) => {
    const wallVal = archetype === 'glassOffice' ? 118 : 222;
    ctx.fillStyle = `rgb(${wallVal},${wallVal},${wallVal})`;
    ctx.fillRect(0, 0, w, h);

    const cellW = w / cols;
    const cellH = h / rows;
    ctx.fillStyle = 'rgb(38, 38, 38)'; // Glass roughness ~0.15
    for (let row = 0; row < rows; row += 1) {
      for (let c = 0; c < cols; c += 1) {
        if (archetype === 'glassOffice') {
          ctx.fillRect(c * cellW + 3, row * cellH + cellH * 0.24 + 2, cellW - 6, cellH * 0.76 - 4);
        } else if (archetype === 'servicePavilion') {
          ctx.fillRect(c * cellW + 6, row * cellH + cellH * 0.32, cellW - 12, cellH * 0.62);
        } else if (archetype === 'historicTenement') {
          ctx.fillRect(c * cellW + 11, row * cellH + 10, cellW - 22, cellH - 18);
        } else {
          const isBalcony = (c + row) % 3 === 0;
          if (isBalcony) {
            ctx.fillRect(c * cellW + 9, row * cellH + 11, cellW - 18, (cellH - 18) * 0.52);
          } else {
            ctx.fillRect(c * cellW + 7, row * cellH + 10, cellW - 14, cellH - 18);
          }
        }
      }
    }
  });

  // Subtle architectural bump map (recessed windows & raised floor bands)
  const bumpMap = createCanvasTex(512, false, aniso, `warsaw-${archetype}-bump`, (ctx, w, h) => {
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

  // Night emissive map (selective warm apartment & cool office windows)
  const emissiveMap = createCanvasTex(512, true, aniso, `warsaw-${archetype}-emissive`, (ctx, w, h) => {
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

  const material = registerBusVram(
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
    'material',
    `warsaw-${archetype}-mat`,
  );

  return {
    material,
    nightEmissive: archetype === 'glassOffice' ? 0.72 : 0.62,
  };
}

/**
 * Builds a clean non-indexed UV-mapped architectural prism (4 vertical facade walls with true metric UV tiling)
 * without using raw `THREE.BoxGeometry`, plus an optional roof cap + rooftop parapet/HVAC penthouse geometry.
 */
function buildBuildingGeometries(
  cx: number,
  baseY: number,
  cz: number,
  widthM: number,
  heightM: number,
  depthM: number,
  yawRad: number,
  tileWidthM: number,
  tileHeightM: number,
  addPenthouse: boolean,
): { readonly walls: THREE.BufferGeometry; readonly roof: THREE.BufferGeometry } {
  const hw = widthM * 0.5;
  const hd = depthM * 0.5;
  const y0 = baseY;
  const y1 = baseY + heightM;

  // 4 vertical walls (front, back, left, right), outward CCW winding, metric UVs
  const pos: number[] = [];
  const norm: number[] = [];
  const uv: number[] = [];

  const pushQuad = (
    p0: [number, number, number],
    p1: [number, number, number],
    p2: [number, number, number],
    p3: [number, number, number],
    n: [number, number, number],
    spanM: number,
  ): void => {
    const uMax = Math.max(0.5, spanM / tileWidthM);
    const vMax = Math.max(0.5, heightM / tileHeightM);
    // tri 1: p0, p1, p2; tri 2: p0, p2, p3
    pos.push(...p0, ...p1, ...p2, ...p0, ...p2, ...p3);
    for (let k = 0; k < 6; k += 1) norm.push(...n);
    uv.push(0, 0, uMax, 0, uMax, vMax, 0, 0, uMax, vMax, 0, vMax);
  };

  // +Z face
  pushQuad([-hw, y0, hd], [hw, y0, hd], [hw, y1, hd], [-hw, y1, hd], [0, 0, 1], widthM);
  // -Z face
  pushQuad([hw, y0, -hd], [-hw, y0, -hd], [-hw, y1, -hd], [hw, y1, -hd], [0, 0, -1], widthM);
  // +X face
  pushQuad([hw, y0, hd], [hw, y0, -hd], [hw, y1, -hd], [hw, y1, hd], [1, 0, 0], depthM);
  // -X face
  pushQuad([-hw, y0, -hd], [-hw, y0, hd], [-hw, y1, hd], [-hw, y1, -hd], [-1, 0, 0], depthM);

  const walls = new THREE.BufferGeometry();
  walls.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  walls.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  walls.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  walls.rotateY(yawRad);
  walls.translate(cx, 0, cz);

  // Roof + parapet rim + optional rooftop elevator/HVAC penthouse
  const rPos: number[] = [];
  const rNorm: number[] = [];
  const rUv: number[] = [];
  const pushRoofQuad = (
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

  const parapetH = 0.55;
  const ry0 = y1;
  const ry1 = y1 + parapetH;
  const phw = hw + 0.12;
  const phd = hd + 0.12;
  // Top roof deck
  pushRoofQuad([-phw, ry1, phd], [phw, ry1, phd], [phw, ry1, -phd], [-phw, ry1, -phd], [0, 1, 0]);
  // Parapet cornice sides
  pushRoofQuad([-phw, ry0, phd], [phw, ry0, phd], [phw, ry1, phd], [-phw, ry1, phd], [0, 0, 1]);
  pushRoofQuad([phw, ry0, -phd], [-phw, ry0, -phd], [-phw, ry1, -phd], [phw, ry1, -phd], [0, 0, -1]);
  pushRoofQuad([phw, ry0, phd], [phw, ry0, -phd], [phw, ry1, -phd], [phw, ry1, phd], [1, 0, 0]);
  pushRoofQuad([-phw, ry0, -phd], [-phw, ry0, phd], [-phw, ry1, phd], [-phw, ry1, -phd], [-1, 0, 0]);

  if (addPenthouse) {
    const pw = Math.min(6.5, widthM * 0.28);
    const pd = Math.min(5.2, depthM * 0.34);
    const ph = 2.4;
    const py0 = ry1;
    const py1 = ry1 + ph;
    const px = widthM * 0.14;
    pushRoofQuad([px - pw * 0.5, py1, pd * 0.5], [px + pw * 0.5, py1, pd * 0.5], [px + pw * 0.5, py1, -pd * 0.5], [px - pw * 0.5, py1, -pd * 0.5], [0, 1, 0]);
    pushRoofQuad([px - pw * 0.5, py0, pd * 0.5], [px + pw * 0.5, py0, pd * 0.5], [px + pw * 0.5, py1, pd * 0.5], [px - pw * 0.5, py1, pd * 0.5], [0, 0, 1]);
    pushRoofQuad([px + pw * 0.5, py0, -pd * 0.5], [px - pw * 0.5, py0, -pd * 0.5], [px - pw * 0.5, py1, -pd * 0.5], [px + pw * 0.5, py1, -pd * 0.5], [0, 0, -1]);
    pushRoofQuad([px + pw * 0.5, py0, pd * 0.5], [px + pw * 0.5, py0, -pd * 0.5], [px + pw * 0.5, py1, -pd * 0.5], [px + pw * 0.5, py1, pd * 0.5], [1, 0, 0]);
    pushRoofQuad([px - pw * 0.5, py0, -pd * 0.5], [px - pw * 0.5, py0, pd * 0.5], [px - pw * 0.5, py1, pd * 0.5], [px - pw * 0.5, py1, -pd * 0.5], [-1, 0, 0]);
  }

  const roof = new THREE.BufferGeometry();
  roof.setAttribute('position', new THREE.Float32BufferAttribute(rPos, 3));
  roof.setAttribute('normal', new THREE.Float32BufferAttribute(rNorm, 3));
  roof.setAttribute('uv', new THREE.Float32BufferAttribute(rUv, 2));
  roof.rotateY(yawRad);
  roof.translate(cx, 0, cz);

  return { walls, roof };
}

/**
 * Builds an irregular multi-lobe natural deciduous tree canopy geometry (linden/maple/birch crown)
 * merged from 6 offset smooth organic foliage clusters with subtle vertex perturbation.
 */
function buildNaturalTreeCrownGeometry(): THREE.BufferGeometry {
  const lobeSpecs: readonly [number, number, number, number, number][] = [
    [0.0, 0.35, 0.0, 1.56, 1.06],
    [0.95, -0.14, 0.48, 1.18, 0.92],
    [-0.90, -0.06, 0.42, 1.24, 0.94],
    [0.36, 0.14, -0.94, 1.16, 0.95],
    [-0.48, 0.78, -0.32, 1.08, 0.96],
    [0.44, 0.82, 0.44, 1.02, 0.94],
  ];
  const parts: THREE.BufferGeometry[] = [];
  for (const [lx, ly, lz, rad, yScale] of lobeSpecs) {
    const g = new THREE.SphereGeometry(rad, 9, 7);
    const posAttr = g.getAttribute('position');
    for (let i = 0; i < posAttr.count; i += 1) {
      const vx = posAttr.getX(i);
      const vy = posAttr.getY(i);
      const vz = posAttr.getZ(i);
      const wobble = 0.90 + 0.18 * Math.sin(vx * 2.8 + vy * 2.5 + vz * 3.2);
      posAttr.setXYZ(i, vx * wobble + lx, vy * yScale * wobble + ly, vz * wobble + lz);
    }
    g.computeVertexNormals();
    parts.push(g);
  }
  const merged = mergeGeometries(parts, false);
  parts.forEach((p) => p.dispose());
  return merged ?? new THREE.SphereGeometry(1.7, 10, 8);
}

/**
 * Builds a beveled urban privet hedge prism (no raw BoxGeometry).
 */
function buildHedgeGeometry(): THREE.BufferGeometry {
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
 * Generates dense, photorealistic 2-tier Warsaw architecture (modernist Ursynów/Mokotów residential blocks,
 * historic Śródmieście tenements, glass office towers, neighborhood retail pavilions) plus hundreds of
 * multi-lobe natural deciduous trees and urban hedges for a given bus route.
 *
 * All buildings are batched into 5 merged meshes (`mergeGeometries`) and all foliage uses `InstancedMesh`
 * with `frustumCulled = false` for locked 60 FPS performance.
 */
export function createWarsawCityscapeRig(
  lineId: BusLineId,
  maxAnisotropy = 8,
): IWarsawCityscapeRig {
  const aniso = Math.max(1, Math.min(8, maxAnisotropy));
  const group = new THREE.Group();
  group.name = `warsaw-cityscape-${lineId}`;

  const totalLen =
    lineId === '175'
      ? LINE_175_TOTAL_DISTANCE_M
      : lineId === 'N37'
        ? LINE_N37_TOTAL_DISTANCE_M
        : LINE_179_TOTAL_DISTANCE_M;
  const stops =
    lineId === '175' ? LINE_175_STOPS : lineId === 'N37' ? LINE_N37_STOPS : LINE_179_STOPS;
  const rand = seededRand(lineId === '175' ? 17588 : lineId === 'N37' ? 37988 : 17988);

  const materials: Record<FacadeArchetype, IFacadeMaterialSet> = {
    modernistBlock: buildFacadeMaterial('modernistBlock', aniso),
    historicTenement: buildFacadeMaterial('historicTenement', aniso),
    glassOffice: buildFacadeMaterial('glassOffice', aniso),
    servicePavilion: buildFacadeMaterial('servicePavilion', aniso),
  };

  const roofMat = registerBusVram(
    new THREE.MeshStandardMaterial({
      color: 0x454b54,
      roughness: 0.9,
      metalness: 0.08,
    }),
    'material',
    `warsaw-roof-mat-${lineId}`,
  );

  const wallBuckets: Record<FacadeArchetype, THREE.BufferGeometry[]> = {
    modernistBlock: [],
    historicTenement: [],
    glassOffice: [],
    servicePavilion: [],
  };
  const roofBucket: THREE.BufferGeometry[] = [];

  const chooseArchetype = (s: number, tier: 'front' | 'back'): FacadeArchetype => {
    if (lineId === '179') {
      // Ursynów Płn. / Al. KEN / Kabaty: dense modernist housing estates + neighborhood pavilions + occasional office
      if (tier === 'front') {
        const roll = rand();
        if (roll < 0.24) return 'servicePavilion';
        if (roll < 0.88) return 'modernistBlock';
        return 'glassOffice';
      }
      return rand() < 0.86 ? 'modernistBlock' : 'glassOffice';
    }
    // Line 175: Airport hotels/offices -> Żwirki i Wigury estates -> Centrum glass towers -> Trakt Królewski tenements
    if (s < 260) {
      return rand() < 0.68 ? 'glassOffice' : 'modernistBlock';
    }
    if (s < 1450) {
      const roll = rand();
      if (tier === 'front' && roll < 0.18) return 'servicePavilion';
      return roll < 0.72 ? 'modernistBlock' : 'glassOffice';
    }
    if (s < 2250) {
      return rand() < 0.62 ? 'glassOffice' : 'historicTenement';
    }
    return rand() < 0.82 ? 'historicTenement' : 'servicePavilion';
  };

  const sampleClamped = (s: number) =>
    sampleBusRouteSpline(Math.max(0, Math.min(totalLen, s)), lineId);

  // 1. Dense Front Row Buildings on both sides (from s = -45 m so skyline fills view from second 0!)
  for (const side of [-1, 1] as const) {
    let s = -45;
    while (s < totalLen + 90) {
      // Leave clear space right in front of Chopin Airport Terminal A on right side near s = 15..140
      if (lineId === '175' && side === 1 && s > 10 && s < 145) {
        s = 148;
        continue;
      }
      // Leave clear plaza space for Dw. Centralny Night Gathering Hub (Pętla Zlotowa) near s = 3340..3520
      if (lineId === 'N37' && s > 3330 && s < 3540) {
        s = 3545;
        continue;
      }

      const arch = chooseArchetype(s, 'front');
      const smp = sampleClamped(s);
      const extraZ = s < 0 ? -s : s > totalLen ? -(s - totalLen) : 0;
      const cosY = Math.cos(smp.yawRad);
      const sinY = Math.sin(smp.yawRad);

      const widthM =
        arch === 'servicePavilion'
          ? 16 + rand() * 14
          : arch === 'modernistBlock'
            ? 24 + rand() * 22
            : 18 + rand() * 16;
      const depthM =
        arch === 'servicePavilion'
          ? 11 + rand() * 5
          : 12 + rand() * 7;
      const heightM =
        arch === 'servicePavilion'
          ? 6.2 + rand() * 3.4
          : arch === 'modernistBlock'
            ? (4 + Math.floor(rand() * 8)) * 3.1 // 4 to 11 floors!
            : arch === 'historicTenement'
              ? (4 + Math.floor(rand() * 3)) * 3.6
              : (6 + Math.floor(rand() * 12)) * 3.6;

      // Keep comfortable architectural setback outside sidewalk + bus bay
      const nearStop = stops.some((st) => Math.abs(st.distanceM - s) < 28);
      const setback = (nearStop ? 18.5 : 15.6) + rand() * 4.5 + depthM * 0.5;
      const bx = smp.x + cosY * side * setback - sinY * extraZ;
      const bz = smp.z - sinY * side * setback - cosY * extraZ;

      const tileW = arch === 'glassOffice' ? 15 : arch === 'servicePavilion' ? 14 : 18;
      const tileH = arch === 'servicePavilion' ? 9.5 : arch === 'glassOffice' ? 30 : 25;

      const { walls, roof } = buildBuildingGeometries(
        bx,
        smp.y - 0.16,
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

  // 2. Deep Background Skyline Tier (2nd & 3rd rows out to 175 m — kills empty horizon forever!)
  for (const side of [-1, 1] as const) {
    for (const rowIdx of [0, 1] as const) {
      let s = -65 + rowIdx * 24;
      while (s < totalLen + 140) {
        const arch = chooseArchetype(s, 'back');
        const smp = sampleClamped(s);
        const extraZ = s < 0 ? -s : s > totalLen ? -(s - totalLen) : 0;
        const cosY = Math.cos(smp.yawRad);
        const sinY = Math.sin(smp.yawRad);

        const widthM = 28 + rand() * 28;
        const depthM = 14 + rand() * 10;
        const heightM =
          arch === 'glassOffice'
            ? 32 + rand() * 58
            : arch === 'historicTenement'
              ? 18 + rand() * 12
              : 18 + rand() * 22;

        const baseLat = rowIdx === 0 ? 52 : 108;
        const lat = baseLat + rand() * 38;
        const bx = smp.x + cosY * side * lat - sinY * extraZ;
        const bz = smp.z - sinY * side * lat - cosY * extraZ;
        const yawJitter = (rand() - 0.5) * 0.35;

        const tileW = arch === 'glassOffice' ? 16 : 19;
        const tileH = arch === 'glassOffice' ? 32 : 26;

        const { walls, roof } = buildBuildingGeometries(
          bx,
          smp.y - 0.2,
          bz,
          widthM,
          heightM,
          depthM,
          smp.yawRad + Math.PI * 0.5 + yawJitter,
          tileW,
          tileH,
          heightM > 20,
        );
        wallBuckets[arch].push(walls);
        roofBucket.push(roof);

        s += widthM + 10 + rand() * 18;
      }
    }
  }

  // Merge each archetype into a single draw call with real shadow casting & receiving
  (Object.keys(wallBuckets) as FacadeArchetype[]).forEach((arch) => {
    const list = wallBuckets[arch];
    if (list.length === 0) return;
    const merged = mergeGeometries(list, false);
    list.forEach((g) => g.dispose());
    if (!merged) return;
    const reg = registerBusVram(merged, 'geometry', `warsaw-city-${lineId}-${arch}`);
    const mesh = new THREE.Mesh(reg, materials[arch].material);
    mesh.name = `warsaw-city-${lineId}-${arch}`;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  });

  if (roofBucket.length > 0) {
    const mergedRoofs = mergeGeometries(roofBucket, false);
    roofBucket.forEach((g) => g.dispose());
    if (mergedRoofs) {
      const reg = registerBusVram(mergedRoofs, 'geometry', `warsaw-city-${lineId}-roofs`);
      const roofMesh = new THREE.Mesh(reg, roofMat);
      roofMesh.name = `warsaw-city-${lineId}-roofs`;
      roofMesh.castShadow = true;
      roofMesh.receiveShadow = true;
      group.add(roofMesh);
    }
  }

  // 3. Natural Multi-Lobe Warsaw Deciduous Trees (340+ trees via InstancedMesh, frustumCulled = false)
  const trunkGeo = registerBusVram(
    new THREE.CylinderGeometry(0.14, 0.26, 3.3, 8),
    'geometry',
    `warsaw-tree-trunk-${lineId}`,
  );
  const crownGeo = registerBusVram(
    buildNaturalTreeCrownGeometry(),
    'geometry',
    `warsaw-tree-crown-${lineId}`,
  );
  const trunkMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x4b3a2e, roughness: 0.94, metalness: 0.02 }),
    'material',
    `warsaw-tree-trunk-mat-${lineId}`,
  );
  const crownMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.84, metalness: 0.02 }),
    'material',
    `warsaw-tree-crown-mat-${lineId}`,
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

  // Avenue trees along sidewalks + park/courtyard trees between buildings
  for (let s = -20; s < totalLen + 60; s += 16) {
    const smp = sampleClamped(s);
    const extraZ = s < 0 ? -s : s > totalLen ? -(s - totalLen) : 0;
    const cosY = Math.cos(smp.yawRad);
    const sinY = Math.sin(smp.yawRad);

    for (const side of [-1, 1] as const) {
      // Avoid placing right inside a stop shelter bay
      const nearStop = stops.some((st) => Math.abs(st.distanceM - s) < 16);
      if (nearStop && side === 1) continue;
      if (lineId === '175' && side === 1 && s > 15 && s < 140) continue;

      const isCourtyard = rand() > 0.62;
      const lat = isCourtyard ? 33 + rand() * 14 : 11.9 + rand() * 2.4;
      const jitterS = (rand() - 0.5) * 6;
      const tx = smp.x + cosY * side * lat - sinY * (extraZ + jitterS);
      const tz = smp.z - sinY * side * lat - cosY * (extraZ + jitterS);

      const scale = 0.78 + rand() * 0.58;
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

  // 4. Clipped Roadside Urban Hedges separating sidewalks from apartment lawns
  const hedgeGeo = registerBusVram(buildHedgeGeometry(), 'geometry', `warsaw-hedge-${lineId}`);
  const hedgeMat = registerBusVram(
    new THREE.MeshStandardMaterial({ color: 0x3f5e32, roughness: 0.88, metalness: 0.02 }),
    'material',
    `warsaw-hedge-mat-${lineId}`,
  );
  const hedgeMats: THREE.Matrix4[] = [];
  for (let s = 12; s < totalLen - 20; s += 24) {
    if (stops.some((st) => Math.abs(st.distanceM - s) < 22)) continue;
    const smp = sampleClamped(s);
    const cosY = Math.cos(smp.yawRad);
    const sinY = Math.sin(smp.yawRad);
    for (const side of [-1, 1] as const) {
      if (lineId === '175' && side === 1 && s < 145) continue;
      if (rand() > 0.58) continue;
      const lat = 11.4;
      dummy.position.set(smp.x + cosY * side * lat, smp.y + 0.06, smp.z - sinY * side * lat);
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
