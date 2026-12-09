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
    ctx.fillRect(0, 0, 1024, 240);
    ctx.fillStyle = '#f5c71a';
    ctx.fillRect(0, 240, 1024, 390);
    ctx.fillStyle = '#d61f2c';
    ctx.fillRect(0, 630, 1024, 310);
    ctx.fillStyle = '#0c0f16';
    ctx.fillRect(0, 940, 1024, 84);

    ctx.fillStyle = '#090d14';
    for (let x = 64; x < 960; x += 220) {
      ctx.beginPath();
      ctx.roundRect(x, 265, 165, 290, 18);
      ctx.fill();
    }

    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 44px "JetBrains Mono", monospace';
    ctx.fillText('WTP WARSZAWA · 3148', 58, 695);
    ctx.fillStyle = '#f5c71a';
    ctx.font = 'bold 34px "Chakra Petch", sans-serif';
    ctx.fillText('PESA 120Na SWING', 610, 695);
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

export function paintCabTerminalCanvas(
  ctx: CanvasRenderingContext2D,
  snap: ITramSimulationSnapshot,
): void {
  ctx.fillStyle = '#070b13';
  ctx.fillRect(0, 0, 512, 320);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, 504, 312);

  ctx.fillStyle = '#0f172a';
  ctx.fillRect(10, 10, 492, 42);
  ctx.fillStyle = '#f5c71a';
  ctx.font = 'bold 20px "JetBrains Mono", monospace';
  ctx.fillText(`TCMS PESA 120Na #3148 · LINIA 9`, 20, 38);
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(snap.clockLabel, 395, 38);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 58px "JetBrains Mono", monospace';
  ctx.fillText(`${Math.round(snap.speedKmh)}`, 24, 125);
  ctx.font = 'bold 18px "JetBrains Mono", monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(`km/h (Vmax ${snap.splineSample.speedLimitKmh})`, 115, 122);

  ctx.fillStyle = snap.lineVoltageV > 0 ? '#34d399' : '#f87171';
  ctx.fillText(`U: ${snap.lineVoltageV} V DC`, 24, 165);
  ctx.fillStyle = snap.tractionCurrentA < 0 ? '#38bdf8' : '#fbbf24';
  ctx.fillText(`I: ${snap.tractionCurrentA} A`, 190, 165);
  ctx.fillStyle = snap.wsBreakerTripped ? '#f87171' : '#34d399';
  ctx.fillText(snap.wsBreakerTripped ? 'WS: WYBITY!' : 'WS: ZAŁ.', 340, 165);

  ctx.fillStyle = '#1e293b';
  ctx.fillRect(18, 188, 476, 56);
  ctx.fillStyle = '#f5c71a';
  ctx.font = 'bold 18px "Chakra Petch", sans-serif';
  ctx.fillText(`NASTĘPNY: ${snap.nextStop.namePl.toUpperCase()}`, 28, 212);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '16px "JetBrains Mono", monospace';
  ctx.fillText(`Dystans: ${Math.max(0, Math.round(snap.distanceToNextStopM))} m · Pasażerowie: ${snap.passengersOnboard}`, 28, 235);

  ctx.fillStyle = snap.doorState === 'closed' ? '#10b981' : '#f59e0b';
  ctx.font = 'bold 17px "JetBrains Mono", monospace';
  ctx.fillText(`DRZWI: ${snap.doorState.toUpperCase()}`, 24, 276);
  ctx.fillStyle = '#38bdf8';
  ctx.fillText(`REKUP.: +${snap.ecoRegenKwh.toFixed(2)} kWh`, 250, 276);

  ctx.fillStyle = snap.cabinEnv.cabinTempC >= 18 && snap.cabinEnv.cabinTempC <= 22.5 ? '#34d399' : '#fbbf24';
  ctx.font = 'bold 15px "JetBrains Mono", monospace';
  ctx.fillText(
    `KLIMA: ${snap.cabinEnv.cabinTempC.toFixed(1)}°C (${Math.round(snap.cabinEnv.passengerComfortPct)}%) · SZYBA: ${snap.cabinEnv.defoggerOn ? 'ODP' : 'OFF'}`,
    24,
    302,
  );
}
