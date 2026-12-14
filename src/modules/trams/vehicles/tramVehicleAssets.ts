import * as THREE from 'three';
import { coreAssetRegistry, type VramResourceKind } from '../../../core';
import type { ITramSimulationSnapshot } from '../physics/tramPhysicsTypes';

let assetCounter = 0;

export function registerTramVram<T extends { dispose(): void }>(
  resource: T,
  kind: VramResourceKind,
  label = 'res',
): T {
  assetCounter += 1;
  coreAssetRegistry.register('trams', `trams:${label}:${assetCounter}`, resource, kind);
  return resource;
}

export function createRoundedPanelGeometry(
  width: number,
  height: number,
  depth: number,
  radius = 0.06,
  bevel = 0.018,
): THREE.ExtrudeGeometry {
  const r = Math.min(radius, width * 0.4, height * 0.4);
  const hw = width * 0.5 - bevel;
  const hh = height * 0.5 - bevel;
  const shape = new THREE.Shape();
  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.01, depth - bevel * 2),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 2,
    curveSegments: 6,
  });
  geo.center();
  return registerTramVram(geo, 'geometry', 'rounded-panel');
}

export function createPesaWtpLiveryTexture(maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#11151d';
    ctx.fillRect(0, 0, 1024, 215);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 215, 1024, 52);
    ctx.fillStyle = '#f5c71a';
    ctx.fillRect(0, 267, 1024, 343);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 610, 1024, 38);
    ctx.fillStyle = '#d61f2c';
    ctx.fillRect(0, 648, 1024, 292);
    ctx.fillStyle = '#0c0f16';
    ctx.fillRect(0, 940, 1024, 84);

    ctx.fillStyle = '#090d14';
    for (let x = 64; x < 960; x += 220) {
      ctx.beginPath();
      ctx.roundRect(x, 275, 165, 290, 18);
      ctx.fill();
    }

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 44px "JetBrains Mono", monospace';
    ctx.fillText('WTP WARSZAWA · 3148', 58, 725);
    ctx.fillStyle = '#f5c71a';
    ctx.font = 'bold 34px "Chakra Petch", sans-serif';
    ctx.fillText('PESA 120Na SWING', 610, 725);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return registerTramVram(tex, 'texture', 'livery-1024');
}

export function createLedDestinationTexture(text = '9  WIATRACZNA'): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#07090e';
    ctx.fillRect(0, 0, 512, 128);
    ctx.strokeStyle = '#1e293b';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 504, 120);
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 54px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 256, 66);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return registerTramVram(tex, 'texture', 'led-dest');
}

export function createSparkSpriteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 60);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.3, 'rgba(125,211,252,0.92)');
    grad.addColorStop(0.7, 'rgba(56,189,248,0.35)');
    grad.addColorStop(1, 'rgba(14,165,233,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return registerTramVram(tex, 'texture', 'spark-sprite');
}

export { paintCabTerminalCanvas } from './tramCabDmiPainter';

