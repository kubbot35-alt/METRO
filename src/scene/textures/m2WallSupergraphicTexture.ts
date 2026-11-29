import * as THREE from 'three';

function hexToCss(hex: number): string {
  return `#${hex.toString(16).padStart(6, '0')}`;
}

function drawOpArtWaveBackground(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  primaryHex: number,
  secondaryHex: number,
): void {
  ctx.fillStyle = hexToCss(primaryHex);
  ctx.fillRect(0, 0, width, height);

  const grad = ctx.createLinearGradient(0, 0, width, height);
  grad.addColorStop(0, hexToCss(primaryHex));
  grad.addColorStop(0.5, hexToCss(secondaryHex));
  grad.addColorStop(1, hexToCss(primaryHex));
  ctx.fillStyle = grad;
  ctx.globalAlpha = 0.45;
  ctx.fillRect(0, 0, width, height);
  ctx.globalAlpha = 1;

  for (let band = 0; band < 5; band += 1) {
    ctx.beginPath();
    const baseY = 34 + band * 46;
    ctx.moveTo(0, baseY);
    for (let x = 0; x <= width; x += 32) {
      const waveY = baseY + Math.sin((x / width) * Math.PI * 4 + band * 0.9) * 18;
      ctx.lineTo(x, waveY);
    }
    ctx.strokeStyle = band % 2 === 0 ? hexToCss(secondaryHex) : '#ffffff';
    ctx.globalAlpha = band % 2 === 0 ? 0.55 : 0.18;
    ctx.lineWidth = 14;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawSupergraphicTypography(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  text: string,
  textHex: number,
  secondaryHex: number,
): void {
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, width, 18);
  ctx.fillRect(0, height - 18, width, 18);
  ctx.fillStyle = hexToCss(secondaryHex);
  ctx.fillRect(0, 18, width, 6);
  ctx.fillRect(0, height - 24, width, 6);

  ctx.save();
  ctx.font = '900 104px "Inter", "Arial Black", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 14;
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.82)';
  ctx.strokeText(text, width * 0.5, height * 0.52, width - 56);
  ctx.fillStyle = hexToCss(textHex);
  ctx.fillText(text, width * 0.5, height * 0.52, width - 56);
  ctx.restore();
}

export function createM2WallSupergraphicTexture(
  label: string,
  primaryHex: number,
  secondaryHex: number,
  textHex: number,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.scale(2, 2);
    drawOpArtWaveBackground(ctx, 1024, 256, primaryHex, secondaryHex);
    drawSupergraphicTypography(ctx, 1024, 256, label.toUpperCase(), textHex, secondaryHex);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(3, 1);
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  return tex;
}
