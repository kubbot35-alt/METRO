import * as THREE from 'three';
import type { ISimulationSnapshot } from '../../domain/types';
import type { WalkInteractableId } from '../../domain/walkAroundTypes';
import type { ISceneRendererContext } from './rendererContext';

const FLOOR_HEIGHT_STATION_M = 1.1;
const FLOOR_HEIGHT_DEPOT_M = 0.08;
const FLOOR_HEIGHT_INTERIOR_M = 1.18;

export function applyWalkAroundCamera(
  ctx: ISceneRendererContext,
  snapshot: ISimulationSnapshot,
  posM: number,
  dtSec: number,
): void {
  const wa = snapshot.walkAround;
  if (!wa || !ctx.camera || !ctx.cabRig || !ctx.playerTrainRig) return;
  ctx.cabRig.group.visible = false;
  const inCorridor = wa.inInteriorCorridor && Boolean(ctx.passengerInteriorRig);
  ctx.playerTrainRig.group.visible = !inCorridor;
  if (ctx.passengerInteriorRig) {
    ctx.passengerInteriorRig.group.visible = inCorridor;
    if (inCorridor) {
      const carFrame = ctx.alignment.sample(posM + wa.localZ + 2.5);
      ctx.passengerInteriorRig.group.position.set(carFrame.x, carFrame.y, carFrame.z);
      ctx.passengerInteriorRig.group.rotation.set(carFrame.pitch, carFrame.yaw, 0);
      ctx.passengerInteriorRig.update(snapshot, dtSec, ctx.settings.language);
    }
  }
  if (ctx.cabFillLight) {
    ctx.cabFillLight.intensity = inCorridor ? 0 : snapshot.trackProfile.outdoorBlend > 0.35 ? 10 : 24;
    ctx.cabFillLight.distance = 28;
  }
  const baseFloor = inCorridor
    ? FLOOR_HEIGHT_INTERIOR_M
    : wa.location === 'station'
      ? FLOOR_HEIGHT_STATION_M
      : FLOOR_HEIGHT_DEPOT_M;
  const eyeDistM = posM + wa.localZ;
  const eyeFrame = ctx.alignment.sample(eyeDistM);
  const eyePt = ctx.alignment.toWorldPoint(eyeDistM, wa.localX, baseFloor + wa.eyeY + wa.bobOffsetY, false);
  ctx.camera.rotation.order = 'YXZ';
  ctx.camera.position.set(eyePt.x, eyePt.y, eyePt.z);
  ctx.camera.rotation.set(eyeFrame.pitch + wa.pitchRad, eyeFrame.yaw + wa.yawRad, 0);
  if (Math.abs(ctx.camera.fov - 68) > 0.05) {
    ctx.camera.fov = THREE.MathUtils.damp(ctx.camera.fov, 68, 6, Math.max(dtSec, 0.016));
    ctx.camera.updateProjectionMatrix();
  }
}

export function pickWalkAroundInteractableAtPointer(
  ctx: ISceneRendererContext,
  event: PointerEvent,
  raycaster: THREE.Raycaster,
  pointerNdc: THREE.Vector2,
): boolean {
  const wa = ctx.lastSnapshot?.walkAround;
  if (!wa?.active || !ctx.walkAroundRig || !ctx.camera || !ctx.renderer || !ctx.onWalkAroundInteract) return false;
  const rect = ctx.renderer.domElement.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return false;
  pointerNdc.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
  raycaster.setFromCamera(pointerNdc, ctx.camera);
  const hits = raycaster.intersectObjects([...ctx.walkAroundRig.interactiveMeshes], false);
  const id = hits[0]?.object.userData.walkInteractableId as WalkInteractableId | undefined;
  if (!id) return false;
  ctx.onWalkAroundInteract(id);
  return true;
}
