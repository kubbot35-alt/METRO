import { createTextureCanvas, finalizeRepeatTexture } from './textureCanvasUtils';
import type { IPbrTextureSet, StationWallFinishKind } from './pbrEnvironmentTextures';

function paintGraniteMineralSpeckles(
  col: CanvasRenderingContext2D,
  bump: CanvasRenderingContext2D,
  rough: CanvasRenderingContext2D,
): void {
  col.fillStyle = '#8b93a0'; col.fillRect(0, 0, 512, 512);
  bump.fillStyle = '#888888'; bump.fillRect(0, 0, 512, 512);
  rough.fillStyle = '#424242'; rough.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 3600; i += 1) {
    const x = (i * 89 + 13) % 512;
    const y = (i * 157 + 29) % 512;
    const s = 112 + ((i * 29) % 48);
    const sz = 2 + (i % 4);
    col.fillStyle = `rgb(${s}, ${s + 4}, ${s + 11})`; col.fillRect(x, y, sz, sz);
    const b = 122 + ((i * 17) % 24);
    bump.fillStyle = `rgb(${b}, ${b}, ${b})`; bump.fillRect(x, y, sz, sz);
    const r = 46 + ((i * 23) % 44);
    rough.fillStyle = `rgb(${r}, ${r}, ${r})`; rough.fillRect(x, y, sz + 1, sz + 1);
  }
}

function paintGraniteTileJoints(
  col: CanvasRenderingContext2D,
  bump: CanvasRenderingContext2D,
  rough: CanvasRenderingContext2D,
): void {
  col.strokeStyle = '#48505c'; col.lineWidth = 2.5;
  bump.strokeStyle = '#242424'; bump.lineWidth = 3;
  rough.strokeStyle = '#e6e6e6'; rough.lineWidth = 4;
  for (let step = 0; step <= 512; step += 128) {
    [col, bump, rough].forEach((ctx) => {
      ctx.beginPath(); ctx.moveTo(step, 0); ctx.lineTo(step, 512); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, step); ctx.lineTo(512, step); ctx.stroke();
    });
  }
  col.strokeStyle = 'rgba(226, 232, 240, 0.16)'; col.lineWidth = 1.5;
  for (let step = 2; step < 512; step += 128) {
    col.beginPath(); col.moveTo(step, 0); col.lineTo(step, 512); col.stroke();
    col.beginPath(); col.moveTo(0, step); col.lineTo(512, step); col.stroke();
  }
}

function writeSobelNormalPixel(src: Uint8ClampedArray, dst: Uint8ClampedArray, w: number, h: number, x: number, y: number, strength: number): void {
  const xm = (x - 1 + w) % w; const xp = (x + 1) % w;
  const ym = (y - 1 + h) % h; const yp = (y + 1) % h;
  const dx = (src[(y * w + xp) * 4] - src[(y * w + xm) * 4]) * (strength / 255);
  const dy = (src[(yp * w + x) * 4] - src[(ym * w + x) * 4]) * (strength / 255);
  const invLen = 1 / Math.hypot(-dx, -dy, 1);
  const idx = (y * w + x) * 4;
  dst[idx] = Math.round((-dx * invLen * 0.5 + 0.5) * 255);
  dst[idx + 1] = Math.round((-dy * invLen * 0.5 + 0.5) * 255);
  dst[idx + 2] = Math.round((invLen * 0.5 + 0.5) * 255);
  dst[idx + 3] = 255;
}

function buildNormalCanvasFromHeight(heightCanvas: HTMLCanvasElement, strength: number): HTMLCanvasElement {
  const w = heightCanvas.width; const h = heightCanvas.height;
  const src = heightCanvas.getContext('2d')!.getImageData(0, 0, w, h).data;
  const out = document.createElement('canvas');
  out.width = w; out.height = h;
  const outCtx = out.getContext('2d')!;
  const dstImg = outCtx.createImageData(w, h);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) writeSobelNormalPixel(src, dstImg.data, w, h, x, y, strength);
  }
  outCtx.putImageData(dstImg, 0, 0);
  return out;
}

export function createGranitePlatformPbrSet(maxAnisotropy: number): IPbrTextureSet {
  const [cCol, col] = createTextureCanvas(512, 512, 2);
  const [cBump, bump] = createTextureCanvas(512, 512, 2);
  const [cRough, rough] = createTextureCanvas(512, 512, 2);
  paintGraniteMineralSpeckles(col, bump, rough);
  paintGraniteTileJoints(col, bump, rough);
  const cNorm = buildNormalCanvasFromHeight(cBump, 2.2);
  const map = finalizeRepeatTexture(cCol, 2, 24, maxAnisotropy, true);
  const bumpMap = finalizeRepeatTexture(cBump, 2, 24, maxAnisotropy, false);
  const normalMap = finalizeRepeatTexture(cNorm, 2, 24, maxAnisotropy, false);
  const roughnessMap = finalizeRepeatTexture(cRough, 2, 24, maxAnisotropy, false);
  return {
    map,
    bumpMap,
    normalMap,
    roughnessMap,
    dispose: () => { map.dispose(); bumpMap.dispose(); normalMap.dispose(); roughnessMap.dispose(); },
  };
}

export function createTactileSafetyStripPbrSet(maxAnisotropy: number): IPbrTextureSet {
  const [cCol, col] = createTextureCanvas(128, 128);
  const [cBump, bump] = createTextureCanvas(128, 128);
  const [cRough, rough] = createTextureCanvas(128, 128);
  col.fillStyle = '#eab308'; col.fillRect(0, 0, 128, 128);
  bump.fillStyle = '#707070'; bump.fillRect(0, 0, 128, 128);
  rough.fillStyle = '#c8c8c8'; rough.fillRect(0, 0, 128, 128);
  for (let y = 16; y < 128; y += 24) {
    for (let x = 16; x < 128; x += 24) {
      col.fillStyle = '#fde047'; col.beginPath(); col.arc(x, y, 6.5, 0, Math.PI * 2); col.fill();
      bump.fillStyle = '#f5f5f5'; bump.beginPath(); bump.arc(x, y, 7, 0, Math.PI * 2); bump.fill();
      rough.fillStyle = '#909090'; rough.beginPath(); rough.arc(x, y, 6.5, 0, Math.PI * 2); rough.fill();
    }
  }
  const map = finalizeRepeatTexture(cCol, 1, 68, maxAnisotropy, true);
  const bumpMap = finalizeRepeatTexture(cBump, 1, 68, maxAnisotropy, false);
  const roughnessMap = finalizeRepeatTexture(cRough, 1, 68, maxAnisotropy, false);
  return { map, bumpMap, roughnessMap, dispose: () => { map.dispose(); bumpMap.dispose(); roughnessMap.dispose(); } };
}

export function createStationWallPbrSet(
  accentHex: number,
  maxAnisotropy: number,
  wallBaseHex: number | undefined,
  finish: StationWallFinishKind,
): IPbrTextureSet {
  const [cCol, col] = createTextureCanvas(256, 256, 2);
  const [cBump, bump] = createTextureCanvas(256, 256, 2);
  const [cRough, rough] = createTextureCanvas(256, 256, 2);
  const baseCss = wallBaseHex !== undefined ? `#${wallBaseHex.toString(16).padStart(6, '0')}` : '#cfd6de';
  col.fillStyle = baseCss; col.fillRect(0, 0, 256, 256);
  bump.fillStyle = '#808080'; bump.fillRect(0, 0, 256, 256);
  rough.fillStyle = finish === 'brushed_steel' ? '#464646' : finish === 'ceramic_tile' ? '#383838' : '#969696';
  rough.fillRect(0, 0, 256, 256);
  paintWallFinishDetail(col, bump, rough, finish);
  paintWallAccentBand(col, bump, rough, accentHex);
  const map = finalizeRepeatTexture(cCol, 16, 1, maxAnisotropy, true);
  const bumpMap = finalizeRepeatTexture(cBump, 16, 1, maxAnisotropy, false);
  const roughnessMap = finalizeRepeatTexture(cRough, 16, 1, maxAnisotropy, false);
  return { map, bumpMap, roughnessMap, dispose: () => { map.dispose(); bumpMap.dispose(); roughnessMap.dispose(); } };
}

function paintWallFinishDetail(col: CanvasRenderingContext2D, bump: CanvasRenderingContext2D, rough: CanvasRenderingContext2D, finish: StationWallFinishKind): void {
  if (finish === 'ceramic_tile') {
    col.strokeStyle = 'rgba(15, 23, 42, 0.25)'; col.lineWidth = 2;
    bump.strokeStyle = '#383838'; bump.lineWidth = 2;
    rough.strokeStyle = '#e5e5e5'; rough.lineWidth = 3;
    for (let x = 0; x <= 256; x += 32) { [col, bump, rough].forEach((c) => { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 256); c.stroke(); }); }
    for (let y = 0; y <= 256; y += 32) { [col, bump, rough].forEach((c) => { c.beginPath(); c.moveTo(0, y); c.lineTo(256, y); c.stroke(); }); }
    return;
  }
  if (finish === 'brushed_steel') {
    for (let y = 0; y < 256; y += 2) {
      const s = 175 + ((y * 13) % 34);
      col.fillStyle = `rgba(${s}, ${s + 5}, ${s + 12}, 0.28)`; col.fillRect(0, y, 256, 1);
      bump.fillStyle = y % 4 === 0 ? '#929292' : '#707070'; bump.fillRect(0, y, 256, 1);
    }
  }
  col.strokeStyle = 'rgba(15, 23, 42, 0.26)'; col.lineWidth = 3;
  bump.strokeStyle = '#2d2d2d'; bump.lineWidth = 3;
  rough.strokeStyle = '#d4d4d4'; rough.lineWidth = 3;
  for (let x = 0; x <= 256; x += 64) { [col, bump, rough].forEach((c) => { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 256); c.stroke(); }); }
}

function paintWallAccentBand(col: CanvasRenderingContext2D, bump: CanvasRenderingContext2D, rough: CanvasRenderingContext2D, accentHex: number): void {
  col.fillStyle = 'rgba(15, 23, 42, 0.24)'; col.fillRect(0, 0, 256, 36);
  col.fillStyle = `#${accentHex.toString(16).padStart(6, '0')}`; col.fillRect(0, 102, 256, 44);
  col.fillStyle = 'rgba(255, 255, 255, 0.22)'; col.fillRect(0, 102, 256, 4);
  col.fillStyle = '#1e293b'; col.fillRect(0, 224, 256, 32);
  bump.fillStyle = '#b0b0b0'; bump.fillRect(0, 102, 256, 44);
  rough.fillStyle = '#2c2c2c'; rough.fillRect(0, 102, 256, 44);
}
