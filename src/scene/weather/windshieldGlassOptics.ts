import * as THREE from 'three';
import { CabLightSweepCalculator, type ICabLightSweepCalculator } from '../../domain/cabLightSweepPhysics';
import type { ISimulationSnapshot, TrainVisualTheme } from '../../domain/types';

export interface IWindshieldGlassOptics {
  readonly group: THREE.Group;
  setEnabled(enabled: boolean): void;
  update(snapshot: ISimulationSnapshot, dtSec: number): void;
  dispose(): void;
}

const REFLECTION_W = 256;
const REFLECTION_H = 128;

class WindshieldGlassOptics implements IWindshieldGlassOptics {
  public readonly group = new THREE.Group();
  private readonly smudgeGeo: THREE.PlaneGeometry;
  private readonly smudgeTex: THREE.CanvasTexture;
  private readonly smudgeMat: THREE.MeshBasicMaterial;
  private readonly reflCanvas: HTMLCanvasElement;
  private readonly reflCtx: CanvasRenderingContext2D;
  private readonly reflTex: THREE.CanvasTexture;
  private readonly reflMat: THREE.MeshBasicMaterial;
  private readonly sweepCalc: ICabLightSweepCalculator;
  private enabled = true;
  private accumSec = 0;
  private lastSig = '';

  public constructor(sweepCalc: ICabLightSweepCalculator = new CabLightSweepCalculator()) {
    this.sweepCalc = sweepCalc;
    this.group.name = 'WindshieldGlassOpticsGroup';
    this.smudgeGeo = new THREE.PlaneGeometry(1.9, 0.94);
    this.smudgeTex = createGlassSmudgeAndScratchTexture();
    this.smudgeMat = new THREE.MeshBasicMaterial({
      map: this.smudgeTex,
      transparent: true,
      opacity: 0.14,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
    });
    const smudgeMesh = new THREE.Mesh(this.smudgeGeo, this.smudgeMat);
    smudgeMesh.position.set(0, 0.14, -1.011);
    smudgeMesh.renderOrder = 2;

    this.reflCanvas = document.createElement('canvas');
    this.reflCanvas.width = REFLECTION_W;
    this.reflCanvas.height = REFLECTION_H;
    this.reflCtx = this.reflCanvas.getContext('2d')!;
    this.reflTex = new THREE.CanvasTexture(this.reflCanvas);
    this.reflTex.colorSpace = THREE.SRGBColorSpace;
    this.reflMat = new THREE.MeshBasicMaterial({
      map: this.reflTex,
      transparent: true,
      opacity: 0.24,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      depthTest: true,
    });
    const reflMesh = new THREE.Mesh(this.smudgeGeo, this.reflMat);
    reflMesh.position.set(0, 0.14, -1.013);
    reflMesh.renderOrder = 2;
    this.group.add(smudgeMesh, reflMesh);
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    this.group.visible = enabled;
  }

  public update(snapshot: ISimulationSnapshot, dtSec: number): void {
    if (!this.enabled) return;
    const isCab = snapshot.cameraMode === 'cab';
    this.group.visible = isCab;
    if (!isCab) return;
    const sweep = this.sweepCalc.compute({
      positionM: snapshot.kinematics.positionM,
      speedKmh: snapshot.kinematics.speedKmh,
      outdoorBlend: snapshot.trackProfile.outdoorBlend,
      stationDistanceDeltaM: snapshot.currentStation.distanceToTargetM,
      stationAccentHex: snapshot.currentStation.station.accentHex,
      timeOfDayId: snapshot.timeOfDay.id,
      weatherMode: snapshot.weather.mode,
      cabLightOn: snapshot.cabLightOn,
      sunVisorDown: snapshot.sunVisorDown,
      powerOutageActive: snapshot.powerOutage.active,
    });
    const stationProximity = Math.max(0, 1 - Math.abs(snapshot.currentStation.distanceToTargetM) / 95);
    const highBeamGlow = snapshot.headlightMode === 'high' ? 0.05 : snapshot.headlightMode === 'low' ? 0.025 : 0;
    this.smudgeMat.opacity = 0.065 + stationProximity * 0.085 + highBeamGlow + snapshot.weather.rainIntensity * 0.04;
    this.reflMat.opacity = sweep.windshieldReflectionOpacity * 1.35;
    this.accumSec += Math.max(0.001, Math.min(dtSec, 0.06));
    if (this.accumSec < 0.07) return;
    this.accumSec = 0;
    const alertOn = snapshot.sop2.status === 'intervention' || snapshot.sop2.status === 'warning' || snapshot.czuwak.active || snapshot.kinematics.emergencyBrake;
    const pulse = alertOn && Math.floor(snapshot.elapsedTimeSec * 4) % 2 === 0 ? 1 : 0;
    const sig = `${snapshot.trainModel.visual.theme}|${snapshot.openDoorSide ?? 'c'}|${pulse}|${snapshot.headlightMode}|${snapshot.cabLightOn ? 1 : 0}`;
    if (sig === this.lastSig) return;
    this.lastSig = sig;
    paintDashboardGlassReflection(this.reflCtx, snapshot.trainModel.visual.theme, snapshot.openDoorSide !== null, pulse === 1, snapshot.headlightMode === 'high', snapshot.cabLightOn);
    this.reflTex.needsUpdate = true;
  }

  public dispose(): void {
    this.smudgeGeo.dispose();
    this.smudgeTex.dispose();
    this.smudgeMat.dispose();
    this.reflTex.dispose();
    this.reflMat.dispose();
  }
}

function createGlassSmudgeAndScratchTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const edgeGrad = ctx.createRadialGradient(256, 134, 88, 256, 128, 285);
    edgeGrad.addColorStop(0.0, 'rgba(210, 226, 245, 0.0)');
    edgeGrad.addColorStop(0.72, 'rgba(185, 208, 232, 0.05)');
    edgeGrad.addColorStop(1.0, 'rgba(205, 222, 240, 0.34)');
    ctx.fillStyle = edgeGrad;
    ctx.fillRect(0, 0, 512, 256);
    paintMicroScratchesAndEdgeDust(ctx);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function paintMicroScratchesAndEdgeDust(ctx: CanvasRenderingContext2D): void {
  // Subtle concentric micro-scratches along wiper sweep perimeter
  ctx.strokeStyle = 'rgba(230, 242, 255, 0.14)';
  ctx.lineWidth = 0.8;
  for (let i = 0; i < 14; i += 1) {
    const r = 135 + i * 7.5;
    const start = -Math.PI * (0.86 - (i % 3) * 0.04);
    const end = -Math.PI * (0.14 + (i % 4) * 0.05);
    ctx.beginPath();
    ctx.arc(286, 260, r, start, end);
    ctx.stroke();
  }
  // Fine dust specks around top & side borders
  for (let i = 0; i < 110; i += 1) {
    const angle = (i * 2.39996) % (Math.PI * 2);
    const rx = 256 + Math.cos(angle) * (175 + (i % 75));
    const ry = 128 + Math.sin(angle) * (88 + (i % 38));
    ctx.fillStyle = `rgba(220, 234, 248, ${(0.06 + (i % 5) * 0.025).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(rx, ry, 0.9 + (i % 3) * 0.55, 0, Math.PI * 2);
    ctx.fill();
  }
}

function paintDashboardGlassReflection(
  ctx: CanvasRenderingContext2D,
  theme: TrainVisualTheme,
  doorsOpen: boolean,
  alertPulse: boolean,
  highBeam: boolean,
  cabLightOn: boolean,
): void {
  ctx.clearRect(0, 0, REFLECTION_W, REFLECTION_H);
  const primary = theme === 'retro' ? 'rgba(251, 191, 36, 0.34)' : theme === 'varsovia' ? 'rgba(56, 189, 248, 0.34)' : 'rgba(96, 165, 250, 0.3)';
  const drawGlow = (x: number, y: number, r: number, color: string) => {
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };
  if (cabLightOn) {
    drawGlow(108, 36, 86, 'rgba(255, 244, 214, 0.42)');
    drawGlow(156, 62, 92, 'rgba(248, 250, 252, 0.24)');
  }
  drawGlow(86, 114, 46, primary);
  drawGlow(134, 116, 42, theme === 'retro' ? 'rgba(245, 158, 11, 0.24)' : 'rgba(148, 210, 255, 0.24)');
  drawGlow(182, 114, 38, primary);
  if (doorsOpen) {
    drawGlow(72, 108, 22, 'rgba(52, 211, 153, 0.44)');
    drawGlow(96, 108, 22, 'rgba(52, 211, 153, 0.44)');
  }
  if (highBeam) drawGlow(152, 108, 20, 'rgba(96, 165, 250, 0.42)');
  if (alertPulse) drawGlow(192, 106, 30, 'rgba(248, 113, 113, 0.52)');
}

export function buildWindshieldGlassOptics(): IWindshieldGlassOptics {
  return new WindshieldGlassOptics();
}
