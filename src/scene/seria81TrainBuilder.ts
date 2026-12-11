import * as THREE from 'three';
import { createStraightArticulatedPose, type IArticulatedConsistPose } from '../domain/articulatedConsistMath';
import { RAIL_CROWN_HEIGHT_M } from '../domain/graphicsCalibration';
import type { DoorSide, ITrainVisualProfile, MetroLineId } from '../domain/types';
import { Seria81Trainset } from '../models/Seria81Trainset';
import type { ITrainConsist } from './shared/baseTrainConsist';

export class Seria81TrainConsist implements ITrainConsist {
  public readonly group = new THREE.Group();
  private readonly model: Seria81Trainset;

  public constructor(_maxAnisotropy: number) {
    this.group.name = 'Seria81TrainConsist';
    this.model = new Seria81Trainset(undefined, 'M1 MŁOCINY');
    this.model.mesh.position.set(0, RAIL_CROWN_HEIGHT_M, 0);
    this.model.applyArticulatedPose(createStraightArticulatedPose());
    this.group.add(this.model.mesh);
  }

  public setVisualProfile(visual: ITrainVisualProfile): void {
    this.model.setLiveryProfile(visual);
  }

  public setDoorsOpen(openSide: DoorSide | null, dtSec: number): void {
    this.model.setDoorsOpen(openSide === 'left', 'left');
    this.model.setDoorsOpen(openSide === 'right', 'right');
    this.model.update(Math.max(dtSec, 0.016));
  }

  public setDoorWarningState(warningSide: DoorSide | null, warningRemainingSec: number, elapsedSec: number): void {
    this.model.setDoorWarningState(warningSide, warningRemainingSec, elapsedSec);
  }

  public setHeadlights(headlightsOn: boolean): void {
    this.model.setFrontLights(headlightsOn, false);
  }

  public setMarkerLightsMode(mode: 'forward' | 'reverse' | 'parked' | 'off'): void {
    if (mode === 'forward') this.model.setFrontLights(true, false);
    else if (mode === 'reverse') this.model.setFrontLights(false, true);
    else this.model.setFrontLights(false, false);
  }

  public setLine(_lineId: MetroLineId, _destinationLed: string): void {
    // Headsign initialized at consist creation
  }

  public setDetailLevel(highDetail: boolean): void {
    this.model.setDetailLevel(highDetail);
  }

  public setPassengerLoad(occupancyRatio: number, swayPitchRad: number, swayRollRad: number, matchFanRatio: number): void {
    this.model.setPassengerLoad(occupancyRatio, swayPitchRad, swayRollRad, matchFanRatio);
  }

  public applyArticulatedPose(pose: IArticulatedConsistPose): void {
    this.model.applyArticulatedPose(pose);
  }

  public updateMotion(_speedMs: number, dtSec: number): void {
    this.model.update(Math.max(dtSec, 0.016));
  }

  public dispose(): void {
    this.model.dispose();
  }
}

export function buildSeria81Consist(maxAnisotropy: number): ITrainConsist {
  return new Seria81TrainConsist(maxAnisotropy);
}
