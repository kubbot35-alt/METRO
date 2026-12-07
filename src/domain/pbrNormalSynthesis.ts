/**
 * Pure deterministic procedural noise and tangent-space Sobel normal synthesis.
 * Decoupled from DOM/WebGL so it can be unit-tested directly in Node.
 */

export interface IHeightFieldGrid {
  readonly width: number;
  readonly height: number;
  readonly data: Float32Array;
}

export function hashNoise2D(ix: number, iy: number, seed: number): number {
  let n = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(seed, 1442695041);
  n = (n ^ (n >>> 13)) | 0;
  n = Math.imul(n, 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}

export function valueNoiseTileable2D(
  u: number,
  v: number,
  periodX: number,
  periodY: number,
  seed: number,
): number {
  const fx = u * periodX;
  const fy = v * periodY;
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const tx = fx - x0;
  const ty = fy - y0;
  const sx = tx * tx * (3 - 2 * tx);
  const sy = ty * ty * (3 - 2 * ty);

  const ix0 = ((x0 % periodX) + periodX) % periodX;
  const ix1 = (ix0 + 1) % periodX;
  const iy0 = ((y0 % periodY) + periodY) % periodY;
  const iy1 = (iy0 + 1) % periodY;

  const n00 = hashNoise2D(ix0, iy0, seed);
  const n10 = hashNoise2D(ix1, iy0, seed);
  const n01 = hashNoise2D(ix0, iy1, seed);
  const n11 = hashNoise2D(ix1, iy1, seed);

  const nx0 = n00 + (n10 - n00) * sx;
  const nx1 = n01 + (n11 - n01) * sx;
  return nx0 + (nx1 - nx0) * sy;
}

export function fbmTileable2D(
  u: number,
  v: number,
  basePeriod: number,
  octaves: number,
  seed: number,
): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let period = basePeriod;
  for (let o = 0; o < octaves; o += 1) {
    sum += valueNoiseTileable2D(u, v, period, period, seed + o * 97) * amp;
    norm += amp;
    amp *= 0.5;
    period *= 2;
  }
  return norm > 0 ? sum / norm : 0.5;
}

export function clampByte(value: number): number {
  if (value <= 0) return 0;
  if (value >= 255) return 255;
  return Math.round(value);
}

/**
 * Computes a seamlessly wrapping OpenGL tangent-space RGBA normal buffer
 * from a normalized [0..1] heightfield using a 3x3 Sobel filter.
 */
export function synthesizeSobelNormalBuffer(
  heightField: Float32Array,
  width: number,
  height: number,
  strength: number,
): Uint8Array {
  const out = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y += 1) {
    const ym = (y - 1 + height) % height;
    const yp = (y + 1) % height;
    const rowM = ym * width;
    const row0 = y * width;
    const rowP = yp * width;
    for (let x = 0; x < width; x += 1) {
      const xm = (x - 1 + width) % width;
      const xp = (x + 1) % width;
      const tl = heightField[rowM + xm];
      const t = heightField[rowM + x];
      const tr = heightField[rowM + xp];
      const l = heightField[row0 + xm];
      const r = heightField[row0 + xp];
      const bl = heightField[rowP + xm];
      const b = heightField[rowP + x];
      const br = heightField[rowP + xp];

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const invLen = 1 / Math.hypot(-dx, -dy, 1);
      const idx = (row0 + x) * 4;
      out[idx] = clampByte((-dx * invLen * 0.5 + 0.5) * 255);
      out[idx + 1] = clampByte((-dy * invLen * 0.5 + 0.5) * 255);
      out[idx + 2] = clampByte((invLen * 0.5 + 0.5) * 255);
      out[idx + 3] = 255;
    }
  }
  return out;
}
