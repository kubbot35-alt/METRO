import * as THREE from 'three';
import type { DoorSide, ISimulationSnapshot } from '../domain/types';
import { paintColdDarkScreenOverlay } from './shared/cabBootScreenPainter';
import { createCanvasTextureSurface } from './shared/canvasTextureFactory';
import { drawCctvDualCameraOverlay } from './shared/cctvOverlayPainter';
import { BaseLedDisplay, type ILedDestinationDisplay } from './shared/ledMatrixPainter';

export type IAlstomLedDisplay = ILedDestinationDisplay;

export interface IAlstomCabScreens {
  readonly tcmsTexture: THREE.CanvasTexture;
  readonly speedoTexture: THREE.CanvasTexture;
  readonly mirrorMonitorTexture: THREE.CanvasTexture;
  update(snapshot: ISimulationSnapshot, dtSec: number): void;
  dispose(): void;
}

class AlstomLedDisplay extends BaseLedDisplay {
  public constructor(maxAnisotropy: number) {
    super(
      {
        width: 512,
        height: 96,
        backgroundHex: '#05080d',
        borderHex: '#334155',
        textColorHex: '#fbbf24',
        textGlowHex: '#f59e0b',
        gridDotColor: 'rgba(251, 191, 36, 0.08)',
        gridLineColor: null,
        resolveBadgeColors: (lineId) => ({
          bg: lineId === 'M2' ? '#dc2626' : '#f59e0b',
          fg: lineId === 'M2' ? '#ffffff' : '#090b10',
        }),
      },
      maxAnisotropy,
    );
  }
}

export function createAlstomLedDisplay(maxAnisotropy: number): IAlstomLedDisplay {
  return new AlstomLedDisplay(maxAnisotropy);
}

function drawAlstomTcmsScreen(ctx: CanvasRenderingContext2D, snapshot: ISimulationSnapshot): void {
  if (paintColdDarkScreenOverlay(ctx, 512, 320, snapshot.coldDark, 'ALSTOM ONIX TCMS 98B')) return;
  ctx.fillStyle = '#0c1624';
  ctx.fillRect(0, 0, 512, 320);
  ctx.fillStyle = '#1d3557';
  ctx.fillRect(0, 0, 512, 34);
  ctx.fillStyle = '#e0f2fe';
  ctx.font = '700 15px monospace';
  ctx.fillText('ALSTOM METROPOLIS 98B · ONIX TCMS', 14, 22);
  ctx.fillStyle = snapshot.deadZone?.breakerTripped ? '#ef4444' : '#22c55e';
  ctx.fillText(snapshot.deadZone?.breakerTripped ? 'WS: WYBITY [B]' : '750V DC · WS OK', 348, 22);

  // 6-car train diagnostic diagram
  const cars = ['01A', '02M', '03M', '04M', '05M', '06A'];
  for (let i = 0; i < 6; i += 1) {
    const cx = 18 + i * 80;
    const faultCar = snapshot.tcms.activeFault !== 'none' && i === 2;
    ctx.fillStyle = faultCar ? '#7f1d1d' : '#13263d';
    ctx.strokeStyle = faultCar ? '#f87171' : '#38bdf8';
    ctx.lineWidth = 2;
    ctx.fillRect(cx, 50, 72, 48);
    ctx.strokeRect(cx, 50, 72, 48);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 13px monospace';
    ctx.fillText(cars[i], cx + 20, 72);
    ctx.fillStyle = snapshot.doorState === 'open' ? '#fbbf24' : '#34d399';
    ctx.font = '600 11px monospace';
    ctx.fillText(snapshot.doorState === 'open' ? 'DRZWI' : 'OK', cx + 16, 90);
  }

  // ONIX traction/brake telemetry & status boxes
  const powerPct = Math.round(snapshot.kinematics.throttle * 100);
  const brakePct = Math.round(snapshot.kinematics.serviceBrake * 100);
  const vDc = snapshot.deadZone?.activeZone ? 0 : snapshot.coldDark.thirdRail750vOn ? 752 : 0;
  ctx.fillStyle = '#112236';
  ctx.fillRect(18, 114, 232, 96);
  ctx.fillRect(262, 114, 232, 96);
  ctx.fillStyle = '#93c5fd';
  ctx.font = '700 13px monospace';
  ctx.fillText(`NAPIĘCIE 3. SZYNY: ${vDc} V`, 30, 140);
  ctx.fillText(`FALOWNIK ONIX: ${powerPct > 0 ? `+${powerPct}%` : brakePct > 0 ? `-${brakePct}% ED` : 'WYBIEG'}`, 30, 166);
  ctx.fillText(`PRZYCZEPNOŚĆ: μ=${(snapshot.weather.frictionMu ?? 0.32).toFixed(2)}`, 30, 192);

  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(`STACJA: ${snapshot.currentStation.station.name.slice(0, 16)}`, 274, 140);
  ctx.fillText(`DYSTANS W4: ${Math.round(snapshot.currentStation.distanceToTargetM)} m`, 274, 166);
  ctx.fillStyle = snapshot.tcms.activeFault !== 'none' ? '#f87171' : '#34d399';
  ctx.fillText(snapshot.tcms.activeFault !== 'none' ? 'ALARM: USTERKA TCMS [T]' : 'DIAGNOSTYKA: BEZ BŁĘDÓW', 274, 192);

  // Bottom bar: SOP-2 & signal
  ctx.fillStyle = '#09121e';
  ctx.fillRect(18, 226, 476, 74);
  ctx.strokeStyle = '#334155';
  ctx.strokeRect(18, 226, 476, 74);
  ctx.fillStyle = '#facc15';
  ctx.font = '700 18px monospace';
  ctx.fillText(`SOP-2 LIMIT: ${Math.round(snapshot.speedLimitKmh)} km/h`, 32, 258);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 14px monospace';
  const sigCode = snapshot.nextSignal?.signal.code ?? 'S2';
  const sigDist = snapshot.nextSignal ? `${Math.round(snapshot.nextSignal.distanceAheadM)} m` : '---';
  ctx.fillText(`SEMAFOR: ${sigCode} (${sigDist})   ·   PIASEK: ${Math.round(snapshot.weather.sandLevelPercent ?? 100)}%`, 32, 286);
}

function drawAlstomSpeedoScreen(ctx: CanvasRenderingContext2D, snapshot: ISimulationSnapshot): void {
  if (paintColdDarkScreenOverlay(ctx, 512, 320, snapshot.coldDark, 'SOP-2 / PRĘDKOŚCIOMIERZ')) return;
  ctx.fillStyle = '#08101c';
  ctx.fillRect(0, 0, 512, 320);
  const cx = 186;
  const cy = 176;
  const r = 122;
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI * 0.78, Math.PI * 2.22);
  ctx.stroke();

  const limRatio = Math.min(1, snapshot.speedLimitKmh / 100);
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, r + 11, Math.PI * 0.78, Math.PI * (0.78 + limRatio * 1.44));
  ctx.stroke();

  const spdRatio = Math.min(1, snapshot.kinematics.speedKmh / 100);
  ctx.strokeStyle = snapshot.isOverspeeding ? '#ef4444' : '#38bdf8';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(cx, cy, r, Math.PI * 0.78, Math.PI * (0.78 + spdRatio * 1.44));
  ctx.stroke();

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 58px monospace';
  ctx.textAlign = 'center';
  ctx.fillText(`${Math.round(snapshot.kinematics.speedKmh)}`, cx, cy + 14);
  ctx.font = '600 15px monospace';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('km/h', cx, cy + 38);
  ctx.textAlign = 'left';

  ctx.fillStyle = '#0f1b2d';
  ctx.fillRect(334, 34, 162, 252);
  ctx.fillStyle = '#38bdf8';
  ctx.font = '700 14px monospace';
  ctx.fillText('TRYB JAZDY', 348, 62);
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 19px monospace';
  ctx.fillText(snapshot.atoEnabled ? 'ATO AUTO' : 'RĘCZNY', 348, 92);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 13px monospace';
  ctx.fillText('NASTAWNIK', 348, 134);
  ctx.fillStyle = snapshot.kinematics.throttle > 0.02 ? '#22c55e' : snapshot.kinematics.serviceBrake > 0.02 ? '#f59e0b' : '#cbd5e1';
  ctx.font = '700 22px monospace';
  ctx.fillText(snapshot.kinematics.throttle > 0.02 ? `T +${Math.round(snapshot.kinematics.throttle * 100)}%` : snapshot.kinematics.serviceBrake > 0.02 ? `B -${Math.round(snapshot.kinematics.serviceBrake * 100)}%` : '0 WYBIEG', 348, 166);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '700 13px monospace';
  ctx.fillText('DRZWI', 348, 212);
  ctx.fillStyle = snapshot.doorState === 'open' ? '#fbbf24' : '#34d399';
  ctx.font = '700 17px monospace';
  ctx.fillText(snapshot.doorState === 'open' ? `OTWARTE (${snapshot.openDoorSide === 'left' ? 'L' : 'P'})` : 'ZAMKNIĘTE', 348, 242);
}

class AlstomCabScreens implements IAlstomCabScreens {
  private readonly tcms: ReturnType<typeof createCanvasTextureSurface>;
  private readonly speedo: ReturnType<typeof createCanvasTextureSurface>;
  private readonly monitor: ReturnType<typeof createCanvasTextureSurface>;
  public readonly tcmsTexture: THREE.CanvasTexture;
  public readonly speedoTexture: THREE.CanvasTexture;
  public readonly mirrorMonitorTexture: THREE.CanvasTexture;
  private elapsed = 1;
  private lastOpenDoorSide: DoorSide | null | undefined = undefined;
  private lastRenderKey = '';

  public constructor(maxAnisotropy: number) {
    this.tcms = createCanvasTextureSurface({ width: 1024, height: 640, maxAnisotropy });
    this.speedo = createCanvasTextureSurface({ width: 1024, height: 640, maxAnisotropy });
    this.monitor = createCanvasTextureSurface({ width: 1024, height: 600, maxAnisotropy });
    this.tcmsTexture = this.tcms.texture;
    this.speedoTexture = this.speedo.texture;
    this.mirrorMonitorTexture = this.monitor.texture;
    this.paintScaled(this.monitor.ctx, () => drawCctvDualCameraOverlay(this.monitor.ctx, null));
    this.monitor.texture.needsUpdate = true;
  }

  public update(snapshot: ISimulationSnapshot, dtSec: number): void {
    this.elapsed += dtSec;
    if (snapshot.openDoorSide !== this.lastOpenDoorSide) {
      this.lastOpenDoorSide = snapshot.openDoorSide;
      this.paintScaled(this.monitor.ctx, () => drawCctvDualCameraOverlay(this.monitor.ctx, snapshot.openDoorSide));
      this.monitor.texture.needsUpdate = true;
    }
    if (this.elapsed < 0.22) return;
    this.elapsed = 0;
    const key = [
      Math.round(snapshot.kinematics.speedKmh), Math.round(snapshot.speedLimitKmh),
      Math.round(snapshot.kinematics.throttle * 20), Math.round(snapshot.kinematics.serviceBrake * 20),
      snapshot.doorState, snapshot.openDoorSide ?? 'none', snapshot.currentStation.stationIndex,
      Math.round(snapshot.currentStation.distanceToTargetM), snapshot.tcms.activeFault,
      snapshot.deadZone?.breakerTripped ? 1 : 0, snapshot.deadZone?.activeZone ? 1 : 0,
    ].join('|');
    if (key === this.lastRenderKey) return;
    this.lastRenderKey = key;
    this.paintScaled(this.tcms.ctx, () => drawAlstomTcmsScreen(this.tcms.ctx, snapshot));
    this.paintScaled(this.speedo.ctx, () => drawAlstomSpeedoScreen(this.speedo.ctx, snapshot));
    this.tcms.texture.needsUpdate = true;
    this.speedo.texture.needsUpdate = true;
  }

  private paintScaled(ctx: CanvasRenderingContext2D, draw: () => void): void {
    ctx.save();
    ctx.scale(2, 2);
    draw();
    ctx.restore();
  }

  public dispose(): void {
    this.tcms.texture.dispose();
    this.speedo.texture.dispose();
    this.monitor.texture.dispose();
  }
}

export function createAlstomCabScreens(maxAnisotropy: number): IAlstomCabScreens {
  return new AlstomCabScreens(maxAnisotropy);
}
