import * as THREE from 'three';
import { RAIL_CROWN_HEIGHT_M } from '../domain/graphicsCalibration';
import type { DoorSide, ITrainVisualProfile, MetroLineId } from '../domain/types';
import { Seria81Trainset } from '../models/Seria81Trainset';
import type { ITrainConsist } from './shared/baseTrainConsist';

const SERIA81_TRACK_OFFSET_Z = 59.0;

export class Seria81TrainConsist implements ITrainConsist {
  public readonly group = new THREE.Group();
  private readonly model: Seria81Trainset;

  public constructor(_maxAnisotropy: number) {
    this.group.name = 'Seria81TrainConsist';
    this.model = new Seria81Trainset(undefined, 'M1 MŁOCINY');
    this.model.mesh.rotation.y = Math.PI;
    this.model.mesh.position.set(0, RAIL_CROWN_HEIGHT_M, SERIA81_TRACK_OFFSET_Z);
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

  public setHeadlights(headlightsOn: boolean): void {
    this.model.setFrontLights(headlightsOn, false);
  }

  public setLine(_lineId: MetroLineId, _destinationLed: string): void {
    // Headsign initialized at consist creation
  }

  public setDetailLevel(highDetail: boolean): void {
    this.model.setDetailLevel(highDetail);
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
