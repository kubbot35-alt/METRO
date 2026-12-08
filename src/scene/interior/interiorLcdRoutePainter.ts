import * as THREE from 'three';
import { formatClockTime } from '../../domain/scheduleSystem';
import type { ISimulationSnapshot, LanguageId } from '../../domain/types';
import { enforceCrispTextureFiltering } from '../shared/textureSharpness';

export interface IInteriorLcdRouteDisplay {
  readonly texture: THREE.CanvasTexture;
  update(snapshot: ISimulationSnapshot, lang: LanguageId): void;
  dispose(): void;
}

function resolveUpcomingWindow(snapshot: ISimulationSnapshot): { readonly names: readonly string[]; readonly nextOffset: number } {
  const stations = snapshot.stations;
  const idx = Math.max(0, Math.min(stations.length - 1, snapshot.currentStation.stationIndex));
  const start = Math.max(0, Math.min(idx - 1, Math.max(0, stations.length - 5)));
  const names = stations.slice(start, start + 5).map((s) => s.name);
  return { names, nextOffset: idx - start };
}

function drawRouteHeader(ctx: CanvasRenderingContext2D, snapshot: ISimulationSnapshot, lang: LanguageId, clockStr: string): void {
  const isEn = lang === 'en';
  const badge = snapshot.line.badgeCode ?? snapshot.line.id;
  const station = snapshot.currentStation.station.name.toUpperCase();
  const isTech = snapshot.challenge?.skipStations === true;
  const status = isTech
    ? (isEn ? 'TECHNICAL RUN' : 'PRZEJAZD TECHNICZNY')
    : `${snapshot.doorState === 'open' ? (isEn ? 'STATION' : 'STACJA') : (isEn ? 'NEXT' : 'NASTĘPNA')}: ${station}`;

  ctx.fillStyle = '#07101f';
  ctx.fillRect(0, 0, 512, 160);
  ctx.fillStyle = snapshot.line.cssColor || '#2563eb';
  ctx.fillRect(10, 10, 56, 36);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(badge, 38, 29);

  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 17px "Inter", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(status.slice(0, 26), 76, 28);

  const loadStr = `${snapshot.passengerLoad.occupancyPercent}% · ${Math.round(snapshot.passengerLoad.massTonnes)}t`;
  ctx.fillStyle = snapshot.passengerLoad.heavyLoadActive ? '#f59e0b' : '#94a3b8';
  ctx.font = '700 13px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(`${loadStr}  ${clockStr}`, 500, 28);
}

function drawRouteBeads(ctx: CanvasRenderingContext2D, names: readonly string[], nextOffset: number, lineColor: string): void {
  const count = Math.max(1, names.length);
  const startX = 48;
  const endX = 464;
  const lineY = 76;
  ctx.strokeStyle = lineColor;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(startX, lineY);
  ctx.lineTo(endX, lineY);
  ctx.stroke();

  names.forEach((name, i) => {
    const x = count === 1 ? (startX + endX) / 2 : startX + (i / (count - 1)) * (endX - startX);
    const isPast = i < nextOffset;
    const isNext = i === nextOffset;
    ctx.beginPath();
    ctx.arc(x, lineY, isNext ? 9 : 6, 0, Math.PI * 2);
    ctx.fillStyle = isPast ? '#475569' : isNext ? '#f5c71a' : '#f8fafc';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = isNext ? '#ffffff' : '#0f172a';
    ctx.stroke();

    ctx.fillStyle = isPast ? '#64748b' : isNext ? '#f5c71a' : '#e2e8f0';
    ctx.font = isNext ? 'bold 12px "Inter", sans-serif' : '600 11px "Inter", sans-serif';
    ctx.textAlign = 'center';
    const label = name.length > 13 ? `${name.slice(0, 12)}.` : name;
    ctx.fillText(label, x, i % 2 === 0 ? lineY + 24 : lineY + 42);
  });
}

function drawBottomDirectionBar(ctx: CanvasRenderingContext2D, snapshot: ISimulationSnapshot, lang: LanguageId): void {
  const dirLabel = lang === 'en' ? 'DIRECTION' : 'KIERUNEK';
  const wtp = snapshot.wtpLive;
  const lineKey: 'M1' | 'M2' | 'M3' = snapshot.line.id === 'M2' ? 'M2' : snapshot.line.id === 'M3' ? 'M3' : 'M1';
  const lineAlert = wtp?.enabled ? wtp.alerts.find((a) => a.lineIds.includes(lineKey) && a.severity !== 'info') : undefined;
  const hwLabel = wtp?.enabled ? wtp.headwaysByLine[lineKey]?.headwayLabel : null;

  ctx.fillStyle = lineAlert?.severity === 'disruption' ? '#4c0d16' : lineAlert ? '#422006' : '#0f1b2d';
  ctx.fillRect(0, 134, 512, 26);
  ctx.fillStyle = lineAlert?.severity === 'disruption' ? '#fecaca' : lineAlert ? '#fde68a' : '#38bdf8';
  ctx.font = 'bold 12px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  if (lineAlert) {
    const msg = lang === 'en' ? lineAlert.titleEn : lineAlert.titlePl;
    ctx.fillText(`WTP · ${msg.slice(0, 44)}`, 14, 148);
  } else if (hwLabel) {
    ctx.fillText(`${dirLabel}: ${snapshot.line.destinationLed} · WTP ${hwLabel}`, 14, 148);
  } else {
    ctx.fillText(`${dirLabel}: ${snapshot.line.destinationLed}`, 14, 148);
  }
  const progress = Math.max(0.03, Math.min(1, (snapshot.currentStation.stationIndex + 1) / Math.max(1, snapshot.stations.length)));
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(366, 143, 132, 8);
  ctx.fillStyle = snapshot.line.cssColor || '#2563eb';
  ctx.fillRect(366, 143, Math.round(132 * progress), 8);
}

export class InteriorLcdRouteDisplay implements IInteriorLcdRouteDisplay {
  public readonly texture: THREE.CanvasTexture;
  private readonly ctx: CanvasRenderingContext2D;
  private lastKey = '';

  public constructor(maxAnisotropy = 4) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 160;
    this.ctx = canvas.getContext('2d')!;
    this.texture = new THREE.CanvasTexture(canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    enforceCrispTextureFiltering(this.texture, maxAnisotropy);
  }

  public update(snapshot: ISimulationSnapshot, lang: LanguageId): void {
    const clockStr = formatClockTime(snapshot.schedule.currentClockSec).slice(0, 5);
    const wtpKey = snapshot.wtpLive?.enabled ? `${snapshot.wtpLive.status}:${snapshot.wtpLive.alerts[0]?.id ?? ''}:${snapshot.wtpLive.warsawMinuteOfDay}` : 'off';
    const key = `${snapshot.line.id}|${snapshot.currentStation.stationIndex}|${snapshot.doorState}|${clockStr}|${snapshot.passengerLoad.occupancyPercent}|${lang}|${snapshot.challenge?.id ?? ''}|${wtpKey}`;
    if (key === this.lastKey) return;
    this.lastKey = key;
    const win = resolveUpcomingWindow(snapshot);
    drawRouteHeader(this.ctx, snapshot, lang, clockStr);
    drawRouteBeads(this.ctx, win.names, win.nextOffset, snapshot.line.cssColor || '#2563eb');
    drawBottomDirectionBar(this.ctx, snapshot, lang);
    this.texture.needsUpdate = true;
  }

  public dispose(): void {
    this.texture.dispose();
  }
}
