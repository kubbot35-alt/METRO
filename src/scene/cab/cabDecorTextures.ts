import * as THREE from 'three';

function makeCanvas(w: number, h: number): { readonly canvas: HTMLCanvasElement; readonly ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  return { canvas, ctx: canvas.getContext('2d')! };
}

function finalizeTexture(canvas: HTMLCanvasElement, maxAniso: number): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(maxAniso, 8);
  tex.needsUpdate = true;
  return tex;
}

export function createCoffeeMugLabelTexture(maxAniso: number): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 128);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 14, 256, 12);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 26, 256, 7);
  ctx.fillStyle = '#dc2626';
  ctx.beginPath();
  ctx.arc(128, 76, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#facc15';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('M', 128, 78);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 11px monospace';
  ctx.fillText('METRO WARSZAWSKIE', 128, 118);
  return finalizeTexture(canvas, maxAniso);
}

export function createWtpIdBadgeTexture(maxAniso: number): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(192, 256);
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, 192, 256);
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(0, 0, 192, 54);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 54, 192, 10);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(0, 64, 192, 6);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WTP • METRO', 96, 34);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(58, 82, 76, 82);
  ctx.fillStyle = '#334155';
  ctx.beginPath();
  ctx.arc(96, 110, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(96, 162, 28, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('MASZYNISTA', 96, 188);
  ctx.fillStyle = '#475569';
  ctx.font = 'bold 12px monospace';
  ctx.fillText('LIC. MW-0418', 96, 208);
  for (let x = 28; x < 164; x += 6) {
    ctx.fillStyle = x % 12 === 0 ? '#0f172a' : '#334155';
    ctx.fillRect(x, 222, x % 18 === 0 ? 4 : 2, 20);
  }
  return finalizeTexture(canvas, maxAniso);
}

export function createDutyNotebookTexture(maxAniso: number): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(256, 256);
  ctx.fillStyle = '#fefce8';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1;
  for (let y = 26; y < 248; y += 18) {
    ctx.beginPath(); ctx.moveTo(14, y); ctx.lineTo(242, y); ctx.stroke();
  }
  ctx.strokeStyle = '#ef4444';
  ctx.beginPath(); ctx.moveTo(34, 10); ctx.lineTo(34, 248); ctx.stroke();
  ctx.fillStyle = '#1e293b';
  ctx.font = 'bold 16px monospace';
  ctx.fillText('GRAFIK SŁUŻBY M1/M2', 42, 24);
  ctx.font = '13px monospace';
  ctx.fillStyle = '#334155';
  ctx.fillText('06:12 STP KABATY', 42, 58);
  ctx.fillText('06:24 KABATY -> MŁOCINY', 42, 76);
  ctx.fillText('Vmax: 60 / 80 km/h', 42, 112);
  ctx.fillText('SOP-2 + CA/SHP OK', 42, 130);
  ctx.fillText('R: CH1 M1 / CH2 M2', 42, 166);
  ctx.fillText('PRZEGLĄD: SPRAWNY', 42, 202);
  return finalizeTexture(canvas, maxAniso);
}

export function createCoffeeSteamTexture(): THREE.CanvasTexture {
  const { canvas, ctx } = makeCanvas(64, 64);
  const g = ctx.createRadialGradient(32, 32, 3, 32, 32, 30);
  g.addColorStop(0, 'rgba(255,255,255,0.42)');
  g.addColorStop(0.55, 'rgba(226,232,240,0.16)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
