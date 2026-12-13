import * as THREE from 'three';
import { isSwietokrzyskaStationName } from '../../domain/passengerFreeRoamSystem';
import { sampleTransferWalkthroughCamera } from '../../domain/swietokrzyskaTransferHub';
import type { ISimulationSnapshot } from '../../domain/types';
import type { ISceneRendererContext } from './rendererContext';

const _localPos = new THREE.Vector3();
const _localLook = new THREE.Vector3();
const _worldPos = new THREE.Vector3();
const _worldLook = new THREE.Vector3();
const _rotY = new THREE.Euler(0, 0, 0, 'YXZ');

/**
 * Applies the deterministic FPP transfer walkthrough camera along the Świętokrzyska
 * under-platform descent / mezzanine gallery anchored to the station's track frame.
 *
 * @param ctx - Active scene renderer context.
 * @param snapshot - Current simulation snapshot.
 * @param dtSec - Frame delta time in seconds.
 */
export function applySwietokrzyskaWalkthroughCamera(
  ctx: ISceneRendererContext,
  snapshot: ISimulationSnapshot,
  dtSec: number,
): void {
  const wt = ctx.swietokrzyskaWalkthrough;
  if (!wt?.active || !ctx.camera || !ctx.cabRig || !ctx.playerTrainRig) return;

  ctx.cabRig.group.visible = false;
  if (ctx.passengerInteriorRig) ctx.passengerInteriorRig.group.visible = false;
  ctx.playerTrainRig.group.visible = true;

  if (ctx.cabFillLight) {
    ctx.cabFillLight.intensity = 22;
    ctx.cabFillLight.distance = 32;
    ctx.cabFillLight.color.setHex(0xfef3c7);
    ctx.cabFillLight.position.set(0, 0.25, -0.4);
  }

  const anchorStation =
    snapshot.stations.find((s) => isSwietokrzyskaStationName(s.name)) ??
    snapshot.currentStation.station;
  const frame = ctx.alignment.sample(anchorStation.distanceM);

  const pose = sampleTransferWalkthroughCamera(wt.progress01, wt.direction);
  _rotY.set(0, frame.yaw, 0);

  _localPos.set(pose.localX, pose.localY, pose.localZ).applyEuler(_rotY);
  _worldPos.set(frame.x + _localPos.x, frame.y + _localPos.y, frame.z + _localPos.z);

  _localLook.set(pose.lookX, pose.lookY, pose.lookZ).applyEuler(_rotY);
  _worldLook.set(frame.x + _localLook.x, frame.y + _localLook.y, frame.z + _localLook.z);

  ctx.camera.position.copy(_worldPos);
  ctx.camera.lookAt(_worldLook);

  if (Math.abs(ctx.camera.fov - pose.fovDeg) > 0.05) {
    ctx.camera.fov = THREE.MathUtils.damp(ctx.camera.fov, pose.fovDeg, 6, Math.max(dtSec, 0.016));
    ctx.camera.updateProjectionMatrix();
  }
}
