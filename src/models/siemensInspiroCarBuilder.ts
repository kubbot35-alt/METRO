import * as THREE from 'three';
import type { IDisposableAsset } from './siemensInspiroAssets';
import { buildInspiroAerodynamicNose } from './siemensInspiroCabBuilder';
import {
  buildInspiroCarInteriorFloorAndCeiling,
  collectInspiroCarSeatAndTreeMatrices,
} from './siemensInspiroCarInterior';
import type {
  IInspiroDoorInstance,
  ISiemensInspiroConfig,
  ISiemensInspiroMaterials,
} from './siemensInspiroTypes';

const DOOR_CENTERS_Z = [-6.6, -2.2, 2.2, 6.6] as const;

export interface IInspiroCarBuildContext {
  readonly cfg: ISiemensInspiroConfig;
  readonly mats: ISiemensInspiroMaterials;
  readonly disposables: IDisposableAsset[];
  readonly doorInstances: IInspiroDoorInstance[];
  readonly wheelMatrices: THREE.Matrix4[];
  readonly seatMatrices: THREE.Matrix4[];
  readonly treeStemMatrices: THREE.Matrix4[];
  readonly treeBranchMatrices: THREE.Matrix4[];
}

export function buildInspiroCarUnit(ctx: IInspiroCarBuildContext, carIndex: number, carOffsetZ: number): THREE.Group {
  const carGroup = new THREE.Group();
  carGroup.name = `Inspiro_Car_${carIndex + 1}`;
  carGroup.position.z = carOffsetZ;

  buildInspiroCarInteriorFloorAndCeiling(carGroup, ctx.cfg, ctx.mats, ctx.disposables);
  addInspiroRoofAndHvac(carGroup, ctx.cfg, ctx.mats, ctx.disposables);
  addInspiroSideWallsAndWindows(carGroup, ctx, carOffsetZ);

  const bogieOffset = ctx.cfg.carLength * 0.33;
  carGroup.add(buildInspiroBogie(ctx, carOffsetZ + bogieOffset), buildInspiroBogie(ctx, carOffsetZ - bogieOffset));

  if (carIndex < ctx.cfg.carCount - 1) {
    carGroup.add(buildOpenArticulatedGangway(ctx.cfg, ctx.mats, ctx.disposables));
  }
  if (carIndex === 0) {
    carGroup.add(buildInspiroAerodynamicNose(ctx.cfg, ctx.mats, ctx.disposables, true));
  } else if (carIndex === ctx.cfg.carCount - 1) {
    carGroup.add(buildInspiroAerodynamicNose(ctx.cfg, ctx.mats, ctx.disposables, false));
  }

  collectInspiroCarSeatAndTreeMatrices(
    ctx.cfg, carOffsetZ, ctx.seatMatrices, ctx.treeStemMatrices, ctx.treeBranchMatrices,
  );
  return carGroup;
}

function addInspiroRoofAndHvac(
  carGroup: THREE.Group, cfg: ISiemensInspiroConfig, mats: ISiemensInspiroMaterials, disposables: IDisposableAsset[],
): void {
  const roofGeo = new THREE.BoxGeometry(cfg.carWidth - 0.16, 0.24, cfg.carLength - 0.2);
  const roof = new THREE.Mesh(roofGeo, mats.roofSilver);
  roof.position.set(0, cfg.carHeight - 0.12, 0);
  roof.castShadow = true;

  const hvacGeo = new THREE.BoxGeometry(1.52, 0.18, 2.7);
  const hvac1 = new THREE.Mesh(hvacGeo, mats.roofSilver);
  hvac1.position.set(0, cfg.carHeight + 0.05, -4.4);
  const hvac2 = new THREE.Mesh(hvacGeo, mats.roofSilver);
  hvac2.position.set(0, cfg.carHeight + 0.05, 4.4);

  carGroup.add(roof, hvac1, hvac2);
  disposables.push(roofGeo, hvacGeo);
}

function addInspiroSideWallsAndWindows(
  carGroup: THREE.Group, ctx: IInspiroCarBuildContext, carOffsetZ: number,
): void {
  const { cfg, mats, disposables } = ctx;
  const skirtGeo = new THREE.BoxGeometry(0.1, 0.48, cfg.carLength - 0.24);
  const stripeGeo = new THREE.BoxGeometry(0.132, 0.16, cfg.carLength - 0.24);
  const headerGeo = new THREE.BoxGeometry(0.1, 0.42, cfg.carLength - 0.24);
  const pierSpans: ReadonlyArray<readonly [number, number]> = [[-8.25, 1.7], [-4.4, 2.8], [0, 2.8], [4.4, 2.8], [8.25, 1.7]];

  for (const side of [-1, 1] as const) {
    const x = side * (cfg.carWidth / 2 - 0.05);
    const skirt = new THREE.Mesh(skirtGeo, mats.bodyRedWedge);
    skirt.position.set(x, 1.12, 0);
    const yellowStripe = new THREE.Mesh(stripeGeo, mats.bodyYellowStripe);
    yellowStripe.position.set(x + side * 0.008, 1.38, 0);
    const header = new THREE.Mesh(headerGeo, mats.bodyPrimary);
    header.position.set(x, cfg.carHeight - 0.44, 0);
    carGroup.add(skirt, yellowStripe, header);
    addSideWindowBays(carGroup, ctx, side, x, pierSpans);
    registerSideDoors(ctx, side, carOffsetZ);
  }
  disposables.push(skirtGeo, stripeGeo, headerGeo);
}

function addSideWindowBays(
  carGroup: THREE.Group, ctx: IInspiroCarBuildContext, side: -1 | 1, x: number,
  pierSpans: ReadonlyArray<readonly [number, number]>,
): void {
  for (const [zCenter, len] of pierSpans) {
    const lowerGeo = new THREE.BoxGeometry(0.1, 0.68, len);
    const intWallGeo = new THREE.BoxGeometry(0.03, 0.64, len - 0.04);
    const lower = new THREE.Mesh(lowerGeo, ctx.mats.bodyPrimary);
    lower.position.set(x, 1.74, zCenter);
    const intWall = new THREE.Mesh(intWallGeo, ctx.mats.interiorWall);
    intWall.position.set(x - side * 0.072, 1.74, zCenter);

    const glassGeo = new THREE.BoxGeometry(0.04, 1.04, len - 0.14);
    const glass = new THREE.Mesh(glassGeo, ctx.mats.windowGlass);
    glass.position.set(x, 2.52, zCenter);
    carGroup.add(lower, intWall, glass);
    ctx.disposables.push(lowerGeo, intWallGeo, glassGeo);
  }
}

function registerSideDoors(ctx: IInspiroCarBuildContext, side: -1 | 1, carOffsetZ: number): void {
  const leafWidth = ctx.cfg.doorWidth / 2;
  const xDoor = side * (ctx.cfg.carWidth / 2 - 0.045);
  for (const doorZ of DOOR_CENTERS_Z) {
    for (const leafDir of [-1, 1] as const) {
      ctx.doorInstances.push({
        instanceIndex: ctx.doorInstances.length,
        basePosition: new THREE.Vector3(xDoor, 0.92 + ctx.cfg.doorHeight / 2, carOffsetZ + doorZ + leafDir * (leafWidth / 2)),
        sideSign: side,
        leafDirection: leafDir,
      });
    }
  }
}

function buildInspiroBogie(ctx: IInspiroCarBuildContext, worldZ: number): THREE.Group {
  const bogie = new THREE.Group();
  bogie.position.set(0, 0.44, worldZ - Math.round(worldZ / (ctx.cfg.carLength + ctx.cfg.gangwayGap)) * (ctx.cfg.carLength + ctx.cfg.gangwayGap));
  const frameGeo = new THREE.BoxGeometry(2.15, 0.28, 2.55);
  const frame = new THREE.Mesh(frameGeo, ctx.mats.bogieDark);
  bogie.add(frame);
  ctx.disposables.push(frameGeo);

  const springGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.3, 10);
  for (const sx of [-0.88, 0.88]) {
    for (const sz of [-0.62, 0.62]) {
      const sp = new THREE.Mesh(springGeo, ctx.mats.springYellow);
      sp.position.set(sx, 0.14, sz);
      bogie.add(sp);
    }
  }
  ctx.disposables.push(springGeo);

  const dummy = new THREE.Object3D();
  for (const axleZ of [-0.85, 0.85]) {
    dummy.position.set(0, 0.43, worldZ + axleZ);
    dummy.updateMatrix();
    ctx.wheelMatrices.push(dummy.matrix.clone());
  }
  return bogie;
}

function buildOpenArticulatedGangway(
  cfg: ISiemensInspiroConfig, mats: ISiemensInspiroMaterials, disposables: IDisposableAsset[],
): THREE.Group {
  const gangway = new THREE.Group();
  gangway.position.set(0, 2.1, -cfg.carLength / 2 - cfg.gangwayGap / 2);
  const ringGeo = new THREE.BoxGeometry(cfg.carWidth * 0.88, cfg.carHeight - 0.95, 0.14);
  for (const rz of [-0.14, 0, 0.14]) {
    const ring = new THREE.Mesh(ringGeo, mats.rubberBellows);
    ring.position.z = rz;
    gangway.add(ring);
  }
  disposables.push(ringGeo);
  return gangway;
}
