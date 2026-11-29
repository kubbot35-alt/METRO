import * as THREE from 'three';
import { computeLensGlareIntensity } from '../../domain/graphicsCalibration';
import { enforceCrispTextureFiltering } from '../shared/textureSharpness';

export interface ITrainHeadlightGlareRig {
  update(distanceM: number, outdoorBlend: number, headlightsOn: boolean): void;
  dispose(): void;
}

export function createAnamorphicGlareTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const core = ctx.createRadialGradient(128, 128, 2, 128, 128, 122);
    core.addColorStop(0, 'rgba(255, 255, 255, 1.0)');
    core.addColorStop(0.14, 'rgba(240, 248, 255, 0.82)');
    core.addColorStop(0.38, 'rgba(200, 230, 255, 0.24)');
    core.addColorStop(1, 'rgba(180, 220, 255, 0.0)');
    ctx.fillStyle = core;
    ctx.fillRect(0, 0, 256, 256);

    const streak = ctx.createLinearGradient(8, 128, 248, 128);
    streak.addColorStop(0, 'rgba(200, 232, 255, 0)');
    streak.addColorStop(0.35, 'rgba(225, 242, 255, 0.26)');
    streak.addColorStop(0.5, 'rgba(255, 255, 255, 0.65)');
    streak.addColorStop(0.65, 'rgba(225, 242, 255, 0.26)');
    streak.addColorStop(1, 'rgba(200, 232, 255, 0)');
    ctx.fillStyle = streak;
    ctx.fillRect(8, 121, 240, 14);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  enforceCrispTextureFiltering(tex, maxAnisotropy);
  return tex;
}

export function attachTrainHeadlightGlareSprites(
  parent: THREE.Group,
  maxAnisotropy: number,
  colorHex = 0xfff4d8,
  frontZ = -0.32,
): ITrainHeadlightGlareRig {
  const tex = createAnamorphicGlareTexture(maxAnisotropy);
  const mat = new THREE.SpriteMaterial({
    map: tex,
    color: colorHex,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    fog: false,
  });
  const left = new THREE.Sprite(mat);
  left.position.set(-0.88, 1.56, frontZ);
  const right = new THREE.Sprite(mat);
  right.position.set(0.88, 1.56, frontZ);
  left.visible = false;
  right.visible = false;
  parent.add(left, right);

  return {
    update: (distanceM, outdoorBlend, headlightsOn) => {
      const resp = computeLensGlareIntensity(distanceM, outdoorBlend, headlightsOn);
      const show = resp.opacity > 0.015;
      left.visible = show;
      right.visible = show;
      if (!show) return;
      mat.opacity = resp.opacity;
      left.scale.set(resp.scaleM * 1.45, resp.scaleM * 0.95, 1);
      right.scale.set(resp.scaleM * 1.45, resp.scaleM * 0.95, 1);
    },
    dispose: () => {
      parent.remove(left, right);
      mat.dispose();
      tex.dispose();
    },
  };
}
