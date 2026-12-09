import * as THREE from 'three';
import { resolvePassengerCameraAnchor } from '../../domain/passengerViewModel';
import { getStationPlatformSide } from '../../domain/trackGeometry';
import type { TrackAlignment } from '../../domain/trackAlignment';
import type { ISimulationSnapshot } from '../../domain/types';
import type { ICabMotionController } from '../cabMotionController';
import type { ISceneRendererContext } from './rendererContext';

export function applyPassengerInteriorCamera(
  ctx: ISceneRendererContext,
  snapshot: ISimulationSnapshot,
  posM: number,
  frame: ReturnType<TrackAlignment['sample']>,
  state: ReturnType<ICabMotionController['step']>,
  dtSec: number,
  updateFovFn: (ctx: ISceneRendererContext, fov: number, dtSec: number) => void,
): void {
  const subMode = snapshot.passengerFreeRoam?.subMode;
  if (subMode === 'platform_roam' || subMode === 'transfer_corridor') {
    applyPassengerPlatformCamera(ctx, snapshot, posM, dtSec, updateFovFn);
    return;
  }
  ctx.playerTrainRig!.group.visible = false;
  if (ctx.passengerInteriorRig) ctx.passengerInteriorRig.group.visible = true;
  if (ctx.cabFillLight) ctx.cabFillLight.intensity = 0;
  const standing = subMode === 'onboard_standing';
  const anchor = resolvePassengerCameraAnchor(snapshot.passengerView, standing);
  const eyePt = ctx.alignment.toWorldPoint(
    posM - anchor.eyeBackFromLeadM,
    anchor.eyeLateralM + state.offsetX * 0.35,
    anchor.eyeHeightM + state.offsetY * 0.4,
    true,
  );
  const camFrame = anchor.carShiftBackM > 0.1 ? ctx.alignment.sample(posM - anchor.carShiftBackM) : frame;
  ctx.camera!.rotation.order = 'YXZ';
  ctx.camera!.position.set(eyePt.x, eyePt.y, eyePt.z);
  ctx.camera!.rotation.set(
    camFrame.pitch + anchor.basePitchRad + ctx.freeLookPitchRad,
    camFrame.yaw + anchor.baseYawRad + ctx.freeLookYawRad,
    state.rollRad * 0.45,
  );
  updateFovFn(ctx, anchor.fovDeg, dtSec);
}

function applyPassengerPlatformCamera(
  ctx: ISceneRendererContext,
  snapshot: ISimulationSnapshot,
  posM: number,
  dtSec: number,
  updateFovFn: (ctx: ISceneRendererContext, fov: number, dtSec: number) => void,
): void {
  if (ctx.passengerInteriorRig) ctx.passengerInteriorRig.group.visible = false;
  ctx.playerTrainRig!.group.visible = true;
  if (ctx.cabFillLight) {
    ctx.cabFillLight.intensity = 18;
    ctx.cabFillLight.distance = 28;
  }
  const sideSign = getStationPlatformSide(snapshot.currentStation.station) === 'left' ? -1 : 1;
  const eye = ctx.alignment.toWorldPoint(posM - 7.4, sideSign * 2.55, 2.72, false);
  const baseFrame = ctx.alignment.sample(posM - 7.4);
  ctx.camera!.rotation.order = 'YXZ';
  ctx.camera!.position.set(eye.x, eye.y, eye.z);
  ctx.camera!.rotation.set(
    baseFrame.pitch - 0.03 + ctx.freeLookPitchRad,
    baseFrame.yaw + sideSign * 0.46 + ctx.freeLookYawRad,
    0,
  );
  updateFovFn(ctx, 68, dtSec);
}
