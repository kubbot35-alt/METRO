import * as THREE from 'three';
import { computeArticulatedConsistPose } from '../../domain/articulatedConsistMath';
import { ACTIVE_SCENE_CULL_RANGE_M } from '../../domain/routeVariant';
import { computeAiTrainVisualTelemetry } from '../../domain/stationLifeAiSync';
import { getTrainModelSpec } from '../../domain/trainCatalog';
import type { ISimulationSnapshot, TrainModelId } from '../../domain/types';
import { buildMetroConsist, type ITrainConsistRig } from '../trainMeshBuilder';
import type { ISceneRendererContext } from './rendererContext';

const HIGH_DETAIL_DIST_M = 95;

export interface ITrailingTrainRenderRig {
  readonly consist: ITrainConsistRig;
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
  return { consist, appliedModelId: 'varsovia' };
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
    return;
  }
  const distBehind = snapshot.kinematics.positionM - nearest.positionM;
  const visible = distBehind > 45 && distBehind < ACTIVE_SCENE_CULL_RANGE_M;
  rig.consist.group.visible = visible;
  if (!visible) return;
  if (rig.appliedModelId !== nearest.modelId) {
    rig.appliedModelId = nearest.modelId;
    rig.consist.setTheme(getTrainModelSpec(nearest.modelId).visual);
  }
  rig.consist.setDetailLevel?.(distBehind <= HIGH_DETAIL_DIST_M);
  const frame = ctx.alignment.sample(nearest.positionM);
  rig.consist.group.position.set(frame.x, frame.y, frame.z);
  rig.consist.group.rotation.set(frame.pitch, frame.yaw, frame.cantRollRad * 0.7);
  rig.consist.applyArticulatedPose?.(computeArticulatedConsistPose(ctx.alignment, nearest.positionM, 1, 0));
  const telemetry = computeAiTrainVisualTelemetry({
    role: 'trailing',
    active: true,
    distanceToPlayerM: distBehind,
    speedMs: nearest.speedMs,
    doorsOpen: false,
    headlightsOn: nearest.headlightsOn,
    outdoorBlend: snapshot.trackProfile.outdoorBlend,
    passengerMultiplier: snapshot.timeOfDay.passengerMultiplier,
    elapsedTimeSec: snapshot.elapsedTimeSec,
    stationIndex: null,
  });
  rig.consist.setDoorsOpen(null, dtSec);
  if (rig.consist.setMarkerLightsMode) rig.consist.setMarkerLightsMode(telemetry.markerMode);
  else rig.consist.setHeadlights(telemetry.headlightGlareActive);
  rig.consist.setPassengerLoad?.(telemetry.passengerOccupancyRatio, telemetry.swayPitchRad, telemetry.swayRollRad, 0);
  rig.consist.updateHeadlightGlare?.(distBehind, snapshot.trackProfile.outdoorBlend, telemetry.headlightGlareActive);
  rig.consist.updateTailGlow?.(telemetry.eo1TailGlowIntensity);
  rig.consist.updateMotion?.(nearest.speedMs, dtSec);
}

export function disposeTrailingTrainRenderRig(_scene: THREE.Scene | null, rig: ITrailingTrainRenderRig | null): void {
  if (!rig) return;
  rig.consist.dispose();
}
