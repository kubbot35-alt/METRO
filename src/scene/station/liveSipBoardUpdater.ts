import * as THREE from 'three';
import { computePlatformSipCountdown, type IPlatformSipDisplayData } from '../../domain/platformSipCountdown';
import type { ISimulationSnapshot, IStationSpec, LanguageId } from '../../domain/types';
import type { WtpAlertSeverity } from '../../domain/wtp/wtpTypes';

export interface IStationSipPair {
  readonly stationIndex: number;
  readonly stationName: string;
  readonly stationCode: string;
  readonly stationDistanceM: number;
  readonly playerMat: THREE.MeshStandardMaterial;
  readonly oppMat: THREE.MeshStandardMaterial;
  readonly redrawPlayer: (data: IPlatformSipDisplayData, tickerOffsetPx: number) => void;
  readonly redrawOpp: (data: IPlatformSipDisplayData, tickerOffsetPx: number) => void;
  lastPlayerSig: string;
  lastOppSig: string;
}

export interface ILiveSipBoardUpdater {
  update(snapshot: ISimulationSnapshot, lang: LanguageId, visibleIndices: readonly number[]): void;
  setNightMode(active: boolean): void;
}

interface ISipCanvasPainter {
  readonly texture: THREE.CanvasTexture;
  readonly paint: (data: IPlatformSipDisplayData, tickerOffsetPx: number) => void;
}

const CANVAS_W = 512;
const CANVAS_H = 168;

function createSipCanvasPainter(lineCssColor: string, stationLabel: string, maxAnisotropy: number): ISipCanvasPainter {
  const canvas = document.createElement('canvas');
  canvas.width = CANVAS_W;
  canvas.height = CANVAS_H;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  const paint = (data: IPlatformSipDisplayData, tickerOffsetPx: number): void => {
    if (!ctx) return;
    paintSipBoardFrame(ctx, lineCssColor, stationLabel, data, tickerOffsetPx);
    texture.needsUpdate = true;
  };
  return { texture, paint };
}

function paintSipBoardFrame(
  ctx: CanvasRenderingContext2D,
  lineCss: string,
  stationLabel: string,
  data: IPlatformSipDisplayData,
  tickerOffsetPx: number,
): void {
  ctx.fillStyle = '#070a10';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 5;
  ctx.strokeRect(3, 3, CANVAS_W - 6, CANVAS_H - 6);
  ctx.fillStyle = lineCss;
  ctx.fillRect(18, 14, 72, 46);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${data.lineBadge.length > 2 ? 23 : 28}px "Chakra Petch", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(data.lineBadge, 54, 38);
  paintRowOne(ctx, data);
  paintRowTwo(ctx, data);
  paintBottomTicker(ctx, stationLabel, data, tickerOffsetPx);
}

function paintRowOne(ctx: CanvasRenderingContext2D, data: IPlatformSipDisplayData): void {
  const arrow = data.directionHeader?.directionArrow ? `${data.directionHeader.directionArrow} ` : '';
  const dest = `${arrow}${data.row1.destination}`;
  ctx.fillStyle = '#fbbf24';
  ctx.font = `bold ${dest.length > 14 ? 20 : 25}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'left';
  ctx.fillText(dest, 102, 38);
  ctx.fillStyle = data.row1.isImminent ? '#34d399' : '#fef3c7';
  ctx.textAlign = 'right';
  ctx.font = 'bold 26px "JetBrains Mono", monospace';
  ctx.fillText(data.row1.etaText, 492, 38);
}

function paintRowTwo(ctx: CanvasRenderingContext2D, data: IPlatformSipDisplayData): void {
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(18, 70, 476, 44);
  ctx.fillStyle = '#f59e0b';
  ctx.textAlign = 'left';
  ctx.font = '600 21px "JetBrains Mono", monospace';
  ctx.fillText(data.row2.destination, 30, 93);
  ctx.textAlign = 'right';
  ctx.fillStyle = data.row2.isImminent ? '#34d399' : '#fef3c7';
  ctx.fillText(data.row2.etaText, 480, 93);
}

function paintBottomTicker(
  ctx: CanvasRenderingContext2D,
  stationLabel: string,
  data: IPlatformSipDisplayData,
  tickerOffsetPx: number,
): void {
  const sev = data.tickerSeverity ?? 'info';
  const hasTicker = Boolean(data.tickerText && data.tickerText.length > 0);
  const bg = !hasTicker
    ? '#0b1424'
    : sev === 'disruption'
      ? '#5c0c14'
      : sev === 'warning'
        ? '#522905'
        : '#0b2239';
  const fg = !hasTicker
    ? '#94a3b8'
    : sev === 'disruption'
      ? '#fecaca'
      : sev === 'warning'
        ? '#fde68a'
        : '#7dd3fc';
  ctx.fillStyle = bg;
  ctx.fillRect(18, 122, 476, 34);
  ctx.save();
  ctx.beginPath();
  ctx.rect(22, 122, 468, 34);
  ctx.clip();
  ctx.fillStyle = fg;
  ctx.font = 'bold 16px "JetBrains Mono", monospace';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  const liveArrivalPrefix = data.directionHeader?.pulseHighlight
    ? `${data.directionHeader.countdownSubtext} · `
    : '';
  const message = hasTicker
    ? `${liveArrivalPrefix}${data.tickerText!}`
    : `${liveArrivalPrefix}${stationLabel} · ${data.clockText} · WTP WARSZAWA`;
  const textWidth = Math.max(240, ctx.measureText(message).width);
  const loopSpan = textWidth + 90;
  const shift = tickerOffsetPx % loopSpan;
  const startX = 28 - shift;
  ctx.fillText(message, startX, 140);
  if (startX + loopSpan < 490) {
    ctx.fillText(message, startX + loopSpan, 140);
  }
  ctx.restore();
}

function makeSipMaterial(tex: THREE.CanvasTexture): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({
    map: tex,
    emissiveMap: tex,
    emissive: 0xffffff,
    emissiveIntensity: 0.55,
    roughness: 0.35,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
}

function resolveLineKey(lineId: string): 'M1' | 'M2' | 'M3' {
  if (lineId === 'M2') return 'M2';
  if (lineId === 'M3') return 'M3';
  return 'M1';
}

function resolveWtpSipMeta(snapshot: ISimulationSnapshot, lang: LanguageId): {
  readonly headwaySec: number | null;
  readonly tickerText: string | null;
  readonly tickerSeverity: WtpAlertSeverity;
} {
  const wtp = snapshot.wtpLive;
  if (!wtp || !wtp.enabled) {
    return { headwaySec: null, tickerText: null, tickerSeverity: 'info' };
  }
  const lineKey = resolveLineKey(snapshot.line.id);
  const hw = wtp.headwaysByLine[lineKey];
  const alert = wtp.alerts.find((a) => a.lineIds.includes(lineKey)) ?? wtp.alerts[0] ?? null;
  const modeTag = wtp.status === 'online'
    ? 'WTP LIVE'
    : wtp.status === 'hybrid_cache'
      ? 'WTP CACHE'
      : 'WTP MODEL';
  if (alert) {
    const title = lang === 'en' ? alert.titleEn : alert.titlePl;
    return {
      headwaySec: hw?.headwaySec ?? null,
      tickerText: `[${modeTag}] ${title} · ${lang === 'en' ? 'HEADWAY' : 'TAKT'}: ${hw?.headwayLabel ?? '4 min'}`,
      tickerSeverity: alert.severity,
    };
  }
  return {
    headwaySec: hw?.headwaySec ?? null,
    tickerText: lang === 'en'
      ? `[${modeTag}] LINE ${lineKey} ON SCHEDULE · HEADWAY ${hw?.headwayLabel ?? '4 min'} · WARSAW ${wtp.warsawClockLabel}`
      : `[${modeTag}] LINIA ${lineKey} KURSUJE PŁYNNIE · TAKT ${hw?.headwayLabel ?? '4 min'} · WARSZAWA ${wtp.warsawClockLabel}`,
    tickerSeverity: 'info',
  };
}

export function createStationSipPair(
  station: IStationSpec,
  stationIndex: number,
  lineBadge: string,
  destLed: string,
  oppDestLed: string,
  lineCss: string,
  maxAnisotropy: number,
  disposables: Array<{ dispose(): void }>,
): IStationSipPair {
  const stationLabel = `${station.code} ${station.name.toUpperCase()}`;
  const pPainter = createSipCanvasPainter(lineCss, stationLabel, maxAnisotropy);
  const oPainter = createSipCanvasPainter(lineCss, stationLabel, maxAnisotropy);
  const playerMat = makeSipMaterial(pPainter.texture);
  const oppMat = makeSipMaterial(oPainter.texture);
  disposables.push(pPainter.texture, oPainter.texture, playerMat, oppMat);
  pPainter.paint({
    lineBadge, clockText: '08:00',
    row1: { destination: destLed, etaText: '1 min', isImminent: false },
    row2: { destination: destLed, etaText: '5 min', isImminent: false },
  }, 0);
  oPainter.paint({
    lineBadge, clockText: '08:00',
    row1: { destination: oppDestLed, etaText: '2 min', isImminent: false },
    row2: { destination: oppDestLed, etaText: '6 min', isImminent: false },
  }, 0);
  return {
    stationIndex, stationName: station.name, stationCode: station.code, stationDistanceM: station.distanceM, playerMat, oppMat,
    redrawPlayer: pPainter.paint, redrawOpp: oPainter.paint,
    lastPlayerSig: '', lastOppSig: '',
  };
}

export class LiveSipBoardUpdater implements ILiveSipBoardUpdater {
  private lastElapsed = -10;
  private lastLang: LanguageId | null = null;
  private tickerOffsetPx = 0;

  public constructor(
    private readonly pairs: readonly IStationSipPair[],
    private readonly lineBadge: string,
    private readonly destLed: string,
    private readonly oppDestLed: string,
  ) {}

  public setNightMode(active: boolean): void {
    const intensity = active ? 0.14 : 0.55;
    for (let i = 0; i < this.pairs.length; i += 1) {
      this.pairs[i].playerMat.emissiveIntensity = intensity;
      this.pairs[i].oppMat.emissiveIntensity = intensity;
    }
  }

  public update(snapshot: ISimulationSnapshot, lang: LanguageId, visibleIndices: readonly number[]): void {
    const dtSince = Math.abs(snapshot.elapsedTimeSec - this.lastElapsed);
    if (lang === this.lastLang && dtSince < 0.32) return;
    this.lastElapsed = snapshot.elapsedTimeSec;
    this.lastLang = lang;
    const wtpMeta = resolveWtpSipMeta(snapshot, lang);
    const hasScrollingTicker = Boolean(wtpMeta.tickerText);
    if (hasScrollingTicker) {
      this.tickerOffsetPx = (this.tickerOffsetPx + 22) % 4096;
    }

    // Identify nearest visible station so only 1 active station scrolls ticker per tick (60 FPS budget)
    let nearestStationIdx = -1;
    let nearestDist = Infinity;
    for (let i = 0; i < visibleIndices.length; i += 1) {
      const pair = this.pairs[visibleIndices[i]];
      if (!pair) continue;
      const d = Math.abs(pair.stationDistanceM - snapshot.kinematics.positionM);
      if (d < nearestDist) {
        nearestDist = d;
        nearestStationIdx = pair.stationIndex;
      }
    }

    for (let i = 0; i < visibleIndices.length; i += 1) {
      const pair = this.pairs[visibleIndices[i]];
      if (!pair) continue;
      const shouldScrollTicker = hasScrollingTicker && pair.stationIndex === nearestStationIdx && nearestDist <= 280;
      this.refreshPair(pair, snapshot, lang, wtpMeta, shouldScrollTicker);
    }
  }

  private refreshPair(
    pair: IStationSipPair,
    snapshot: ISimulationSnapshot,
    lang: LanguageId,
    wtpMeta: ReturnType<typeof resolveWtpSipMeta>,
    scrollTicker: boolean,
  ): void {
    const base = {
      lang, lineBadge: this.lineBadge, destinationLed: this.destLed, oppositeDestinationLed: this.oppDestLed,
      stationIndex: pair.stationIndex, stationDistanceM: pair.stationDistanceM,
      playerPositionM: snapshot.kinematics.positionM, playerSpeedMs: snapshot.kinematics.speedMs,
      leadingTrainActive: snapshot.leadingTrain.active, leadingTrainPositionM: snapshot.leadingTrain.positionM,
      leadingTrainSpeedMs: snapshot.leadingTrain.speedMs, oncomingTrainActive: snapshot.oncomingTrain.active,
      oncomingTrainPositionM: snapshot.oncomingTrain.positionM, oncomingTrainSpeedMs: snapshot.oncomingTrain.speedMs,
      timeOfDayId: snapshot.timeOfDay.id, clockSec: snapshot.schedule.currentClockSec,
      wtpHeadwaySec: wtpMeta.headwaySec,
      wtpTickerText: wtpMeta.tickerText,
      wtpTickerSeverity: wtpMeta.tickerSeverity,
    };
    const scrollTag = scrollTicker ? String(this.tickerOffsetPx) : '0';
    const playerDoorsHere = snapshot.currentStation.stationIndex === pair.stationIndex && snapshot.doorState === 'open';
    const oppDoorsHere = snapshot.oncomingTrain.active && snapshot.oncomingTrain.stationIndex === pair.stationIndex && snapshot.oncomingTrain.doorsOpen;
    const pData = computePlatformSipCountdown({ ...base, trackSide: 'player', doorsOpenAtStation: playerDoorsHere });
    const pSig = `${pData.row1.destination}|${pData.row1.etaText}|${pData.row2.etaText}|${pData.directionHeader?.countdownSubtext ?? ''}|${wtpMeta.tickerText ?? ''}|${wtpMeta.tickerSeverity}|${scrollTag}`;
    if (pSig !== pair.lastPlayerSig) {
      pair.lastPlayerSig = pSig;
      pair.redrawPlayer(pData, scrollTicker ? this.tickerOffsetPx : 0);
    }
    const oData = computePlatformSipCountdown({ ...base, trackSide: 'opposite', doorsOpenAtStation: oppDoorsHere });
    const oSig = `${oData.row1.destination}|${oData.row1.etaText}|${oData.row2.etaText}|${oData.directionHeader?.countdownSubtext ?? ''}|${wtpMeta.tickerText ?? ''}|${wtpMeta.tickerSeverity}|${scrollTag}`;
    if (oSig !== pair.lastOppSig) {
      pair.lastOppSig = oSig;
      pair.redrawOpp(oData, scrollTicker ? this.tickerOffsetPx : 0);
    }
  }
}
