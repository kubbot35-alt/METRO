import * as THREE from 'three';
import type { ICarMatrixEntry } from './articulatedModelHelper';
import type { IDisposableAsset } from './siemensInspiroAssets';
import { buildSeria81FrontFace } from './seria81CabBuilder';
import {
  buildSeria81CarInteriorShell,
  collectSeria81SofasAndChromePoles,
} from './seria81CarInterior';
import type { ISeria81Config, ISeria81DoorInstance, ISeria81Materials } from './seria81Types';

const DOOR_CENTERS_Z = [-6.6, -2.2, 2.2, 6.6] as const;

export interface ISeria81CarBuildContext {
  readonly cfg: ISeria81Config;
  readonly mats: ISeria81Materials;
  readonly disposables: IDisposableAsset[];
  readonly doorInstances: ISeria81DoorInstance[];
  readonly wheelEntries: ICarMatrixEntry[];
  readonly sofaCushionEntries: ICarMatrixEntry[];
  readonly sofaBackEntries: ICarMatrixEntry[];
  readonly chromePoleEntries: ICarMatrixEntry[];
}

export interface ISeria81BuiltCar {
  readonly carGroup: THREE.Group;
  readonly bogies: [THREE.Group, THREE.Group];
}

export function buildSeria81CarUnit(ctx: ISeria81CarBuildContext, carIndex: number, carOffsetZ: number): ISeria81BuiltCar {
  const carGroup = new THREE.Group();
  carGroup.name = `Seria81_Car_${carIndex + 1}`;
  carGroup.position.z = carOffsetZ;

  buildSeria81CarInteriorShell(carGroup, ctx.cfg, ctx.mats, ctx.disposables);
  addSeria81RoofWithAirScoops(carGroup, ctx.cfg, ctx.mats, ctx.disposables);
  addCorrugatedSideWalls(carGroup, ctx, carIndex);

  const bogieOffset = ctx.cfg.carLength * 0.33;
  const frontBogie = buildSeria81Bogie(ctx, carIndex, 'front', bogieOffset);
  const rearBogie = buildSeria81Bogie(ctx, carIndex, 'rear', -bogieOffset);
  carGroup.add(frontBogie, rearBogie);

  if (carIndex > 0) carGroup.add(buildClosedEndWall(ctx.cfg, ctx.mats, ctx.disposables, 1));
  if (carIndex < ctx.cfg.carCount - 1) carGroup.add(buildClosedEndWall(ctx.cfg, ctx.mats, ctx.disposables, -1));
  if (carIndex === 0) carGroup.add(buildSeria81FrontFace(ctx.cfg, ctx.mats, ctx.disposables, true));
  else if (carIndex === ctx.cfg.carCount - 1) carGroup.add(buildSeria81FrontFace(ctx.cfg, ctx.mats, ctx.disposables, false));

  collectSeria81SofasAndChromePoles(ctx.cfg, carIndex, ctx.sofaCushionEntries, ctx.sofaBackEntries, ctx.chromePoleEntries);
  return { carGroup, bogies: [frontBogie, rearBogie] };
}

function addSeria81RoofWithAirScoops(
  carGroup: THREE.Group, cfg: ISeria81Config, mats: ISeria81Materials, disposables: IDisposableAsset[],
): void {
  const roofGeo = new THREE.BoxGeometry(cfg.carWidth - 0.1, 0.24, cfg.carLength - 0.08);
  const roof = new THREE.Mesh(roofGeo, mats.roofSteel);
  roof.position.set(0, cfg.carHeight - 0.12, 0);
  roof.castShadow = true;
  carGroup.add(roof);

  const scoopGeo = new THREE.BoxGeometry(0.42, 0.11, 0.68);
  for (let z = -7.0; z <= 7.0; z += 2.8) {
    for (const s of [-1, 1] as const) {
      const scoop = new THREE.Mesh(scoopGeo, mats.roofSteel);
      scoop.position.set(s * 0.68, cfg.carHeight + 0.03, z);
      carGroup.add(scoop);
    }
  }
  disposables.push(roofGeo, scoopGeo);
}

function addCorrugatedSideWalls(carGroup: THREE.Group, ctx: ISeria81CarBuildContext, carIndex: number): void {
  const { cfg, mats, disposables } = ctx;
  const skirtGeo = new THREE.BoxGeometry(0.1, 0.42, cfg.carLength - 0.08);
  const whiteBeltGeo = new THREE.BoxGeometry(0.128, 0.14, cfg.carLength - 0.08);
  const redBeltGeo = new THREE.BoxGeometry(0.132, 0.18, cfg.carLength - 0.08);
  const headerGeo = new THREE.BoxGeometry(0.1, 0.44, cfg.carLength - 0.08);
  const ribGeo = new THREE.BoxGeometry(0.136, 0.028, cfg.carLength - 0.12);
  const pierSpans: ReadonlyArray<readonly [number, number]> = [[-8.25, 1.8], [-4.4, 3.0], [0, 3.0], [4.4, 3.0], [8.25, 1.8]];

  for (const side of [-1, 1] as const) {
    const x = side * (cfg.carWidth / 2 - 0.05);
    const skirt = new THREE.Mesh(skirtGeo, mats.bodyNavy); skirt.position.set(x, 1.08, 0);
    const whiteBelt = new THREE.Mesh(whiteBeltGeo, mats.bodyWhiteChevron); whiteBelt.position.set(x, 1.98, 0);
    const redBelt = new THREE.Mesh(redBeltGeo, mats.bodyRedBelt); redBelt.position.set(x, 1.82, 0);
    const header = new THREE.Mesh(headerGeo, mats.bodyNavy); header.position.set(x, cfg.carHeight - 0.44, 0);
    carGroup.add(skirt, whiteBelt, redBelt, header);
    for (const ribY of [1.02, 1.18, 1.36, 1.54, 3.16, 3.30]) {
      const rib = new THREE.Mesh(ribGeo, mats.bodyNavy);
      rib.position.set(x, ribY, 0);
      carGroup.add(rib);
    }
    addSideWindowPiers(carGroup, ctx, side, x, pierSpans);
    registerPocketDoors(ctx, side, carIndex);
  }
  disposables.push(skirtGeo, whiteBeltGeo, redBeltGeo, headerGeo, ribGeo);
}

function addSideWindowPiers(
  carGroup: THREE.Group, ctx: ISeria81CarBuildContext, side: -1 | 1, x: number,
  pierSpans: ReadonlyArray<readonly [number, number]>,
): void {
  for (const [zCenter, len] of pierSpans) {
    const lowerGeo = new THREE.BoxGeometry(0.1, 0.66, len);
    const creamGeo = new THREE.BoxGeometry(0.03, 0.62, len - 0.04);
    const lower = new THREE.Mesh(lowerGeo, ctx.mats.bodyNavy);
    lower.position.set(x, 1.54, zCenter);
    const creamWall = new THREE.Mesh(creamGeo, ctx.mats.interiorWallCream);
    creamWall.position.set(x - side * 0.072, 1.54, zCenter);

    const glassGeo = new THREE.BoxGeometry(0.04, 0.96, len - 0.18);
    const glass = new THREE.Mesh(glassGeo, ctx.mats.windowGlass);
    glass.position.set(x, 2.52, zCenter);
    carGroup.add(lower, creamWall, glass);
    ctx.disposables.push(lowerGeo, creamGeo, glassGeo);
  }
}

function registerPocketDoors(ctx: ISeria81CarBuildContext, side: -1 | 1, carIndex: number): void {
  const leafWidth = ctx.cfg.doorWidth / 2;
  const xDoor = side * (ctx.cfg.carWidth / 2 - 0.075);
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

function buildClosedEndWall(
  cfg: ISeria81Config, mats: ISeria81Materials, disposables: IDisposableAsset[], endSign: -1 | 1,
): THREE.Group {
  const endGroup = new THREE.Group();
  const zEnd = endSign * (cfg.carLength / 2 - 0.05);
  const bulkheadGeo = new THREE.BoxGeometry(cfg.carWidth - 0.08, cfg.carHeight - 0.92, 0.1);
  const bulkhead = new THREE.Mesh(bulkheadGeo, mats.bodyNavy);
  bulkhead.position.set(0, 2.18, zEnd);
  const innerWallGeo = new THREE.BoxGeometry(cfg.carWidth - 0.16, cfg.carHeight - 0.96, 0.04);
  const innerWall = new THREE.Mesh(innerWallGeo, mats.interiorWallCream);
  innerWall.position.set(0, 2.18, zEnd - endSign * 0.055);
  const endWinGeo = new THREE.BoxGeometry(0.52, 0.64, 0.14);
  const endWin = new THREE.Mesh(endWinGeo, mats.windowGlass);
  endWin.position.set(0, 2.38, zEnd);
  endGroup.add(bulkhead, innerWall, endWin);
  disposables.push(bulkheadGeo, innerWallGeo, endWinGeo);
  return endGroup;
}

export function buildSeria81CouplerLink(
  cfg: ISeria81Config, mats: ISeria81Materials, disposables: IDisposableAsset[],
): THREE.Group {
  const couplerGroup = new THREE.Group();
  couplerGroup.position.set(0, 0.62, 0);
  const couplerGeo = new THREE.CylinderGeometry(0.095, 0.095, cfg.carGap + 0.34, 10);
  couplerGeo.rotateX(Math.PI / 2);
  couplerGroup.add(new THREE.Mesh(couplerGeo, mats.bogieDark));
  disposables.push(couplerGeo);
  return couplerGroup;
}

function buildSeria81Bogie(
  ctx: ISeria81CarBuildContext, carIndex: number, bogieEnd: 'front' | 'rear', localBogieZ: number,
): THREE.Group {
  const bogie = new THREE.Group();
  bogie.position.set(0, 0.44, localBogieZ);
  const frameGeo = new THREE.BoxGeometry(2.14, 0.3, 2.5);
  bogie.add(new THREE.Mesh(frameGeo, ctx.mats.bogieDark));
  ctx.disposables.push(frameGeo);
  const dummy = new THREE.Object3D();
  for (const axleZ of [-0.84, 0.84]) {
    dummy.position.set(0, 0.43, localBogieZ + axleZ);
    dummy.updateMatrix();
    ctx.wheelEntries.push({ carIndex, localMatrix: dummy.matrix.clone(), bogieEnd });
  }
  return bogie;
}
