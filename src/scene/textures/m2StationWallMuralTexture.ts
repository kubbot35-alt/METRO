import * as THREE from 'three';
import type { IM2StationArchitectureProfile } from '../../domain/m2StationArchitectureCatalog';

function hexToCss(hex: number): string {
  return `#${hex.toString(16).padStart(6, '0')}`;
}

function drawFangorBlurMural(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  profile: IM2StationArchitectureProfile,
): void {
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, hexToCss(profile.wallBaseHex));
  grad.addColorStop(0.5, hexToCss(profile.wallSecondaryHex));
  grad.addColorStop(1, hexToCss(profile.wallBaseHex));
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  drawFangorHorizontalWaves(ctx, w, h, profile);
  drawFangorDefocusedTypography(ctx, w, h, profile.stationName.toUpperCase(), profile.muralTextHex, profile.accentHex);
  drawStationTrimStrip(ctx, w, h, profile.officialCode, profile.accentHex);
}

function drawFangorHorizontalWaves(
  ctx: CanvasRenderingContext2D,
  w: number,
  _h: number,
  profile: IM2StationArchitectureProfile,
): void {
  for (let i = 0; i < 6; i += 1) {
    const y = 32 + i * 38;
    const bandGrad = ctx.createLinearGradient(0, y - 22, 0, y + 22);
    bandGrad.addColorStop(0, 'rgba(255,255,255,0)');
    bandGrad.addColorStop(0.5, i % 2 === 0 ? hexToCss(profile.wallSecondaryHex) : hexToCss(profile.lightTintHex));
    bandGrad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.globalAlpha = i % 2 === 0 ? 0.42 : 0.16;
    ctx.fillStyle = bandGrad;
    ctx.fillRect(0, y - 22, w, 44);
  }
  ctx.globalAlpha = 1;
}

function drawFangorDefocusedTypography(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  label: string,
  textHex: number,
  haloHex: number,
): void {
  const fontSize = label.length > 18 ? 78 : label.length > 13 ? 96 : 118;
  ctx.save();
  ctx.font = `900 ${fontSize}px "Inter", "Arial Black", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const y = h * 0.52;
  const maxW = w - 64;

  // Outer Fangor optical-art airbrush blur halo
  ctx.filter = 'blur(14px)';
  ctx.fillStyle = hexToCss(haloHex);
  ctx.globalAlpha = 0.72;
  ctx.fillText(label, w * 0.5, y, maxW);

  // Mid soft-edge defocused letter body (signature Fangor M2 look)
  ctx.filter = 'blur(5.5px)';
  ctx.fillStyle = hexToCss(textHex);
  ctx.globalAlpha = 0.88;
  ctx.fillText(label, w * 0.5 - 4, y, maxW);
  ctx.fillText(label, w * 0.5 + 4, y, maxW);

  // Subtle readable core so train drivers & passengers read the station clearly
  ctx.filter = 'blur(1.4px)';
  ctx.globalAlpha = 0.92;
  ctx.fillText(label, w * 0.5, y, maxW);
  ctx.restore();
}

function drawWolaNeonMural(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  profile: IM2StationArchitectureProfile,
): void {
  ctx.fillStyle = hexToCss(profile.wallBaseHex);
  ctx.fillRect(0, 0, w, h);
  if (profile.styleId === 'mlynow_wave_bubbles') {
    drawMlynowWaterBubbles(ctx, w, h, profile.neonHex);
  } else if (profile.styleId === 'plocka_circuit_copper') {
    drawPlockaCircuitTraces(ctx, w, h, profile.neonHex, profile.wallSecondaryHex);
  } else {
    drawJanuszaParkMotif(ctx, w, h, profile.neonHex, profile.wallSecondaryHex);
  }
  drawCrispWallTypography(ctx, w, h, profile.stationName.toUpperCase(), profile.muralTextHex, profile.neonHex);
  drawStationTrimStrip(ctx, w, h, profile.officialCode, profile.neonHex);
}

function drawMlynowWaterBubbles(ctx: CanvasRenderingContext2D, w: number, h: number, neonHex: number): void {
  const neonCss = hexToCss(neonHex);
  for (let i = 0; i < 18; i += 1) {
    const cx = 42 + ((i * 61) % (w - 84));
    const cy = 38 + ((i * 47) % (h - 76));
    const r = 12 + (i % 5) * 9;
    ctx.strokeStyle = i % 2 === 0 ? neonCss : '#e0f2fe';
    ctx.globalAlpha = 0.42;
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.55, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawPlockaCircuitTraces(ctx: CanvasRenderingContext2D, w: number, h: number, neonHex: number, copperHex: number): void {
  ctx.strokeStyle = hexToCss(copperHex);
  ctx.lineWidth = 4;
  ctx.globalAlpha = 0.55;
  for (let i = 0; i < 7; i += 1) {
    const y = 34 + i * 31;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(260 + i * 48, y);
    ctx.lineTo(300 + i * 48, y + (i % 2 === 0 ? 22 : -22));
    ctx.lineTo(w, y + (i % 2 === 0 ? 22 : -22)); ctx.stroke();
  }
  ctx.strokeStyle = hexToCss(neonHex);
  ctx.fillStyle = hexToCss(neonHex);
  ctx.globalAlpha = 0.85;
  ctx.lineWidth = 2.5;
  for (let n = 0; n < 10; n += 1) {
    const nx = 90 + n * 95;
    const ny = n % 2 === 0 ? 52 : h - 52;
    ctx.beginPath(); ctx.arc(nx, ny, 6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawJanuszaParkMotif(ctx: CanvasRenderingContext2D, w: number, h: number, neonHex: number, copperHex: number): void {
  ctx.fillStyle = hexToCss(copperHex);
  ctx.globalAlpha = 0.35;
  for (let x = 0; x < w; x += 128) ctx.fillRect(x + 8, 26, 48, h - 52);
  ctx.strokeStyle = hexToCss(neonHex);
  ctx.globalAlpha = 0.65;
  ctx.lineWidth = 3;
  for (let x = 40; x < w; x += 110) {
    ctx.beginPath(); ctx.ellipse(x, h * 0.5, 22, 68, 0.25, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawCortenOrModernMural(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  profile: IM2StationArchitectureProfile,
): void {
  ctx.fillStyle = hexToCss(profile.wallBaseHex);
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = hexToCss(profile.wallSecondaryHex);
  ctx.globalAlpha = profile.muralMode === 'corten_mural' ? 0.32 : 0.22;
  for (let x = 0; x < w; x += 128) {
    ctx.fillRect(x, 0, 4, h);
    if ((x / 128) % 2 === 0) ctx.fillRect(x + 6, 28, 116, h - 56);
  }
  ctx.globalAlpha = 1;
  drawCrispWallTypography(ctx, w, h, profile.stationName.toUpperCase(), profile.muralTextHex, profile.accentHex);
  drawStationTrimStrip(ctx, w, h, profile.officialCode, profile.accentHex);
}

function drawCrispWallTypography(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  label: string,
  textHex: number,
  glowHex: number,
): void {
  const fontSize = label.length > 16 ? 68 : 88;
  ctx.save();
  ctx.font = `800 ${fontSize}px "Inter", "Segoe UI", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = hexToCss(glowHex);
  ctx.shadowBlur = 12;
  ctx.fillStyle = hexToCss(textHex);
  ctx.fillText(label, w * 0.5, h * 0.52, w - 80);
  ctx.restore();
}

function drawStationTrimStrip(ctx: CanvasRenderingContext2D, w: number, h: number, code: string, accentHex: number): void {
  ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
  ctx.fillRect(0, 0, w, 18);
  ctx.fillRect(0, h - 18, w, 18);
  ctx.fillStyle = hexToCss(accentHex);
  ctx.fillRect(0, 18, w, 5);
  ctx.fillRect(0, h - 23, w, 5);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 13px "Inter", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`M2 · ${code}`, 24, 9);
  ctx.textAlign = 'right';
  ctx.fillText(`M2 · ${code}`, w - 24, 9);
}

export function createM2StationWallMuralTexture(
  profile: IM2StationArchitectureProfile,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.scale(2, 2);
    if (profile.muralMode === 'fangor_blur') drawFangorBlurMural(ctx, 1024, 256, profile);
    else if (profile.muralMode === 'wola_neon_mural') drawWolaNeonMural(ctx, 1024, 256, profile);
    else drawCortenOrModernMural(ctx, 1024, 256, profile);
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
