import * as THREE from 'three';
import type { TrackAlignment } from '../../domain/trackAlignment';
import type { GraphicsQualityId, ISimulationSnapshot } from '../../domain/types';

export interface IWinterAeroVfxEffect {
  setQuality(quality: GraphicsQualityId): void;
  update(snapshot: ISimulationSnapshot, alignment: TrackAlignment, dtSec: number): void;
  dispose(scene: THREE.Scene): void;
}

const VORTEX_COUNT = 36;
const STEAM_COUNT = 16;

interface IParticlePool {
  readonly pos: Float32Array;
  readonly vel: Float32Array;
  readonly life: Float32Array;
  readonly maxLife: Float32Array;
  readonly posAttr: THREE.BufferAttribute;
  readonly points: THREE.Points;
  cursor: number;
}

function createSoftPuffTexture(rgbaInner: string, rgbaOuter: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const g = ctx.createRadialGradient(32, 32, 3, 32, 32, 30);
    g.addColorStop(0, rgbaInner);
    g.addColorStop(0.55, rgbaOuter);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createPool(
  scene: THREE.Scene,
  count: number,
  size: number,
  opacity: number,
  tex: THREE.CanvasTexture,
  disposables: Array<{ dispose(): void }>,
): IParticlePool {
  const pos = new Float32Array(count * 3);
  const vel = new Float32Array(count * 3);
  const life = new Float32Array(count);
  const maxLife = new Float32Array(count);
  for (let i = 0; i < count; i += 1) { pos[i * 3 + 1] = -999; maxLife[i] = 1; }
  const geo = new THREE.BufferGeometry();
  const posAttr = new THREE.BufferAttribute(pos, 3);
  geo.setAttribute('position', posAttr);
  const mat = new THREE.PointsMaterial({
    size,
    map: tex,
    transparent: true,
    opacity,
    depthWrite: false,
    sizeAttenuation: true,
    fog: true,
  });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  points.renderOrder = 3;
  points.visible = false;
  scene.add(points);
  disposables.push(geo, mat);
  return { pos, vel, life, maxLife, posAttr, points, cursor: 0 };
}

function spawnSnowVortexParticles(
  pool: IParticlePool,
  snapshot: ISimulationSnapshot,
  alignment: TrackAlignment,
  budget: number,
): void {
  const tailM = snapshot.kinematics.positionM - 117.5;
  const frame = alignment.sample(tailM);
  const backX = Math.sin(frame.yaw);
  const backZ = Math.cos(frame.yaw);
  const rightX = Math.cos(frame.yaw);
  const rightZ = -Math.sin(frame.yaw);
  const speedRatio = Math.min(1, (snapshot.kinematics.speedKmh - 28) / 55);
  const spawnN = Math.max(1, Math.round(1 + speedRatio * 3));
  for (let k = 0; k < spawnN; k += 1) {
    const idx = pool.cursor % budget;
    pool.cursor += 1;
    const i3 = idx * 3;
    const angle = Math.random() * Math.PI * 2;
    const lat = Math.cos(angle) * (0.85 + Math.random() * 0.7);
    const height = 0.75 + Math.sin(angle) * 0.65 + Math.random() * 1.1;
    const pt = alignment.toWorldPoint(tailM - Math.random() * 2.5, lat, height, false);
    pool.pos[i3] = pt.x; pool.pos[i3 + 1] = pt.y; pool.pos[i3 + 2] = pt.z;
    const swirl = (Math.random() - 0.5) * 2.6;
    const driftBack = 2.4 + speedRatio * 4.2;
    pool.vel[i3] = backX * driftBack + rightX * swirl;
    pool.vel[i3 + 1] = 0.65 + Math.random() * 1.45;
    pool.vel[i3 + 2] = backZ * driftBack + rightZ * swirl;
    const ttl = 0.7 + Math.random() * 0.85;
    pool.life[idx] = ttl; pool.maxLife[idx] = ttl;
  }
}

function spawnColdVentSteam(
  pool: IParticlePool,
  snapshot: ISimulationSnapshot,
  alignment: TrackAlignment,
  budget: number,
): void {
  const idx = pool.cursor % budget;
  pool.cursor += 1;
  const i3 = idx * 3;
  const carOffset = 4 + Math.floor(Math.random() * 5) * 19.5;
  const isRoof = Math.random() < 0.62;
  const side = isRoof ? (Math.random() - 0.5) * 1.1 : (Math.random() < 0.5 ? -1.32 : 1.32);
  const h = isRoof ? 3.72 : 0.48;
  const pt = alignment.toWorldPoint(snapshot.kinematics.positionM - carOffset, side, h, false);
  pool.pos[i3] = pt.x; pool.pos[i3 + 1] = pt.y; pool.pos[i3 + 2] = pt.z;
  pool.vel[i3] = (Math.random() - 0.5) * 0.35;
  pool.vel[i3 + 1] = isRoof ? 0.65 + Math.random() * 0.55 : 0.35 + Math.random() * 0.3;
  pool.vel[i3 + 2] = (Math.random() - 0.5) * 0.35;
  const ttl = 0.9 + Math.random() * 0.9;
  pool.life[idx] = ttl; pool.maxLife[idx] = ttl;
}

function advancePool(pool: IParticlePool, dt: number, drag: number): void {
  let alive = false;
  const count = pool.life.length;
  for (let i = 0; i < count; i += 1) {
    if (pool.life[i] <= 0) continue;
    pool.life[i] -= dt;
    const i3 = i * 3;
    if (pool.life[i] <= 0) { pool.pos[i3 + 1] = -999; continue; }
    alive = true;
    pool.vel[i3] *= drag; pool.vel[i3 + 2] *= drag;
    pool.pos[i3] += pool.vel[i3] * dt;
    pool.pos[i3 + 1] += pool.vel[i3 + 1] * dt;
    pool.pos[i3 + 2] += pool.vel[i3 + 2] * dt;
  }
  pool.points.visible = alive;
  if (alive) pool.posAttr.needsUpdate = true;
}

class WinterAeroVfxEffect implements IWinterAeroVfxEffect {
  private readonly disposables: Array<{ dispose(): void }> = [];
  private readonly vortex: IParticlePool;
  private readonly steam: IParticlePool;
  private quality: GraphicsQualityId = 'high';
  private steamAccum = 0;

  public constructor(scene: THREE.Scene) {
    const snowTex = createSoftPuffTexture('rgba(241,248,255,0.52)', 'rgba(219,234,254,0.22)');
    const steamTex = createSoftPuffTexture('rgba(248,250,252,0.26)', 'rgba(226,232,240,0.09)');
    this.disposables.push(snowTex, steamTex);
    this.vortex = createPool(scene, VORTEX_COUNT, 1.85, 0.58, snowTex, this.disposables);
    this.steam = createPool(scene, STEAM_COUNT, 0.95, 0.34, steamTex, this.disposables);
  }

  public setQuality(quality: GraphicsQualityId): void {
    this.quality = quality;
    if (quality === 'low') {
      this.vortex.points.visible = false;
      this.steam.points.visible = false;
    }
  }

  public update(snapshot: ISimulationSnapshot, alignment: TrackAlignment, dtSec: number): void {
    if (this.quality === 'low') return;
    const dt = Math.max(0, Math.min(dtSec, 0.08));
    const isSnow = snapshot.weather.mode === 'snow';
    const isCold = isSnow || snapshot.timeOfDay.id === 'night_service';
    const vortexBudget = this.quality === 'medium' ? 20 : VORTEX_COUNT;
    const steamBudget = this.quality === 'medium' ? 10 : STEAM_COUNT;
    if (isSnow && snapshot.kinematics.speedKmh > 30) {
      spawnSnowVortexParticles(this.vortex, snapshot, alignment, vortexBudget);
    }
    this.steamAccum += dt;
    if (isCold && this.steamAccum >= 0.14 && snapshot.kinematics.speedKmh < 55) {
      this.steamAccum = 0;
      spawnColdVentSteam(this.steam, snapshot, alignment, steamBudget);
    }
    advancePool(this.vortex, dt, 0.97);
    advancePool(this.steam, dt, 0.95);
  }

  public dispose(scene: THREE.Scene): void {
    scene.remove(this.vortex.points, this.steam.points);
    this.disposables.forEach((d) => d.dispose());
  }
}

export function createWinterAeroVfxEffect(scene: THREE.Scene): IWinterAeroVfxEffect {
  return new WinterAeroVfxEffect(scene);
}
