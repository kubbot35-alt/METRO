import { createTextureCanvas, finalizeRepeatTexture } from './textureCanvasUtils';
import { getPolishedGranitePbrSet, getTactileWarningPbrSet } from './pbrProceduralLibrary';
import type { IPbrTextureSet, StationWallFinishKind } from './pbrEnvironmentTextures';

export function createGranitePlatformPbrSet(maxAnisotropy: number): IPbrTextureSet {
  return getPolishedGranitePbrSet(maxAnisotropy);
}

export function createTactileSafetyStripPbrSet(maxAnisotropy: number): IPbrTextureSet {
  return getTactileWarningPbrSet(maxAnisotropy);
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
