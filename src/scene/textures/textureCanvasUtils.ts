import * as THREE from 'three';

export function createTextureCanvas(
  width: number,
  height: number,
  scale = 1,
): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not acquire 2D canvas context for procedural texture.');
  if (scale !== 1) {
    ctx.scale(scale, scale);
  }
  return [canvas, ctx];
}

function applySharpSampling(tex: THREE.CanvasTexture, maxAnisotropy: number): void {
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.max(1, maxAnisotropy);
}

export function finalizeRepeatTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  maxAnisotropy: number,
  isColor = true,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  applySharpSampling(tex, maxAnisotropy);
  if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function finalizeClampedTexture(canvas: HTMLCanvasElement, maxAnisotropy: number): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  applySharpSampling(tex, maxAnisotropy);
  return tex;
}
