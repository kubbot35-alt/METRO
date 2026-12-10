import * as THREE from 'three';
import type { WeatherModeId } from '../domain/types';

export type WiperModeId = 'off' | 'slow' | 'fast';

export interface IWeatherManagerState {
  readonly mode: WeatherModeId;
  readonly wiperMode: WiperModeId;
  readonly rainIntensity: number;
  readonly fogDensity: number;
  readonly wetness01: number;
  readonly adhesionMultiplier: number;
}

/**
 * Isolated manager for 3D surface weather (rain particles, fog, wiper modes, and rain-induced braking adjustments).
 */
export class WeatherManager {
  private mode: WeatherModeId = 'clear';
  private wiperMode: WiperModeId = 'off';
  private dynamicTimerSec = 0;
  private rainPoints: THREE.Points | null = null;
  private rainGeometry: THREE.BufferGeometry | null = null;
  private rainMaterial: THREE.PointsMaterial | null = null;
  private currentRainIntensity = 0;
  private currentWetness = 0;
  private currentFogDensity = 0.0002;
  private originalFog: THREE.Fog | THREE.FogExp2 | null = null;
  private surfaceFog: THREE.FogExp2 | null = null;

  public constructor(initialMode: WeatherModeId = 'clear') {
    this.mode = initialMode;
    if (initialMode === 'rain') {
      this.currentRainIntensity = 1.0;
      this.currentWetness = 1.0;
      this.wiperMode = 'slow';
    } else if (initialMode === 'fog') {
      this.currentFogDensity = 0.0035;
      this.currentWetness = 0.2;
    }
  }

  /**
   * Sets the active weather mode (clear, rain, fog, dynamic).
   *
   * @param mode Desired {@link WeatherModeId}.
   */
  public setWeatherMode(mode: WeatherModeId): void {
    this.mode = mode;
    if (mode === 'rain') {
      this.currentRainIntensity = 1.0;
      this.currentWetness = 1.0;
      if (this.wiperMode === 'off') this.wiperMode = 'slow';
    } else if (mode === 'clear') {
      this.currentRainIntensity = 0;
      this.currentWetness = 0;
      this.currentFogDensity = 0.0002;
    } else if (mode === 'fog') {
      this.currentRainIntensity = 0;
      this.currentWetness = 0.25;
      this.currentFogDensity = 0.0038;
    }
  }

  /**
   * Returns the current weather mode.
   *
   * @returns Active {@link WeatherModeId}.
   */
  public getWeatherMode(): WeatherModeId {
    return this.mode;
  }

  /**
   * Sets the cab wiper speed mode.
   *
   * @param mode Desired {@link WiperModeId} ('off' | 'slow' | 'fast').
   */
  public setWiperMode(mode: WiperModeId): void {
    this.wiperMode = mode;
  }

  /**
   * Cycles wiper mode sequentially: off -> slow -> fast -> off.
   *
   * @returns Next {@link WiperModeId}.
   */
  public cycleWiperMode(): WiperModeId {
    if (this.wiperMode === 'off') this.wiperMode = 'slow';
    else if (this.wiperMode === 'slow') this.wiperMode = 'fast';
    else this.wiperMode = 'off';
    return this.wiperMode;
  }

  /**
   * Returns the current wiper speed mode.
   *
   * @returns Active {@link WiperModeId}.
   */
  public getWiperMode(): WiperModeId {
    return this.wiperMode;
  }

  /**
   * Returns a complete state snapshot for UI and physics calculations.
   *
   * @returns Active {@link IWeatherManagerState}.
   */
  public getState(): IWeatherManagerState {
    const isRainingOrWet = this.currentRainIntensity > 0.1 || this.currentWetness > 0.4 || this.mode === 'fog';
    return {
      mode: this.mode,
      wiperMode: this.wiperMode,
      rainIntensity: Number(this.currentRainIntensity.toFixed(2)),
      fogDensity: Number(this.currentFogDensity.toFixed(4)),
      wetness01: Number(this.currentWetness.toFixed(2)),
      adhesionMultiplier: isRainingOrWet ? 0.87 : 1.0, // ~15% reduced adhesion / longer braking distance
    };
  }

  /**
   * Initializes optimized 3D rain particle system (`THREE.Points`) in the scene.
   *
   * @param scene Target Three.js scene.
   */
  public initRainSystem(scene: THREE.Scene): void {
    if (this.rainPoints) return;
    const particleCount = 650;
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(particleCount * 3);
    const velocities = new Float32Array(particleCount * 3);

    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 75;
      positions[i * 3 + 1] = Math.random() * 30;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 75;

      velocities[i * 3] = (Math.random() - 0.5) * 1.2;
      velocities[i * 3 + 1] = -24 - Math.random() * 10;
      velocities[i * 3 + 2] = (Math.random() - 0.5) * 1.2;
    }

    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geometry.setAttribute('velocity', new THREE.BufferAttribute(velocities, 3));

    const material = new THREE.PointsMaterial({
      color: 0x93c5fd,
      size: 0.32,
      transparent: true,
      opacity: 0.7,
      depthWrite: false,
    });

    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    scene.add(points);

    this.rainPoints = points;
    this.rainGeometry = geometry;
    this.rainMaterial = material;
  }

  /**
   * Updates weather parameters, dynamic cycle, surface fog, and rain particles per frame.
   *
   * @param dtSec Frame delta time in seconds.
   * @param outdoorBlend Surface exposure blend factor (0 = tunnel, 1 = surface).
   * @param scene Active Three.js scene.
   * @param camera Active Three.js camera.
   */
  public update(dtSec: number, outdoorBlend: number, scene: THREE.Scene, camera: THREE.Camera): void {
    const safeDt = Math.max(0, Math.min(0.25, dtSec));

    if (this.mode === 'dynamic') {
      this.dynamicTimerSec += safeDt;
      const cyclePeriod = 150;
      const phase = (this.dynamicTimerSec % cyclePeriod) / cyclePeriod;
      if (phase < 0.33) {
        this.currentRainIntensity = 0;
        this.currentWetness = 0.15;
        this.currentFogDensity = 0.0003;
      } else if (phase < 0.66) {
        this.currentRainIntensity = 0.9;
        this.currentWetness = 0.98;
        this.currentFogDensity = 0.0014;
      } else {
        this.currentRainIntensity = 0;
        this.currentWetness = 0.35;
        this.currentFogDensity = 0.0032;
      }
    } else if (this.mode === 'rain') {
      this.currentRainIntensity = 1.0;
      this.currentWetness = 1.0;
      this.currentFogDensity = 0.0009;
    } else if (this.mode === 'fog') {
      this.currentRainIntensity = 0;
      this.currentWetness = 0.3;
      this.currentFogDensity = 0.0042;
    } else {
      this.currentRainIntensity = 0;
      this.currentWetness = 0;
      this.currentFogDensity = 0.0002;
    }

    // Surface fog adjustment (active only on surface / outdoorBlend > 0.05)
    if (outdoorBlend > 0.05 && (this.currentFogDensity > 0.0006 || this.mode === 'fog')) {
      if (!this.surfaceFog) {
        this.originalFog = scene.fog;
        this.surfaceFog = new THREE.FogExp2(0x94a3b8, this.currentFogDensity);
      }
      this.surfaceFog.density = this.currentFogDensity * outdoorBlend;
      scene.fog = this.surfaceFog;
    } else {
      if (this.surfaceFog && scene.fog === this.surfaceFog) {
        scene.fog = this.originalFog;
        this.surfaceFog = null;
      }
    }

    // Rain particles (active exclusively on surface)
    if (outdoorBlend > 0.05 && this.currentRainIntensity > 0.05) {
      if (!this.rainPoints) {
        this.initRainSystem(scene);
      }
      if (this.rainPoints && this.rainGeometry) {
        this.rainPoints.visible = true;
        const posAttr = this.rainGeometry.getAttribute('position') as THREE.BufferAttribute;
        const velAttr = this.rainGeometry.getAttribute('velocity') as THREE.BufferAttribute;
        const arr = posAttr.array as Float32Array;
        const vel = velAttr.array as Float32Array;

        this.rainPoints.position.copy(camera.position);

        for (let i = 0; i < arr.length / 3; i++) {
          arr[i * 3 + 1] += vel[i * 3 + 1] * safeDt;
          arr[i * 3] += vel[i * 3] * safeDt;
          arr[i * 3 + 2] += vel[i * 3 + 2] * safeDt;

          if (arr[i * 3 + 1] < 0) {
            arr[i * 3 + 1] = 28 + Math.random() * 4;
            arr[i * 3] = (Math.random() - 0.5) * 65;
            arr[i * 3 + 2] = (Math.random() - 0.5) * 65;
          }
        }
        posAttr.needsUpdate = true;
        if (this.rainMaterial) {
          this.rainMaterial.opacity = Math.min(0.78, this.currentRainIntensity * 0.72 * outdoorBlend);
        }
      }
    } else {
      if (this.rainPoints) {
        this.rainPoints.visible = false;
      }
    }
  }

  /**
   * Disposes rain particles and restores scene fog.
   *
   * @param scene Target Three.js scene.
   */
  public dispose(scene: THREE.Scene): void {
    if (this.rainPoints) {
      scene.remove(this.rainPoints);
      this.rainGeometry?.dispose();
      this.rainMaterial?.dispose();
      this.rainPoints = null;
      this.rainGeometry = null;
      this.rainMaterial = null;
    }
    if (this.surfaceFog && scene.fog === this.surfaceFog) {
      scene.fog = this.originalFog;
      this.surfaceFog = null;
    }
  }
}

/**
 * Shared singleton instance for weather and wiper state across simulator modules.
 */
export const sharedWeatherManager = new WeatherManager();
