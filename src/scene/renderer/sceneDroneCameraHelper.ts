import type { IFreeCamDroneState } from '../../domain/freeCamDroneController';
import type { ISimulationSnapshot } from '../../domain/types';
import type { IPhotoAnchorPose } from '../types';
import type { ISceneRendererContext } from './rendererContext';

export function computeFreeCamAnchorPose(
  ctx: ISceneRendererContext,
  snapshot: ISimulationSnapshot,
): IPhotoAnchorPose | null {
  const posM = snapshot.kinematics.positionM;
  const outdoor = snapshot.trackProfile.outdoorBlend > 0.35;
  const lateral = outdoor ? -3.4 : -2.15;
  const height = outdoor ? 3.25 : 2.75;
  const eyePt = ctx.alignment.toWorldPoint(posM + 11.2, lateral, height, false);
  const lookPt = ctx.alignment.toWorldPoint(posM - 7.5, 0, 1.85, false);
  const dx = lookPt.x - eyePt.x;
  const dy = lookPt.y - eyePt.y;
  const dz = lookPt.z - eyePt.z;
  return {
    x: eyePt.x,
    y: eyePt.y,
    z: eyePt.z,
    yaw: Math.atan2(-dx, -dz),
    pitch: Math.atan2(dy, Math.max(0.001, Math.hypot(dx, dz))),
    fovDeg: 64,
    keepInteriorVisible: false,
  };
}

export function applyFreeCamDronePose(
  ctx: ISceneRendererContext,
  drone: IFreeCamDroneState,
  snapshot: ISimulationSnapshot,
): void {
  if (!ctx.camera || !ctx.cabRig || !ctx.playerTrainRig) return;
  ctx.cabRig.group.visible = false;
  if (ctx.passengerInteriorRig) ctx.passengerInteriorRig.group.visible = false;
  ctx.playerTrainRig.group.visible = snapshot.gameMode !== 'trainspotting';
  if (ctx.cabFillLight) {
    ctx.cabFillLight.intensity = snapshot.trackProfile.outdoorBlend > 0.35 ? 14 : 32;
    ctx.cabFillLight.distance = 38;
  }
  ctx.camera.rotation.order = 'YXZ';
  ctx.camera.position.set(drone.x, drone.y, drone.z);
  ctx.camera.rotation.set(drone.pitch, drone.yaw, 0);
  if (Math.abs(ctx.camera.fov - 64) > 0.05) {
    ctx.camera.fov = 64;
    ctx.camera.updateProjectionMatrix();
  }
  ctx.surfaceDepotRig?.sync(snapshot.trackProfile.outdoorBlend, snapshot.timeOfDay.id, snapshot.weather.mode, ctx.camera.position);
}
