import * as THREE from 'three';
import { computeDoorWarningLampVisual, computeWiperPendulumAngle } from '../../domain/metroAnimationsMath';
import { getStationPlatformSide } from '../../domain/trackGeometry';
import type { ISimulationSnapshot } from '../../domain/types';
import type { ICabMirrorHardware } from '../cabMirrorAttachments';
import type { IDisposableResource } from './baseTrainConsist';
import type { IInteractiveCabButtonsRig } from './cabInteractiveButtons';
import { DoorCloseWarningSequence } from './doorCloseWarningSequence';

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
  protected smoothedWiperPhase01 = 0;
  private readonly wiperSweep: IWiperSweepConfig;
  private readonly doorWarnSeq = new DoorCloseWarningSequence();
  private autoWiperCycleRad = 0;
  private lastDoorWarningSec = 0;

  protected constructor(name: string, wiperSweep: IWiperSweepConfig) {
    this.group.name = name;
    this.wiperSweep = wiperSweep;
  }

  public getInteractiveControlMeshes(): readonly THREE.Mesh[] {
    return this.interactiveButtons?.interactiveMeshes ?? [];
  }

  public update(snapshot: ISimulationSnapshot, dtSec: number): void {
    const safeDt = Math.max(0.001, Math.min(dtSec, 0.1));
    const platformSide = getStationPlatformSide(snapshot.currentStation.station);
    const nearStation = Math.abs(snapshot.currentStation.distanceToTargetM) < 95;
    this.mirrorHardware.setActivePlatformSide(platformSide, nearStation);
    this.mirrorHardware.updateOverlay?.(
      snapshot.schedule.currentClockSec,
      snapshot.kinematics.speedKmh,
      Boolean(snapshot.doorFault.photocellBlocked),
      snapshot.doorFault.blockedCarNumber,
    );
    this.stepWiperAnimation(snapshot, safeDt);
    const doorSeq = this.doorWarnSeq.step(snapshot.openDoorSide, snapshot.kinematics.speedKmh, safeDt);
    this.lastDoorWarningSec = doorSeq.warningRemainingSec;
    this.interactiveButtons?.update(
      snapshot,
      snapshot.elapsedTimeSec,
      safeDt,
      doorSeq.warningSide,
      doorSeq.warningRemainingSec,
    );
    this.updateCabDetails(snapshot, safeDt);
  }

  public dispose(): void {
    this.disposables.forEach((d) => d.dispose());
  }

  protected registerDisposables(...items: IDisposableResource[]): void {
    this.disposables.push(...items);
  }

  protected applyCabDoorIndicatorLamp(
    doorMat: THREE.MeshStandardMaterial,
    snapshot: ISimulationSnapshot,
    openIntensity: number,
    closedIntensity: number,
    scale: number,
  ): void {
    if (this.lastDoorWarningSec > 0.001) {
      const warn = computeDoorWarningLampVisual(this.lastDoorWarningSec, snapshot.elapsedTimeSec, false);
      doorMat.emissive.setHex(warn.colorHex);
      doorMat.emissiveIntensity = warn.intensity * scale;
      return;
    }
    doorMat.emissive.setHex(0x10b981);
    doorMat.emissiveIntensity = (snapshot.doorState === 'open' ? openIntensity : closedIntensity) * scale;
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

  private stepWiperAnimation(snapshot: ISimulationSnapshot, dt: number): void {
    const precipActive = snapshot.weather.rainIntensity > 0.12 || snapshot.weather.snowIntensity > 0.12;
    let targetPhase = snapshot.weather.wiperPhaseRad;
    if (!snapshot.weather.wipersOn && precipActive) {
      const speedMul = 2.6 + Math.min(1.4, (snapshot.weather.rainIntensity + snapshot.weather.snowIntensity) * 1.1);
      this.autoWiperCycleRad += dt * speedMul;
      targetPhase = 0.5 - 0.5 * Math.cos(this.autoWiperCycleRad);
    } else if (!snapshot.weather.wipersOn) {
      this.autoWiperCycleRad = 0;
    }
    const active = snapshot.weather.wipersOn || precipActive;
    this.smoothedWiperPhase01 = THREE.MathUtils.damp(this.smoothedWiperPhase01, targetPhase, active ? 18 : 7.5, dt);
    this.wiperPivot.rotation.z = computeWiperPendulumAngle(
      this.smoothedWiperPhase01,
      this.wiperSweep.parkRad,
      this.wiperSweep.sweepRad,
    );
  }

  protected abstract updateCabDetails(snapshot: ISimulationSnapshot, dtSec: number): void;
}
