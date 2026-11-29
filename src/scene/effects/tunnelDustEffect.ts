import * as THREE from 'three';
import { getGraphicsQualityPreset } from '../../domain/settingsService';
import type { TrackAlignment } from '../../domain/trackAlignment';
import type { GraphicsQualityId, ISimulationSnapshot } from '../../domain/types';

export interface ITunnelDustEffect {
  setQuality(quality: GraphicsQualityId): void;
  update(snapshot: ISimulationSnapshot, alignment: TrackAlignment, dtSec: number): void;
  dispose(scene: THREE.Scene): void;
}

const MAX_DUST_MOTES = 128;
const CORRIDOR_DEPTH_M = 40;
const CORRIDOR_NEAR_M = 2.2;

interface IDustMoteSeed {
  x: number;
  y: number;
  z: number;
  driftPhase: number;
  driftSpeed: number;
}

class TunnelDustEffect implements ITunnelDustEffect {
  private readonly seeds: IDustMoteSeed[];
  private readonly positions: Float32Array;
  private readonly posAttr: THREE.BufferAttribute;
  private readonly geo: THREE.BufferGeometry;
  private readonly tex: THREE.CanvasTexture;
  private readonly mat: THREE.PointsMaterial;
  private readonly points: THREE.Points;
  private activeCount = 72;
  private clockSec = 0;

  public constructor(scene: THREE.Scene) {
    this.seeds = createDustMoteSeeds();
    this.positions = new Float32Array(MAX_DUST_MOTES * 3);
    this.geo = new THREE.BufferGeometry();
    this.posAttr = new THREE.BufferAttribute(this.positions, 3);
    this.geo.setAttribute('position', this.posAttr);
    this.tex = createDustMoteTexture();
    this.mat = new THREE.PointsMaterial({
      size: 0.14,
      map: this.tex,
      color: 0xe6f2ff,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true,
      fog: true,
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.name = 'TunnelHeadlightDustMotes';
    this.points.frustumCulled = false;
    this.points.renderOrder = 3;
    scene.add(this.points);
  }

  public setQuality(quality: GraphicsQualityId): void {
    const preset = getGraphicsQualityPreset(quality);
    this.activeCount = Math.min(MAX_DUST_MOTES, preset.dustParticleCount);
    this.geo.setDrawRange(0, this.activeCount);
    this.points.visible = this.activeCount > 0;
  }

  public update(snapshot: ISimulationSnapshot, alignment: TrackAlignment, dtSec: number): void {
    if (this.activeCount <= 0 || snapshot.headlightMode === 'off') {
      this.points.visible = false;
      return;
    }
    const underground = 1 - Math.max(0, Math.min(1, snapshot.trackProfile.outdoorBlend));
    if (underground < 0.08) {
      this.points.visible = false;
      return;
    }
    this.points.visible = true;
    const safeDt = Math.max(0.001, Math.min(dtSec, 0.06));
    this.clockSec += safeDt;
    const isHigh = snapshot.headlightMode === 'high';
    const speedFactor = Math.min(1, snapshot.kinematics.speedKmh / 65);
    this.mat.color.setHex(
      snapshot.trainModel.id === 'seria81' ? 0xffe4a8 : snapshot.trainModel.id === 'varsovia' ? 0xe0f8ff : 0xeaf4ff,
    );
    this.mat.size = isHigh ? 0.16 : 0.125;
    this.mat.opacity = underground * (isHigh ? 0.34 : 0.21) * (0.45 + speedFactor * 0.55);
    this.advanceAndWriteMotes(snapshot, alignment, safeDt, isHigh);
  }

  public dispose(scene: THREE.Scene): void {
    scene.remove(this.points);
    this.geo.dispose();
    this.tex.dispose();
    this.mat.dispose();
  }

  private advanceAndWriteMotes(
    snapshot: ISimulationSnapshot,
    alignment: TrackAlignment,
    dtSec: number,
    isHigh: boolean,
  ): void {
    const posM = snapshot.kinematics.positionM;
    const speedMs = snapshot.kinematics.speedMs;
    const depthSpan = isHigh ? CORRIDOR_DEPTH_M * 1.25 : CORRIDOR_DEPTH_M;
    const advanceZ = (speedMs * 0.92 + 0.35) * dtSec;
    const frame = alignment.sample(posM);
    const cosY = Math.cos(frame.yaw);
    const sinY = Math.sin(frame.yaw);
    for (let i = 0; i < this.activeCount; i += 1) {
      const m = this.seeds[i];
      m.z -= advanceZ;
      if (m.z < CORRIDOR_NEAR_M) m.z += depthSpan;
      else if (m.z > CORRIDOR_NEAR_M + depthSpan) m.z -= depthSpan;
      const swayX = m.x + Math.sin(this.clockSec * m.driftSpeed + m.driftPhase) * 0.16;
      const swayY = m.y + Math.cos(this.clockSec * m.driftSpeed * 0.8 + m.driftPhase) * 0.12;
      const i3 = i * 3;
      this.positions[i3] = frame.x + cosY * swayX - sinY * m.z;
      this.positions[i3 + 1] = frame.y + swayY + Math.sin(frame.pitch) * m.z;
      this.positions[i3 + 2] = frame.z - sinY * swayX - cosY * m.z;
    }
    this.posAttr.needsUpdate = true;
  }
}

function createDustMoteSeeds(): IDustMoteSeed[] {
  const list: IDustMoteSeed[] = [];
  for (let i = 0; i < MAX_DUST_MOTES; i += 1) {
    const a = ((i * 73 + 19) % 1000) / 1000;
    const b = ((i * 151 + 43) % 1000) / 1000;
    const c = ((i * 239 + 11) % 1000) / 1000;
    list.push({
      x: (a - 0.5) * 4.8,
      y: 0.45 + b * 3.1,
      z: CORRIDOR_NEAR_M + c * CORRIDOR_DEPTH_M,
      driftPhase: a * Math.PI * 2,
      driftSpeed: 0.4 + b * 0.7,
    });
  }
  return list;
}

function createDustMoteTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 32;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
    g.addColorStop(0.0, 'rgba(255, 255, 255, 0.95)');
    g.addColorStop(0.42, 'rgba(226, 240, 255, 0.48)');
    g.addColorStop(1.0, 'rgba(200, 225, 255, 0.0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 32, 32);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createTunnelDustEffect(scene: THREE.Scene): ITunnelDustEffect {
  return new TunnelDustEffect(scene);
}
