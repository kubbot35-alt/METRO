import * as THREE from 'three';
import { computePlatformSipCountdown, type IPlatformSipDisplayData } from '../../domain/platformSipCountdown';
import type { ISimulationSnapshot, IStationSpec, LanguageId } from '../../domain/types';

export interface IStationSipPair {
  readonly stationIndex: number;
  readonly stationDistanceM: number;
  readonly playerMat: THREE.MeshStandardMaterial;
  readonly oppMat: THREE.MeshStandardMaterial;
  readonly redrawPlayer: (data: IPlatformSipDisplayData) => void;
  readonly redrawOpp: (data: IPlatformSipDisplayData) => void;
  lastPlayerSig: string;
  lastOppSig: string;
}

export interface ILiveSipBoardUpdater {
  update(snapshot: ISimulationSnapshot, lang: LanguageId, visibleIndices: readonly number[]): void;
  setNightMode(active: boolean): void;
}

interface ISipCanvasPainter {
  readonly texture: THREE.CanvasTexture;
  readonly paint: (data: IPlatformSipDisplayData) => void;
}

function createSipCanvasPainter(lineCssColor: string, maxAnisotropy: number): ISipCanvasPainter {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 144;
  const ctx = canvas.getContext('2d');
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = maxAnisotropy;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  const paint = (data: IPlatformSipDisplayData): void => {
    if (!ctx) return;
    paintSipBoardFrame(ctx, lineCssColor, data);
    texture.needsUpdate = true;
  };
  return { texture, paint };
}

function paintSipBoardFrame(ctx: CanvasRenderingContext2D, lineCss: string, data: IPlatformSipDisplayData): void {
  ctx.fillStyle = '#070a10';
  ctx.fillRect(0, 0, 512, 144);
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, 506, 138);
  ctx.fillStyle = lineCss;
  ctx.fillRect(18, 18, 72, 48);
  ctx.fillStyle = '#ffffff';
  ctx.font = `bold ${data.lineBadge.length > 2 ? 24 : 30}px "Chakra Petch", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(data.lineBadge, 54, 44);
  paintRowOne(ctx, data);
  paintRowTwo(ctx, data);
}

function paintRowOne(ctx: CanvasRenderingContext2D, data: IPlatformSipDisplayData): void {
  const dest = data.row1.destination;
  ctx.fillStyle = '#fbbf24';
  ctx.font = `bold ${dest.length > 13 ? 21 : 27}px "JetBrains Mono", monospace`;
  ctx.textAlign = 'left';
  ctx.fillText(dest, 106, 44);
  ctx.fillStyle = data.row1.isImminent ? '#34d399' : '#fef3c7';
  ctx.textAlign = 'right';
  ctx.font = 'bold 27px "JetBrains Mono", monospace';
  ctx.fillText(data.row1.etaText, 492, 44);
}

function paintRowTwo(ctx: CanvasRenderingContext2D, data: IPlatformSipDisplayData): void {
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(18, 80, 476, 46);
  ctx.fillStyle = '#f59e0b';
  ctx.textAlign = 'left';
  ctx.font = '600 22px "JetBrains Mono", monospace';
  ctx.fillText(data.row2.destination, 30, 104);
  ctx.textAlign = 'right';
  ctx.fillStyle = data.row2.isImminent ? '#34d399' : '#fef3c7';
  ctx.fillText(data.row2.etaText, 480, 104);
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
  const pPainter = createSipCanvasPainter(lineCss, maxAnisotropy);
  const oPainter = createSipCanvasPainter(lineCss, maxAnisotropy);
  const playerMat = makeSipMaterial(pPainter.texture);
  const oppMat = makeSipMaterial(oPainter.texture);
  disposables.push(pPainter.texture, oPainter.texture, playerMat, oppMat);
  pPainter.paint({
    lineBadge, clockText: '08:00',
    row1: { destination: destLed, etaText: '1 min', isImminent: false },
    row2: { destination: destLed, etaText: '5 min', isImminent: false },
  });
  oPainter.paint({
    lineBadge, clockText: '08:00',
    row1: { destination: oppDestLed, etaText: '2 min', isImminent: false },
    row2: { destination: oppDestLed, etaText: '6 min', isImminent: false },
  });
  return {
    stationIndex, stationDistanceM: station.distanceM, playerMat, oppMat,
    redrawPlayer: pPainter.paint, redrawOpp: oPainter.paint,
    lastPlayerSig: '', lastOppSig: '',
  };
}

export class LiveSipBoardUpdater implements ILiveSipBoardUpdater {
  private lastElapsed = -10;
  private lastLang: LanguageId | null = null;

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
    if (lang === this.lastLang && Math.abs(snapshot.elapsedTimeSec - this.lastElapsed) < 0.45) return;
    this.lastElapsed = snapshot.elapsedTimeSec;
    this.lastLang = lang;
    for (let i = 0; i < visibleIndices.length; i += 1) {
      const pair = this.pairs[visibleIndices[i]];
      if (pair) this.refreshPair(pair, snapshot, lang);
    }
  }

  private refreshPair(pair: IStationSipPair, snapshot: ISimulationSnapshot, lang: LanguageId): void {
    const base = {
      lang, lineBadge: this.lineBadge, destinationLed: this.destLed, oppositeDestinationLed: this.oppDestLed,
      stationIndex: pair.stationIndex, stationDistanceM: pair.stationDistanceM,
      playerPositionM: snapshot.kinematics.positionM, playerSpeedMs: snapshot.kinematics.speedMs,
      leadingTrainActive: snapshot.leadingTrain.active, leadingTrainPositionM: snapshot.leadingTrain.positionM,
      leadingTrainSpeedMs: snapshot.leadingTrain.speedMs, oncomingTrainActive: snapshot.oncomingTrain.active,
      oncomingTrainPositionM: snapshot.oncomingTrain.positionM, oncomingTrainSpeedMs: snapshot.oncomingTrain.speedMs,
      timeOfDayId: snapshot.timeOfDay.id, clockSec: snapshot.schedule.currentClockSec,
    };
    const pData = computePlatformSipCountdown({ ...base, trackSide: 'player' });
    const pSig = `${pData.row1.destination}|${pData.row1.etaText}|${pData.row2.etaText}`;
    if (pSig !== pair.lastPlayerSig) { pair.lastPlayerSig = pSig; pair.redrawPlayer(pData); }
    const oData = computePlatformSipCountdown({ ...base, trackSide: 'opposite' });
    const oSig = `${oData.row1.destination}|${oData.row1.etaText}|${oData.row2.etaText}`;
    if (oSig !== pair.lastOppSig) { pair.lastOppSig = oSig; pair.redrawOpp(oData); }
  }
}
