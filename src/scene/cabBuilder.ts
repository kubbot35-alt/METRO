import * as THREE from 'three';
import type { ICabDecorConfig } from '../domain/cabDecorTypes';
import type { GraphicsQualityId, ISimulationSnapshot, LanguageId, TrainVisualTheme } from '../domain/types';
import { buildCabAccessoriesRig, type ICabAccessoriesRig } from './cab/cabAccessoriesRig';
import { buildCabLightSweepRig, type ICabLightSweepRig } from './cab/cabLightSweepRig';
import { buildCabPersonalDecorRig, type ICabPersonalDecorRig } from './cab/cabPersonalDecorRig';
import { buildAlstomCabInterior } from './alstomCabBuilder';
import { buildInspiroCabInterior } from './inspiroCabBuilder';
import { buildSeria81CabInterior } from './seria81CabBuilder';
import type { ICabInterior } from './shared/baseCabInterior';
import { buildVarsoviaCabInterior } from './varsoviaCabBuilder';
import { buildWindshieldGlassOptics, type IWindshieldGlassOptics } from './weather/windshieldGlassOptics';
import { buildWindshieldRainOverlay, type IWindshieldRainOverlay } from './windshieldRainOverlay';

export interface ICabRig {
  readonly group: THREE.Group;
  setTheme(theme: TrainVisualTheme): void;
  setLeverAngle(angleRad: number): void;
  setMirrorTextures(leftTex: THREE.Texture, rightTex: THREE.Texture): void;
  setOpticalQuality(enabled: boolean): void;
  setCabDecorConfig?(config: ICabDecorConfig): void;
  setDecorQuality?(quality: GraphicsQualityId): void;
  cycleTimetablePage?(): void;
  getActiveInteractiveMonitorMeshes(): readonly THREE.Mesh[];
  getActiveInteractiveControls(): readonly THREE.Mesh[];
  update(snapshot: ISimulationSnapshot, dtSec: number, language?: LanguageId): void;
  dispose(): void;
}

class MetroCabRig implements ICabRig {
  public readonly group = new THREE.Group();
  private readonly cabs: ReadonlyMap<TrainVisualTheme, ICabInterior>;
  private readonly windshieldRain: IWindshieldRainOverlay;
  private readonly glassOptics: IWindshieldGlassOptics;
  private readonly accessories: ICabAccessoriesRig;
  private readonly personalDecor: ICabPersonalDecorRig;
  private readonly lightSweep: ICabLightSweepRig;
  private activeTheme: TrainVisualTheme = 'modern';

  public constructor(maxAnisotropy: number) {
    this.group.name = 'MetroCabRig';
    this.cabs = new Map<TrainVisualTheme, ICabInterior>([
      ['retro', buildSeria81CabInterior(maxAnisotropy)],
      ['alstom', buildAlstomCabInterior(maxAnisotropy)],
      ['modern', buildInspiroCabInterior(maxAnisotropy)],
      ['varsovia', buildVarsoviaCabInterior(maxAnisotropy)],
    ]);
    this.windshieldRain = buildWindshieldRainOverlay();
    this.glassOptics = buildWindshieldGlassOptics();
    this.accessories = buildCabAccessoriesRig(maxAnisotropy);
    this.personalDecor = buildCabPersonalDecorRig(maxAnisotropy);
    this.lightSweep = buildCabLightSweepRig();
    this.cabs.forEach((cab) => this.group.add(cab.group));
    this.group.add(this.windshieldRain.mesh, this.glassOptics.group, this.accessories.group, this.personalDecor.group, this.lightSweep.group);
    this.setTheme('modern');
  }

  public setTheme(theme: TrainVisualTheme): void {
    this.activeTheme = theme;
    this.cabs.forEach((cab, cabTheme) => {
      cab.group.visible = cabTheme === theme;
    });
  }

  public setLeverAngle(angleRad: number): void {
    this.cabs.forEach((cab) => {
      cab.leverPivot.rotation.x = angleRad;
    });
  }

  public setMirrorTextures(leftTex: THREE.Texture, rightTex: THREE.Texture): void {
    this.cabs.forEach((cab) => {
      cab.mirrorHardware.setMirrorTextures(leftTex, rightTex);
    });
  }

  public setOpticalQuality(enabled: boolean): void {
    this.glassOptics.setEnabled(enabled);
  }

  public setCabDecorConfig(config: ICabDecorConfig): void {
    this.personalDecor.setConfig(config);
  }

  public setDecorQuality(quality: GraphicsQualityId): void {
    this.personalDecor.setQuality(quality);
  }

  public cycleTimetablePage(): void {
    this.accessories.cycleTimetablePage();
  }

  public getActiveInteractiveMonitorMeshes(): readonly THREE.Mesh[] {
    return this.cabs.get(this.activeTheme)?.mirrorHardware.interactiveMeshes ?? [];
  }

  public getActiveInteractiveControls(): readonly THREE.Mesh[] {
    const base = this.cabs.get(this.activeTheme)?.getInteractiveControlMeshes() ?? [];
    return [...base, ...this.accessories.interactiveMeshes];
  }

  public update(snapshot: ISimulationSnapshot, dtSec: number, language: LanguageId = 'pl'): void {
    this.cabs.get(this.activeTheme)?.update(snapshot, dtSec);
    this.windshieldRain.update(snapshot, dtSec);
    this.glassOptics.update(snapshot, dtSec);
    this.accessories.update(snapshot, dtSec, language);
    this.personalDecor.update(snapshot, dtSec);
    this.lightSweep.update(snapshot, dtSec);
  }

  public dispose(): void {
    this.cabs.forEach((cab) => cab.dispose());
    this.windshieldRain.dispose();
    this.glassOptics.dispose();
    this.accessories.dispose();
    this.personalDecor.dispose();
    this.lightSweep.dispose();
  }
}

export function buildMetroCabRig(maxAnisotropy = 4): ICabRig {
  return new MetroCabRig(maxAnisotropy);
}
