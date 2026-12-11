import { computeArticulatedConsistPose } from '../../domain/articulatedConsistMath';
import { resolvePassengerCameraAnchor } from '../../domain/passengerViewModel';
import { ACTIVE_SCENE_CULL_RANGE_M } from '../../domain/routeVariant';
import type { ISimulationSnapshot } from '../../domain/types';
import type { ISceneRendererContext } from './rendererContext';
import type { ISceneAtmosphereController } from './sceneAtmosphereController';
import { updateLeadingTrainPose, updateOncomingTrainPose } from './sceneScreenshotAndCctv';
import { syncTitleShowcaseTrainPose } from './titleShowcaseCamera';
import { updateTrailingTrainPose } from './trailingTrainSync';

type AlignmentSample = ReturnType<ISceneRendererContext['alignment']['sample']>;

export function syncTrainAndWorldRigs(
  ctx: ISceneRendererContext,
  atmosphere: ISceneAtmosphereController,
  snapshot: ISimulationSnapshot,
  frame: AlignmentSample,
  rollRad: number,
  leverAngleRad: number,
  dtSec: number,
): void {
  syncPlayerTrainAndInterior(ctx, snapshot, frame, rollRad, dtSec);
  updateOncomingTrainPose(ctx, snapshot, dtSec);
  updateLeadingTrainPose(ctx, snapshot, dtSec);
  updateTrailingTrainPose(ctx, ctx.trailingTrain, snapshot, dtSec);
  ctx.cabRig?.setLeverAngle(leverAngleRad);
  ctx.cabRig?.update(snapshot, dtSec, ctx.settings.language);
  syncTracksideEnvironmentRigs(ctx, atmosphere, snapshot, dtSec);
}

function syncPlayerTrainAndInterior(
  ctx: ISceneRendererContext,
  snapshot: ISimulationSnapshot,
  frame: AlignmentSample,
  rollRad: number,
  dtSec: number,
): void {
  const museumOpenBay = snapshot.phase === 'title' && ctx.museumState.active;
  ctx.surfaceDepotRig?.setMuseumOpenBay?.(museumOpenBay);
  if (snapshot.phase === 'title') {
    syncTitleShowcaseTrainPose(ctx, snapshot, dtSec);
    ctx.playerTrainRig?.setPassengerLoad?.(0, 0, 0, 0);
    ctx.playerTrainRig?.setRouteDisplay?.(snapshot, ctx.settings.language);
    ctx.museumXrayRig?.sync(ctx.museumState, ctx.playerTrainRig?.group ?? null, dtSec);
  } else {
    if (ctx.museumXrayRig) {
      ctx.museumXrayRig.restoreTrainSkin();
      ctx.museumXrayRig.group.visible = false;
    }
    if (ctx.playerTrainRig && snapshot.gameMode !== 'trainspotting' && snapshot.gameMode !== 'station_duty') {
      syncActivePlayerTrainRig(ctx, snapshot, frame, rollRad, dtSec);
    }
  }
  if (ctx.passengerInteriorRig) {
    const anchor = resolvePassengerCameraAnchor(snapshot.passengerView);
    const carFrame = anchor.carShiftBackM > 0.1
      ? ctx.alignment.sample(snapshot.kinematics.positionM - anchor.carShiftBackM)
      : frame;
    ctx.passengerInteriorRig.group.position.set(carFrame.x, carFrame.y, carFrame.z);
    ctx.passengerInteriorRig.group.rotation.set(carFrame.pitch, carFrame.yaw, rollRad * 0.85);
    if (snapshot.cameraMode === 'interior') ctx.passengerInteriorRig.update(snapshot, dtSec, ctx.settings.language);
  }
}

function syncActivePlayerTrainRig(
  ctx: ISceneRendererContext, snapshot: ISimulationSnapshot, frame: AlignmentSample, rollRad: number, dtSec: number,
): void {
  const rig = ctx.playerTrainRig;
  if (!rig) return;
  const handover = snapshot.crewHandover;
  const handoverOffsetM = handover?.active ? handover.incomingTrainOffsetM : 0;
  const trainPosM = snapshot.kinematics.positionM + handoverOffsetM;
  const trainFrame = Math.abs(handoverOffsetM) > 0.01 ? ctx.alignment.sample(trainPosM) : frame;
  rig.group.rotation.order = 'YXZ';
  rig.group.position.set(trainFrame.x, trainFrame.y, trainFrame.z);
  rig.group.rotation.set(trainFrame.pitch, trainFrame.yaw, rollRad * 0.85);
  if (rig.group.visible) {
    rig.applyArticulatedPose?.(computeArticulatedConsistPose(ctx.alignment, trainPosM, 1, 0));
    rig.setIsolatedDoorCars?.(snapshot.tcms.isolatedDoorCars ?? []);
    const load = snapshot.passengerLoad;
    rig.setPassengerLoad?.(load.occupancyPercent / 100, load.standingSwayRad, load.lateralSwayRad, load.matchFanRatio);
    rig.setRouteDisplay?.(snapshot, ctx.settings.language);
    rig.setDoorsOpen(snapshot.openDoorSide, dtSec);
    const proc = snapshot.turnaround.procedure;
    const markerMode =
      handover?.active && handover.phase !== 'completed'
        ? 'forward'
        : snapshot.turnaround.phase === 'switching_cab'
          ? 'reverse'
          : snapshot.turnaround.phase === 'ready_to_switch'
            ? (proc?.markerLightsConfigured ? 'reverse' : 'parked')
            : snapshot.headlightsOn
              ? 'forward'
              : 'parked';
    if (rig.setMarkerLightsMode) rig.setMarkerLightsMode(markerMode);
    else rig.setHeadlights(snapshot.headlightsOn);
    const motionSpeedMs =
      handover?.active && handover.phase === 'train_arriving'
        ? Math.max(0.5, Math.min(18, Math.abs(handoverOffsetM) * 0.35))
        : snapshot.kinematics.speedMs;
    rig.updateMotion?.(motionSpeedMs, dtSec);
  }
}

function syncTracksideEnvironmentRigs(
  ctx: ISceneRendererContext,
  atmosphere: ISceneAtmosphereController,
  snapshot: ISimulationSnapshot,
  dtSec: number,
): void {
  const posM = snapshot.kinematics.positionM;
  const isNight = snapshot.timeOfDay.id === 'night_service';
  ctx.tunnelRig?.updateCulling(posM, ACTIVE_SCENE_CULL_RANGE_M);
  ctx.tunnelRig?.syncTurnouts?.(snapshot.turnoutSwitches ?? [], dtSec, posM);
  ctx.tunnelRig?.syncHermeticGates?.(snapshot.hermeticGates, snapshot.elapsedTimeSec);
  if (ctx.settings.graphicsQuality !== 'low') ctx.tunnelRig?.updateFans?.(dtSec);
  ctx.stationsRig?.updateCulling(posM, ACTIVE_SCENE_CULL_RANGE_M);
  ctx.stationsRig?.setNightServiceMode(isNight, dtSec);
  ctx.stationsRig?.setClosedStationAlert?.(snapshot.emergencyProcedure?.closedStationIndex ?? null, dtSec);
  const dynamicTimeActive = (snapshot.dynamicCycle?.timeRate ?? 0) > 0;
  ctx.stationsRig?.updateClock(snapshot.schedule.currentClockSec, snapshot.timeOfDay.id, dynamicTimeActive);
  ctx.stationsRig?.updateSipBoards?.(snapshot, ctx.settings.language);
  ctx.stationsRig?.updateEscalators?.(dtSec);
  ctx.walkAroundRig?.update(snapshot, ctx.alignment, dtSec);
  ctx.stationDutyPropsRig?.update(snapshot, ctx.alignment, dtSec);
  ctx.adTexturePool?.update(snapshot.elapsedTimeSec, isNight, ctx.settings.language);
  ctx.passengerRig?.sync(snapshot, dtSec, ctx.passengerDensity);
  ctx.trackworkRig?.sync(snapshot.trackworkZones, ctx.alignment, dtSec, posM);
  ctx.tunnelEffectsRig?.update(snapshot, ctx.alignment, dtSec);
  ctx.nightCrewRig?.sync(snapshot, ctx.alignment, dtSec);
  ctx.handoverNpcRig?.sync(snapshot, ctx.alignment, snapshot.elapsedTimeSec);
  ctx.museumFlashRig?.update(snapshot, ctx.alignment, snapshot.elapsedTimeSec);
  ctx.turnaroundSidingRig?.update(snapshot.elapsedTimeSec, snapshot.turnaround.phase !== 'inactive');
  const effectiveOutdoor = snapshot.phase === 'title' ? 1 : snapshot.trackProfile.outdoorBlend;
  const washActive =
    snapshot.depotZone.washSprayActive ||
    snapshot.depotLatheWash?.washCyclePhase === 'washing' ||
    (snapshot.trainspotting.active && snapshot.trainspotting.isDepot);
  ctx.surfaceDepotRig?.updateWash?.(dtSec, washActive, effectiveOutdoor > 0.05, snapshot.depotLatheWash);
  ctx.tunnelEvacRampRig?.sync(
    dtSec,
    posM,
    ctx.alignment,
    snapshot.tunnelEvacuation,
    effectiveOutdoor > 0.25,
  );
  atmosphere.updateStationLights(ctx, snapshot.currentStation.station);
  atmosphere.updateSemaphoreVisuals(ctx, snapshot, dtSec);
}
