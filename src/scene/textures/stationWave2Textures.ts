import * as THREE from 'three';

function applyLinearFiltering(tex: THREE.CanvasTexture, maxAnisotropy: number): THREE.CanvasTexture {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

export function createPerforatedAcousticPanelTexture(
  baseHex: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const base = `#${baseHex.toString(16).padStart(6, '0')}`;
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = 'rgba(148,163,184,0.32)';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 248, 248);
    ctx.fillStyle = '#060a12';
    for (let y = 20; y < 244; y += 22) {
      for (let x = 20; x < 244; x += 22) {
        ctx.beginPath();
        ctx.arc(x, y, 4.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return applyLinearFiltering(tex, maxAnisotropy);
}

function drawBadge(ctx: CanvasRenderingContext2D, x: number, y: number, label: string, bg: string): void {
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(x, y, 68, 44, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 34, y + 23);
}

export function createInterchangeLightboxTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#0b1220';
    ctx.fillRect(0, 0, 512, 192);
    ctx.strokeStyle = '#f5c71a';
    ctx.lineWidth = 6;
    ctx.strokeRect(6, 6, 500, 180);
    drawBadge(ctx, 26, 28, 'M1', '#2563eb');
    drawBadge(ctx, 418, 28, 'M2', '#d61f2c');
    ctx.fillStyle = '#f5c71a';
    ctx.font = 'bold 30px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PRZESIADKA  M1 ↔ M2', 256, 50);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 22px Inter, system-ui, sans-serif';
    ctx.fillText('↑  TRANSFER M1 ↔ M2 · SCHODY  ↑', 256, 134);
  }
  return applyLinearFiltering(new THREE.CanvasTexture(canvas), maxAnisotropy);
}
