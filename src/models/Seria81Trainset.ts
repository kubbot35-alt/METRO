import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { ITrainVisualProfile } from '../domain/types';
import type { IDisposableAsset } from './siemensInspiroAssets';
import {
  applySeria81LiveryProfile,
  createCorrugatedBumpTexture,
  createSeria81HeadsignTexture,
  createSeria81Materials,
} from './seria81Assets';
import { buildSeria81CarUnit, type ISeria81CarBuildContext } from './seria81CarBuilder';
import {
  DEFAULT_SERIA81_CONFIG,
  type ISeria81Config,
  type ISeria81DoorInstance,
  type ISeria81Materials,
  type Seria81DoorSide,
} from './seria81Types';

export class Seria81Trainset {
  public readonly mesh: THREE.Group;
  private readonly config: ISeria81Config;
  private readonly materials: ISeria81Materials;
  private readonly disposables: IDisposableAsset[] = [];
  private readonly doorInstances: ISeria81DoorInstance[] = [];
  private readonly interiorMeshes: THREE.InstancedMesh[] = [];
  private readonly dummy = new THREE.Object3D();
  private doorFrameMesh!: THREE.InstancedMesh;
  private doorGlassMesh!: THREE.InstancedMesh;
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
  }

  public setDoorsOpen(isOpen: boolean, side: Seria81DoorSide = 'both'): void {
    if (side === 'left' || side === 'both') this.doorsOpenLeft = isOpen;
    if (side === 'right' || side === 'both') this.doorsOpenRight = isOpen;
  }

  public setFrontLights(isFrontHead: boolean, isRearHead = false): void {
    this.materials.frontHalogen.emissiveIntensity = isFrontHead ? 3.4 : 0;
    this.materials.frontRedMarker.emissiveIntensity = isFrontHead ? 0 : 2.2;
    this.materials.rearHalogen.emissiveIntensity = isRearHead ? 3.4 : 0;
    this.materials.rearRedMarker.emissiveIntensity = isRearHead ? 0 : 2.2;
  }

  public setLiveryProfile(profile: ITrainVisualProfile): void {
    applySeria81LiveryProfile(this.materials, profile);
  }

  public setDetailLevel(highDetail: boolean): void {
    for (let i = 0; i < this.interiorMeshes.length; i += 1) {
      this.interiorMeshes[i].visible = highDetail;
    }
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
    const wheelMatrices: THREE.Matrix4[] = [];
    const sofaCushionMatrices: THREE.Matrix4[] = [];
    const sofaBackMatrices: THREE.Matrix4[] = [];
    const chromePoleMatrices: THREE.Matrix4[] = [];
    const ctx: ISeria81CarBuildContext = {
      cfg: this.config, mats: this.materials, disposables: this.disposables,
      doorInstances: this.doorInstances, wheelMatrices, sofaCushionMatrices, sofaBackMatrices, chromePoleMatrices,
    };
    const pitch = this.config.carLength + this.config.carGap;
    const startZ = ((this.config.carCount - 1) * pitch) / 2;
    for (let i = 0; i < this.config.carCount; i += 1) {
      this.mesh.add(buildSeria81CarUnit(ctx, i, startZ - i * pitch));
    }
    this.buildInstancedPocketDoors();
    this.buildInstancedWheelsAndInterior(wheelMatrices, sofaCushionMatrices, sofaBackMatrices, chromePoleMatrices);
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
    this.doorFrameMesh.castShadow = true;
    this.doorFrameMesh.frustumCulled = false;
    this.doorGlassMesh.frustumCulled = false;
    this.mesh.add(this.doorFrameMesh, this.doorGlassMesh);
    this.updatePocketDoorMatrices();
  }

  private updatePocketDoorMatrices(): void {
    const maxSlide = (this.config.doorWidth / 2) * 0.94;
    for (const d of this.doorInstances) {
      const t = d.sideSign < 0 ? this.doorAnimLeft : this.doorAnimRight;
      const slide = THREE.MathUtils.smoothstep(t, 0.0, 1.0) * maxSlide;
      this.dummy.position.set(
        d.basePosition.x,
        d.basePosition.y,
        d.basePosition.z + d.leafDirection * slide,
      );
      this.dummy.rotation.set(0, 0, 0);
      this.dummy.scale.set(1, 1, 1);
      this.dummy.updateMatrix();
      this.doorFrameMesh.setMatrixAt(d.instanceIndex, this.dummy.matrix);
      this.doorGlassMesh.setMatrixAt(d.instanceIndex, this.dummy.matrix);
    }
    this.doorFrameMesh.instanceMatrix.needsUpdate = true;
    this.doorGlassMesh.instanceMatrix.needsUpdate = true;
  }

  private buildInstancedWheelsAndInterior(
    wheelMatrices: THREE.Matrix4[],
    sofaCushionMatrices: THREE.Matrix4[],
    sofaBackMatrices: THREE.Matrix4[],
    chromePoleMatrices: THREE.Matrix4[],
  ): void {
    const wheelL = new THREE.CylinderGeometry(0.43, 0.43, 0.14, 18);
    wheelL.rotateZ(Math.PI / 2); wheelL.translate(-0.74, 0, 0);
    const wheelR = new THREE.CylinderGeometry(0.43, 0.43, 0.14, 18);
    wheelR.rotateZ(Math.PI / 2); wheelR.translate(0.74, 0, 0);
    const axle = new THREE.CylinderGeometry(0.08, 0.08, 1.6, 10);
    axle.rotateZ(Math.PI / 2);
    const wheelSetGeo = mergeGeometries([wheelL, wheelR, axle]) ?? wheelL;
    const cushionGeo = new THREE.BoxGeometry(0.5, 0.44, 2.55);
    const backGeo = new THREE.BoxGeometry(0.14, 0.48, 2.55);
    const poleGeo = new THREE.CylinderGeometry(0.02, 0.02, 2.35, 10);
    this.disposables.push(wheelSetGeo, cushionGeo, backGeo, poleGeo);

    this.addStaticInstances(wheelSetGeo, this.materials.bogieDark, wheelMatrices, false);
    this.addStaticInstances(cushionGeo, this.materials.sofaBlueBrown, sofaCushionMatrices, true);
    this.addStaticInstances(backGeo, this.materials.sofaBackrest, sofaBackMatrices, true);
    this.addStaticInstances(poleGeo, this.materials.chromeMetal, chromePoleMatrices, true);
  }

  private addStaticInstances(
    geo: THREE.BufferGeometry,
    mat: THREE.Material,
    matrices: THREE.Matrix4[],
    isInterior: boolean,
  ): void {
    const inst = new THREE.InstancedMesh(geo, mat, matrices.length);
    matrices.forEach((m, idx) => inst.setMatrixAt(idx, m));
    inst.instanceMatrix.needsUpdate = true;
    inst.frustumCulled = false;
    this.mesh.add(inst);
    if (isInterior) {
      this.interiorMeshes.push(inst);
    }
  }
}
