import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { IArticulatedConsistPose } from '../domain/articulatedConsistMath';
import type { ISimulationSnapshot, ITrainVisualProfile, LanguageId } from '../domain/types';
import { InTrainPassengersRig } from '../scene/interior/inTrainPassengersRig';
import { InteriorLcdRouteDisplay } from '../scene/interior/interiorLcdRoutePainter';
import { applyCarsAndGangwaysPose, setCarDoorInstanceMatrix, syncBoundInstancedMeshes, type IBoundInstancedMesh, type ICarMatrixEntry } from './articulatedModelHelper';
import { applyInspiroLiveryProfile, createInspiroLedTexture, createSiemensInspiroMaterials, type IDisposableAsset } from './siemensInspiroAssets';
import { buildInspiroCarUnit, buildOpenInspiroGangway, type IInspiroCarBuildContext } from './siemensInspiroCarBuilder';
import { DEFAULT_INSPIRO_CONFIG, type IInspiroDoorInstance, type ISiemensInspiroConfig, type ISiemensInspiroMaterials, type InspiroDoorSide } from './siemensInspiroTypes';

export class SiemensInspiro {
  public readonly mesh: THREE.Group;
  private readonly config: ISiemensInspiroConfig;
  private readonly materials: ISiemensInspiroMaterials;
  private readonly disposables: IDisposableAsset[] = [];
  private readonly cars: THREE.Group[] = [];
  private readonly gangways: THREE.Group[] = [];
  private readonly bogiePairs: Array<[THREE.Group, THREE.Group]> = [];
  private readonly doorInstances: IInspiroDoorInstance[] = [];
  private readonly boundMeshes: IBoundInstancedMesh[] = [];
  private readonly interiorMeshes: THREE.InstancedMesh[] = [];
  private readonly passengersRig: InTrainPassengersRig;
  private readonly lcdDisplay: InteriorLcdRouteDisplay;
  private doorFrameMesh!: THREE.InstancedMesh;
  private doorGlassMesh!: THREE.InstancedMesh;
  private lastPose: IArticulatedConsistPose | null = null;
  private doorsOpenLeft = false;
  private doorsOpenRight = false;
  private doorAnimLeft = 0;
  private doorAnimRight = 0;

  public constructor(config?: Partial<ISiemensInspiroConfig>, destinationText = 'M2 BEMOWO') {
    this.config = { ...DEFAULT_INSPIRO_CONFIG, ...config };
    this.mesh = new THREE.Group();
    this.mesh.name = 'SiemensInspiro_Consist';
    const ledTexture = createInspiroLedTexture(destinationText);
    this.lcdDisplay = new InteriorLcdRouteDisplay(4);
    this.disposables.push(ledTexture, this.lcdDisplay);
    this.materials = createSiemensInspiroMaterials(ledTexture, this.disposables, this.lcdDisplay.texture);
    this.buildTrainConsist();
    this.passengersRig = new InTrainPassengersRig(this.mesh, {
      floorY: 0.92,
      seatHalfX: 0.84,
      poleCentersZ: [-6.6, -2.2, 2.2, 6.6],
      carCount: this.config.carCount,
    });
    this.disposables.push(this.passengersRig);
  }

  public setDoorsOpen(isOpen: boolean, side: InspiroDoorSide = 'both'): void {
    if (side === 'left' || side === 'both') this.doorsOpenLeft = isOpen;
    if (side === 'right' || side === 'both') this.doorsOpenRight = isOpen;
  }

  public setFrontLights(isFrontHead: boolean, isRearHead = false): void {
    this.materials.frontHeadlight.emissiveIntensity = isFrontHead ? 3.5 : 0;
    this.materials.frontTaillight.emissiveIntensity = isFrontHead ? 0 : 2.3;
    this.materials.rearHeadlight.emissiveIntensity = isRearHead ? 3.5 : 0;
    this.materials.rearTaillight.emissiveIntensity = isRearHead ? 0 : 2.3;
  }

  public setLiveryProfile(profile: ITrainVisualProfile): void {
    applyInspiroLiveryProfile(this.materials, profile);
  }

  public setDetailLevel(highDetail: boolean): void {
    for (let i = 0; i < this.interiorMeshes.length; i += 1) this.interiorMeshes[i].visible = highDetail;
    this.passengersRig.setDetailLevel(highDetail);
  }

  public setPassengerLoad(occupancyRatio: number, swayPitchRad: number, swayRollRad: number, matchFanRatio: number): void {
    this.passengersRig.update(this.cars, occupancyRatio, swayPitchRad, swayRollRad, matchFanRatio);
  }

  public setRouteDisplay(snapshot: ISimulationSnapshot, lang: LanguageId): void {
    this.lcdDisplay.update(snapshot, lang);
  }

  public applyArticulatedPose(pose: IArticulatedConsistPose): void {
    this.lastPose = pose;
    applyCarsAndGangwaysPose(this.cars, this.gangways, 2.1, this.bogiePairs, pose);
    syncBoundInstancedMeshes(this.boundMeshes, this.cars, pose, this.config.carLength * 0.33);
    this.updateDoorInstanceMatrices();
  }

  public update(deltaTime: number): void {
    const speed = 1.9;
    const prevL = this.doorAnimLeft;
    const prevR = this.doorAnimRight;
    this.doorAnimLeft = THREE.MathUtils.clamp(this.doorAnimLeft + (this.doorsOpenLeft ? 1 : -1) * deltaTime * speed, 0, 1);
    this.doorAnimRight = THREE.MathUtils.clamp(this.doorAnimRight + (this.doorsOpenRight ? 1 : -1) * deltaTime * speed, 0, 1);
    if (Math.abs(prevL - this.doorAnimLeft) > 0.0001 || Math.abs(prevR - this.doorAnimRight) > 0.0001) {
      this.updateDoorInstanceMatrices();
    }
  }

  public dispose(): void {
    this.disposables.forEach((d) => d.dispose());
  }

  private buildTrainConsist(): void {
    const wheelEntries: ICarMatrixEntry[] = [];
    const seatEntries: ICarMatrixEntry[] = [];
    const treeStemEntries: ICarMatrixEntry[] = [];
    const treeBranchEntries: ICarMatrixEntry[] = [];
    const ctx: IInspiroCarBuildContext = {
      cfg: this.config, mats: this.materials, disposables: this.disposables,
      doorInstances: this.doorInstances, wheelEntries, seatEntries, treeStemEntries, treeBranchEntries,
    };
    const pitch = this.config.carLength + this.config.gangwayGap;
    const startZ = ((this.config.carCount - 1) * pitch) / 2;
    for (let i = 0; i < this.config.carCount; i += 1) this.appendCarAndGangway(ctx, i, startZ - i * pitch, pitch);
    this.buildInstancedDoors();
    this.buildInstancedWheelsAndInterior(wheelEntries, seatEntries, treeStemEntries, treeBranchEntries);
  }

  private appendCarAndGangway(ctx: IInspiroCarBuildContext, i: number, zPos: number, pitch: number): void {
    const built = buildInspiroCarUnit(ctx, i, zPos);
    built.carGroup.updateMatrix();
    this.mesh.add(built.carGroup);
    this.cars.push(built.carGroup);
    this.bogiePairs.push(built.bogies);
    if (i < this.config.carCount - 1) {
      const gw = buildOpenInspiroGangway(this.config, this.materials, this.disposables);
      gw.position.z = zPos - pitch / 2;
      this.mesh.add(gw);
      this.gangways.push(gw);
    }
  }

  private buildInstancedDoors(): void {
    const leafW = this.config.doorWidth / 2 - 0.02;
    const leafH = this.config.doorHeight;
    const frameGeo = new THREE.BoxGeometry(0.075, leafH, leafW);
    const glassGeo = new THREE.BoxGeometry(0.088, leafH * 0.56, leafW * 0.68);
    glassGeo.translate(0, leafH * 0.1, 0);
    this.disposables.push(frameGeo, glassGeo);
    const count = this.doorInstances.length;
    this.doorFrameMesh = new THREE.InstancedMesh(frameGeo, this.materials.bodyRedWedge, count);
    this.doorGlassMesh = new THREE.InstancedMesh(glassGeo, this.materials.windowGlass, count);
    this.doorFrameMesh.castShadow = true;
    this.doorFrameMesh.frustumCulled = false;
    this.doorGlassMesh.frustumCulled = false;
    this.mesh.add(this.doorFrameMesh, this.doorGlassMesh);
    this.updateDoorInstanceMatrices();
  }

  private updateDoorInstanceMatrices(): void {
    const maxSlide = (this.config.doorWidth / 2) * 0.88;
    for (const d of this.doorInstances) {
      const t = d.sideSign < 0 ? this.doorAnimLeft : this.doorAnimRight;
      const popOut = THREE.MathUtils.smoothstep(t, 0, 0.22) * 0.095;
      const slide = THREE.MathUtils.smoothstep(t, 0.16, 1.0) * maxSlide;
      setCarDoorInstanceMatrix(
        this.doorFrameMesh, this.doorGlassMesh, d.instanceIndex, this.cars[d.carIndex],
        d.basePosition.x + d.sideSign * popOut, d.basePosition.y, d.basePosition.z + d.leafDirection * slide,
      );
    }
    this.doorFrameMesh.instanceMatrix.needsUpdate = true;
    this.doorGlassMesh.instanceMatrix.needsUpdate = true;
  }

  private buildInstancedWheelsAndInterior(
    wheelEntries: ICarMatrixEntry[], seatEntries: ICarMatrixEntry[],
    treeStemEntries: ICarMatrixEntry[], treeBranchEntries: ICarMatrixEntry[],
  ): void {
    const wheelL = new THREE.CylinderGeometry(0.43, 0.43, 0.14, 18);
    wheelL.rotateZ(Math.PI / 2); wheelL.translate(-0.74, 0, 0);
    const wheelR = new THREE.CylinderGeometry(0.43, 0.43, 0.14, 18);
    wheelR.rotateZ(Math.PI / 2); wheelR.translate(0.74, 0, 0);
    const axle = new THREE.CylinderGeometry(0.08, 0.08, 1.6, 10);
    axle.rotateZ(Math.PI / 2);
    const wheelSetGeo = mergeGeometries([wheelL, wheelR, axle]) ?? wheelL;
    const seatGeo = new THREE.BoxGeometry(0.46, 0.48, 2.35);
    const stemGeo = new THREE.CylinderGeometry(0.025, 0.025, 1.65, 10);
    const branchGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.92, 8);
    this.disposables.push(wheelSetGeo, seatGeo, stemGeo, branchGeo);
    this.addStaticInstances(wheelSetGeo, this.materials.bogieDark, wheelEntries, false);
    this.addStaticInstances(seatGeo, this.materials.seatRed, seatEntries, true);
    this.addStaticInstances(stemGeo, this.materials.handrailYellow, treeStemEntries, true);
    this.addStaticInstances(branchGeo, this.materials.handrailYellow, treeBranchEntries, true);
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
