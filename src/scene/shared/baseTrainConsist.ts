import * as THREE from 'three';
import type { IArticulatedConsistPose } from '../../domain/articulatedConsistMath';
import { computeTwoStagePlugDoorPose } from '../../domain/metroAnimationsMath';
import type { DoorSide, ISimulationSnapshot, ITrainVisualProfile, LanguageId, MetroLineId } from '../../domain/types';

export interface IDisposableResource {
  dispose(): void;
}

export interface ISlidingDoorPair {
  readonly leftLeaf: THREE.Group;
  readonly rightLeaf: THREE.Group;
  readonly baseZ: number;
  readonly baseX?: number;
  readonly side: DoorSide;
}

export type ConsistMarkerLightMode = 'forward' | 'reverse' | 'parked' | 'off';

export interface ITrainConsist {
  readonly group: THREE.Group;
  setVisualProfile(visual: ITrainVisualProfile): void;
  setDoorsOpen(openSide: DoorSide | null, dtSec: number): void;
  setDoorWarningState?(warningSide: DoorSide | null, warningRemainingSec: number, elapsedSec: number): void;
  setHeadlights(on: boolean): void;
  setMarkerLightsMode?(mode: ConsistMarkerLightMode): void;
  setLine(lineId: MetroLineId, destinationLed: string): void;
  setDetailLevel?(highDetail: boolean): void;
  setPassengerLoad?(occupancyRatio: number, swayPitchRad: number, swayRollRad: number, matchFanRatio: number): void;
  setRouteDisplay?(snapshot: ISimulationSnapshot, lang: LanguageId): void;
  applyArticulatedPose?(pose: IArticulatedConsistPose): void;
  updateMotion(speedMs: number, dtSec: number): void;
  dispose(): void;
}

export interface IConsistDoorConfig {
  readonly dampRate: number;
  readonly slideTravelM: number;
  readonly leafBaseOffsetZ: number;
  readonly popOutM?: number;
}

export abstract class BaseTrainConsist implements ITrainConsist {
  public readonly group = new THREE.Group();
  protected readonly disposables: IDisposableResource[] = [];
  protected readonly doorPairs: ISlidingDoorPair[] = [];
  protected readonly axles: THREE.Mesh[] = [];
  private leftDoorProgress = 0;
  private rightDoorProgress = 0;
  private readonly doorConfig: IConsistDoorConfig;
  private readonly wheelRadiusM: number;

  protected constructor(
    name: string,
    doorConfig: IConsistDoorConfig = { dampRate: 7, slideTravelM: 0.56, leafBaseOffsetZ: 0.32, popOutM: 0.065 },
    wheelRadiusM = 0.41,
  ) {
    this.group.name = name;
    this.doorConfig = doorConfig;
    this.wheelRadiusM = wheelRadiusM;
  }

  public abstract setVisualProfile(visual: ITrainVisualProfile): void;
  public abstract setHeadlights(on: boolean): void;
  public abstract setLine(lineId: MetroLineId, destinationLed: string): void;

  public setDoorsOpen(openSide: DoorSide | null, dtSec: number): void {
    const safeDt = Math.max(dtSec, 0.016);
    this.leftDoorProgress = THREE.MathUtils.damp(
      this.leftDoorProgress,
      openSide === 'left' ? 1 : 0,
      this.doorConfig.dampRate,
      safeDt,
    );
    this.rightDoorProgress = THREE.MathUtils.damp(
      this.rightDoorProgress,
      openSide === 'right' ? 1 : 0,
      this.doorConfig.dampRate,
      safeDt,
    );
    this.applySlidingDoors();
  }

  public updateMotion(speedMs: number, dtSec: number): void {
    const deltaAngle = (speedMs / this.wheelRadiusM) * Math.max(dtSec, 0);
    for (let i = 0; i < this.axles.length; i += 1) {
      this.axles[i].rotation.x -= deltaAngle;
    }
  }

  public dispose(): void {
    this.disposables.forEach((d) => d.dispose());
  }

  protected registerDisposables(...items: IDisposableResource[]): void {
    this.disposables.push(...items);
  }

  private applySlidingDoors(): void {
    const { slideTravelM, leafBaseOffsetZ, popOutM = 0.065 } = this.doorConfig;
    for (let i = 0; i < this.doorPairs.length; i += 1) {
      const pair = this.doorPairs[i];
      const progress = pair.side === 'left' ? this.leftDoorProgress : this.rightDoorProgress;
      const sideSign = pair.side === 'left' ? -1 : 1;
      const pose = computeTwoStagePlugDoorPose(progress, sideSign, popOutM, slideTravelM);
      if (pair.baseX !== undefined) {
        pair.leftLeaf.position.x = pair.baseX + pose.popOutX;
        pair.rightLeaf.position.x = pair.baseX + pose.popOutX;
      }
      pair.leftLeaf.position.z = pair.baseZ - leafBaseOffsetZ - pose.slideZ;
      pair.rightLeaf.position.z = pair.baseZ + leafBaseOffsetZ + pose.slideZ;
    }
  }
}
