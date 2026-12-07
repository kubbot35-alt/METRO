import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { CCTV_MAX_ACTIVE_SPEED_KMH } from '../domain/mirrorCctvSystem';
import type { DoorSide } from '../domain/types';

export interface ICabMirrorHardware {
  readonly interactiveMeshes: readonly THREE.Mesh[];
  setMirrorTextures(leftTex: THREE.Texture, rightTex: THREE.Texture): void;
  setActivePlatformSide(side: DoorSide, highlighted: boolean): void;
  updateOverlay?(
    clockSec: number,
    speedKmh: number,
    photocellBlocked: boolean,
    blockedCarNumber?: number | null,
  ): void;
}

export interface IDeskCctvMonitorBinding {
  readonly unit: THREE.Group;
  readonly interactiveMeshes: readonly THREE.Mesh[];
  setMirrorTextures(leftTex: THREE.Texture, rightTex: THREE.Texture): void;
}

export function createMirroredPlaneGeometry(width: number, height: number): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(width, height);
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setX(i, 1 - uv.getX(i));
  uv.needsUpdate = true;
  return geo;
}

export function createMirrorGlassMaterial(): THREE.MeshBasicMaterial {
  return new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
}

export interface IModernCctvPlacement {
  readonly offsetX: number;
  readonly posY: number;
  readonly posZ: number;
  readonly pitchRad: number;
  readonly yawRad: number;
  readonly width: number;
  readonly height: number;
}

interface ICctvGeos {
  readonly bodyGeo: THREE.BufferGeometry;
  readonly rimGeo: THREE.BufferGeometry;
  readonly screenGeo: THREE.PlaneGeometry;
  readonly headerGeo: THREE.PlaneGeometry;
}

interface IHeaderOverlayCanvas {
  readonly label: string;
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D | null;
  readonly tex: THREE.CanvasTexture;
}

function createMonitorGeos(width: number, height: number): ICctvGeos {
  return {
    bodyGeo: new RoundedBoxGeometry(width + 0.028, height + 0.036, 0.034, 3, 0.008),
    rimGeo: new RoundedBoxGeometry(width + 0.036, height + 0.044, 0.022, 3, 0.007),
    screenGeo: createMirroredPlaneGeometry(width, height - 0.018),
    headerGeo: new THREE.PlaneGeometry(width, 0.022),
  };
}

function createSideMonitorResources(label: string) {
  const rimMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, emissive: 0x10b981, emissiveIntensity: 0.15, roughness: 0.25 });
  const header = createMonitorHeaderOverlay(label);
  const headerMat = new THREE.MeshBasicMaterial({ map: header.tex, toneMapped: false });
  return { screenMat: createMirrorGlassMaterial(), rimMat, header, headerMat };
}

export function addModernCabCctvMonitors(
  group: THREE.Group,
  bezelMat: THREE.MeshStandardMaterial,
  placement: IModernCctvPlacement,
  disposables: Array<{ dispose(): void }>,
  deskCctvBinding?: IDeskCctvMonitorBinding,
): ICabMirrorHardware {
  const geos = createMonitorGeos(placement.width, placement.height);
  const left = createSideMonitorResources('CAM-L');
  const right = createSideMonitorResources('CAM-R');
  const leftScreen = attachMonitorSide(group, -1, placement, bezelMat, geos, left.rimMat, left.headerMat, left.screenMat);
  const rightScreen = attachMonitorSide(group, 1, placement, bezelMat, geos, right.rimMat, right.headerMat, right.screenMat);
  const interactiveMeshes = [...(deskCctvBinding?.interactiveMeshes ?? []), leftScreen, rightScreen];
  disposables.push(
    geos.bodyGeo, geos.rimGeo, geos.screenGeo, geos.headerGeo,
    left.screenMat, right.screenMat, left.rimMat, right.rimMat,
    left.header.tex, right.header.tex, left.headerMat, right.headerMat,
  );
  return new ModernCabCctvHardware(
    interactiveMeshes, left.screenMat, right.screenMat,
    left.rimMat, right.rimMat, left.header, right.header, deskCctvBinding,
  );
}

function attachMonitorSide(
  group: THREE.Group, side: -1 | 1, placement: IModernCctvPlacement, bezelMat: THREE.MeshStandardMaterial,
  geos: ICctvGeos, rimMat: THREE.MeshStandardMaterial, headerMat: THREE.MeshBasicMaterial, screenMat: THREE.MeshBasicMaterial,
): THREE.Mesh {
  const channel: DoorSide = side === -1 ? 'left' : 'right';
  const monGroup = new THREE.Group();
  monGroup.name = `CabCctvMonitor_${channel}`;
  monGroup.position.set(side * placement.offsetX, placement.posY, placement.posZ);
  monGroup.rotation.set(placement.pitchRad, -side * placement.yawRad, 0);
  const rim = new THREE.Mesh(geos.rimGeo, rimMat);
  rim.position.set(0, 0, -0.004);
  const header = new THREE.Mesh(geos.headerGeo, headerMat);
  header.position.set(0, placement.height * 0.5 - 0.005, 0.019);
  const screen = new THREE.Mesh(geos.screenGeo, screenMat);
  screen.position.set(0, -0.009, 0.019);
  screen.userData.cctvChannel = channel;
  monGroup.add(rim, new THREE.Mesh(geos.bodyGeo, bezelMat), header, screen);
  group.add(monGroup);
  return screen;
}

class ModernCabCctvHardware implements ICabMirrorHardware {
  private lastOverlaySig = '';

  public constructor(
    public readonly interactiveMeshes: readonly THREE.Mesh[],
    private readonly leftScreenMat: THREE.MeshBasicMaterial,
    private readonly rightScreenMat: THREE.MeshBasicMaterial,
    private readonly leftRimMat: THREE.MeshStandardMaterial,
    private readonly rightRimMat: THREE.MeshStandardMaterial,
    private readonly leftHeader: IHeaderOverlayCanvas,
    private readonly rightHeader: IHeaderOverlayCanvas,
    private readonly deskCctvBinding?: IDeskCctvMonitorBinding,
  ) {}

  public setMirrorTextures(leftTex: THREE.Texture, rightTex: THREE.Texture): void {
    this.leftScreenMat.map = leftTex;
    this.leftScreenMat.needsUpdate = true;
    this.rightScreenMat.map = rightTex;
    this.rightScreenMat.needsUpdate = true;
    this.deskCctvBinding?.setMirrorTextures(leftTex, rightTex);
  }

  public setActivePlatformSide(side: DoorSide, highlighted: boolean): void {
    const leftActive = side === 'left';
    this.leftRimMat.emissive.setHex(leftActive ? 0x10b981 : 0x38bdf8);
    this.leftRimMat.emissiveIntensity = leftActive ? (highlighted ? 1.15 : 0.55) : 0.14;
    this.rightRimMat.emissive.setHex(!leftActive ? 0x10b981 : 0x38bdf8);
    this.rightRimMat.emissiveIntensity = !leftActive ? (highlighted ? 1.15 : 0.55) : 0.14;
  }

  public updateOverlay(
    clockSec: number,
    speedKmh: number,
    photocellBlocked: boolean,
    blockedCarNumber?: number | null,
  ): void {
    const secBucket = Math.floor(Math.max(0, clockSec));
    const live = speedKmh < CCTV_MAX_ACTIVE_SPEED_KMH;
    const sig = `${secBucket}|${live ? 1 : 0}|${photocellBlocked ? blockedCarNumber ?? 3 : 0}`;
    if (sig === this.lastOverlaySig) return;
    this.lastOverlaySig = sig;
    const timeStr = formatCctvClock(secBucket);
    const statusText = photocellBlocked
      ? `FOTO #${blockedCarNumber ?? 3}`
      : live
        ? timeStr
        : 'STBY';
    const dotColor = photocellBlocked ? '#f59e0b' : live ? '#10b981' : '#64748b';
    redrawHeaderOverlay(this.leftHeader, statusText, dotColor);
    redrawHeaderOverlay(this.rightHeader, statusText, dotColor);
  }
}

function formatCctvClock(totalSec: number): string {
  const s = totalSec % 86400;
  const hh = String(Math.floor(s / 3600)).padStart(2, '0');
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

function createMonitorHeaderOverlay(label: string): IHeaderOverlayCanvas {
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = 24;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const overlay: IHeaderOverlayCanvas = { label, canvas, ctx, tex };
  redrawHeaderOverlay(overlay, '08:00:00', '#10b981');
  return overlay;
}

function redrawHeaderOverlay(overlay: IHeaderOverlayCanvas, rightText: string, dotHex: string): void {
  const { ctx } = overlay;
  if (!ctx) return;
  ctx.fillStyle = '#070b14';
  ctx.fillRect(0, 0, 192, 24);
  ctx.fillStyle = dotHex;
  ctx.beginPath();
  ctx.arc(12, 12, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e2e8f0';
  ctx.textAlign = 'left';
  ctx.font = 'bold 12px "JetBrains Mono", monospace';
  ctx.fillText(overlay.label, 22, 16);
  ctx.fillStyle = dotHex === '#f59e0b' ? '#fbbf24' : '#94a3b8';
  ctx.font = 'bold 11px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(rightText, 184, 16);
  overlay.tex.needsUpdate = true;
}
