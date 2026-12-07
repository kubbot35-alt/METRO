import { clampByte, fbmTileable2D, hashNoise2D, synthesizeSobelNormalBuffer } from '../../domain/pbrNormalSynthesis';

export interface IRawPbrBuffers {
  readonly size: number;
  readonly albedo: Uint8Array;
  readonly normal: Uint8Array;
  readonly roughness: Uint8Array;
  readonly height: Uint8Array;
}

function packHeightBytes(heightField: Float32Array): Uint8Array {
  const out = new Uint8Array(heightField.length * 4);
  for (let i = 0; i < heightField.length; i += 1) {
    const v = clampByte(heightField[i] * 255);
    out[i * 4] = v;
    out[i * 4 + 1] = v;
    out[i * 4 + 2] = v;
    out[i * 4 + 3] = 255;
  }
  return out;
}

/**
 * 1. Architectural concrete & TBM tunnel tubbing rings (1024px)
 *    Pores, vertical moisture streaks, formwork lines, tubbing segment seams & bolt pockets.
 */
export function buildConcreteTubbingBuffers(size = 1024): IRawPbrBuffers {
  const n = size * size;
  const albedo = new Uint8Array(n * 4);
  const roughness = new Uint8Array(n * 4);
  const heightField = new Float32Array(n);

  for (let y = 0; y < size; y += 1) {
    const v = y / size;
    const row = y * size;
    const seamY = (y % (size / 2)) < 7 || (y % (size / 2)) > (size / 2 - 4);
    for (let x = 0; x < size; x += 1) {
      const u = x / size;
      const seamX = (x % (size / 2)) < 7 || (x % (size / 2)) > (size / 2 - 4);
      const macro = fbmTileable2D(u, v, 8, 3, 11);
      const pore = hashNoise2D(x >> 1, y >> 1, 37);
      const streak = fbmTileable2D(u * 4, v * 0.5, 8, 2, 73);
      const boltCellX = (x % (size / 2));
      const boltCellY = (y % (size / 4));
      const isBolt = Math.hypot(boltCellX - 38, boltCellY - 64) < 11
        || Math.hypot(boltCellX - (size / 2 - 38), boltCellY - 64) < 11;

      let h = 0.54 + (macro - 0.5) * 0.22 + (pore < 0.08 ? -0.18 : (pore - 0.5) * 0.07);
      let base = 42 + macro * 18 + (pore - 0.5) * 8;
      let rVal = 212 + (macro - 0.5) * 28;

      if (streak > 0.66) {
        const damp = (streak - 0.66) * 2.4;
        base -= damp * 14;
        rVal -= damp * 95;
      }
      if (seamX || seamY) {
        h = 0.14;
        base = 17;
        rVal = 110;
      } else if (isBolt) {
        h = 0.86;
        base = 76;
        rVal = 135;
      }

      const idx = (row + x) * 4;
      heightField[row + x] = Math.max(0, Math.min(1, h));
      albedo[idx] = clampByte(base);
      albedo[idx + 1] = clampByte(base + 3);
      albedo[idx + 2] = clampByte(base + 7);
      albedo[idx + 3] = 255;
      const rb = clampByte(rVal);
      roughness[idx] = rb; roughness[idx + 1] = rb; roughness[idx + 2] = rb; roughness[idx + 3] = 255;
    }
  }
  return {
    size,
    albedo,
    normal: synthesizeSobelNormalBuffer(heightField, size, size, 3.2),
    roughness,
    height: packHeightBytes(heightField),
  };
}

/**
 * 2. Polished station granite slabs (1024px)
 *    Multi-mineral crystalline grain, beveled slab grid joints, subtle glossy roughness variation.
 */
export function buildPolishedGraniteBuffers(size = 1024): IRawPbrBuffers {
  const n = size * size;
  const albedo = new Uint8Array(n * 4);
  const roughness = new Uint8Array(n * 4);
  const heightField = new Float32Array(n);
  const tile = size / 4;

  for (let y = 0; y < size; y += 1) {
    const v = y / size;
    const row = y * size;
    const ty = y % tile;
    const seamY = ty < 4 || ty > tile - 3;
    const bevelY = ty < 8 || ty > tile - 7;
    for (let x = 0; x < size; x += 1) {
      const u = x / size;
      const tx = x % tile;
      const seamX = tx < 4 || tx > tile - 3;
      const bevelX = tx < 8 || tx > tile - 7;

      const tileSeed = (Math.floor(x / tile) * 7 + Math.floor(y / tile) * 13) % 5;
      const vein = fbmTileable2D(u, v, 10, 3, 101);
      const speck = hashNoise2D(x >> 1, y >> 1, 211);
      const micro = hashNoise2D(x, y, 307);

      let tone = 132 + tileSeed * 3 + (vein - 0.5) * 32;
      if (speck > 0.84) tone += 24;
      else if (speck < 0.14) tone -= 26;
      let h = 0.62 + (vein - 0.5) * 0.08 + (micro - 0.5) * 0.05;
      let rVal = 64 + (vein - 0.5) * 34 + (speck < 0.2 ? 32 : 0);

      if (seamX || seamY) {
        h = 0.12;
        tone = 64;
        rVal = 225;
      } else if (bevelX || bevelY) {
        h = 0.44;
        tone += 10;
        rVal = 115;
      }

      const idx = (row + x) * 4;
      heightField[row + x] = Math.max(0, Math.min(1, h));
      albedo[idx] = clampByte(tone);
      albedo[idx + 1] = clampByte(tone + 4);
      albedo[idx + 2] = clampByte(tone + 10);
      albedo[idx + 3] = 255;
      const rb = clampByte(rVal);
      roughness[idx] = rb; roughness[idx + 1] = rb; roughness[idx + 2] = rb; roughness[idx + 3] = 255;
    }
  }
  return {
    size,
    albedo,
    normal: synthesizeSobelNormalBuffer(heightField, size, size, 2.4),
    roughness,
    height: packHeightBytes(heightField),
  };
}

/**
 * 3. Angular crushed railway ballast (1024px)
 *    Dense faceted gravel stones with strong relief normalMap and centerline oil/grease darkening.
 */
export function buildRailwayBallastBuffers(size = 1024): IRawPbrBuffers {
  const n = size * size;
  const albedo = new Uint8Array(n * 4);
  const roughness = new Uint8Array(n * 4);
  const heightField = new Float32Array(n);
  const cellDiv = 48;

  for (let y = 0; y < size; y += 1) {
    const v = y / size;
    const row = y * size;
    for (let x = 0; x < size; x += 1) {
      const u = x / size;
      const gx = u * cellDiv;
      const gy = v * cellDiv;
      const cx = Math.floor(gx);
      const cy = Math.floor(gy);
      let minDist = 9;
      let stoneHash = 0.5;
      for (let oy = -1; oy <= 1; oy += 1) {
        const ny = ((cy + oy) % cellDiv + cellDiv) % cellDiv;
        for (let ox = -1; ox <= 1; ox += 1) {
          const nx = ((cx + ox) % cellDiv + cellDiv) % cellDiv;
          const jx = ox + hashNoise2D(nx, ny, 41) - (gx - cx);
          const jy = oy + hashNoise2D(nx, ny, 89) - (gy - cy);
          const d = jx * jx + jy * jy;
          if (d < minDist) {
            minDist = d;
            stoneHash = hashNoise2D(nx, ny, 157);
          }
        }
      }
      const stoneProfile = Math.max(0, 1 - Math.sqrt(minDist) * 1.15);
      const fine = hashNoise2D(x >> 1, y >> 1, 503);
      const h = 0.12 + stoneProfile * 0.72 + (fine - 0.5) * 0.12;
      const centerDist = Math.abs(u - 0.5) * 2;
      const oilMask = centerDist < 0.34 ? (1 - centerDist / 0.34) * 0.52 : 0;

      const base = (30 + stoneHash * 36 + stoneProfile * 18) * (1 - oilMask);
      const rVal = 232 - oilMask * 140 - stoneProfile * 18;
      const idx = (row + x) * 4;
      heightField[row + x] = Math.max(0, Math.min(1, h));
      albedo[idx] = clampByte(base + 5);
      albedo[idx + 1] = clampByte(base + 2);
      albedo[idx + 2] = clampByte(base);
      albedo[idx + 3] = 255;
      const rb = clampByte(rVal);
      roughness[idx] = rb; roughness[idx + 1] = rb; roughness[idx + 2] = rb; roughness[idx + 3] = 255;
    }
  }
  return {
    size,
    albedo,
    normal: synthesizeSobelNormalBuffer(heightField, size, size, 4.4),
    roughness,
    height: packHeightBytes(heightField),
  };
}

/**
 * 4. Corrugated steel ribs (Seria 81) & fine brushed metal (1024px)
 */
export function buildCorrugatedMetalBuffers(size = 1024): IRawPbrBuffers {
  const n = size * size;
  const albedo = new Uint8Array(n * 4);
  const roughness = new Uint8Array(n * 4);
  const heightField = new Float32Array(n);

  for (let y = 0; y < size; y += 1) {
    const row = y * size;
    const phase = ((y % 48) / 48) * Math.PI * 2;
    const rib = Math.pow(Math.max(0, Math.sin(phase)), 0.75);
    const groove = Math.sin(phase) < -0.55 ? -0.18 : 0;
    const brushLine = hashNoise2D(0, y, 701);
    for (let x = 0; x < size; x += 1) {
      const micro = hashNoise2D(x >> 2, y, 733);
      const h = Math.max(0, Math.min(1, 0.34 + rib * 0.58 + groove + (micro - 0.5) * 0.03));
      const shade = 216 + rib * 28 + (brushLine - 0.5) * 14;
      const rVal = 62 + (1 - rib) * 58 + (micro - 0.5) * 16;
      const idx = (row + x) * 4;
      heightField[row + x] = h;
      albedo[idx] = clampByte(shade);
      albedo[idx + 1] = clampByte(shade);
      albedo[idx + 2] = clampByte(shade + 4);
      albedo[idx + 3] = 255;
      const rb = clampByte(rVal);
      roughness[idx] = rb; roughness[idx + 1] = rb; roughness[idx + 2] = rb; roughness[idx + 3] = 255;
    }
  }
  return {
    size,
    albedo,
    normal: synthesizeSobelNormalBuffer(heightField, size, size, 4.6),
    roughness,
    height: packHeightBytes(heightField),
  };
}

/**
 * 5. Anti-slip floor & raised tactile yellow platform warning studs (1024px)
 */
export function buildTactileWarningBuffers(size = 1024): IRawPbrBuffers {
  const n = size * size;
  const albedo = new Uint8Array(n * 4);
  const roughness = new Uint8Array(n * 4);
  const heightField = new Float32Array(n);
  const spacing = size / 8;
  const radius = spacing * 0.31;

  for (let y = 0; y < size; y += 1) {
    const row = y * size;
    const cy = (y % spacing) - spacing * 0.5;
    for (let x = 0; x < size; x += 1) {
      const cx = (x % spacing) - spacing * 0.5;
      const dist = Math.hypot(cx, cy);
      const grain = hashNoise2D(x >> 1, y >> 1, 829);
      let dome = 0;
      if (dist < radius) {
        const t = dist / radius;
        dome = Math.sqrt(Math.max(0, 1 - t * t));
      }
      const h = 0.25 + dome * 0.72 + (grain - 0.5) * 0.05;
      const rCol = 234 + dome * 20 - (grain - 0.5) * 10;
      const gCol = 179 + dome * 42 - (grain - 0.5) * 8;
      const bCol = 8 + dome * 52;
      const rVal = 205 - dome * 88 + (grain - 0.5) * 18;

      const idx = (row + x) * 4;
      heightField[row + x] = Math.max(0, Math.min(1, h));
      albedo[idx] = clampByte(rCol);
      albedo[idx + 1] = clampByte(gCol);
      albedo[idx + 2] = clampByte(bCol);
      albedo[idx + 3] = 255;
      const rb = clampByte(rVal);
      roughness[idx] = rb; roughness[idx + 1] = rb; roughness[idx + 2] = rb; roughness[idx + 3] = 255;
    }
  }
  return {
    size,
    albedo,
    normal: synthesizeSobelNormalBuffer(heightField, size, size, 4.2),
    roughness,
    height: packHeightBytes(heightField),
  };
}
