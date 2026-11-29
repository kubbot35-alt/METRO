import * as THREE from 'three';
import { createTextureCanvas, finalizeRepeatTexture } from './textureCanvasUtils';

export interface IPbrTextureSet {
  readonly map: THREE.CanvasTexture;
  readonly bumpMap: THREE.CanvasTexture;
  readonly normalMap?: THREE.CanvasTexture;
  readonly roughnessMap: THREE.CanvasTexture;
  dispose(): void;
}

export type StationWallFinishKind = 'composite' | 'brushed_steel' | 'ceramic_tile';

export function resolveStationWallFinish(stationName: string, lineId: string): StationWallFinishKind {
  if (lineId === 'M2') return 'composite';
  let hash = 0;
  for (let i = 0; i < stationName.length; i += 1) hash = (hash * 31 + stationName.charCodeAt(i)) | 0;
  const pick = Math.abs(hash) % 3;
  return pick === 0 ? 'ceramic_tile' : pick === 1 ? 'brushed_steel' : 'composite';
}

export function createTunnelTubingPbrSet(maxAnisotropy: number): IPbrTextureSet {
  const [cCol, col] = createTextureCanvas(256, 256, 2);
  const [cBump, bump] = createTextureCanvas(256, 256, 2);
  const [cRough, rough] = createTextureCanvas(256, 256, 2);
  col.fillStyle = '#252a33'; col.fillRect(0, 0, 256, 256);
  bump.fillStyle = '#808080'; bump.fillRect(0, 0, 256, 256);
  rough.fillStyle = '#d6d6d6'; rough.fillRect(0, 0, 256, 256);
  paintConcretePoresAndStreaks(col, bump, rough);
  paintTubingRingSeamsAndBolts(col, bump, rough);
  const map = finalizeRepeatTexture(cCol, 1, 1, maxAnisotropy, true);
  const bumpMap = finalizeRepeatTexture(cBump, 1, 1, maxAnisotropy, false);
  const roughnessMap = finalizeRepeatTexture(cRough, 1, 1, maxAnisotropy, false);
  return { map, bumpMap, roughnessMap, dispose: () => { map.dispose(); bumpMap.dispose(); roughnessMap.dispose(); } };
}

function paintConcretePoresAndStreaks(col: CanvasRenderingContext2D, bump: CanvasRenderingContext2D, rough: CanvasRenderingContext2D): void {
  for (let i = 0; i < 2400; i += 1) {
    const x = (i * 53 + 11) % 256; const y = (i * 97 + 7) % 256;
    const s = 31 + ((i * 23) % 16);
    col.fillStyle = `rgb(${s}, ${s + 3}, ${s + 7})`; col.fillRect(x, y, 2, 2);
    const b = 116 + ((i * 29) % 26);
    bump.fillStyle = `rgb(${b}, ${b}, ${b})`; bump.fillRect(x, y, 2, 2);
  }
  for (let k = 0; k < 10; k += 1) {
    const sx = (k * 47 + 19) % 244; const sy = (k * 61) % 180; const h = 42 + (k % 3) * 20;
    const g = col.createLinearGradient(sx, sy, sx, sy + h);
    g.addColorStop(0, k % 2 === 0 ? 'rgba(110, 56, 24, 0.24)' : 'rgba(15, 19, 25, 0.3)');
    g.addColorStop(1, 'rgba(15, 19, 25, 0)');
    col.fillStyle = g; col.fillRect(sx, sy, 4 + (k % 4), h);
    rough.fillStyle = k % 2 === 0 ? '#4a4a4a' : '#2e2e2e';
    rough.fillRect(sx - 1, sy, 6 + (k % 4), h);
  }
}

function paintTubingRingSeamsAndBolts(col: CanvasRenderingContext2D, bump: CanvasRenderingContext2D, rough: CanvasRenderingContext2D): void {
  col.strokeStyle = '#11151c'; col.lineWidth = 3;
  bump.strokeStyle = '#303030'; bump.lineWidth = 3;
  rough.strokeStyle = '#404040'; rough.lineWidth = 4;
  [2, 130].forEach((rx) => {
    [2, 130].forEach((ry) => {
      col.strokeRect(rx, ry, 124, 124);
      bump.strokeRect(rx, ry, 124, 124);
      rough.strokeRect(rx, ry, 124, 124);
    });
  });
  col.fillStyle = '#4b5563'; bump.fillStyle = '#dcdcdc';
  [14, 114, 142, 242].forEach((bx) => {
    [16, 64, 112, 144, 192, 240].forEach((by) => { col.fillRect(bx, by, 3, 3); bump.fillRect(bx, by, 3, 3); });
  });
}

export function createTrackBallastPbrSet(maxAnisotropy: number, repeatY = 1): IPbrTextureSet {
  const [cCol, col] = createTextureCanvas(256, 256, 2);
  const [cBump, bump] = createTextureCanvas(256, 256, 2);
  const [cRough, rough] = createTextureCanvas(256, 256, 2);
  col.fillStyle = '#1d1f24'; col.fillRect(0, 0, 256, 256);
  bump.fillStyle = '#707070'; bump.fillRect(0, 0, 256, 256);
  rough.fillStyle = '#e6e6e6'; rough.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 1650; i += 1) {
    const x = (i * 71) % 256; const y = (i * 43) % 256;
    const v = 24 + ((i * 29) % 34);
    col.fillStyle = `rgb(${v + 5}, ${v + 2}, ${v})`; col.fillRect(x, y, 4, 4);
    const b = 85 + ((i * 53) % 130);
    bump.fillStyle = `rgb(${b}, ${b}, ${b})`; bump.fillRect(x, y, 4, 4);
  }
  // Dark grease & oil stains along track centerline
  const grad = col.createLinearGradient(76, 0, 180, 0);
  grad.addColorStop(0, 'rgba(8, 10, 14, 0)'); grad.addColorStop(0.5, 'rgba(7, 9, 12, 0.72)'); grad.addColorStop(1, 'rgba(8, 10, 14, 0)');
  col.fillStyle = grad; col.fillRect(76, 0, 104, 256);
  rough.fillStyle = '#484848'; rough.fillRect(98, 0, 60, 256);
  const map = finalizeRepeatTexture(cCol, 2, repeatY, maxAnisotropy, true);
  const bumpMap = finalizeRepeatTexture(cBump, 2, repeatY, maxAnisotropy, false);
  const roughnessMap = finalizeRepeatTexture(cRough, 2, repeatY, maxAnisotropy, false);
  return { map, bumpMap, roughnessMap, dispose: () => { map.dispose(); bumpMap.dispose(); roughnessMap.dispose(); } };
}

export function createSleeperConcretePbrSet(maxAnisotropy: number): IPbrTextureSet {
  const [cCol, col] = createTextureCanvas(128, 64);
  const [cBump, bump] = createTextureCanvas(128, 64);
  const [cRough, rough] = createTextureCanvas(128, 64);
  col.fillStyle = '#43413e'; col.fillRect(0, 0, 128, 64);
  bump.fillStyle = '#828282'; bump.fillRect(0, 0, 128, 64);
  rough.fillStyle = '#dcdcdc'; rough.fillRect(0, 0, 128, 64);
  for (let i = 0; i < 380; i += 1) {
    const v = 50 + ((i * 19) % 28);
    col.fillStyle = `rgb(${v + 4}, ${v + 2}, ${v})`; col.fillRect((i * 37) % 128, (i * 23) % 64, 3, 2);
    const b = 100 + ((i * 31) % 60);
    bump.fillStyle = `rgb(${b}, ${b}, ${b})`; bump.fillRect((i * 37) % 128, (i * 23) % 64, 3, 2);
  }
  // Rusty rail clip plates & center oil stain
  col.fillStyle = 'rgba(120, 56, 22, 0.55)'; col.fillRect(22, 0, 14, 64); col.fillRect(92, 0, 14, 64);
  col.fillStyle = 'rgba(14, 16, 20, 0.5)'; col.fillRect(50, 0, 28, 64);
  rough.fillStyle = '#606060'; rough.fillRect(50, 0, 28, 64);
  const map = finalizeRepeatTexture(cCol, 1, 1, maxAnisotropy, true);
  const bumpMap = finalizeRepeatTexture(cBump, 1, 1, maxAnisotropy, false);
  const roughnessMap = finalizeRepeatTexture(cRough, 1, 1, maxAnisotropy, false);
  return { map, bumpMap, roughnessMap, dispose: () => { map.dispose(); bumpMap.dispose(); roughnessMap.dispose(); } };
}
