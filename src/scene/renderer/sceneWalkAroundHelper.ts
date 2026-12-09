import * as THREE from 'three';
import type { ISimulationSnapshot } from '../../domain/types';
import type { WalkInteractableId } from '../../domain/walkAroundTypes';
import { isModalOrUiOverlayTarget } from '../../input/pointerLockGuard';
import type { ISceneRendererContext } from './rendererContext';

const FLOOR_HEIGHT_STATION_M = 1.1;
const FLOOR_HEIGHT_DEPOT_M = 0.08;
const FLOOR_HEIGHT_INTERIOR_M = 1.18;
const FLOOR_HEIGHT_TUNNEL_WALKWAY_M = 0.78;

const _flashDir = new THREE.Vector3();
const _flashRight = new THREE.Vector3();
const _flashUp = new THREE.Vector3();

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
  const isSomStation = wa.location === 'som_station';
  ctx.playerTrainRig.group.visible = !inCorridor && !isSomStation;
  if (ctx.passengerInteriorRig) {
    ctx.passengerInteriorRig.group.visible = inCorridor;
    if (inCorridor) {
      const carIdx = Math.min(5, Math.max(0, Math.floor(Math.max(0, -wa.localZ - 0.5) / 19.4)));
      const carFrame = ctx.alignment.sample(posM - carIdx * 19.4);
      ctx.passengerInteriorRig.group.position.set(carFrame.x, carFrame.y, carFrame.z);
      ctx.passengerInteriorRig.group.rotation.set(carFrame.pitch, carFrame.yaw, 0);
      ctx.passengerInteriorRig.update(snapshot, dtSec, ctx.settings.language);
    }
  }
  if (ctx.cabFillLight) {
    if (wa.location === 'tunnel') {
      ctx.cabFillLight.intensity = wa.flashlightOn ? 4.5 : 2.2;
      ctx.cabFillLight.distance = 16;
    } else {
      ctx.cabFillLight.intensity = inCorridor ? 0 : snapshot.trackProfile.outdoorBlend > 0.35 ? 10 : 24;
      ctx.cabFillLight.distance = 28;
    }
  }

  const defaultFloor = inCorridor
    ? FLOOR_HEIGHT_INTERIOR_M
    : wa.location === 'tunnel'
      ? FLOOR_HEIGHT_TUNNEL_WALKWAY_M
      : wa.location === 'station' || isSomStation
        ? FLOOR_HEIGHT_STATION_M
        : FLOOR_HEIGHT_DEPOT_M;
  const baseFloor = !inCorridor && typeof wa.floorY === 'number' ? wa.floorY : defaultFloor;

  const refDistM = typeof wa.anchorStationDistanceM === 'number' ? wa.anchorStationDistanceM : posM;
  const eyeDistM = refDistM + wa.localZ;
  const eyeFrame = ctx.alignment.sample(eyeDistM);
  const eyePt = ctx.alignment.toWorldPoint(eyeDistM, wa.localX, baseFloor + wa.eyeY + wa.bobOffsetY, false);
  ctx.camera.rotation.order = 'YXZ';
  ctx.camera.position.set(eyePt.x, eyePt.y, eyePt.z);
  ctx.camera.rotation.set(eyeFrame.pitch + wa.pitchRad, eyeFrame.yaw + wa.yawRad, 0);
  if (Math.abs(ctx.camera.fov - 68) > 0.05) {
    ctx.camera.fov = THREE.MathUtils.damp(ctx.camera.fov, 68, 6, Math.max(dtSec, 0.016));
    ctx.camera.updateProjectionMatrix();
  }

  // Reusable single FPP Flashlight SpotLight (strictly zero allocations per frame)
  if (ctx.fppFlashlight && ctx.fppFlashlightTarget) {
    if (wa.flashlightOn && !inCorridor) {
      ctx.camera.updateMatrixWorld();
      ctx.camera.getWorldDirection(_flashDir);
      _flashRight.set(1, 0, 0).applyQuaternion(ctx.camera.quaternion);
      _flashUp.set(0, 1, 0).applyQuaternion(ctx.camera.quaternion);
      ctx.fppFlashlight.position
        .copy(ctx.camera.position)
        .addScaledVector(_flashRight, 0.22)
        .addScaledVector(_flashUp, -0.18)
        .addScaledVector(_flashDir, 0.14);
      ctx.fppFlashlightTarget.position.copy(ctx.camera.position).addScaledVector(_flashDir, 14);
      ctx.fppFlashlightTarget.updateMatrixWorld();
      ctx.fppFlashlight.intensity = wa.location === 'tunnel' ? 42 : 28;
    } else {
      ctx.fppFlashlight.intensity = 0;
    }
  }
}

export function pickWalkAroundInteractableAtPointer(
  ctx: ISceneRendererContext,
  event: PointerEvent,
  raycaster: THREE.Raycaster,
  pointerNdc: THREE.Vector2,
): boolean {
  const wa = ctx.lastSnapshot?.walkAround;
  if (!wa?.active || !ctx.camera || !ctx.renderer || !ctx.onWalkAroundInteract) return false;
  if (isModalOrUiOverlayTarget(event.target, ctx.renderer.domElement)) return false;
  const targets: THREE.Object3D[] = [];
  if (ctx.walkAroundRig) targets.push(...ctx.walkAroundRig.interactiveMeshes);
  if (ctx.stationDutyPropsRig && ctx.lastSnapshot?.gameMode === 'station_duty') {
    targets.push(...ctx.stationDutyPropsRig.interactiveMeshes);
  }
  if ((wa.walkZone === 'mezzanine_north' || wa.walkZone === 'mezzanine_south') && ctx.stationsRig?.getVisibleTicketMachineMeshes) {
    targets.push(...ctx.stationsRig.getVisibleTicketMachineMeshes());
  }
  if (targets.length === 0) return false;
  const rect = ctx.renderer.domElement.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return false;
  pointerNdc.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1);
  raycaster.setFromCamera(pointerNdc, ctx.camera);
  const hits = raycaster.intersectObjects(targets, false);
  const hit = hits[0];
  const id = hit?.object.userData.walkInteractableId as WalkInteractableId | undefined;
  if (!id) return false;
  if (id === 'ticket_machine' && hit.distance > 9.0) return false;
  ctx.onWalkAroundInteract(id);
  return true;
}
