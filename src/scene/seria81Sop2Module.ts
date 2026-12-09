import * as THREE from 'three';
import type { IColdDarkState } from '../domain/coldDarkSystem';
import type { ISop2State } from '../domain/types';
import type { IDisposableResource } from './shared/baseTrainConsist';
import { paintColdDarkScreenOverlay } from './shared/cabBootScreenPainter';
import { createCanvasTextureSurface } from './shared/canvasTextureFactory';

export interface IRetroSop2Display {
  update(sop2: ISop2State, coldDark?: IColdDarkState): void;
}

export function attachSeria81Sop2Display(
  group: THREE.Group,
  deskGreyMat: THREE.MeshStandardMaterial,
  _steelTrimMat: THREE.MeshStandardMaterial,
  maxAnisotropy: number,
  disposables: IDisposableResource[],
): IRetroSop2Display {
  const surface = createCanvasTextureSurface({ width: 256, height: 128, maxAnisotropy });
  const boxGeo = new THREE.BoxGeometry(0.24, 0.125, 0.06);
  const trimGeo = new THREE.BoxGeometry(0.255, 0.14, 0.015);
  const faceGeo = new THREE.PlaneGeometry(0.215, 0.105);
  const bezelMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.55, metalness: 0.45 });
  const faceMat = new THREE.MeshStandardMaterial({
    map: surface.texture, color: 0xffffff, emissiveMap: surface.texture, emissive: 0xffffff, emissiveIntensity: 0.52, roughness: 0.88, metalness: 0.02,
  });
  const unit = new THREE.Group();
  unit.position.set(0.58, -0.255, -0.89);
  unit.rotation.set(-0.22, -0.24, 0);
  const face = new THREE.Mesh(faceGeo, faceMat);
  face.position.set(0, 0, 0.036);
  const trim = new THREE.Mesh(trimGeo, bezelMat);
  trim.position.set(0, 0, 0.024);
  unit.add(new THREE.Mesh(boxGeo, deskGreyMat), trim, face);
  group.add(unit);
  disposables.push(boxGeo, trimGeo, faceGeo, bezelMat, faceMat, surface.texture);
  return createRetroSop2Updater(surface.ctx, surface.texture);
}

function createRetroSop2Updater(ctx: CanvasRenderingContext2D, texture: THREE.CanvasTexture): IRetroSop2Display {
  let lastKey = '';
  return {
    update(sop2: ISop2State, coldDark?: IColdDarkState): void {
      const cdKey = coldDark ? `${coldDark.enabled ? 1 : 0}:${coldDark.batteryOn ? 1 : 0}:${Math.round(coldDark.bootProgress * 20)}` : 'ok';
      const key = `${sop2.currentLimitKmh}:${sop2.targetLimitKmh ?? '-'}:${sop2.targetDistanceM ?? '-'}:${sop2.status}:${cdKey}`;
      if (key === lastKey) return;
      lastKey = key;
      if (coldDark && paintColdDarkScreenOverlay(ctx, 256, 128, coldDark, 'SOP-2')) {
        texture.needsUpdate = true;
        return;
      }
      paintRetroSop2Screen(ctx, sop2);
      texture.needsUpdate = true;
    },
  };
}

function drawArsLampCell(
  ctx: CanvasRenderingContext2D,
  x: number,
  w: number,
  label: string,
  litColor: string,
  isLit: boolean,
): void {
  ctx.fillStyle = isLit ? litColor : '#171c1f';
  ctx.fillRect(x, 12, w, 52);
  ctx.strokeStyle = isLit ? '#fef3c7' : '#374151';
  ctx.lineWidth = isLit ? 3 : 1.5;
  ctx.strokeRect(x, 12, w, 52);
  ctx.fillStyle = isLit ? '#090d10' : '#4b5563';
  ctx.font = 'bold 20px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w * 0.5, 38);
  ctx.textBaseline = 'alphabetic';
}

function paintRetroSop2Screen(ctx: CanvasRenderingContext2D, sop2: ISop2State): void {
  const bg = sop2.status === 'intervention' ? '#330808' : '#090f0d';
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = '#374151';
  ctx.lineWidth = 4;
  ctx.strokeRect(3, 3, 250, 122);
  const v = sop2.currentLimitKmh;
  const cells: ReadonlyArray<[string, string, boolean]> = [
    ['0', '#ef4444', v <= 10 || sop2.interventionActive],
    ['40', '#f59e0b', v > 10 && v <= 45],
    ['60', '#eab308', v > 45 && v <= 65],
    ['70', '#84cc16', v > 65 && v <= 75],
    ['80', '#22c55e', v > 75],
  ];
  cells.forEach(([lbl, col, lit], i) => drawArsLampCell(ctx, 10 + i * 48, 44, lbl, col, lit));
  ctx.fillStyle = sop2.status === 'intervention' ? '#fca5a5' : sop2.status === 'warning' ? '#fb923c' : '#fde68a';
  ctx.font = 'bold 16px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.fillText(sop2.interventionActive ? 'ARS STOP!' : `ARS Vmax ${v}`, 12, 102);
  ctx.textAlign = 'right';
  ctx.fillStyle = sop2.targetLimitKmh !== null ? '#facc15' : '#64748b';
  ctx.fillText(sop2.targetLimitKmh !== null ? `→${sop2.targetLimitKmh} (${sop2.targetDistanceM ?? 0}m)` : 'TOR WOLNY', 244, 102);
}
