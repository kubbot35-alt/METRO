import * as THREE from 'three';
import { getConcreteTubbingPbrSet, getRailwayBallastPbrSet } from './pbrProceduralLibrary';
import { createTextureCanvas, finalizeRepeatTexture } from './textureCanvasUtils';

export interface IPbrTextureSet {
  readonly map: THREE.Texture;
  readonly bumpMap: THREE.Texture;
  readonly normalMap?: THREE.Texture;
  readonly roughnessMap: THREE.Texture;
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
  return getConcreteTubbingPbrSet(maxAnisotropy);
}

export function createTrackBallastPbrSet(maxAnisotropy: number, repeatY = 1): IPbrTextureSet {
  return getRailwayBallastPbrSet(maxAnisotropy, repeatY);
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
