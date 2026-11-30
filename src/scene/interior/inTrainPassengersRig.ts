import * as THREE from 'three';
import { createSeatedSilhouetteGeometry, createStandingSilhouetteGeometry } from './passengerSilhouetteGeo';

export interface IInTrainRiderConfig {
  readonly floorY: number;
  readonly seatHalfX: number;
  readonly poleCentersZ: readonly number[];
  readonly carCount: number;
}

export interface IInTrainPassengersRig {
  update(
    cars: readonly THREE.Group[],
    occupancyRatio: number,
    swayPitchRad: number,
    swayRollRad: number,
    matchFanRatio: number,
  ): void;
  setDetailLevel(highDetail: boolean): void;
  dispose(): void;
}

interface IRiderSlot {
  readonly carIndex: number;
  readonly localMatrix: THREE.Matrix4;
  readonly baseX: number;
  readonly baseY: number;
  readonly baseZ: number;
  readonly yaw: number;
  readonly seed: number;
}

const REGULAR_JACKETS = [0x2b4c7e, 0x475569, 0x9a3412, 0x374151, 0x1d4ed8, 0x6d28d9, 0x0f766e, 0x831843];
const FAN_JACKETS = [0xf8fafc, 0xdc2626, 0xf8fafc, 0xb91c1c, 0xef4444, 0xf1f5f9];
const SEAT_Z_OFFSETS = [-5.4, -4.3, -0.7, 0.7, 4.3, 5.4, -4.9, 4.9] as const;

function buildRiderSlots(cfg: IInTrainRiderConfig): { seated: IRiderSlot[]; standing: IRiderSlot[] } {
  const seated: IRiderSlot[] = [];
  const standing: IRiderSlot[] = [];
  const dummy = new THREE.Object3D();
  for (let c = 0; c < cfg.carCount; c += 1) {
    SEAT_Z_OFFSETS.forEach((sz, idx) => {
      for (const side of [-1, 1] as const) {
        const yaw = side < 0 ? Math.PI / 2 : -Math.PI / 2;
        dummy.position.set(side * cfg.seatHalfX, cfg.floorY, sz);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(1, 0.94 + ((c + idx) % 4) * 0.03, 1);
        dummy.updateMatrix();
        seated.push({ carIndex: c, localMatrix: dummy.matrix.clone(), baseX: side * cfg.seatHalfX, baseY: cfg.floorY, baseZ: sz, yaw, seed: c * 19 + idx * 7 + (side > 0 ? 1 : 0) });
      }
    });
    cfg.poleCentersZ.forEach((pz, pIdx) => {
      for (let k = 0; k < 4; k += 1) {
        const seed = c * 31 + pIdx * 11 + k * 5;
        const ox = ((k % 2 === 0 ? -1 : 1) * (0.24 + (seed % 3) * 0.08));
        const oz = pz + (k < 2 ? -0.45 : 0.45) + ((seed % 5) - 2) * 0.06;
        const yaw = (seed % 7) * 0.9;
        dummy.position.set(ox, cfg.floorY, oz);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(1, 0.95 + (seed % 5) * 0.025, 1);
        dummy.updateMatrix();
        standing.push({ carIndex: c, localMatrix: dummy.matrix.clone(), baseX: ox, baseY: cfg.floorY, baseZ: oz, yaw, seed });
      }
    });
  }
  return { seated, standing };
}

export class InTrainPassengersRig implements IInTrainPassengersRig {
  private readonly seatedGeo: THREE.BufferGeometry;
  private readonly standingGeo: THREE.BufferGeometry;
  private readonly mat: THREE.MeshStandardMaterial;
  private readonly seatedMesh: THREE.InstancedMesh;
  private readonly standingMesh: THREE.InstancedMesh;
  private readonly seatedSlots: readonly IRiderSlot[];
  private readonly standingSlots: readonly IRiderSlot[];
  private readonly tmpMat = new THREE.Matrix4();
  private readonly tmpLocal = new THREE.Matrix4();
  private readonly tmpQuat = new THREE.Quaternion();
  private readonly tmpEuler = new THREE.Euler(0, 0, 0, 'YXZ');
  private readonly tmpPos = new THREE.Vector3();
  private readonly tmpScale = new THREE.Vector3(1, 1, 1);
  private readonly tmpColor = new THREE.Color();
  private highDetail = true;
  private lastFanMode = false;

  public constructor(parentGroup: THREE.Group, cfg: IInTrainRiderConfig) {
    this.seatedGeo = createSeatedSilhouetteGeometry();
    this.standingGeo = createStandingSilhouetteGeometry();
    this.mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.05 });
    const slots = buildRiderSlots(cfg);
    this.seatedSlots = slots.seated;
    this.standingSlots = slots.standing;
    this.seatedMesh = new THREE.InstancedMesh(this.seatedGeo, this.mat, Math.max(1, this.seatedSlots.length));
    this.standingMesh = new THREE.InstancedMesh(this.standingGeo, this.mat, Math.max(1, this.standingSlots.length));
    this.seatedMesh.frustumCulled = false;
    this.standingMesh.frustumCulled = false;
    this.seatedMesh.count = 0;
    this.standingMesh.count = 0;
    this.applyPalette(false);
    parentGroup.add(this.seatedMesh, this.standingMesh);
  }

  public setDetailLevel(highDetail: boolean): void {
    this.highDetail = highDetail;
    this.seatedMesh.visible = highDetail && this.seatedMesh.count > 0;
    this.standingMesh.visible = highDetail && this.standingMesh.count > 0;
  }

  public update(
    cars: readonly THREE.Group[],
    occupancyRatio: number,
    swayPitchRad: number,
    swayRollRad: number,
    matchFanRatio: number,
  ): void {
    const ratio = Math.max(0, Math.min(1, occupancyRatio));
    const fanMode = matchFanRatio >= 0.4;
    if (fanMode !== this.lastFanMode) {
      this.lastFanMode = fanMode;
      this.applyPalette(fanMode);
    }
    const seatedCount = Math.min(this.seatedSlots.length, Math.round(this.seatedSlots.length * Math.min(1, ratio * 1.35)));
    const standFrac = ratio > 0.18 ? Math.min(1, (ratio - 0.18) / 0.82) : 0;
    const standingCount = Math.min(this.standingSlots.length, Math.round(this.standingSlots.length * standFrac));
    this.seatedMesh.count = seatedCount;
    this.standingMesh.count = standingCount;
    this.seatedMesh.visible = this.highDetail && seatedCount > 0;
    this.standingMesh.visible = this.highDetail && standingCount > 0;
    if (!this.highDetail || (seatedCount === 0 && standingCount === 0)) return;
    this.syncSeatedMatrices(cars, seatedCount);
    this.syncStandingMatrices(cars, standingCount, swayPitchRad, swayRollRad);
  }

  public dispose(): void {
    this.seatedGeo.dispose();
    this.standingGeo.dispose();
    this.mat.dispose();
  }

  private applyPalette(fanMode: boolean): void {
    const pal = fanMode ? FAN_JACKETS : REGULAR_JACKETS;
    this.seatedSlots.forEach((slot, i) => {
      const hex = fanMode && slot.seed % 5 === 0 ? REGULAR_JACKETS[slot.seed % REGULAR_JACKETS.length] : pal[slot.seed % pal.length];
      this.seatedMesh.setColorAt(i, this.tmpColor.setHex(hex));
    });
    this.standingSlots.forEach((slot, i) => {
      const hex = fanMode && slot.seed % 6 === 0 ? REGULAR_JACKETS[slot.seed % REGULAR_JACKETS.length] : pal[slot.seed % pal.length];
      this.standingMesh.setColorAt(i, this.tmpColor.setHex(hex));
    });
    if (this.seatedMesh.instanceColor) this.seatedMesh.instanceColor.needsUpdate = true;
    if (this.standingMesh.instanceColor) this.standingMesh.instanceColor.needsUpdate = true;
  }

  private syncSeatedMatrices(cars: readonly THREE.Group[], count: number): void {
    for (let i = 0; i < count; i += 1) {
      const slot = this.seatedSlots[i];
      const car = cars[slot.carIndex];
      if (!car) continue;
      this.tmpMat.multiplyMatrices(car.matrix, slot.localMatrix);
      this.seatedMesh.setMatrixAt(i, this.tmpMat);
    }
    this.seatedMesh.instanceMatrix.needsUpdate = true;
  }

  private syncStandingMatrices(cars: readonly THREE.Group[], count: number, swayPitchRad: number, swayRollRad: number): void {
    for (let i = 0; i < count; i += 1) {
      const slot = this.standingSlots[i];
      const car = cars[slot.carIndex];
      if (!car) continue;
      this.tmpPos.set(slot.baseX, slot.baseY, slot.baseZ);
      this.tmpEuler.set(swayPitchRad, slot.yaw, swayRollRad);
      this.tmpQuat.setFromEuler(this.tmpEuler);
      this.tmpScale.set(1, 0.95 + (slot.seed % 5) * 0.025, 1);
      this.tmpLocal.compose(this.tmpPos, this.tmpQuat, this.tmpScale);
      this.tmpMat.multiplyMatrices(car.matrix, this.tmpLocal);
      this.standingMesh.setMatrixAt(i, this.tmpMat);
    }
    this.standingMesh.instanceMatrix.needsUpdate = true;
  }
}
