import * as THREE from 'three';
import { computeArticulatedConsistPose } from '../../domain/articulatedConsistMath';
import { buildPhotoCssFilter, normalizePhotoFilterId } from '../../domain/photoMode';
import { ACTIVE_SCENE_CULL_RANGE_M } from '../../domain/routeVariant';
import { computeAiTrainVisualTelemetry } from '../../domain/stationLifeAiSync';
import { getOppositeTrackX, getOppositeTrackYaw } from '../../domain/trackGeometry';
import type { ISimulationSnapshot, PhotoFilterId } from '../../domain/types';
import type { ISceneRendererContext } from './rendererContext';

function applyAnalog81Overlay(ctx2d: CanvasRenderingContext2D, width: number, height: number): void {
  ctx2d.fillStyle = 'rgba(255, 224, 175, 0.06)';
  ctx2d.fillRect(0, 0, width, height);
  ctx2d.fillStyle = 'rgba(0, 0, 0, 0.12)';
  for (let y = 0; y < height; y += 4) ctx2d.fillRect(0, y, width, 1);
  ctx2d.fillStyle = 'rgba(254, 240, 138, 0.85)';
  ctx2d.font = `bold ${Math.max(15, Math.round(height * 0.024))}px "JetBrains Mono", monospace`;
  ctx2d.fillText('ANALOG 35mm · SERIA 81', Math.round(width * 0.03), Math.round(height * 0.055));
}

function applyVignetteOverlay(ctx2d: CanvasRenderingContext2D, width: number, height: number, isMono: boolean): void {
  const grad = ctx2d.createRadialGradient(width * 0.5, height * 0.5, Math.min(width, height) * 0.34, width * 0.5, height * 0.5, Math.max(width, height) * 0.68);
  grad.addColorStop(0, 'rgba(0,0,0,0)');
  grad.addColorStop(1, isMono ? 'rgba(0,0,0,0.48)' : 'rgba(0,0,0,0.34)');
  ctx2d.fillStyle = grad;
  ctx2d.fillRect(0, 0, width, height);
}

function applyCornerWatermark(ctx2d: CanvasRenderingContext2D, width: number, height: number): void {
  const padX = Math.max(18, Math.round(width * 0.024));
  const padY = Math.max(18, Math.round(height * 0.03));
  const fontSize = Math.max(13, Math.round(height * 0.02));
  ctx2d.save();
  ctx2d.font = `700 ${fontSize}px "JetBrains Mono", monospace`;
  const text = 'METRO WARSZAWA SIM';
  const metrics = ctx2d.measureText(text);
  const boxW = metrics.width + 22;
  const boxH = fontSize + 14;
  const x = width - padX - boxW;
  const y = height - padY - boxH;
  ctx2d.fillStyle = 'rgba(8, 12, 20, 0.62)';
  ctx2d.fillRect(x, y, boxW, boxH);
  ctx2d.fillStyle = '#f5c71a';
  ctx2d.fillRect(x, y, 4, boxH);
  ctx2d.fillStyle = 'rgba(241, 245, 249, 0.92)';
  ctx2d.textBaseline = 'middle';
  ctx2d.fillText(text, x + 12, y + boxH / 2 + 1);
  ctx2d.restore();
}

export function captureFilteredScreenshotPng(
  ctx: ISceneRendererContext,
  filterId: PhotoFilterId,
  renderNow: () => void,
  options?: { readonly exposureEv?: number; readonly showWatermark?: boolean },
): string | null {
  if (!ctx.renderer || !ctx.scene || !ctx.camera) return null;
  renderNow();
  const glCanvas = ctx.renderer.domElement;
  const width = Math.max(glCanvas.width, 1);
  const height = Math.max(glCanvas.height, 1);
  const out = document.createElement('canvas');
  out.width = width;
  out.height = height;
  const ctx2d = out.getContext('2d');
  if (!ctx2d) return null;
  const normFilter = normalizePhotoFilterId(filterId);
  ctx2d.filter = buildPhotoCssFilter(normFilter, options?.exposureEv ?? 0);
  ctx2d.drawImage(glCanvas, 0, 0, width, height);
  ctx2d.filter = 'none';
  if (normFilter === 'night_cinema' || normFilter === 'mono' || normFilter === 'golden_hour') {
    applyVignetteOverlay(ctx2d, width, height, normFilter === 'mono');
  } else if (normFilter === 'analog_81') {
    applyAnalog81Overlay(ctx2d, width, height);
  }
  if (options?.showWatermark !== false) applyCornerWatermark(ctx2d, width, height);
  return out.toDataURL('image/png');
}

export function pickCctvMonitorAtPointer(
  ctx: ISceneRendererContext,
  event: PointerEvent,
  raycaster: THREE.Raycaster,
  pointerNdc: THREE.Vector2,
): void {
  if (!ctx.renderer || !ctx.camera || !ctx.cabRig || !ctx.onCctvMonitorClick) return;
  if (ctx.lastSnapshot?.cameraMode !== 'cab' || ctx.lastSnapshot.phase !== 'playing') return;
  const targets = ctx.cabRig.getActiveInteractiveMonitorMeshes?.() ?? [];
  if (targets.length === 0) return;
  const rect = ctx.renderer.domElement.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;
  pointerNdc.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointerNdc.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointerNdc, ctx.camera);
  const hits = raycaster.intersectObjects([...targets], false);
  const ch = hits[0]?.object.userData.cctvChannel;
  if (ch === 'left' || ch === 'right') ctx.onCctvMonitorClick(ch);
}

const AI_TRAIN_HIGH_DETAIL_DISTANCE_M = 90;

export function updateOncomingTrainPose(
  ctx: ISceneRendererContext,
  snapshot: ISimulationSnapshot,
  dtSec: number,
): void {
  if (!ctx.oncomingTrainRig) return;
  if (ctx.oncomingLight) ctx.oncomingLight.intensity = 0;
  const oncoming = snapshot.oncomingTrain;
  ctx.oncomingTrainRig.group.visible = oncoming.active;
  if (!oncoming.active) return;
  const distM = Math.abs(oncoming.positionM - snapshot.kinematics.positionM);
  const highDetail = distM <= AI_TRAIN_HIGH_DETAIL_DISTANCE_M;
  ctx.oncomingTrainRig.setDetailLevel?.(highDetail);
  const oppFrame = ctx.alignment.sample(oncoming.positionM);
  const oncomingX = getOppositeTrackX(oncoming.positionM, snapshot.stations);
  const oncomingYaw = getOppositeTrackYaw(oncoming.positionM, snapshot.stations);
  const oppPos = ctx.alignment.toWorldPoint(oncoming.positionM, oncomingX, 0, false);
  ctx.oncomingTrainRig.group.rotation.order = 'YXZ';
  ctx.oncomingTrainRig.group.position.set(oppPos.x, oppPos.y, oppPos.z);
  ctx.oncomingTrainRig.group.rotation.set(-oppFrame.pitch, oppFrame.yaw + Math.PI + oncomingYaw, -oppFrame.cantRollRad * 0.7);
  ctx.oncomingTrainRig.applyArticulatedPose?.(
    computeArticulatedConsistPose(ctx.alignment, oncoming.positionM, -1, oncomingX),
  );
  const telemetry = computeAiTrainVisualTelemetry({
    role: 'oncoming',
    active: true,
    distanceToPlayerM: distM,
    speedMs: oncoming.speedMs,
    doorsOpen: oncoming.doorsOpen,
    headlightsOn: oncoming.headlightsOn,
    outdoorBlend: snapshot.trackProfile.outdoorBlend,
    passengerMultiplier: snapshot.timeOfDay.passengerMultiplier,
    elapsedTimeSec: snapshot.elapsedTimeSec,
    stationIndex: oncoming.stationIndex,
  });
  ctx.oncomingTrainRig.setDoorsOpen(oncoming.doorsOpen ? oncoming.doorSide : null, dtSec);
  if (ctx.oncomingTrainRig.setMarkerLightsMode) ctx.oncomingTrainRig.setMarkerLightsMode(telemetry.markerMode);
  else ctx.oncomingTrainRig.setHeadlights(telemetry.headlightGlareActive);
  ctx.oncomingTrainRig.setPassengerLoad?.(telemetry.passengerOccupancyRatio, telemetry.swayPitchRad, telemetry.swayRollRad, 0);
  ctx.oncomingTrainRig.updateHeadlightGlare?.(distM, snapshot.trackProfile.outdoorBlend, telemetry.headlightGlareActive);
  ctx.oncomingTrainRig.updateTailGlow?.(telemetry.eo1TailGlowIntensity);
  ctx.oncomingTrainRig.updateMotion?.(oncoming.speedMs, dtSec);
}

export function updateLeadingTrainPose(
  ctx: ISceneRendererContext,
  snapshot: ISimulationSnapshot,
  dtSec: number,
): void {
  if (!ctx.leadingTrainRig) return;
  if (ctx.leadingLight) ctx.leadingLight.intensity = 0;
  if (snapshot.rescueTowing.active) {
    const rescuePosM = snapshot.rescueTowing.disabledHeadPositionM;
    const distAhead = rescuePosM - snapshot.kinematics.positionM;
    const visible = distAhead > -140 && distAhead < ACTIVE_SCENE_CULL_RANGE_M;
    ctx.leadingTrainRig.group.visible = visible;
    if (!visible) return;
    ctx.leadingTrainRig.setDetailLevel?.(Math.abs(distAhead) <= AI_TRAIN_HIGH_DETAIL_DISTANCE_M);
    const frame = ctx.alignment.sample(rescuePosM);
    ctx.leadingTrainRig.group.rotation.order = 'YXZ';
    ctx.leadingTrainRig.group.position.set(frame.x, frame.y, frame.z);
    ctx.leadingTrainRig.group.rotation.set(frame.pitch, frame.yaw, frame.cantRollRad * 0.7);
    ctx.leadingTrainRig.applyArticulatedPose?.(
      computeArticulatedConsistPose(ctx.alignment, rescuePosM, 1, 0),
    );
    ctx.leadingTrainRig.setDoorsOpen(null, dtSec);
    ctx.leadingTrainRig.setMarkerLightsMode?.('parked');
    ctx.leadingTrainRig.setPassengerLoad?.(0, 0, 0, 0);
    ctx.leadingTrainRig.updateHeadlightGlare?.(Math.abs(distAhead), snapshot.trackProfile.outdoorBlend, false);
    ctx.leadingTrainRig.updateTailGlow?.(0.82);
    ctx.leadingTrainRig.updateMotion?.(snapshot.rescueTowing.coupled ? snapshot.kinematics.speedMs : 0, dtSec);
    return;
  }
  const lead = snapshot.leadingTrain;
  const distAhead = lead.positionM - snapshot.kinematics.positionM;
  const visible = lead.active && distAhead > -140 && distAhead < ACTIVE_SCENE_CULL_RANGE_M;
  ctx.leadingTrainRig.group.visible = visible;
  if (!visible) return;
  ctx.leadingTrainRig.setDetailLevel?.(Math.abs(distAhead) <= AI_TRAIN_HIGH_DETAIL_DISTANCE_M);
  const frame = ctx.alignment.sample(lead.positionM);
  ctx.leadingTrainRig.group.rotation.order = 'YXZ';
  ctx.leadingTrainRig.group.position.set(frame.x, frame.y, frame.z);
  ctx.leadingTrainRig.group.rotation.set(frame.pitch, frame.yaw, frame.cantRollRad * 0.7);
  ctx.leadingTrainRig.applyArticulatedPose?.(
    computeArticulatedConsistPose(ctx.alignment, lead.positionM, 1, 0),
  );
  const telemetry = computeAiTrainVisualTelemetry({
    role: 'leading',
    active: true,
    distanceToPlayerM: Math.abs(distAhead),
    speedMs: lead.speedMs,
    doorsOpen: lead.doorsOpen,
    headlightsOn: lead.headlightsOn,
    outdoorBlend: snapshot.trackProfile.outdoorBlend,
    passengerMultiplier: snapshot.timeOfDay.passengerMultiplier,
    elapsedTimeSec: snapshot.elapsedTimeSec,
    stationIndex: lead.stationIndex,
  });
  ctx.leadingTrainRig.setDoorsOpen(lead.doorsOpen ? lead.doorSide : null, dtSec);
  if (ctx.leadingTrainRig.setMarkerLightsMode) ctx.leadingTrainRig.setMarkerLightsMode(telemetry.markerMode);
  else ctx.leadingTrainRig.setHeadlights(telemetry.headlightGlareActive);
  ctx.leadingTrainRig.setPassengerLoad?.(telemetry.passengerOccupancyRatio, telemetry.swayPitchRad, telemetry.swayRollRad, 0);
  ctx.leadingTrainRig.updateHeadlightGlare?.(Math.abs(distAhead), snapshot.trackProfile.outdoorBlend, telemetry.headlightGlareActive);
  ctx.leadingTrainRig.updateTailGlow?.(telemetry.eo1TailGlowIntensity);
  ctx.leadingTrainRig.updateMotion?.(lead.speedMs, dtSec);
}
