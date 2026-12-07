import * as THREE from 'three';
import { getStationPlatformSide } from '../../domain/trackGeometry';
import type { ISimulationSnapshot } from '../../domain/types';
import type { ICabMirrorHardware } from '../cabMirrorAttachments';
import type { IInteractiveCabButtonsRig } from './cabInteractiveButtons';
import type { IDisposableResource } from './baseTrainConsist';

export interface ICabLampMaterials {
  readonly doorMat: THREE.MeshStandardMaterial;
  readonly warnMat: THREE.MeshStandardMaterial;
  readonly headlightMat: THREE.MeshStandardMaterial;
}

export interface ICabInterior {
  readonly group: THREE.Group;
  readonly leverPivot: THREE.Group;
  readonly wiperPivot: THREE.Group;
  readonly mirrorHardware: ICabMirrorHardware;
  getInteractiveControlMeshes(): readonly THREE.Mesh[];
  update(snapshot: ISimulationSnapshot, dtSec: number): void;
  dispose(): void;
}

export interface IWiperSweepConfig {
  readonly parkRad: number;
  readonly sweepRad: number;
}

export abstract class BaseCabInterior implements ICabInterior {
  public readonly group = new THREE.Group();
  public abstract readonly leverPivot: THREE.Group;
  public abstract readonly wiperPivot: THREE.Group;
  public abstract readonly mirrorHardware: ICabMirrorHardware;
  protected readonly disposables: IDisposableResource[] = [];
  protected interactiveButtons: IInteractiveCabButtonsRig | null = null;
  private readonly wiperSweep: IWiperSweepConfig;

  protected constructor(name: string, wiperSweep: IWiperSweepConfig) {
    this.group.name = name;
    this.wiperSweep = wiperSweep;
  }

  public getInteractiveControlMeshes(): readonly THREE.Mesh[] {
    return this.interactiveButtons?.interactiveMeshes ?? [];
  }

  public update(snapshot: ISimulationSnapshot, dtSec: number): void {
    const platformSide = getStationPlatformSide(snapshot.currentStation.station);
    const nearStation = Math.abs(snapshot.currentStation.distanceToTargetM) < 95;
    this.mirrorHardware.setActivePlatformSide(platformSide, nearStation);
    this.mirrorHardware.updateOverlay?.(
      snapshot.schedule.currentClockSec,
      snapshot.kinematics.speedKmh,
      Boolean(snapshot.doorFault.photocellBlocked),
      snapshot.doorFault.blockedCarNumber,
    );
    this.wiperPivot.rotation.z = THREE.MathUtils.lerp(
      this.wiperSweep.parkRad,
      this.wiperSweep.sweepRad,
      snapshot.weather.wiperPhaseRad,
    );
    this.interactiveButtons?.update(snapshot, snapshot.elapsedTimeSec);
    this.updateCabDetails(snapshot, dtSec);
  }

  public dispose(): void {
    this.disposables.forEach((d) => d.dispose());
  }

  protected registerDisposables(...items: IDisposableResource[]): void {
    this.disposables.push(...items);
  }

  protected isWarningActive(snapshot: ISimulationSnapshot): boolean {
    return (
      snapshot.isOverspeeding ||
      snapshot.kinematics.emergencyBrake ||
      snapshot.atpActive ||
      snapshot.sop2.status !== 'normal' ||
      snapshot.weather.wheelSlipActive ||
      snapshot.emergencyProcedure?.passengerBrakeActive === true ||
      snapshot.deadZone?.breakerTripped === true
    );
  }

  protected abstract updateCabDetails(snapshot: ISimulationSnapshot, dtSec: number): void;
}
