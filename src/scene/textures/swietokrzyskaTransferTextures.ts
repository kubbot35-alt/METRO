import * as THREE from 'three';

/**
 * Directional lightbox mode for Świętokrzyska M1 ↔ M2 transfer signage.
 */
export type SwietokrzyskaLightboxKind = 'M2' | 'M1' | 'BOTH';

/**
 * Generates an illuminated Warsaw Metro / WTP directional lightbox texture for the
 * Świętokrzyska M1 ↔ M2 transfer corridor.
 *
 * @param kind - Target line badge (`'M2'`, `'M1'`, or `'BOTH'` dual-direction header).
 * @param maxAnisotropy - Maximum supported WebGL texture anisotropy.
 * @returns Configured sRGB `THREE.CanvasTexture`.
 */
export function createSwietokrzyskaDirectionLightboxTexture(
  kind: SwietokrzyskaLightboxKind,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 224;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Deep Warsaw Metro navy lightbox base + crisp silver bezel
    ctx.fillStyle = '#0c162b';
    ctx.fillRect(0, 0, 1024, 224);

    // Top silver trim & bottom WTP accent bar
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 0, 1024, 8);
    ctx.fillStyle = kind === 'M1' ? '#2563eb' : '#f5c71a';
    ctx.fillRect(0, 212, 1024, 12);

    if (kind === 'M2') {
      drawSingleLineBanner(ctx, {
        badgeText: 'M2',
        badgeBg: '#f5c71a',
        badgeFg: '#0f172a',
        mainLine: '→ Linia M2 (Bemowo / Bródno)',
        subLine: 'ŁĄCZNIK PRZESIADKOWY · PRZEJŚCIE POD PERONEM · WTP WARSZAWA',
      });
    } else if (kind === 'M1') {
      drawSingleLineBanner(ctx, {
        badgeText: 'M1',
        badgeBg: '#1d4ed8',
        badgeFg: '#f8fafc',
        mainLine: '→ Linia M1 (Kabaty / Młociny)',
        subLine: 'ŁĄCZNIK PRZESIADKOWY · WYJŚCIE Z ANTRESOLI · WTP WARSZAWA',
      });
    } else {
      drawDualDirectionBanner(ctx);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}

function drawSingleLineBanner(
  ctx: CanvasRenderingContext2D,
  spec: {
    readonly badgeText: string;
    readonly badgeBg: string;
    readonly badgeFg: string;
    readonly mainLine: string;
    readonly subLine: string;
  },
): void {
  // WTP yellow/red micro emblem on left edge
  ctx.fillStyle = '#e11d48';
  ctx.fillRect(24, 34, 14, 78);
  ctx.fillStyle = '#f5c71a';
  ctx.fillRect(24, 112, 14, 78);

  // Line badge square
  ctx.fillStyle = spec.badgeBg;
  ctx.fillRect(54, 40, 126, 136);
  ctx.fillStyle = spec.badgeFg;
  ctx.font = '900 72px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(spec.badgeText, 117, 112);

  // Primary Polish wayfinding title
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 44px Inter, Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(spec.mainLine, 206, 92);

  // Secondary subtitle
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 21px Inter, Arial, sans-serif';
  ctx.fillText(spec.subLine, 208, 152);
}

function drawDualDirectionBanner(ctx: CanvasRenderingContext2D): void {
  // Left block: M1
  ctx.fillStyle = '#1d4ed8';
  ctx.fillRect(20, 26, 476, 168);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '800 32px Inter, Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('→ Linia M1 (Kabaty / Młociny)', 258, 92);
  ctx.fillStyle = '#dbeafe';
  ctx.font = '600 21px Inter, Arial, sans-serif';
  ctx.fillText('STACJA A14 ŚWIĘTOKRZYSKA', 258, 146);

  // Right block: M2
  ctx.fillStyle = '#f5c71a';
  ctx.fillRect(528, 26, 476, 168);
  ctx.fillStyle = '#0f172a';
  ctx.font = '800 32px Inter, Arial, sans-serif';
  ctx.fillText('→ Linia M2 (Bemowo / Bródno)', 766, 92);
  ctx.fillStyle = '#1e293b';
  ctx.font = '700 21px Inter, Arial, sans-serif';
  ctx.fillText('STACJA C11 ŚWIĘTOKRZYSKA', 766, 146);

  // Center silver divider
  ctx.fillStyle = '#94a3b8';
  ctx.fillRect(506, 26, 12, 168);
}

/**
 * Generates brushed silver, dark navy, and M2 yellow modular wall panel texture
 * characteristic of the Świętokrzyska underground transfer corridor.
 *
 * @param maxAnisotropy - Maximum supported WebGL texture anisotropy.
 * @returns Configured repeatable sRGB `THREE.CanvasTexture`.
 */
export function createTransferCorridorWallTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    // Upper navy acoustic band
    ctx.fillStyle = '#14233c';
    ctx.fillRect(0, 0, 512, 112);

    // Signature M2 yellow horizontal stripe
    ctx.fillStyle = '#f5c71a';
    ctx.fillRect(0, 112, 512, 48);

    // Thin dark navy accent line
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 160, 512, 10);

    // Brushed metallic silver wall cassettes
    const grad = ctx.createLinearGradient(0, 170, 0, 446);
    grad.addColorStop(0, '#d6dde6');
    grad.addColorStop(0.5, '#bcc7d6');
    grad.addColorStop(1, '#cfd8e3');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 170, 512, 276);

    // Subtle horizontal brushed-aluminum micro grain
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    for (let y = 174; y < 444; y += 6) {
      ctx.fillRect(0, y, 512, 2);
    }

    // Lower dark navy plinth skirting
    ctx.fillStyle = '#16243b';
    ctx.fillRect(0, 446, 512, 66);

    // Vertical panel joints
    ctx.fillStyle = '#334155';
    for (let x = 0; x < 512; x += 128) {
      ctx.fillRect(x, 0, 4, 512);
    }

    // Subtle yellow directional chevron watermark in the M2 stripe
    ctx.fillStyle = '#0f172a';
    ctx.font = '800 26px Inter, Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('M1 ↔ M2  •  ŚWIĘTOKRZYSKA', 256, 137);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(6, 1);
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  tex.needsUpdate = true;
  return tex;
}
