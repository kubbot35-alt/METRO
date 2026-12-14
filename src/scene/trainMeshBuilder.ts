import * as THREE from 'three';
import type { IArticulatedConsistPose } from '../domain/articulatedConsistMath';
import type { DoorSide, ISimulationSnapshot, ITrainVisualProfile, LanguageId, MetroLineId, TrainVisualTheme } from '../domain/types';
import { buildAlstomConsist } from './alstomTrainBuilder';
import {
  attachTrainEo1TailGlowSprites,
  attachTrainHeadlightGlareSprites,
  type ITrainHeadlightGlareRig,
  type ITrainTailGlowRig,
} from './effects/lensGlareHelper';
import { buildInspiroConsist } from './inspiroTrainBuilder';
import { buildSeria81Consist } from './seria81TrainBuilder';
import type { ConsistMarkerLightMode, ITrainConsist } from './shared/baseTrainConsist';
import { addTrainContactShadows, type IArticulatedContactShadows } from './shared/contactShadowFactory';
import {
  applyPaintFinishAndWearToConsist,
  createCustomLiveryDecalOverlay,
  type ICustomLiveryDecalOverlay,
} from './shared/customLiveryCanvas';
import { createDoorOutOfOrderOverlay, type IDoorOutOfOrderOverlay } from './shared/doorOutOfOrderOverlay';
import { createHolidayFestiveOverlay, type IHolidayFestiveOverlay } from './shared/holidayFestiveOverlay';
import { buildVarsoviaConsist } from './varsoviaTrainBuilder';

export interface ITrainConsistRig {
  readonly group: THREE.Group;
  setTheme(visual: ITrainVisualProfile): void;
  setDoorsOpen(openSide: DoorSide | null, dtSec: number): void;
  setHeadlights(on: boolean): void;
  setMarkerLightsMode?(mode: ConsistMarkerLightMode): void;
  setLine?(lineId: MetroLineId, destinationLed: string): void;
  setDetailLevel?(highDetail: boolean): void;
  setPassengerLoad?(occupancyRatio: number, swayPitchRad: number, swayRollRad: number, matchFanRatio: number): void;
  setRouteDisplay?(snapshot: ISimulationSnapshot, lang: LanguageId): void;
  setIsolatedDoorCars?(isolatedCars: readonly number[]): void;
  applyArticulatedPose?(pose: IArticulatedConsistPose): void;
  updateHeadlightGlare?(distanceM: number, outdoorBlend: number, headlightsOn: boolean): void;
  updateTailGlow?(intensity01: number): void;
  updateMotion?(speedMs: number, dtSec: number): void;
  dispose(): void;
}

class MetroConsistRig implements ITrainConsistRig {
  public readonly group = new THREE.Group();
  private readonly scene: THREE.Scene;
  private readonly consists: ReadonlyMap<TrainVisualTheme, ITrainConsist>;
  private readonly disposables: Array<{ dispose(): void }> = [];
  private readonly contactShadows: IArticulatedContactShadows;
  private readonly glareRig: ITrainHeadlightGlareRig | null;
  private readonly tailGlowRig: ITrainTailGlowRig | null;
  private readonly customDecalOverlay: ICustomLiveryDecalOverlay | null;
  private readonly holidayOverlay: IHolidayFestiveOverlay | null;
  private readonly doorOutOfOrderOverlay: IDoorOutOfOrderOverlay | null;
  private activeTheme: TrainVisualTheme;
  private lastPose: IArticulatedConsistPose | null = null;
  private highDetail = true;

  public constructor(
    scene: THREE.Scene,
    visual: ITrainVisualProfile,
    maxAnisotropy: number,
    isAiTrain: boolean,
  ) {
    this.scene = scene;
    this.group.name = 'MetroTrainConsist';
    this.consists = new Map<TrainVisualTheme, ITrainConsist>([
      ['retro', buildSeria81Consist(maxAnisotropy)],
      ['alstom', buildAlstomConsist(maxAnisotropy)],
      ['modern', buildInspiroConsist(maxAnisotropy)],
      ['varsovia', buildVarsoviaConsist(maxAnisotropy, !isAiTrain)],
    ]);
    this.activeTheme = visual.theme;
    this.consists.forEach((consist) => this.group.add(consist.group));
    this.contactShadows = addTrainContactShadows(this.group, maxAnisotropy, this.disposables);
    this.glareRig = isAiTrain ? attachTrainHeadlightGlareSprites(this.group, maxAnisotropy) : null;
    this.tailGlowRig = isAiTrain ? attachTrainEo1TailGlowSprites(this.group, maxAnisotropy) : null;
    this.customDecalOverlay = isAiTrain ? null : createCustomLiveryDecalOverlay(maxAnisotropy);
    if (this.customDecalOverlay) this.group.add(this.customDecalOverlay.group);
    this.holidayOverlay = isAiTrain ? null : createHolidayFestiveOverlay(maxAnisotropy);
    if (this.holidayOverlay) this.group.add(this.holidayOverlay.group);
    this.doorOutOfOrderOverlay = isAiTrain ? null : createDoorOutOfOrderOverlay(maxAnisotropy);
    if (this.doorOutOfOrderOverlay) this.group.add(this.doorOutOfOrderOverlay.group);
    this.setTheme(visual);
    this.scene.add(this.group);
  }

  public setTheme(visual: ITrainVisualProfile): void {
    this.activeTheme = visual.theme;
    this.consists.forEach((consist, theme) => {
      consist.group.visible = theme === visual.theme;
    });
    const active = this.consists.get(visual.theme);
    active?.setVisualProfile(visual);
    if (active) applyPaintFinishAndWearToConsist(active.group, visual);
    this.customDecalOverlay?.applyVisual(visual);
    this.holidayOverlay?.applyVisual(visual);
    if (this.lastPose) active?.applyArticulatedPose?.(this.lastPose);
  }

  public setDoorsOpen(openSide: DoorSide | null, dtSec: number): void {
    this.consists.get(this.activeTheme)?.setDoorsOpen(openSide, dtSec);
  }

  public setHeadlights(on: boolean): void {
    this.consists.get(this.activeTheme)?.setHeadlights(on);
  }

  public setMarkerLightsMode(mode: ConsistMarkerLightMode): void {
    const consist = this.consists.get(this.activeTheme);
    if (consist?.setMarkerLightsMode) {
      consist.setMarkerLightsMode(mode);
    } else {
      consist?.setHeadlights(mode === 'forward');
    }
  }

  public setLine(lineId: MetroLineId, destinationLed: string): void {
    this.consists.forEach((consist) => consist.setLine(lineId, destinationLed));
  }

  public setDetailLevel(highDetail: boolean): void {
    if (this.highDetail === highDetail) return;
    this.highDetail = highDetail;
    this.consists.forEach((consist) => consist.setDetailLevel?.(highDetail));
  }

  public setPassengerLoad(occupancyRatio: number, swayPitchRad: number, swayRollRad: number, matchFanRatio: number): void {
    this.consists.get(this.activeTheme)?.setPassengerLoad?.(occupancyRatio, swayPitchRad, swayRollRad, matchFanRatio);
  }

  public setRouteDisplay(snapshot: ISimulationSnapshot, lang: LanguageId): void {
    this.consists.get(this.activeTheme)?.setRouteDisplay?.(snapshot, lang);
  }

  public setIsolatedDoorCars(isolatedCars: readonly number[]): void {
    this.doorOutOfOrderOverlay?.setIsolatedCars(isolatedCars);
  }

  public applyArticulatedPose(pose: IArticulatedConsistPose): void {
    this.lastPose = pose;
    this.consists.get(this.activeTheme)?.applyArticulatedPose?.(pose);
    this.contactShadows.update(pose);
    this.tailGlowRig?.updatePose(pose);
    this.doorOutOfOrderOverlay?.updatePose(pose);
  }

  public updateHeadlightGlare(distanceM: number, outdoorBlend: number, headlightsOn: boolean): void {
    this.glareRig?.update(distanceM, outdoorBlend, headlightsOn);
  }

  public updateTailGlow(intensity01: number): void {
    this.tailGlowRig?.updateIntensity(intensity01);
  }

  public updateMotion(speedMs: number, dtSec: number): void {
    this.consists.get(this.activeTheme)?.updateMotion(speedMs, dtSec);
  }

  public dispose(): void {
    this.scene.remove(this.group);
    this.glareRig?.dispose();
    this.tailGlowRig?.dispose();
    this.customDecalOverlay?.dispose();
    this.holidayOverlay?.dispose();
    this.doorOutOfOrderOverlay?.dispose();
    this.disposables.forEach((d) => d.dispose());
    this.consists.forEach((consist) => consist.dispose());
  }
}

export function buildMetroConsist(
  scene: THREE.Scene,
  visual: ITrainVisualProfile,
  maxAnisotropy = 4,
  isAiTrain = false,
): ITrainConsistRig {
  return new MetroConsistRig(scene, visual, maxAnisotropy, isAiTrain);
}
