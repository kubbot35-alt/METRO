import * as THREE from 'three';
import type { IArticulatedConsistPose } from '../domain/articulatedConsistMath';
import { computeTwoStagePlugDoorPose } from '../domain/metroAnimationsMath';
import type { DoorSide, ISimulationSnapshot, LanguageId } from '../domain/types';
import { InTrainPassengersRig } from '../scene/interior/inTrainPassengersRig';
import { InteriorLcdRouteDisplay } from '../scene/interior/interiorLcdRoutePainter';
import type { ILedDestinationDisplay } from '../scene/shared/ledMatrixPainter';
import { attachTrainDoorWarningLamps, type ITrainDoorWarningLampsRig } from '../scene/shared/trainDoorWarningLamps';
import { applyCarsAndGangwaysPose } from './articulatedModelHelper';
import { createSkodaGeometries, createSkodaLedDisplay, createSkodaMaterials } from './skodaVarsoviaAssets';
import { applySkodaCabLightState } from './skodaVarsoviaCabBuilder';
import { buildSkodaCar, buildSkodaGangway } from './skodaVarsoviaCarBuilder';
import {
  VARSOVIA_DIMENSIONS, type ISkodaCabLightRef, type ISkodaDoorAxisState,
  type ISkodaDoorInstanceGroup, type ISkodaVarsoviaGeometries, type ISkodaVarsoviaMaterials,
  type ISkodaVarsoviaOptions, type SkodaLightsMode,
} from './skodaVarsoviaTypes';

export type { ISkodaCabLightRef, ISkodaVarsoviaMaterials, ISkodaVarsoviaOptions, SkodaLightsMode } from './skodaVarsoviaTypes';

export class SkodaVarsovia extends THREE.Group {
  public readonly carCount: number;
  public readonly materials: ISkodaVarsoviaMaterials;
  public readonly geometries: ISkodaVarsoviaGeometries;
  public readonly cars: THREE.Group[] = [];
  public readonly gangways: THREE.Group[] = [];
  private readonly bogiePairs: Array<[THREE.Group, THREE.Group]> = [];
  public readonly doorInstances: ISkodaDoorInstanceGroup[] = [];
  public readonly interiorLights: THREE.PointLight[] = [];
  public readonly cabRefs: { front: ISkodaCabLightRef | null; rear: ISkodaCabLightRef | null } = {
    front: null,
    rear: null,
  };
  public lightsMode: SkodaLightsMode = 'forward';
  public interiorLightsOn = true;
  public ledLine: string;
  public ledDestination: string;

  private readonly doorsState: Record<DoorSide, ISkodaDoorAxisState> = {
    left: { target: 0, current: 0 },
    right: { target: 0, current: 0 },
  };
  private readonly ledDisplay: ILedDestinationDisplay;
  private readonly lcdDisplay: InteriorLcdRouteDisplay;
  private readonly passengersRig: InTrainPassengersRig;
  private readonly doorWarningLamps: ITrainDoorWarningLampsRig;
  private readonly extraGeometries: THREE.BufferGeometry[] = [];
  private readonly doorDummy = new THREE.Object3D();
  private doorsDirty = true;

  public constructor(options: ISkodaVarsoviaOptions = {}) {
    super();
    this.name = 'SkodaVarsovia_Trainset';
    this.carCount = options.carCount ?? 6;
    this.ledLine = options.line ?? 'M1';
    this.ledDestination = options.destination ?? 'KABATY';
    this.ledDisplay = createSkodaLedDisplay(options.maxAnisotropy ?? 4);
    this.lcdDisplay = new InteriorLcdRouteDisplay(options.maxAnisotropy ?? 4);
    this.materials = createSkodaMaterials(this.ledDisplay.texture, this.lcdDisplay.texture);
    this.geometries = createSkodaGeometries();
    this.buildTrainset(options.enableSpotLights ?? true);
    this.passengersRig = new InTrainPassengersRig(this, {
      floorY: VARSOVIA_DIMENSIONS.floorY + 0.07,
      seatHalfX: 0.88,
      poleCentersZ: VARSOVIA_DIMENSIONS.doorCentersZ,
      carCount: this.carCount,
    });
    this.doorWarningLamps = attachTrainDoorWarningLamps({
      cars: this.cars,
      doorBayZs: VARSOVIA_DIMENSIONS.doorCentersZ,
      sideOffsetX: 1.39,
      lampHeightY: 2.94,
    });
    this.setLedDisplay(this.ledLine, this.ledDestination);
    this.setLightsMode(this.lightsMode);
    this.setInteriorLights(this.interiorLightsOn);
    this.updateDoorMatrices();
  }

  public setLedDisplay(line: string, destination: string): void {
    this.ledLine = (line || '').trim().toUpperCase();
    this.ledDestination = (destination || '').trim().toUpperCase();
    this.ledDisplay.setLine(this.ledLine, this.ledDestination);
  }

  public setDoors(side: DoorSide, isOpen: boolean): void {
    const nextTarget = isOpen ? 1 : 0;
    if (this.doorsState[side].target === nextTarget) return;
    this.doorsState[side].target = nextTarget;
    this.doorsDirty = true;
  }

  public setDoorWarningState(warningSide: DoorSide | null, warningRemainingSec: number, elapsedSec: number): void {
    const leftClosing = this.doorsState.left.target === 0 && this.doorsState.left.current > 0.02;
    const rightClosing = this.doorsState.right.target === 0 && this.doorsState.right.current > 0.02;
    this.doorWarningLamps.update(warningSide, warningRemainingSec, elapsedSec, leftClosing, rightClosing);
  }

  public setLightsMode(mode: SkodaLightsMode): void {
    this.lightsMode = mode;
    const frontState = mode === 'forward' ? 'white' : mode === 'reverse' || mode === 'parked' ? 'red' : 'off';
    const rearState = mode === 'reverse' ? 'white' : mode === 'forward' || mode === 'parked' ? 'red' : 'off';
    applySkodaCabLightState(this.cabRefs.front, frontState);
    applySkodaCabLightState(this.cabRefs.rear, rearState);
  }

  public setInteriorLights(isOn: boolean): void {
    this.interiorLightsOn = Boolean(isOn);
    this.materials.ceilingLed.emissiveIntensity = this.interiorLightsOn ? 0.52 : 0;
    this.materials.ceilingLed.color.setHex(this.interiorLightsOn ? 0xffffff : 0x6b7280);
    for (const light of this.interiorLights) {
      light.intensity = this.interiorLightsOn ? 2.4 : 0;
    }
  }

  public setDetailLevel(highDetail: boolean): void {
    for (const light of this.interiorLights) light.visible = highDetail;
    for (const car of this.cars) {
      const details = car.getObjectByName('CarInteriorDetails');
      if (details) details.visible = highDetail;
    }
    this.passengersRig.setDetailLevel(highDetail);
  }

  public setPassengerLoad(occupancyRatio: number, swayPitchRad: number, swayRollRad: number, matchFanRatio: number): void {
    this.passengersRig.update(this.cars, occupancyRatio, swayPitchRad, swayRollRad, matchFanRatio);
  }

  public setRouteDisplay(snapshot: ISimulationSnapshot, lang: LanguageId): void {
    this.lcdDisplay.update(snapshot, lang);
  }

  public update(dt: number): void {
    if (!this.doorsDirty) return;
    const speed = 0.85;
    let stillMoving = false;
    for (const side of ['left', 'right'] as const) {
      const st = this.doorsState[side];
      const diff = st.target - st.current;
      if (Math.abs(diff) > 0.0005) { st.current += Math.sign(diff) * Math.min(Math.abs(diff), dt * speed); stillMoving = true; }
      else st.current = st.target;
    }
    this.updateDoorMatrices();
    this.doorsDirty = stillMoving;
  }

  public applyArticulatedPose(pose: IArticulatedConsistPose): void {
    applyCarsAndGangwaysPose(this.cars, this.gangways, 0, this.bogiePairs, pose);
  }

  public dispose(): void {
    this.ledDisplay.dispose();
    this.lcdDisplay.dispose();
    this.passengersRig.dispose();
    this.doorWarningLamps.dispose();
    Object.values(this.materials).forEach((mat) => mat.dispose());
    Object.values(this.geometries).forEach((geo) => geo.dispose());
    this.extraGeometries.forEach((geo) => geo.dispose());
  }

  private buildTrainset(enableSpotLights: boolean): void {
    const { carPitch } = VARSOVIA_DIMENSIONS;
    const startZ = ((this.carCount - 1) * carPitch) / 2;
    for (let i = 0; i < this.carCount; i += 1) {
      this.mountCarAtIndex(i, startZ - i * carPitch, carPitch, enableSpotLights);
    }
  }

  private mountCarAtIndex(index: number, zPos: number, carPitch: number, enableSpotLights: boolean): void {
    const result = buildSkodaCar({
      index, isFrontCab: index === 0, isRearCab: index === this.carCount - 1,
      geometries: this.geometries, materials: this.materials, extraGeometries: this.extraGeometries,
      interiorLights: this.interiorLights, doorInstances: this.doorInstances, enableSpotLights,
    });
    result.car.position.z = zPos;
    this.add(result.car);
    this.cars.push(result.car);
    this.bogiePairs.push(result.bogies);
    if (result.frontCabRef) this.cabRefs.front = result.frontCabRef;
    if (result.rearCabRef) this.cabRefs.rear = result.rearCabRef;
    if (index < this.carCount - 1) {
      const gangway = buildSkodaGangway(this.geometries, this.materials);
      gangway.position.z = zPos - carPitch / 2;
      this.add(gangway);
      this.gangways.push(gangway);
    }
  }

  private updateDoorMatrices(): void {
    const dummy = this.doorDummy;
    for (const carDoors of this.doorInstances) {
      carDoors.leaves.forEach((leaf, idx) => {
        const p = this.doorsState[leaf.side].current;
        const pose = computeTwoStagePlugDoorPose(p, leaf.sideSign, 0.072, 0.62);
        dummy.position.set(leaf.baseX + pose.popOutX, leaf.baseY, leaf.baseZ + leaf.leafDir * pose.slideZ);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        carDoors.frameMesh.setMatrixAt(idx, dummy.matrix);
        carDoors.glassMesh.setMatrixAt(idx, dummy.matrix);
      });
      carDoors.frameMesh.instanceMatrix.needsUpdate = true;
      carDoors.glassMesh.instanceMatrix.needsUpdate = true;
    }
  }
}
