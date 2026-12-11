import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { IArticulatedConsistPose } from '../domain/articulatedConsistMath';
import { computeTwoStagePlugDoorPose } from '../domain/metroAnimationsMath';
import type { DoorSide, ITrainVisualProfile } from '../domain/types';
import { InTrainPassengersRig } from '../scene/interior/inTrainPassengersRig';
import { createFlangedWheelsetGeometry } from '../scene/shared/sculptedGeometryUtils';
import { attachTrainDoorWarningLamps, type ITrainDoorWarningLampsRig } from '../scene/shared/trainDoorWarningLamps';
import {
  applyCarsAndGangwaysPose, setCarDoorInstanceMatrix, syncBoundInstancedMeshes,
  type IBoundInstancedMesh, type ICarMatrixEntry,
} from './articulatedModelHelper';
import type { IDisposableAsset } from './siemensInspiroAssets';
import { applySeria81LiveryProfile, createCorrugatedBumpTexture, createSeria81HeadsignTexture, createSeria81Materials } from './seria81Assets';
import { buildSeria81CarUnit, buildSeria81CouplerLink, type ISeria81CarBuildContext } from './seria81CarBuilder';
import {
  DEFAULT_SERIA81_CONFIG, type ISeria81Config, type ISeria81DoorInstance,
  type ISeria81Materials, type Seria81DoorSide,
} from './seria81Types';

export class Seria81Trainset {
  public readonly mesh: THREE.Group;
  private readonly config: ISeria81Config;
  private readonly materials: ISeria81Materials;
  private readonly disposables: IDisposableAsset[] = [];
  private readonly cars: THREE.Group[] = [];
  private readonly couplers: THREE.Group[] = [];
  private readonly bogiePairs: Array<[THREE.Group, THREE.Group]> = [];
  private readonly doorInstances: ISeria81DoorInstance[] = [];
  private readonly boundMeshes: IBoundInstancedMesh[] = [];
  private readonly interiorMeshes: THREE.InstancedMesh[] = [];
  private readonly passengersRig: InTrainPassengersRig;
  private doorFrameMesh!: THREE.InstancedMesh;
  private doorGlassMesh!: THREE.InstancedMesh;
  private doorWarningLamps!: ITrainDoorWarningLampsRig;
  private lastPose: IArticulatedConsistPose | null = null;
  private doorsOpenLeft = false;
  private doorsOpenRight = false;
  private doorAnimLeft = 0;
  private doorAnimRight = 0;

  public constructor(config?: Partial<ISeria81Config>, headsignText = 'M1 MŁOCINY') {
    this.config = { ...DEFAULT_SERIA81_CONFIG, ...config };
    this.mesh = new THREE.Group();
    this.mesh.name = 'Seria81_Consist';
    const bumpTex = createCorrugatedBumpTexture();
    const headsignTex = createSeria81HeadsignTexture(headsignText);
    this.disposables.push(bumpTex, headsignTex);
    this.materials = createSeria81Materials(bumpTex, headsignTex, this.disposables);
    this.buildTrainConsist();
    this.passengersRig = new InTrainPassengersRig(this.mesh, {
      floorY: 1.08,
      seatHalfX: 0.82,
      poleCentersZ: [-4.2, 0, 4.2],
      carCount: this.config.carCount,
    });
    this.disposables.push(this.passengersRig);
  }

  public setDoorsOpen(isOpen: boolean, side: Seria81DoorSide = 'both'): void {
    if (side === 'left' || side === 'both') this.doorsOpenLeft = isOpen;
    if (side === 'right' || side === 'both') this.doorsOpenRight = isOpen;
  }

  public setDoorWarningState(warningSide: DoorSide | null, warningRemainingSec: number, elapsedSec: number): void {
    const leftClosing = !this.doorsOpenLeft && this.doorAnimLeft > 0.02;
    const rightClosing = !this.doorsOpenRight && this.doorAnimRight > 0.02;
    this.doorWarningLamps.update(warningSide, warningRemainingSec, elapsedSec, leftClosing, rightClosing);
  }

  public setFrontLights(isFrontHead: boolean, isRearHead = false): void {
    this.materials.frontHalogen.emissiveIntensity = isFrontHead ? 1.4 : 0;
    this.materials.frontRedMarker.emissiveIntensity = isFrontHead ? 0 : 1.0;
    this.materials.rearHalogen.emissiveIntensity = isRearHead ? 1.4 : 0;
    this.materials.rearRedMarker.emissiveIntensity = isRearHead ? 0 : 1.0;
  }

  public setLiveryProfile(profile: ITrainVisualProfile): void {
    applySeria81LiveryProfile(this.materials, profile);
  }

  public setDetailLevel(highDetail: boolean): void {
    for (let i = 0; i < this.interiorMeshes.length; i += 1) this.interiorMeshes[i].visible = highDetail;
    this.passengersRig.setDetailLevel(highDetail);
  }

  public setPassengerLoad(occupancyRatio: number, swayPitchRad: number, swayRollRad: number, matchFanRatio: number): void {
    this.passengersRig.update(this.cars, occupancyRatio, swayPitchRad, swayRollRad, matchFanRatio);
  }

  public applyArticulatedPose(pose: IArticulatedConsistPose): void {
    this.lastPose = pose;
    applyCarsAndGangwaysPose(this.cars, this.couplers, 0.62, this.bogiePairs, pose);
    syncBoundInstancedMeshes(this.boundMeshes, this.cars, pose, this.config.carLength * 0.33);
    this.updatePocketDoorMatrices();
  }

  public update(deltaTime: number): void {
    const speed = 2.35;
    const prevL = this.doorAnimLeft;
    const prevR = this.doorAnimRight;
    this.doorAnimLeft = THREE.MathUtils.clamp(this.doorAnimLeft + (this.doorsOpenLeft ? 1 : -1) * deltaTime * speed, 0, 1);
    this.doorAnimRight = THREE.MathUtils.clamp(this.doorAnimRight + (this.doorsOpenRight ? 1 : -1) * deltaTime * speed, 0, 1);
    if (Math.abs(prevL - this.doorAnimLeft) > 0.0001 || Math.abs(prevR - this.doorAnimRight) > 0.0001) {
      this.updatePocketDoorMatrices();
    }
  }

  public dispose(): void {
    this.disposables.forEach((d) => d.dispose());
  }

  private buildTrainConsist(): void {
    const wheelEntries: ICarMatrixEntry[] = [];
    const sofaCushionEntries: ICarMatrixEntry[] = [];
    const sofaBackEntries: ICarMatrixEntry[] = [];
    const chromePoleEntries: ICarMatrixEntry[] = [];
    const ctx: ISeria81CarBuildContext = {
      cfg: this.config, mats: this.materials, disposables: this.disposables,
      doorInstances: this.doorInstances, wheelEntries, sofaCushionEntries, sofaBackEntries, chromePoleEntries,
    };
    const pitch = this.config.carLength + this.config.carGap;
    const startZ = ((this.config.carCount - 1) * pitch) / 2;
    for (let i = 0; i < this.config.carCount; i += 1) {
      const zPos = startZ - i * pitch;
      const built = buildSeria81CarUnit(ctx, i, zPos);
      built.carGroup.updateMatrix();
      this.mesh.add(built.carGroup);
      this.cars.push(built.carGroup);
      this.bogiePairs.push(built.bogies);
      if (i < this.config.carCount - 1) {
        const coupler = buildSeria81CouplerLink(this.config, this.materials, this.disposables);
        coupler.position.z = zPos - pitch / 2;
        this.mesh.add(coupler);
        this.couplers.push(coupler);
      }
    }
    this.buildInstancedPocketDoors();
    this.buildInstancedWheelsAndInterior(wheelEntries, sofaCushionEntries, sofaBackEntries, chromePoleEntries);
  }

  private buildInstancedPocketDoors(): void {
    const leafW = this.config.doorWidth / 2 - 0.015;
    const leafH = this.config.doorHeight;
    const frameGeo = new THREE.BoxGeometry(0.055, leafH, leafW);
    const glassGeo = new THREE.BoxGeometry(0.068, leafH * 0.48, leafW * 0.64);
    glassGeo.translate(0, leafH * 0.14, 0);
    this.disposables.push(frameGeo, glassGeo);
    const count = this.doorInstances.length;
    this.doorFrameMesh = new THREE.InstancedMesh(frameGeo, this.materials.bodyNavy, count);
    this.doorGlassMesh = new THREE.InstancedMesh(glassGeo, this.materials.windowGlass, count);
    this.doorFrameMesh.frustumCulled = false;
    this.doorGlassMesh.frustumCulled = false;
    this.mesh.add(this.doorFrameMesh, this.doorGlassMesh);
    const doorBaseY = this.doorInstances[0]?.basePosition.y ?? 1.96;
    this.doorWarningLamps = attachTrainDoorWarningLamps({
      cars: this.cars,
      doorBayZs: [-6.4, -2.15, 2.15, 6.4],
      sideOffsetX: this.config.carWidth * 0.5 + 0.02,
      lampHeightY: doorBaseY + this.config.doorHeight * 0.5 + 0.075,
    });
    this.disposables.push(this.doorWarningLamps);
    this.updatePocketDoorMatrices();
  }

  private updatePocketDoorMatrices(): void {
    const maxSlide = (this.config.doorWidth / 2) * 0.94;
    for (const d of this.doorInstances) {
      const t = d.sideSign < 0 ? this.doorAnimLeft : this.doorAnimRight;
      const pose = computeTwoStagePlugDoorPose(t, d.sideSign, 0.014, maxSlide);
      setCarDoorInstanceMatrix(
        this.doorFrameMesh, this.doorGlassMesh, d.instanceIndex, this.cars[d.carIndex],
        d.basePosition.x + pose.popOutX, d.basePosition.y, d.basePosition.z + d.leafDirection * pose.slideZ,
      );
    }
    this.doorFrameMesh.instanceMatrix.needsUpdate = true;
    this.doorGlassMesh.instanceMatrix.needsUpdate = true;
  }

  private buildInstancedWheelsAndInterior(
    wheelEntries: ICarMatrixEntry[], sofaCushionEntries: ICarMatrixEntry[],
    sofaBackEntries: ICarMatrixEntry[], chromePoleEntries: ICarMatrixEntry[],
  ): void {
    const wheelSetGeo = createFlangedWheelsetGeometry(0.43);
    const cushionGeo = new RoundedBoxGeometry(0.5, 0.44, 2.55, 3, 0.085);
    const backGeo = new RoundedBoxGeometry(0.16, 0.48, 2.55, 3, 0.055);
    const poleGeo = new THREE.CylinderGeometry(0.02, 0.02, 2.35, 14);
    this.disposables.push(wheelSetGeo, cushionGeo, backGeo, poleGeo);
    this.addStaticInstances(wheelSetGeo, this.materials.bogieDark, wheelEntries, false);
    this.addStaticInstances(cushionGeo, this.materials.sofaBlueBrown, sofaCushionEntries, true);
    this.addStaticInstances(backGeo, this.materials.sofaBackrest, sofaBackEntries, true);
    this.addStaticInstances(poleGeo, this.materials.chromeMetal, chromePoleEntries, true);
    syncBoundInstancedMeshes(this.boundMeshes, this.cars, this.lastPose, this.config.carLength * 0.33);
  }

  private addStaticInstances(
    geo: THREE.BufferGeometry, mat: THREE.Material, entries: readonly ICarMatrixEntry[], isInterior: boolean,
  ): void {
    const inst = new THREE.InstancedMesh(geo, mat, entries.length);
    inst.frustumCulled = false;
    this.mesh.add(inst);
    this.boundMeshes.push({ mesh: inst, entries });
    if (isInterior) this.interiorMeshes.push(inst);
  }
}
