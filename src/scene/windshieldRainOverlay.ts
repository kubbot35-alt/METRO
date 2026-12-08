import * as THREE from 'three';
import type { ISimulationSnapshot, WeatherModeId } from '../domain/types';
import { computeAirflowDropStreak, stepWindshieldEvaporation } from '../domain/windshieldPhysicsMath';
import {
  clearDropsAlongSweep,
  paintWindshieldOverlayCanvas,
  spawnGlassDrop,
  WINDSHIELD_CANVAS_H,
  WINDSHIELD_CANVAS_W,
  type IGlassDrop,
} from './weather/windshieldDropPainter';

export interface IWindshieldRainOverlay {
  readonly mesh: THREE.Mesh;
  update(snapshot: ISimulationSnapshot, dtSec: number): void;
  dispose(): void;
}

const MAX_GLASS_DROPS = 165;

export function buildWindshieldRainOverlay(): IWindshieldRainOverlay {
  const canvas = document.createElement('canvas');
  canvas.width = WINDSHIELD_CANVAS_W;
  canvas.height = WINDSHIELD_CANVAS_H;
  const ctx = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const geo = new THREE.PlaneGeometry(1.88, 0.92);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.95, depthWrite: false, depthTest: true });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'WindshieldRaindropsOverlay';
  mesh.position.set(0, 0.14, -1.015);
  mesh.renderOrder = 2;
  mesh.visible = false;
  const state = createOverlayState();
  return {
    mesh,
    update: (snapshot, dtSec) => updateWindshieldState(state, snapshot, dtSec, mesh, ctx, tex),
    dispose: () => { geo.dispose(); mat.dispose(); tex.dispose(); },
  };
}

interface IOverlayState {
  readonly drops: IGlassDrop[];
  prevWiperPhase: number;
  redrawAccumSec: number;
  mistAlpha: number;
  wetness01: number;
  initializedForMode: WeatherModeId;
}

function createOverlayState(): IOverlayState {
  return {
    drops: Array.from({ length: MAX_GLASS_DROPS }, () => ({
      x: 0, y: 0, r: 3, alpha: 0, streak: 0, angleRad: 0, wobble: 0, dripSpeed: 10, isSnowflake: false, alive: false,
    })),
    prevWiperPhase: 0, redrawAccumSec: 0, mistAlpha: 0, wetness01: 0, initializedForMode: 'clear',
  };
}

function updateWindshieldState(
  state: IOverlayState, snapshot: ISimulationSnapshot, dtSec: number, mesh: THREE.Mesh,
  ctx: CanvasRenderingContext2D, tex: THREE.CanvasTexture,
): void {
  const safeDt = Math.max(0.004, Math.min(dtSec, 0.05));
  const sheltered = snapshot.depotZone.inHall;
  const outdoor = sheltered ? 0 : snapshot.trackProfile.outdoorBlend;
  const isRain = !sheltered && (snapshot.weather.mode === 'rain' || (snapshot.weather.mode === 'dynamic' && snapshot.weather.rainIntensity > 0.04));
  const isSnow = !sheltered && snapshot.weather.mode === 'snow';
  const moisture = stepWindshieldEvaporation(state.wetness01, state.mistAlpha / 0.32, isRain, isSnow, outdoor, snapshot.kinematics.speedKmh, safeDt);
  state.wetness01 = moisture.wetness01;
  state.mistAlpha = snapshot.weather.wipersOn ? Math.min(state.mistAlpha, 0.02) : moisture.mist01 * 0.16;
  const precip = moisture.shouldSpawnNewDrops ? Math.max(snapshot.weather.rainIntensity, snapshot.weather.snowIntensity ?? 0) : 0;
  seedAndSpawnDrops(state, snapshot, precip, isSnow, safeDt);
  const aliveCount = advanceDropPhysics(state.drops, moisture.dropEvaporationAlphaPerSec, snapshot.kinematics.speedKmh, safeDt);
  if (Math.abs(snapshot.weather.wiperPhaseRad - state.prevWiperPhase) > 0.001) {
    clearDropsAlongSweep(state.drops, snapshot.trainModel.visual.theme, state.prevWiperPhase, snapshot.weather.wiperPhaseRad);
  }
  state.prevWiperPhase = snapshot.weather.wiperPhaseRad;
  const frost = snapshot.weather.frostIntensity ?? 0;
  const hasWetness = aliveCount > 0 || state.mistAlpha > 0.008 || frost > 0.02;
  mesh.visible = hasWetness;
  if (!hasWetness) return;
  state.redrawAccumSec += safeDt;
  if (state.redrawAccumSec < 0.22) return;
  state.redrawAccumSec = 0;
  paintWindshieldOverlayCanvas(ctx, state.drops, state.mistAlpha, frost, isSnow, snapshot.trainModel.visual.theme, snapshot.weather.wipersOn);
  tex.needsUpdate = true;
}

function seedAndSpawnDrops(state: IOverlayState, snapshot: ISimulationSnapshot, precip: number, isSnowMode: boolean, safeDt: number): void {
  if (precip > 0.05 && state.initializedForMode !== snapshot.weather.mode) {
    state.initializedForMode = snapshot.weather.mode;
    for (let i = 0; i < 90; i += 1) spawnGlassDrop(state.drops[i], true, isSnowMode);
    state.wetness01 = 0.72;
    state.mistAlpha = isSnowMode ? 0.16 : 0.22;
    state.redrawAccumSec = 0.05;
  } else if (precip <= 0.01 && (snapshot.weather.mode === 'clear' || snapshot.weather.mode === 'dynamic')) {
    state.initializedForMode = 'clear';
  }
  if (precip <= 0.04) return;
  const budget = Math.ceil(precip * (1.2 + snapshot.kinematics.speedKmh * 0.03) * (safeDt / 0.016));
  for (let i = 0, spawned = 0; i < state.drops.length && spawned < budget; i += 1) {
    if (!state.drops[i].alive && Math.random() < 0.35) { spawnGlassDrop(state.drops[i], false, isSnowMode); spawned += 1; }
  }
}

function advanceDropPhysics(drops: IGlassDrop[], evapPerSec: number, speedKmh: number, safeDt: number): number {
  let aliveCount = 0;
  for (let i = 0; i < drops.length; i += 1) {
    const d = drops[i];
    if (!d.alive) continue;
    const kin = computeAirflowDropStreak(speedKmh, d.x / WINDSHIELD_CANVAS_W, d.y / WINDSHIELD_CANVAS_H);
    if (d.isSnowflake) {
      d.y += d.dripSpeed * 0.28 * safeDt;
      d.alpha -= safeDt * (evapPerSec > 0 ? evapPerSec * 1.35 : 0.045);
    } else {
      d.angleRad = kin.airflowAngleRad;
      d.x += (d.wobble * 0.3 + kin.driftVxNorm * 145) * safeDt;
      d.y += (d.dripSpeed * (speedKmh > 40 ? 0.25 : 1) + kin.driftVyNorm * 125) * safeDt;
      const targetStreak = Math.min(48, d.dripSpeed * 1.15 * kin.streakLengthMult);
      d.streak += (targetStreak - d.streak) * Math.min(1, safeDt * 3.8);
      if (evapPerSec > 0) d.alpha -= safeDt * evapPerSec;
    }
    const outOfBounds = d.y > WINDSHIELD_CANVAS_H + 16 || d.y < -18 || d.x < -18 || d.x > WINDSHIELD_CANVAS_W + 18;
    if (outOfBounds || d.alpha <= 0.02) d.alive = false;
    else aliveCount += 1;
  }
  return aliveCount;
}
