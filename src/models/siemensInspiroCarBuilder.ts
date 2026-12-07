import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import {
  createArchedRoofGeometry,
  createMultiRibGangwayGeometry,
  createSculptedBogieFrameGeometry,
} from '../scene/shared/sculptedGeometryUtils';
import type { ICarMatrixEntry } from './articulatedModelHelper';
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
  readonly wheelEntries: ICarMatrixEntry[];
  readonly seatEntries: ICarMatrixEntry[];
  readonly treeStemEntries: ICarMatrixEntry[];
  readonly treeBranchEntries: ICarMatrixEntry[];
}

export interface IInspiroBuiltCar {
  readonly carGroup: THREE.Group;
  readonly bogies: [THREE.Group, THREE.Group];
}

export function buildInspiroCarUnit(ctx: IInspiroCarBuildContext, carIndex: number, carOffsetZ: number): IInspiroBuiltCar {
  const carGroup = new THREE.Group();
  carGroup.name = `Inspiro_Car_${carIndex + 1}`;
  carGroup.position.z = carOffsetZ;

  buildInspiroCarInteriorFloorAndCeiling(carGroup, ctx.cfg, ctx.mats, ctx.disposables);
  addInspiroRoofAndHvac(carGroup, ctx.cfg, ctx.mats, ctx.disposables);
  addInspiroSideWallsAndWindows(carGroup, ctx, carIndex);

  const bogieOffset = ctx.cfg.carLength * 0.33;
  const frontBogie = buildInspiroBogie(ctx, carIndex, 'front', bogieOffset);
  const rearBogie = buildInspiroBogie(ctx, carIndex, 'rear', -bogieOffset);
  carGroup.add(frontBogie, rearBogie);

  if (carIndex === 0) carGroup.add(buildInspiroAerodynamicNose(ctx.cfg, ctx.mats, ctx.disposables, true));
  else if (carIndex === ctx.cfg.carCount - 1) carGroup.add(buildInspiroAerodynamicNose(ctx.cfg, ctx.mats, ctx.disposables, false));

  collectInspiroCarSeatAndTreeMatrices(ctx.cfg, carIndex, ctx.seatEntries, ctx.treeStemEntries, ctx.treeBranchEntries);
  return { carGroup, bogies: [frontBogie, rearBogie] };
}

function addInspiroRoofAndHvac(
  carGroup: THREE.Group, cfg: ISiemensInspiroConfig, mats: ISiemensInspiroMaterials, disposables: IDisposableAsset[],
): void {
  const roofGeo = createArchedRoofGeometry(cfg.carWidth - 0.12, cfg.carLength - 0.16, 0.22, 0.14);
  const roof = new THREE.Mesh(roofGeo, mats.roofSilver);
  roof.position.set(0, cfg.carHeight - 0.18, 0);

  const hvacGeo = new RoundedBoxGeometry(1.56, 0.2, 2.76, 3, 0.065);
  const hvac1 = new THREE.Mesh(hvacGeo, mats.roofSilver);
  hvac1.position.set(0, cfg.carHeight + 0.04, -4.4);
  const hvac2 = new THREE.Mesh(hvacGeo, mats.roofSilver);
  hvac2.position.set(0, cfg.carHeight + 0.04, 4.4);

  carGroup.add(roof, hvac1, hvac2);
  disposables.push(roofGeo, hvacGeo);
}

function addInspiroSideWallsAndWindows(
  carGroup: THREE.Group, ctx: IInspiroCarBuildContext, carIndex: number,
): void {
  const { cfg, mats, disposables } = ctx;
  const skirtGeo = new RoundedBoxGeometry(0.11, 0.48, cfg.carLength - 0.24, 2, 0.024);
  const stripeGeo = new RoundedBoxGeometry(0.132, 0.16, cfg.carLength - 0.24, 1, 0.015);
  const headerGeo = new RoundedBoxGeometry(0.11, 0.42, cfg.carLength - 0.24, 2, 0.024);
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
    registerSideDoors(ctx, side, carIndex);
  }
  disposables.push(skirtGeo, stripeGeo, headerGeo);
}

function addSideWindowBays(
  carGroup: THREE.Group, ctx: IInspiroCarBuildContext, side: -1 | 1, x: number,
  pierSpans: ReadonlyArray<readonly [number, number]>,
): void {
  for (const [zCenter, len] of pierSpans) {
    const lowerGeo = new RoundedBoxGeometry(0.1, 0.68, len, 1, 0.016);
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

function registerSideDoors(ctx: IInspiroCarBuildContext, side: -1 | 1, carIndex: number): void {
  const leafWidth = ctx.cfg.doorWidth / 2;
  const xDoor = side * (ctx.cfg.carWidth / 2 - 0.045);
  for (const doorZ of DOOR_CENTERS_Z) {
    for (const leafDir of [-1, 1] as const) {
      ctx.doorInstances.push({
        instanceIndex: ctx.doorInstances.length,
        carIndex,
        basePosition: new THREE.Vector3(xDoor, 0.92 + ctx.cfg.doorHeight / 2, doorZ + leafDir * (leafWidth / 2)),
        sideSign: side,
        leafDirection: leafDir,
      });
    }
  }
}

function buildInspiroBogie(
  ctx: IInspiroCarBuildContext, carIndex: number, bogieEnd: 'front' | 'rear', localBogieZ: number,
): THREE.Group {
  const bogie = new THREE.Group();
  bogie.position.set(0, 0.44, localBogieZ);
  const frameGeo = createSculptedBogieFrameGeometry();
  bogie.add(new THREE.Mesh(frameGeo, ctx.mats.bogieDark));
  ctx.disposables.push(frameGeo);
  const springGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.28, 16);
  for (const sx of [-0.88, 0.88]) {
    for (const sz of [-0.62, 0.62]) {
      const sp = new THREE.Mesh(springGeo, ctx.mats.springYellow);
      sp.position.set(sx, 0.16, sz);
      bogie.add(sp);
    }
  }
  ctx.disposables.push(springGeo);
  const dummy = new THREE.Object3D();
  for (const axleZ of [-0.85, 0.85]) {
    dummy.position.set(0, 0.43, localBogieZ + axleZ);
    dummy.updateMatrix();
    ctx.wheelEntries.push({ carIndex, localMatrix: dummy.matrix.clone(), bogieEnd });
  }
  return bogie;
}

export function buildOpenInspiroGangway(
  cfg: ISiemensInspiroConfig, mats: ISiemensInspiroMaterials, disposables: IDisposableAsset[],
): THREE.Group {
  const gangway = new THREE.Group();
  gangway.position.set(0, 2.1, 0);
  const bellowsGeo = createMultiRibGangwayGeometry(cfg.carWidth * 0.88, cfg.carHeight - 0.96, cfg.gangwayGap + 0.12);
  gangway.add(new THREE.Mesh(bellowsGeo, mats.rubberBellows));
  disposables.push(bellowsGeo);
  return gangway;
}
