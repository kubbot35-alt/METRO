import * as THREE from 'three';
import { CabLightSweepCalculator, type ICabLightSweepCalculator } from '../../domain/cabLightSweepPhysics';
import type { ISimulationSnapshot } from '../../domain/types';

export interface ICabLightSweepRig {
  readonly group: THREE.Group;
  update(snapshot: ISimulationSnapshot, dtSec: number): void;
  dispose(): void;
}

class CabLightSweepRig implements ICabLightSweepRig {
  public readonly group = new THREE.Group();
  private readonly tunnelSweepLight: THREE.PointLight;
  private readonly stationWashLight: THREE.PointLight;
  private readonly sunSweepLight: THREE.SpotLight;
  private readonly sunTarget = new THREE.Object3D();
  private readonly calculator: ICabLightSweepCalculator;

  public constructor(calculator: ICabLightSweepCalculator = new CabLightSweepCalculator()) {
    this.calculator = calculator;
    this.group.name = 'CabLightSweepRig';
    this.tunnelSweepLight = new THREE.PointLight(0xdbeafe, 0, 2.8, 1.7);
    this.tunnelSweepLight.position.set(0, 0.36, -0.58);
    this.stationWashLight = new THREE.PointLight(0x38bdf8, 0, 3.1, 1.6);
    this.stationWashLight.position.set(0, 0.25, -0.75);
    this.sunSweepLight = new THREE.SpotLight(0xfff1d6, 0, 3.8, Math.PI * 0.28, 0.65, 1.4);
    this.sunSweepLight.position.set(0.4, 0.52, -1.05);
    this.sunTarget.position.set(0, -0.38, -0.84);
    this.sunSweepLight.target = this.sunTarget;
    this.group.add(this.tunnelSweepLight, this.stationWashLight, this.sunSweepLight, this.sunTarget);
  }

  public update(snapshot: ISimulationSnapshot, dtSec: number): void {
    const active = snapshot.cameraMode === 'cab';
    this.group.visible = active;
    if (!active) return;
    const state = this.calculator.compute({
      positionM: snapshot.kinematics.positionM,
      speedKmh: snapshot.kinematics.speedKmh,
      outdoorBlend: snapshot.phase === 'title' ? 1 : snapshot.trackProfile.outdoorBlend,
      stationDistanceDeltaM: snapshot.currentStation.distanceToTargetM,
      stationAccentHex: snapshot.currentStation.station.accentHex,
      timeOfDayId: snapshot.timeOfDay.id,
      weatherMode: snapshot.weather.mode,
      cabLightOn: snapshot.cabLightOn,
      sunVisorDown: snapshot.sunVisorDown,
      powerOutageActive: snapshot.powerOutage.active,
    });
    this.applySweepLights(state, dtSec);
  }

  private applySweepLights(state: ReturnType<ICabLightSweepCalculator['compute']>, dtSec: number): void {
    const smooth = Math.max(0.01, dtSec);
    const exitBlend = Math.min(1, state.emergencyExitPulse * 1.4);
    const tunnelTarget = Math.min(0.3, state.tunnelSweepIntensity * 0.24 + state.emergencyExitPulse * 0.14);
    const stationTarget = Math.min(0.28, state.stationWashIntensity * 0.22);
    const sunTarget = Math.min(0.3, state.sunSweepIntensity * 0.22);
    this.tunnelSweepLight.position.x = state.tunnelSweepX;
    this.tunnelSweepLight.intensity = THREE.MathUtils.damp(this.tunnelSweepLight.intensity, tunnelTarget, 14, smooth);
    this.tunnelSweepLight.visible = this.tunnelSweepLight.intensity > 0.005;
    this.tunnelSweepLight.color.setHex(exitBlend > 0.35 ? 0x34d399 : 0xcbd5e1);
    this.stationWashLight.color.setHex(state.stationWashHex);
    this.stationWashLight.intensity = THREE.MathUtils.damp(this.stationWashLight.intensity, stationTarget, 8, smooth);
    this.stationWashLight.visible = this.stationWashLight.intensity > 0.005;
    this.sunSweepLight.color.setHex(state.sunSweepColorHex);
    this.sunSweepLight.intensity = THREE.MathUtils.damp(this.sunSweepLight.intensity, sunTarget, 8, smooth);
    this.sunSweepLight.visible = this.sunSweepLight.intensity > 0.005;
    this.sunTarget.position.x = state.sunSweepX;
    this.sunTarget.updateMatrixWorld();
  }

  public dispose(): void {
    this.tunnelSweepLight.dispose();
    this.stationWashLight.dispose();
    this.sunSweepLight.dispose();
  }
}

export function buildCabLightSweepRig(): ICabLightSweepRig {
  return new CabLightSweepRig();
}
