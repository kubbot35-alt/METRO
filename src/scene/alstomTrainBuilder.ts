import * as THREE from 'three';
import { createStraightArticulatedPose, type IArticulatedConsistPose } from '../domain/articulatedConsistMath';
import { RAIL_CROWN_HEIGHT_M } from '../domain/graphicsCalibration';
import { computeTwoStagePlugDoorPose } from '../domain/metroAnimationsMath';
import type { DoorSide, ITrainVisualProfile, MetroLineId } from '../domain/types';
import { applyCarsAndGangwaysPose } from '../models/articulatedModelHelper';
import { createAlstomCarGeometries, type IAlstomCarGeometries } from './alstomNoseGeometry';
import { createAlstomLedDisplay, type IAlstomLedDisplay } from './alstomTextures';
import { BaseTrainConsist, type ConsistMarkerLightMode, type ITrainConsist } from './shared/baseTrainConsist';
import { attachTrainDoorWarningLamps, type ITrainDoorWarningLampsRig } from './shared/trainDoorWarningLamps';
import {
  createFlangedWheelsetGeometry,
  createMultiRibGangwayGeometry,
  createScharfenbergCouplerGeometry,
  createSculptedBogieFrameGeometry,
} from './shared/sculptedGeometryUtils';

const CAR_COUNT = 6;
const CAR_LENGTH_M = 18.6;
const BOGIE_Z = 6.0;
const DOOR_BAY_Z = [-6.2, -2.1, 2.1, 6.2] as const;

interface IDoorLeafPair {
  readonly leftMesh: THREE.Mesh;
  readonly rightMesh: THREE.Mesh;
  readonly baseZ: number;
  readonly side: DoorSide;
}

interface IAlstomMaterials {
  readonly body: THREE.MeshStandardMaterial;
  readonly roof: THREE.MeshStandardMaterial;
  readonly darkMask: THREE.MeshStandardMaterial;
  readonly redStripe: THREE.MeshStandardMaterial;
  readonly yellowStripe: THREE.MeshStandardMaterial;
  readonly windowGlass: THREE.MeshStandardMaterial;
  readonly chrome: THREE.MeshStandardMaterial;
  readonly bogie: THREE.MeshStandardMaterial;
  readonly wheel: THREE.MeshStandardMaterial;
  readonly gangway: THREE.MeshStandardMaterial;
  readonly headLampFront: THREE.MeshStandardMaterial;
  readonly tailLampFront: THREE.MeshStandardMaterial;
  readonly headLampRear: THREE.MeshStandardMaterial;
  readonly doorMetal: THREE.MeshStandardMaterial;
}

export class AlstomTrainConsist extends BaseTrainConsist {
  private readonly cars: THREE.Group[] = [];
  private readonly gangways: THREE.Group[] = [];
  private readonly bogiePairs: Array<readonly [THREE.Group, THREE.Group]> = [];
  private readonly doors: IDoorLeafPair[] = [];
  private readonly wheelMeshes: THREE.Mesh[] = [];
  private readonly mats: IAlstomMaterials;
  private readonly ledDisplay: IAlstomLedDisplay;
  private readonly doorWarningLamps: ITrainDoorWarningLampsRig;
  private leftDoorTarget = 0;
  private rightDoorTarget = 0;
  private leftDoorOpen01 = 0;
  private rightDoorOpen01 = 0;

  public constructor(maxAnisotropy: number) {
    super('AlstomMetropolis98BConsist');
    const geos = createAlstomCarGeometries(CAR_LENGTH_M);
    this.ledDisplay = createAlstomLedDisplay(maxAnisotropy);
    this.mats = this.createMaterials();
    const bogieGeo = createSculptedBogieFrameGeometry();
    const wheelGeo = createFlangedWheelsetGeometry(0.42);
    const couplerGeo = createScharfenbergCouplerGeometry(1);
    const gangwayGeo = createMultiRibGangwayGeometry(2.14, 2.38, 0.72);
    const ledGeo = new THREE.PlaneGeometry(1.52, 0.25);
    const ledMat = new THREE.MeshBasicMaterial({ map: this.ledDisplay.texture });
    this.registerDisposables(
      this.ledDisplay, ...Object.values(geos), ...Object.values(this.mats),
      bogieGeo, wheelGeo, couplerGeo, gangwayGeo, ledGeo, ledMat,
    );
    this.buildConsistCars(geos, bogieGeo, wheelGeo, couplerGeo, ledGeo, ledMat);
    this.buildGangways(gangwayGeo);
    this.doorWarningLamps = attachTrainDoorWarningLamps({
      cars: this.cars,
      doorBayZs: DOOR_BAY_Z,
      sideOffsetX: 1.39,
      lampHeightY: 2.66,
    });
    this.registerDisposables(this.doorWarningLamps);
    this.group.position.set(0, RAIL_CROWN_HEIGHT_M, 0);
    this.applyArticulatedPose(createStraightArticulatedPose());
  }

  public setVisualProfile(visual: ITrainVisualProfile): void {
    const isGold = visual.liveryId === 'golden_legend';
    this.mats.body.color.setHex(visual.bodyHex);
    this.mats.body.metalness = isGold ? 0.78 : 0.24;
    this.mats.body.roughness = isGold ? 0.18 : 0.26;
    this.mats.roof.color.setHex(visual.roofHex);
    this.mats.redStripe.color.setHex(visual.stripeHex);
    this.mats.darkMask.color.setHex(visual.noseHex);
  }

  public override setDoorsOpen(openSide: DoorSide | null, dtSec: number): void {
    const dt = Math.max(0.001, Math.min(dtSec, 0.1));
    this.leftDoorTarget = openSide === 'left' ? 1 : 0;
    this.rightDoorTarget = openSide === 'right' ? 1 : 0;
    const step = dt * 1.45;
    this.leftDoorOpen01 = THREE.MathUtils.clamp(
      this.leftDoorOpen01 + (this.leftDoorTarget > 0.5 ? step : -step),
      0,
      1,
    );
    this.rightDoorOpen01 = THREE.MathUtils.clamp(
      this.rightDoorOpen01 + (this.rightDoorTarget > 0.5 ? step : -step),
      0,
      1,
    );
    for (let i = 0; i < this.doors.length; i += 1) {
      const d = this.doors[i];
      const open = d.side === 'left' ? this.leftDoorOpen01 : this.rightDoorOpen01;
      const xSign = d.side === 'left' ? -1 : 1;
      const pose = computeTwoStagePlugDoorPose(open, xSign, 0.068, 0.58);
      d.leftMesh.position.set(xSign * 1.36 + pose.popOutX, 1.56, d.baseZ - 0.33 - pose.slideZ);
      d.rightMesh.position.set(xSign * 1.36 + pose.popOutX, 1.56, d.baseZ + 0.33 + pose.slideZ);
    }
  }

  public setDoorWarningState(warningSide: DoorSide | null, warningRemainingSec: number, elapsedSec: number): void {
    const leftClosing = this.leftDoorTarget === 0 && this.leftDoorOpen01 > 0.02;
    const rightClosing = this.rightDoorTarget === 0 && this.rightDoorOpen01 > 0.02;
    this.doorWarningLamps.update(warningSide, warningRemainingSec, elapsedSec, leftClosing, rightClosing);
  }

  public setHeadlights(on: boolean): void {
    this.setMarkerLightsMode(on ? 'forward' : 'parked');
  }

  public setMarkerLightsMode(mode: ConsistMarkerLightMode): void {
    const fwd = mode === 'forward';
    const rev = mode === 'reverse';
    this.mats.headLampFront.emissive.setHex(fwd ? 0xfff3d4 : rev ? 0xef4444 : 0x334155);
    this.mats.headLampFront.emissiveIntensity = fwd ? 1.85 : rev ? 1.45 : 0.08;
    this.mats.tailLampFront.emissive.setHex(rev ? 0xfff3d4 : 0xdc2626);
    this.mats.tailLampFront.emissiveIntensity = rev ? 1.5 : fwd ? 0.12 : 0.45;
    this.mats.headLampRear.emissive.setHex(rev ? 0xfff3d4 : 0xdc2626);
    this.mats.headLampRear.emissiveIntensity = rev ? 1.75 : fwd ? 1.2 : 0.35;
  }

  public setLine(lineId: MetroLineId, destinationLed: string): void {
    this.ledDisplay.setLine(lineId, destinationLed);
  }

  public applyArticulatedPose(pose: IArticulatedConsistPose): void {
    applyCarsAndGangwaysPose(this.cars, this.gangways, 1.75, this.bogiePairs, pose);
  }

  public override updateMotion(speedMs: number, dtSec: number): void {
    const rot = (speedMs / 0.42) * dtSec;
    for (let i = 0; i < this.wheelMeshes.length; i += 1) {
      this.wheelMeshes[i].rotation.x += rot;
    }
  }

  private createMaterials(): IAlstomMaterials {
    return {
      body: new THREE.MeshStandardMaterial({ color: 0xe6eaf0, roughness: 0.26, metalness: 0.24 }),
      roof: new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.56, metalness: 0.35 }),
      darkMask: new THREE.MeshStandardMaterial({ color: 0x151c27, roughness: 0.32, metalness: 0.38 }),
      redStripe: new THREE.MeshStandardMaterial({ color: 0xd61f2c, roughness: 0.3, metalness: 0.16 }),
      yellowStripe: new THREE.MeshStandardMaterial({ color: 0xf5c71a, roughness: 0.34, metalness: 0.14 }),
      windowGlass: new THREE.MeshStandardMaterial({ color: 0x090f19, roughness: 0.12, metalness: 0.55, envMapIntensity: 0.35 }),
      chrome: new THREE.MeshStandardMaterial({ color: 0xdbe4ef, roughness: 0.18, metalness: 0.88 }),
      bogie: new THREE.MeshStandardMaterial({ color: 0x1e242d, roughness: 0.72, metalness: 0.42 }),
      wheel: new THREE.MeshStandardMaterial({ color: 0x64748b, roughness: 0.36, metalness: 0.78 }),
      gangway: new THREE.MeshStandardMaterial({ color: 0x181c22, roughness: 0.88, metalness: 0.08 }),
      headLampFront: new THREE.MeshStandardMaterial({ color: 0xfff8e6, emissive: 0xfff3d4, emissiveIntensity: 1.85, roughness: 0.16 }),
      tailLampFront: new THREE.MeshStandardMaterial({ color: 0x991b1b, emissive: 0xdc2626, emissiveIntensity: 0.12, roughness: 0.22 }),
      headLampRear: new THREE.MeshStandardMaterial({ color: 0x991b1b, emissive: 0xdc2626, emissiveIntensity: 1.2, roughness: 0.22 }),
      doorMetal: new THREE.MeshStandardMaterial({ color: 0xd9e0e8, roughness: 0.28, metalness: 0.32 }),
    };
  }

  private buildConsistCars(
    geos: IAlstomCarGeometries, bogieGeo: THREE.BufferGeometry, wheelGeo: THREE.BufferGeometry,
    couplerGeo: THREE.BufferGeometry, ledGeo: THREE.PlaneGeometry, ledMat: THREE.MeshBasicMaterial,
  ): void {
    for (let idx = 0; idx < CAR_COUNT; idx += 1) {
      const car = new THREE.Group();
      car.name = `Alstom98B_Car_${idx + 1}`;
      car.add(
        new THREE.Mesh(geos.bodyShell, this.mats.body),
        new THREE.Mesh(geos.roofArch, this.mats.roof),
        new THREE.Mesh(geos.redStripeBand, this.mats.redStripe),
        new THREE.Mesh(geos.yellowStripeBand, this.mats.yellowStripe),
        new THREE.Mesh(geos.windowBand, this.mats.windowGlass),
        new THREE.Mesh(geos.roofHvacMerged, this.mats.roof),
        new THREE.Mesh(geos.underframeMerged, this.mats.bogie),
      );
      this.attachCarDoors(car, geos);
      this.bogiePairs.push([this.attachBogie(car, BOGIE_Z, bogieGeo, wheelGeo), this.attachBogie(car, -BOGIE_Z, bogieGeo, wheelGeo)]);
      if (idx === 0) this.attachCabNose(car, geos, couplerGeo, ledGeo, ledMat, true);
      if (idx === CAR_COUNT - 1) this.attachCabNose(car, geos, couplerGeo, ledGeo, ledMat, false);
      this.cars.push(car);
      this.group.add(car);
    }
  }

  private attachCabNose(
    car: THREE.Group, geos: IAlstomCarGeometries, couplerGeo: THREE.BufferGeometry,
    ledGeo: THREE.PlaneGeometry, ledMat: THREE.MeshBasicMaterial, isFront: boolean,
  ): void {
    const nose = new THREE.Group();
    nose.position.set(0, 0, isFront ? CAR_LENGTH_M * 0.5 : -CAR_LENGTH_M * 0.5);
    if (!isFront) nose.rotation.y = Math.PI;
    nose.add(
      new THREE.Mesh(geos.noseShell, this.mats.body),
      new THREE.Mesh(geos.darkMaskBand, this.mats.darkMask),
      new THREE.Mesh(geos.noseWindshield, this.mats.windowGlass),
    );
    const lampMat = isFront ? this.mats.headLampFront : this.mats.headLampRear;
    const innerMat = isFront ? this.mats.tailLampFront : this.mats.headLampRear;
    for (const sx of [-1, 1] as const) {
      const outer = new THREE.Mesh(geos.headlightLens, lampMat);
      outer.position.set(sx * 0.84, 0.98, 1.21);
      const outerRing = new THREE.Mesh(geos.headlightRing, this.mats.chrome);
      outerRing.position.set(sx * 0.84, 0.98, 1.23);
      const inner = new THREE.Mesh(geos.headlightLens, innerMat);
      inner.scale.set(0.66, 0.66, 1);
      inner.position.set(sx * 0.56, 0.98, 1.21);
      const innerRing = new THREE.Mesh(geos.headlightRing, this.mats.chrome);
      innerRing.scale.set(0.68, 0.68, 1);
      innerRing.position.set(sx * 0.56, 0.98, 1.23);
      nose.add(outer, outerRing, inner, innerRing);
    }
    const led = new THREE.Mesh(ledGeo, ledMat);
    led.position.set(0, 2.64, 0.84);
    led.rotation.x = -0.27;
    const coupler = new THREE.Mesh(couplerGeo, this.mats.bogie);
    coupler.position.set(0, 0.56, 1.02);
    nose.add(led, coupler);
    car.add(nose);
  }

  private attachCarDoors(car: THREE.Group, geos: IAlstomCarGeometries): void {
    for (const side of ['left', 'right'] as const) {
      const xSign = side === 'left' ? -1 : 1;
      for (let i = 0; i < DOOR_BAY_Z.length; i += 1) {
        const z = DOOR_BAY_Z[i];
        const leftMesh = new THREE.Mesh(geos.doorLeafFrame, this.mats.doorMetal);
        leftMesh.add(new THREE.Mesh(geos.doorLeafGlass, this.mats.windowGlass));
        leftMesh.position.set(xSign * 1.36, 1.56, z - 0.33);
        const rightMesh = new THREE.Mesh(geos.doorLeafFrame, this.mats.doorMetal);
        rightMesh.add(new THREE.Mesh(geos.doorLeafGlass, this.mats.windowGlass));
        rightMesh.position.set(xSign * 1.36, 1.56, z + 0.33);
        car.add(leftMesh, rightMesh);
        this.doors.push({ leftMesh, rightMesh, baseZ: z, side });
      }
    }
  }

  private attachBogie(car: THREE.Group, zPos: number, bogieGeo: THREE.BufferGeometry, wheelGeo: THREE.BufferGeometry): THREE.Group {
    const bogie = new THREE.Group();
    bogie.position.set(0, 0.42, zPos);
    bogie.add(new THREE.Mesh(bogieGeo, this.mats.bogie));
    for (const az of [-0.88, 0.88]) {
      const ws = new THREE.Mesh(wheelGeo, this.mats.wheel);
      ws.position.set(0, 0, az);
      bogie.add(ws);
      this.wheelMeshes.push(ws);
    }
    car.add(bogie);
    return bogie;
  }

  private buildGangways(gangwayGeo: THREE.BufferGeometry): void {
    for (let i = 0; i < CAR_COUNT - 1; i += 1) {
      const gw = new THREE.Group();
      gw.add(new THREE.Mesh(gangwayGeo, this.mats.gangway));
      this.gangways.push(gw);
      this.group.add(gw);
    }
  }
}

export function buildAlstomConsist(maxAnisotropy: number): ITrainConsist {
  return new AlstomTrainConsist(maxAnisotropy);
}
