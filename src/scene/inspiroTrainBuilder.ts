import * as THREE from 'three';
import { createStraightArticulatedPose, type IArticulatedConsistPose } from '../domain/articulatedConsistMath';
import { RAIL_CROWN_HEIGHT_M } from '../domain/graphicsCalibration';
import type { DoorSide, ISimulationSnapshot, ITrainVisualProfile, LanguageId, MetroLineId } from '../domain/types';
import { SiemensInspiro } from '../models/SiemensInspiro';
import type { ITrainConsist } from './shared/baseTrainConsist';

export class InspiroTrainConsist implements ITrainConsist {
  public readonly group = new THREE.Group();
  private readonly model: SiemensInspiro;

  public constructor(_maxAnisotropy: number) {
    this.group.name = 'SiemensInspiroTrainConsist';
    this.model = new SiemensInspiro(undefined, 'M2 BEMOWO');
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
    // Destination display initialized at consist creation
  }

  public setDetailLevel(highDetail: boolean): void {
    this.model.setDetailLevel(highDetail);
  }

  public setPassengerLoad(occupancyRatio: number, swayPitchRad: number, swayRollRad: number, matchFanRatio: number): void {
    this.model.setPassengerLoad(occupancyRatio, swayPitchRad, swayRollRad, matchFanRatio);
  }

  public setRouteDisplay(snapshot: ISimulationSnapshot, lang: LanguageId): void {
    this.model.setRouteDisplay(snapshot, lang);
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

export function buildInspiroConsist(maxAnisotropy: number): ITrainConsist {
  return new InspiroTrainConsist(maxAnisotropy);
}
