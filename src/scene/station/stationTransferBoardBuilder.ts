import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { IStationSpec, PlatformLayout } from '../../domain/types';
import {
  getStationHallWallBounds,
  STATION_MEZZANINE_FLOOR_Y,
  STATION_NORTH_ESC_TOP_Z,
  STATION_SOUTH_ESC_TOP_Z,
} from '../../domain/stationMezzanineGeometry';
import { buildSurfaceTransfersForStation, getWarsawDateTimeParts } from '../../domain/wtp/wtpScheduleModel';
import { findWtpTransferHub, isMajorWtpTransferHub, normalizeStationKey } from '../../domain/wtp/wtpStationCatalog';
import type { IWtpLiveSnapshot, IWtpSurfaceDeparture } from '../../domain/wtp/wtpTypes';

export interface IHubTransferBoardController {
  update(wtpLive: IWtpLiveSnapshot | undefined): void;
  setNightMode(active: boolean): void;
}

const BOARD_W = 512;
const BOARD_H = 640;

function paintTransferTotemCanvas(
  ctx: CanvasRenderingContext2D,
  stationName: string,
  hubSubtitle: string,
  departures: readonly IWtpSurfaceDeparture[],
  clockLabel: string,
  wtpStatus: string,
): void {
  ctx.fillStyle = '#07111e';
  ctx.fillRect(0, 0, BOARD_W, BOARD_H);

  // Header band (Warsaw WTP yellow/navy styling)
  ctx.fillStyle = '#f5c71a';
  ctx.fillRect(0, 0, BOARD_W, 92);
  ctx.fillStyle = '#0f172a';
  ctx.font = 'bold 30px "Chakra Petch", sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('WTP · PRZESIADKI', 24, 34);
  ctx.font = 'bold 17px "JetBrains Mono", monospace';
  ctx.fillText(stationName.toUpperCase().slice(0, 22), 24, 68);
  ctx.textAlign = 'right';
  ctx.font = 'bold 26px "JetBrains Mono", monospace';
  ctx.fillText(clockLabel, BOARD_W - 22, 48);

  // Hub subtitle strip
  ctx.fillStyle = '#0e1d33';
  ctx.fillRect(0, 92, BOARD_W, 42);
  ctx.fillStyle = '#7dd3fc';
  ctx.textAlign = 'left';
  ctx.font = '600 15px "JetBrains Mono", monospace';
  ctx.fillText(hubSubtitle.slice(0, 32), 24, 114);
  ctx.textAlign = 'right';
  ctx.fillStyle = wtpStatus === 'online' ? '#34d399' : '#38bdf8';
  ctx.fillText(wtpStatus === 'online' ? 'LIVE' : 'WTP', BOARD_W - 22, 114);

  // Departure rows
  departures.slice(0, 6).forEach((dep, idx) => {
    const y = 148 + idx * 76;
    ctx.fillStyle = idx % 2 === 0 ? '#0d1829' : '#111f35';
    ctx.fillRect(16, y, BOARD_W - 32, 64);
    ctx.strokeStyle = '#1e3a5f';
    ctx.lineWidth = 2;
    ctx.strokeRect(16, y, BOARD_W - 32, 64);

    const badgeBg = dep.mode === 'tram' ? '#dc2626' : dep.mode === 'skm' ? '#2563eb' : '#d97706';
    ctx.fillStyle = badgeBg;
    ctx.fillRect(28, y + 12, 74, 40);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.font = 'bold 24px "JetBrains Mono", monospace';
    ctx.fillText(dep.line, 65, y + 33);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 12px "JetBrains Mono", monospace';
    ctx.fillText(dep.mode === 'tram' ? 'TRAMWAJ' : dep.mode === 'skm' ? 'KOLEJ SKM' : 'AUTOBUS', 116, y + 21);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 21px "Inter", sans-serif';
    ctx.fillText(dep.destination.slice(0, 18), 116, y + 46);

    ctx.textAlign = 'right';
    ctx.fillStyle = dep.etaMin <= 2 ? '#34d399' : '#fbbf24';
    ctx.font = 'bold 25px "JetBrains Mono", monospace';
    ctx.fillText(`${dep.etaMin} min`, BOARD_W - 30, y + 34);
  });

  // Footer
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, BOARD_H - 36, BOARD_W, 36);
  ctx.fillStyle = '#94a3b8';
  ctx.textAlign = 'center';
  ctx.font = '600 13px "JetBrains Mono", monospace';
  ctx.fillText('WARSZAWSKI TRANSPORT PUBLICZNY · STREFA 1', BOARD_W / 2, BOARD_H - 18);
}

/**
 * Builds sculpted non-BoxGeometry 3D mezzanine WTP Transfer Totems at major Warsaw interchange hubs.
 * Uses RoundedBoxGeometry, CylinderGeometry rails, and PlaneGeometry CanvasTexture displays (zero new lights).
 */
export function buildStationTransferBoard3d(
  stationGroup: THREE.Group,
  station: IStationSpec,
  layout: PlatformLayout,
  _centerZ: number,
  maxAnisotropy: number,
  disposables: Array<{ dispose(): void }>,
): IHubTransferBoardController | null {
  if (!isMajorWtpTransferHub(station.name)) return null;
  const hub = findWtpTransferHub(station.name);
  if (!hub) return null;

  const canvas = document.createElement('canvas');
  canvas.width = BOARD_W;
  canvas.height = BOARD_H;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.max(1, maxAnisotropy);
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.generateMipmaps = true;

  const initParts = getWarsawDateTimeParts();
  const initDeps = buildSurfaceTransfersForStation(station.name, initParts);
  if (ctx) {
    paintTransferTotemCanvas(ctx, station.name, hub.hubLabelPl, initDeps, initParts.clockLabel, 'offline_fallback');
    tex.needsUpdate = true;
  }

  const bodyGeo = new RoundedBoxGeometry(1.16, 2.28, 0.2, 2, 0.04);
  const plinthGeo = new RoundedBoxGeometry(1.32, 0.22, 0.34, 2, 0.04);
  const crownGeo = new RoundedBoxGeometry(1.22, 0.14, 0.24, 2, 0.03);
  const postGeo = new THREE.CylinderGeometry(0.038, 0.042, 2.38, 16);
  const screenGeo = new THREE.PlaneGeometry(1.04, 1.32);

  const frameMat = new THREE.MeshStandardMaterial({ color: 0x162032, roughness: 0.38, metalness: 0.65 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.28, metalness: 0.82 });
  const crownMat = new THREE.MeshStandardMaterial({ color: 0xd9a811, roughness: 0.35, metalness: 0.32 });
  const screenMat = new THREE.MeshStandardMaterial({
    map: tex,
    emissiveMap: tex,
    emissive: 0xffffff,
    emissiveIntensity: 0.44,
    roughness: 0.34,
    metalness: 0.08,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  disposables.push(tex, bodyGeo, plinthGeo, crownGeo, postGeo, screenGeo, frameMat, steelMat, crownMat, screenMat);

  const { midX } = getStationHallWallBounds(layout);
  const xPos = midX - 2.65;
  const placements = [STATION_NORTH_ESC_TOP_Z - 4.2, STATION_SOUTH_ESC_TOP_Z + 4.2];

  for (const zPos of placements) {
    const totem = new THREE.Group();
    totem.position.set(xPos, STATION_MEZZANINE_FLOOR_Y, zPos);

    const plinth = new THREE.Mesh(plinthGeo, frameMat);
    plinth.position.y = 0.11;
    const body = new THREE.Mesh(bodyGeo, frameMat);
    body.position.y = 1.32;
    const crown = new THREE.Mesh(crownGeo, crownMat);
    crown.position.y = 2.5;
    const postL = new THREE.Mesh(postGeo, steelMat);
    postL.position.set(-0.62, 1.24, 0);
    const postR = new THREE.Mesh(postGeo, steelMat);
    postR.position.set(0.62, 1.24, 0);

    const frontScreen = new THREE.Mesh(screenGeo, screenMat);
    frontScreen.position.set(0, 1.48, 0.106);
    const rearScreen = new THREE.Mesh(screenGeo, screenMat);
    rearScreen.position.set(0, 1.48, -0.106);
    rearScreen.rotation.y = Math.PI;

    totem.add(plinth, body, crown, postL, postR, frontScreen, rearScreen);
    stationGroup.add(totem);
  }

  const normalizedKey = normalizeStationKey(station.name);
  let lastPaintSig = '';

  return {
    update(wtpLive: IWtpLiveSnapshot | undefined): void {
      if (!ctx || !wtpLive || !wtpLive.enabled) return;
      const sig = `${wtpLive.status}|${wtpLive.warsawMinuteOfDay}`;
      if (sig === lastPaintSig) return;
      lastPaintSig = sig;
      const deps = wtpLive.transfersByStation[normalizedKey] ?? initDeps;
      paintTransferTotemCanvas(ctx, station.name, hub.hubLabelPl, deps, wtpLive.warsawClockLabel, wtpLive.status);
      tex.needsUpdate = true;
    },
    setNightMode(active: boolean): void {
      screenMat.emissiveIntensity = active ? 0.14 : 0.44;
    },
  };
}
