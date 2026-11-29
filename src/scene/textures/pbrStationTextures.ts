import { createTextureCanvas, finalizeRepeatTexture } from './textureCanvasUtils';
import type { IPbrTextureSet, StationWallFinishKind } from './pbrEnvironmentTextures';

export function createGranitePlatformPbrSet(maxAnisotropy: number): IPbrTextureSet {
  const [cCol, col] = createTextureCanvas(256, 256);
  const [cBump, bump] = createTextureCanvas(256, 256);
  const [cRough, rough] = createTextureCanvas(256, 256);
  col.fillStyle = '#8b939f'; col.fillRect(0, 0, 256, 256);
  bump.fillStyle = '#8c8c8c'; bump.fillRect(0, 0, 256, 256);
  rough.fillStyle = '#5a5a5a'; rough.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 820; i += 1) {
    const x = (i * 47) % 256; const y = (i * 83) % 256;
    const s = 122 + ((i * 23) % 34);
    col.fillStyle = `rgb(${s}, ${s + 4}, ${s + 10})`; col.fillRect(x, y, 4, 4);
    const r = 72 + ((i * 17) % 36);
    rough.fillStyle = `rgb(${r}, ${r}, ${r})`; rough.fillRect(x, y, 5, 5);
  }
  col.strokeStyle = '#535b66'; col.lineWidth = 2;
  bump.strokeStyle = '#363636'; bump.lineWidth = 2;
  rough.strokeStyle = '#dedede'; rough.lineWidth = 3;
  for (let step = 0; step <= 256; step += 64) {
    [col, bump, rough].forEach((ctx) => {
      ctx.beginPath(); ctx.moveTo(step, 0); ctx.lineTo(step, 256); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, step); ctx.lineTo(256, step); ctx.stroke();
    });
  }
  const map = finalizeRepeatTexture(cCol, 2, 24, maxAnisotropy, true);
  const bumpMap = finalizeRepeatTexture(cBump, 2, 24, maxAnisotropy, false);
  const roughnessMap = finalizeRepeatTexture(cRough, 2, 24, maxAnisotropy, false);
  return { map, bumpMap, roughnessMap, dispose: () => { map.dispose(); bumpMap.dispose(); roughnessMap.dispose(); } };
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
  const [cCol, col] = createTextureCanvas(256, 256);
  const [cBump, bump] = createTextureCanvas(256, 256);
  const [cRough, rough] = createTextureCanvas(256, 256);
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
