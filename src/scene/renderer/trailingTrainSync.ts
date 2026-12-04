import * as THREE from 'three';
import { computeArticulatedConsistPose } from '../../domain/articulatedConsistMath';
import { ACTIVE_SCENE_CULL_RANGE_M } from '../../domain/routeVariant';
import { getTrainModelSpec } from '../../domain/trainCatalog';
import type { ISimulationSnapshot, TrainModelId } from '../../domain/types';
import { buildMetroConsist, type ITrainConsistRig } from '../trainMeshBuilder';
import type { ISceneRendererContext } from './rendererContext';

const HIGH_DETAIL_DIST_M = 95;
const HEADLIGHT_SPOT_RANGE_M = 180;

export interface ITrailingTrainRenderRig {
  readonly consist: ITrainConsistRig;
  readonly spotLight: THREE.SpotLight;
  readonly spotTarget: THREE.Object3D;
  appliedModelId: TrainModelId | null;
}

export function createTrailingTrainRenderRig(
  scene: THREE.Scene,
  maxAnisotropy: number,
  lineBadge: string,
  destinationLed: string,
): ITrailingTrainRenderRig {
  const consist = buildMetroConsist(scene, getTrainModelSpec('varsovia').visual, maxAnisotropy, true);
  consist.setLine?.(lineBadge, destinationLed);
  consist.group.rotation.order = 'YXZ';
  consist.group.visible = false;
  const spotTarget = new THREE.Object3D();
  const spotLight = new THREE.SpotLight(0xfff3d4, 0, 165, Math.PI / 3.4, 0.62, 1.25);
  spotLight.target = spotTarget;
  scene.add(spotTarget, spotLight);
  return { consist, spotLight, spotTarget, appliedModelId: 'varsovia' };
}

export function updateTrailingTrainPose(
  ctx: ISceneRendererContext,
  rig: ITrailingTrainRenderRig | null,
  snapshot: ISimulationSnapshot,
  dtSec: number,
): void {
  if (!rig) return;
  const queue = snapshot.trailingTraffic;
  const nearest = queue?.active && queue.trains.length > 0 ? queue.trains[0] : null;
  if (!nearest) {
    rig.consist.group.visible = false;
    rig.spotLight.intensity = 0;
    return;
  }
  const distBehind = snapshot.kinematics.positionM - nearest.positionM;
  const visible = distBehind > 45 && distBehind < ACTIVE_SCENE_CULL_RANGE_M;
  rig.consist.group.visible = visible;
  if (!visible) { rig.spotLight.intensity = 0; return; }
  if (rig.appliedModelId !== nearest.modelId) {
    rig.appliedModelId = nearest.modelId;
    rig.consist.setTheme(getTrainModelSpec(nearest.modelId).visual);
  }
  rig.consist.setDetailLevel?.(distBehind <= HIGH_DETAIL_DIST_M);
  const frame = ctx.alignment.sample(nearest.positionM);
  rig.consist.group.position.set(frame.x, frame.y, frame.z);
  rig.consist.group.rotation.set(frame.pitch, frame.yaw, frame.cantRollRad * 0.7);
  rig.consist.applyArticulatedPose?.(computeArticulatedConsistPose(ctx.alignment, nearest.positionM, 1, 0));
  rig.consist.setDoorsOpen(null, dtSec);
  rig.consist.setHeadlights(nearest.headlightsOn);
  rig.consist.updateHeadlightGlare?.(distBehind, snapshot.trackProfile.outdoorBlend, nearest.headlightsOn);
  rig.consist.updateMotion?.(nearest.speedMs, dtSec);
  syncTrailingHeadlightSpot(ctx, rig, nearest.positionM, nearest.headlightsOn, distBehind);
}

function syncTrailingHeadlightSpot(
  ctx: ISceneRendererContext,
  rig: ITrailingTrainRenderRig,
  posM: number,
  headlightsOn: boolean,
  distBehind: number,
): void {
  const allowSpot = ctx.settings.graphicsQuality !== 'low' && headlightsOn && distBehind <= HEADLIGHT_SPOT_RANGE_M;
  if (!allowSpot) { rig.spotLight.intensity = 0; return; }
  rig.spotLight.intensity = 34 + (1 - distBehind / HEADLIGHT_SPOT_RANGE_M) * 96;
  const lampPt = ctx.alignment.toWorldPoint(posM + 1.5, 0, 1.52, false);
  const aimPt = ctx.alignment.toWorldPoint(posM + 58, 0, 0.82, false);
  rig.spotLight.position.set(lampPt.x, lampPt.y, lampPt.z);
  rig.spotTarget.position.set(aimPt.x, aimPt.y, aimPt.z);
  rig.spotTarget.updateMatrixWorld();
}

export function disposeTrailingTrainRenderRig(scene: THREE.Scene | null, rig: ITrailingTrainRenderRig | null): void {
  if (!rig) return;
  rig.consist.dispose();
  scene?.remove(rig.spotLight, rig.spotTarget);
}
