import * as THREE from 'three';
import {
  INITIAL_LANYARD_PENDULUM_STATE,
  stepLanyardPendulum,
  type ILanyardPendulumState,
} from '../../domain/cabDecorPhysics';
import { DEFAULT_CAB_DECOR_CONFIG, type ICabDecorConfig } from '../../domain/cabDecorTypes';
import type { GraphicsQualityId, ISimulationSnapshot } from '../../domain/types';
import {
  buildCoffeeMugProp,
  buildMiniTrainProp,
  buildSunglassesNotebookProp,
  buildWtpLanyardProp,
  type ICoffeeMugProp,
  type IMiniTrainProp,
} from './cabDecorMeshes';

export interface ICabPersonalDecorRig {
  readonly group: THREE.Group;
  setConfig(config: ICabDecorConfig): void;
  setQuality(quality: GraphicsQualityId): void;
  update(snapshot: ISimulationSnapshot, dtSec: number): void;
  dispose(): void;
}

class CabPersonalDecorRig implements ICabPersonalDecorRig {
  public readonly group = new THREE.Group();
  private readonly disposables: Array<{ dispose(): void }> = [];
  private readonly coffeeMug: ICoffeeMugProp;
  private readonly lanyardPivot: THREE.Group;
  private readonly miniTrain: IMiniTrainProp;
  private readonly sunglassesNotebook: THREE.Group;
  private config: ICabDecorConfig = DEFAULT_CAB_DECOR_CONFIG;
  private quality: GraphicsQualityId = 'high';
  private pendulum: ILanyardPendulumState = INITIAL_LANYARD_PENDULUM_STATE;

  public constructor(maxAnisotropy: number) {
    this.group.name = 'CabPersonalDecorRig';
    this.coffeeMug = buildCoffeeMugProp(maxAnisotropy, this.disposables);
    this.lanyardPivot = buildWtpLanyardProp(maxAnisotropy, this.disposables);
    this.miniTrain = buildMiniTrainProp(this.disposables);
    this.sunglassesNotebook = buildSunglassesNotebookProp(maxAnisotropy, this.disposables);
    this.group.add(
      this.coffeeMug.group,
      this.lanyardPivot,
      this.miniTrain.group,
      this.sunglassesNotebook,
    );
    this.applyVisibility();
  }

  public setConfig(config: ICabDecorConfig): void {
    this.config = config;
    this.applyVisibility();
  }

  public setQuality(quality: GraphicsQualityId): void {
    this.quality = quality;
    this.coffeeMug.steamPoints.visible = this.config.coffeeMugEnabled && quality !== 'low';
  }

  public update(snapshot: ISimulationSnapshot, dtSec: number): void {
    const dt = Math.max(0, Math.min(dtSec, 0.05));
    const speedMs = snapshot.kinematics.speedMs;
    const lateralAccelMs2 = snapshot.trackProfile.curvatureRadPerM * speedMs * speedMs;
    const longAccelMs2 = snapshot.kinematics.netAccelerationMs2;
    if (this.config.wtpLanyardEnabled) {
      this.pendulum = stepLanyardPendulum(this.pendulum, lateralAccelMs2, longAccelMs2, dt);
      this.lanyardPivot.rotation.set(this.pendulum.pitchRad, 0, this.pendulum.rollRad);
    }
    if (this.config.coffeeMugEnabled && this.quality !== 'low') {
      this.stepCoffeeSteam(dt);
    }
  }

  public dispose(): void {
    this.disposables.forEach((d) => d.dispose());
  }

  private applyVisibility(): void {
    this.coffeeMug.group.visible = this.config.coffeeMugEnabled;
    this.coffeeMug.steamPoints.visible = this.config.coffeeMugEnabled && this.quality !== 'low';
    this.lanyardPivot.visible = this.config.wtpLanyardEnabled;
    this.miniTrain.group.visible = this.config.miniTrainModel !== 'none';
    this.miniTrain.varsoviaGroup.visible = this.config.miniTrainModel === 'varsovia';
    this.miniTrain.seria81Group.visible = this.config.miniTrainModel === 'seria81';
    this.sunglassesNotebook.visible = this.config.sunglassesNotebookEnabled;
  }

  private stepCoffeeSteam(dt: number): void {
    const pos = this.coffeeMug.steamPos;
    const phase = this.coffeeMug.steamPhase;
    for (let i = 0; i < phase.length; i += 1) {
      phase[i] = (phase[i] + dt * 0.42) % 1;
      const p = phase[i];
      pos[i * 3] = Math.sin(p * Math.PI * 3 + i) * 0.012 * p;
      pos[i * 3 + 1] = 0.132 + p * 0.145;
      pos[i * 3 + 2] = Math.cos(p * Math.PI * 2 + i) * 0.01 * p;
    }
    this.coffeeMug.steamAttr.needsUpdate = true;
  }
}

export function buildCabPersonalDecorRig(maxAnisotropy = 4): ICabPersonalDecorRig {
  return new CabPersonalDecorRig(maxAnisotropy);
}
