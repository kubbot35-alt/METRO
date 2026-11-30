import * as THREE from 'three';

export interface ISeria81SteelPbrSet {
  readonly cabGreenMap: THREE.CanvasTexture;
  readonly deskGreyMap: THREE.CanvasTexture;
  readonly bumpMap: THREE.CanvasTexture;
  readonly roughnessMap: THREE.CanvasTexture;
  dispose(): void;
}

function createCanvas(size: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return { canvas, ctx };
}

function paintSteelBaseAndWear(
  ctx: CanvasRenderingContext2D,
  size: number,
  baseHex: string,
  wearHex: string,
): void {
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = wearHex;
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, size - 8, size - 8);
  for (let i = 0; i < 240; i += 1) {
    const x = (i * 73) % size;
    const y = (i * 139) % size;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(x, y, 6 + (i % 9), 1 + (i % 2));
  }
}

function paintRivets(ctx: CanvasRenderingContext2D, size: number, lightHex: string, darkHex: string): void {
  const step = 64;
  for (let x = 16; x < size; x += step) {
    for (let y = 16; y < size; y += step) {
      ctx.fillStyle = darkHex;
      ctx.beginPath();
      ctx.arc(x + 1, y + 1, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = lightHex;
      ctx.beginPath();
      ctx.arc(x, y, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function makeTexture(canvas: HTMLCanvasElement, maxAnisotropy: number, srgb: boolean): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createSeria81SteelPbrSet(maxAnisotropy: number): ISeria81SteelPbrSet {
  const size = 256;
  const g = createCanvas(size);
  paintSteelBaseAndWear(g.ctx, size, '#2f493e', '#4f6d5f');
  paintRivets(g.ctx, size, '#5a786a', '#16241e');
  const d = createCanvas(size);
  paintSteelBaseAndWear(d.ctx, size, '#262f34', '#414d54');
  paintRivets(d.ctx, size, '#515e66', '#111619');
  const b = createCanvas(size);
  paintSteelBaseAndWear(b.ctx, size, '#808080', '#b5b5b5');
  paintRivets(b.ctx, size, '#eaeaea', '#3a3a3a');
  const r = createCanvas(size);
  paintSteelBaseAndWear(r.ctx, size, '#b8b8b8', '#707070');
  paintRivets(r.ctx, size, '#585858', '#d4d4d4');
  const cabGreenMap = makeTexture(g.canvas, maxAnisotropy, true);
  const deskGreyMap = makeTexture(d.canvas, maxAnisotropy, true);
  const bumpMap = makeTexture(b.canvas, maxAnisotropy, false);
  const roughnessMap = makeTexture(r.canvas, maxAnisotropy, false);
  return {
    cabGreenMap,
    deskGreyMap,
    bumpMap,
    roughnessMap,
    dispose(): void {
      cabGreenMap.dispose();
      deskGreyMap.dispose();
      bumpMap.dispose();
      roughnessMap.dispose();
    },
  };
}
