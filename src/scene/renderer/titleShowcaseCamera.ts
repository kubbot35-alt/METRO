import * as THREE from 'three';
import { createStraightArticulatedPose } from '../../domain/articulatedConsistMath';
import { DEPOT_HALL_BAY_LATERAL_X_M } from '../../domain/depotHallSystem';
import { M1_SURFACE_ELEVATION_M } from '../../domain/trackAlignment';
import type { ISimulationSnapshot } from '../../domain/types';
import type { ISceneRendererContext } from './rendererContext';

const TITLE_SHOWCASE_TRAIN_Z = 75.5;

export function applyTitleHallShowcaseCamera(ctx: ISceneRendererContext, dtSec: number): void {
  if (!ctx.camera || !ctx.cabRig || !ctx.playerTrainRig) return;
  ctx.cabRig.group.visible = false;
  if (ctx.passengerInteriorRig) ctx.passengerInteriorRig.group.visible = false;
  ctx.playerTrainRig.group.visible = true;
  if (ctx.cabFillLight) {
    ctx.cabFillLight.intensity = 22;
    ctx.cabFillLight.distance = 34;
    ctx.cabFillLight.color.setHex(0xf1f5f9);
    ctx.cabFillLight.position.set(DEPOT_HALL_BAY_LATERAL_X_M + 2.4, M1_SURFACE_ELEVATION_M + 3.4, 67);
  }
  ctx.titleOrbitSec += Math.min(0.08, Math.max(0.001, dtSec));
  const t = ctx.titleOrbitSec;
  const surfY = M1_SURFACE_ELEVATION_M;
  const camX = -1.9 + Math.sin(t * 0.24) * 1.15;
  const camY = surfY + 2.25 + Math.sin(t * 0.18) * 0.32;
  const camZ = 56.2 + Math.cos(t * 0.20) * 2.8;
  ctx.camera.rotation.order = 'YXZ';
  ctx.camera.position.set(camX, camY, camZ);
  ctx.camera.lookAt(-3.65, surfY + 1.95, 77.5);
  if (Math.abs(ctx.camera.fov - 52) > 0.1) {
    ctx.camera.fov = THREE.MathUtils.damp(ctx.camera.fov, 52, 6, Math.max(dtSec, 0.016));
    ctx.camera.updateProjectionMatrix();
  }
}

export function syncTitleShowcaseTrainPose(
  ctx: ISceneRendererContext,
  snapshot: ISimulationSnapshot,
  dtSec: number,
): void {
  if (!ctx.playerTrainRig) return;
  ctx.playerTrainRig.group.rotation.order = 'YXZ';
  ctx.playerTrainRig.group.position.set(DEPOT_HALL_BAY_LATERAL_X_M, M1_SURFACE_ELEVATION_M, TITLE_SHOWCASE_TRAIN_Z);
  ctx.playerTrainRig.group.rotation.set(0, 0, 0);
  ctx.playerTrainRig.applyArticulatedPose?.(createStraightArticulatedPose());
  ctx.playerTrainRig.setDoorsOpen(null, dtSec);
  ctx.playerTrainRig.setHeadlights(true);
  ctx.playerTrainRig.setLine?.(snapshot.line.id, snapshot.stations[snapshot.stations.length - 1]?.name ?? 'KABATY');
  ctx.playerTrainRig.updateMotion?.(0, dtSec);
  if (ctx.headlight && ctx.headlightTarget) {
    ctx.headlight.intensity = 52;
    ctx.headlight.distance = 140;
    ctx.headlight.position.set(DEPOT_HALL_BAY_LATERAL_X_M, M1_SURFACE_ELEVATION_M + 1.45, TITLE_SHOWCASE_TRAIN_Z - 2);
    ctx.headlightTarget.position.set(DEPOT_HALL_BAY_LATERAL_X_M, M1_SURFACE_ELEVATION_M + 0.55, TITLE_SHOWCASE_TRAIN_Z - 36);
    ctx.headlightTarget.updateMatrixWorld();
  }
}
