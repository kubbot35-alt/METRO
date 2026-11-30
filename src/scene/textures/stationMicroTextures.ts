import * as THREE from 'three';

function finishCanvasTexture(canvas: HTMLCanvasElement, maxAnisotropy: number): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.needsUpdate = true;
  return tex;
}

function drawRouteStations(
  ctx: CanvasRenderingContext2D,
  points: ReadonlyArray<readonly [number, number, string]>,
  color: string,
  labelOffsetY: number,
): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = 10;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  points.forEach(([x, y], idx) => {
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
  points.forEach(([x, y, name]) => {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, y, 7.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(name, x, y + labelOffsetY);
  });
}

export function createMetroRouteMapTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0c1626';
  ctx.fillRect(0, 0, 1024, 512);
  ctx.fillStyle = '#11223a';
  ctx.fillRect(0, 0, 1024, 68);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(24, 14, 40, 40);
  ctx.fillStyle = '#dc2626';
  ctx.font = '900 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('M', 44, 45);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('METRO WARSZAWSKIE · SCHEMAT LINII M1 / M2', 82, 44);
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.28)';
  ctx.lineWidth = 34;
  ctx.beginPath();
  ctx.moveTo(645, 76);
  ctx.bezierCurveTo(680, 210, 620, 340, 690, 495);
  ctx.stroke();
  const m1: ReadonlyArray<readonly [number, number, string]> = [
    [455, 458, 'Kabaty'], [455, 396, 'Ursynów'], [455, 336, 'Politechnika'],
    [455, 276, 'Centrum'], [455, 224, 'Świętokrzyska'], [455, 168, 'Ratusz Arsenał'], [415, 114, 'Młociny'],
  ];
  const m2: ReadonlyArray<readonly [number, number, string]> = [
    [115, 250, 'Bemowo'], [235, 250, 'R. Daszyńskiego'], [345, 224, 'Rondo ONZ'],
    [455, 224, ''], [580, 224, 'CN Kopernik'], [725, 210, 'Stadion Nar.'], [860, 170, 'Dw. Wileński'], [945, 122, 'Bródno'],
  ];
  drawRouteStations(ctx, m1, '#2563eb', 24);
  drawRouteStations(ctx, m2, '#dc2626', -16);
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(455, 224, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#2563eb';
  ctx.fillRect(28, 452, 54, 28);
  ctx.fillStyle = '#dc2626';
  ctx.fillRect(96, 452, 54, 28);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('M1', 55, 472);
  ctx.fillText('M2', 123, 472);
  return finishCanvasTexture(c, maxAnisotropy);
}

export function createAedSignTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#047857';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#a7f3d0';
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, 232, 232);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(128, 152);
  ctx.bezierCurveTo(64, 112, 62, 58, 102, 54);
  ctx.bezierCurveTo(118, 52, 128, 68, 128, 68);
  ctx.bezierCurveTo(128, 68, 138, 52, 154, 54);
  ctx.bezierCurveTo(194, 58, 192, 112, 128, 152);
  ctx.fill();
  ctx.fillStyle = '#047857';
  ctx.beginPath();
  ctx.moveTo(132, 74); ctx.lineTo(114, 104); ctx.lineTo(128, 104);
  ctx.lineTo(120, 134); ctx.lineTo(144, 98); ctx.lineTo(130, 98);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('AED', 128, 204);
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('DEFIBRYLATOR', 128, 232);
  return finishCanvasTexture(c, maxAnisotropy);
}

export function createSosSignTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#1e3a8a';
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 96, 256, 32);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 58px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SOS', 128, 72);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('ALARM · POMOC', 128, 119);
  return finishCanvasTexture(c, maxAnisotropy);
}

export function createZtmTicketScreenTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 256, 48);
  ctx.fillStyle = '#dc2626';
  ctx.font = '900 24px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('WTP · ZTM BILETY', 128, 33);
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(18, 66, 102, 54);
  ctx.fillRect(136, 66, 102, 54);
  ctx.fillStyle = '#0284c7';
  ctx.fillRect(18, 134, 102, 54);
  ctx.fillRect(136, 134, 102, 54);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText('20 MIN', 69, 98);
  ctx.fillText('75 MIN', 187, 98);
  ctx.fillText('DOBOWY', 69, 166);
  ctx.fillText('KARTA', 187, 166);
  ctx.fillStyle = '#38bdf8';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('PL / EN / UA · BLIK', 128, 224);
  return finishCanvasTexture(c, maxAnisotropy);
}
