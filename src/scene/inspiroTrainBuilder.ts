import * as THREE from 'three';
import { RAIL_CROWN_HEIGHT_M } from '../domain/graphicsCalibration';
import type { DoorSide, ITrainVisualProfile, MetroLineId } from '../domain/types';
import { SiemensInspiro } from '../models/SiemensInspiro';
import type { ITrainConsist } from './shared/baseTrainConsist';

const INSPIRO_TRACK_OFFSET_Z = 59.0;

export class InspiroTrainConsist implements ITrainConsist {
  public readonly group = new THREE.Group();
  private readonly model: SiemensInspiro;

  public constructor(_maxAnisotropy: number) {
    this.group.name = 'SiemensInspiroTrainConsist';
    this.model = new SiemensInspiro(undefined, 'M2 BEMOWO');
    this.model.mesh.rotation.y = Math.PI;
    this.model.mesh.position.set(0, RAIL_CROWN_HEIGHT_M, INSPIRO_TRACK_OFFSET_Z);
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
    // Destination display initialized at consist creation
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

export function buildInspiroConsist(maxAnisotropy: number): ITrainConsist {
  return new InspiroTrainConsist(maxAnisotropy);
}
