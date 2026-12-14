import * as THREE from 'three';
import { ACTIVE_SCENE_CULL_RANGE_M, isWithinCullingRange } from '../../domain/routeVariant';
import {
  evaluatePlatformPassengerBehavior,
  type IPlatformPassengerPhaseResult,
} from '../../domain/stationLifeAiSync';
import { computeEffectivePassengers } from '../../domain/timeOfDayCatalog';
import type { ISimulationSnapshot } from '../../domain/types';
import {
  applyWaitingPassengerPose,
  computeStationCrowdMultiplier,
  isInterchangeHubStation,
} from './interchangeCrowdBehavior';
import {
  PLATFORM_TOP_Y,
  type IAlightingPassengerUnit,
  type IArticulatedPassengerRig,
  type IPassengerAssets,
  type IPassengerUnit,
  type IStationCrowd,
} from './passengerMeshFactory';

function setPassengerLimbPose(rig: IArticulatedPassengerRig, swingRad: number): void {
  rig.leftLeg.rotation.x = swingRad;
  rig.rightLeg.rotation.x = -swingRad;
  rig.leftArm.rotation.x = -swingRad * 0.72;
  rig.rightArm.rotation.x = swingRad * 0.72;
}

function syncCrowdFanOutfits(crowd: IStationCrowd, isFanStation: boolean, assets?: IPassengerAssets): void {
  if (!assets || crowd.appliedFanMode === isFanStation) return;
  crowd.appliedFanMode = isFanStation;
  const applyUnits = (list: readonly IArticulatedPassengerRig[]) => {
    for (let i = 0; i < list.length; i += 1) {
      const u = list[i];
      const mat = isFanStation ? assets.fanCoatMats[u.coatIdx % assets.fanCoatMats.length] : assets.coatMats[u.coatIdx];
      u.torsoMesh.material = mat;
      u.leftArmMesh.material = mat;
      u.rightArmMesh.material = mat;
    }
  };
  applyUnits(crowd.playerUnits);
  applyUnits(crowd.alightingUnits);
  applyUnits(crowd.oppositeUnits);
}

export function syncStationCrowds(
  crowds: readonly IStationCrowd[],
  snapshot: ISimulationSnapshot,
  walkClock: number,
  dtSec: number,
  densityMultiplier: number,
  assets?: IPassengerAssets,
): void {
  const playerPosM = snapshot.kinematics.positionM;
  if (snapshot.challenge?.skipStations || snapshot.nightInspection.active || snapshot.timeOfDay.passengerMultiplier <= 0) {
    crowds.forEach((c) => { c.stationGroup.visible = false; });
    return;
  }
  const baseMult = snapshot.timeOfDay.passengerMultiplier * Math.max(0.25, Math.min(1, densityMultiplier));
  const surge = snapshot.challenge?.stationSurge;
  const isFreshRun = snapshot.stationsServed === 0 && snapshot.currentStation.stationIndex === 0 && playerPosM < 5 && snapshot.doorState === 'closed';
  if (isFreshRun) { resetAllCrowds(crowds, baseMult, playerPosM, surge?.stationName, surge?.waitingMultiplier, assets); return; }
  for (let i = 0; i < crowds.length; i += 1) {
    const crowd = crowds[i];
    const isFan = Boolean(surge && crowd.stationName === surge.stationName);
    syncCrowdFanOutfits(crowd, isFan, assets);
    const mult = computeStationCrowdMultiplier(baseMult, crowd.stationName, surge?.stationName, surge?.waitingMultiplier);
    updateSingleStationCrowd(crowd, snapshot, walkClock, dtSec, mult, playerPosM);
  }
}

function updateSingleStationCrowd(
  crowd: IStationCrowd,
  snapshot: ISimulationSnapshot,
  walkClock: number,
  dtSec: number,
  mult: number,
  playerPosM: number,
): void {
  const inRange = isWithinCullingRange(crowd.stationDistanceM, playerPosM, ACTIVE_SCENE_CULL_RANGE_M);
  if (crowd.stationGroup.visible !== inRange) crowd.stationGroup.visible = inRange;
  if (!inRange) return;
  if (snapshot.emergencyProcedure?.closedStationIndex === crowd.stationIndex) {
    crowd.playerUnits.forEach((u) => { u.group.visible = false; });
    crowd.alightingUnits.forEach((u) => { u.group.visible = false; });
    crowd.oppositeUnits.forEach((u) => { u.group.visible = false; });
    return;
  }
  const activeIdx = snapshot.currentStation.stationIndex;
  const isInterchange = isInterchangeHubStation(crowd.stationName);
  if (crowd.stationIndex < activeIdx && !crowd.cleared) {
    crowd.cleared = true;
    crowd.playerUnits.forEach((u) => { u.group.visible = false; });
  } else if (crowd.stationIndex === activeIdx) {
    const doorsOpen = snapshot.doorState === 'open';
    const doorWarningActive = snapshot.announcement?.kind === 'door_closing';
    const phaseState = evaluatePlatformPassengerBehavior({
      trainDistanceToStopM: crowd.stationDistanceM - playerPosM,
      trainSpeedMs: snapshot.kinematics.speedMs,
      doorsOpen,
      boardingCompleted: snapshot.boardingCompletedForCurrent,
      doorWarningActive,
    });
    updateUnitGroup(crowd.playerUnits, crowd.baseWaiting, mult, doorsOpen, snapshot.boardingCompletedForCurrent, snapshot.boardingProgress, walkClock, isInterchange, phaseState);
    updateAlightingGroup(crowd.alightingUnits, crowd.baseWaiting, mult, doorsOpen, snapshot.boardingProgress, walkClock);
  }
  updateOppositePlatformCrowd(crowd, snapshot, walkClock, dtSec, mult, isInterchange);
}

function updateOppositePlatformCrowd(
  crowd: IStationCrowd, snapshot: ISimulationSnapshot, walkClock: number, dtSec: number, mult: number, isInterchange: boolean,
): void {
  const oncoming = snapshot.oncomingTrain;
  const aiAtThisStation = oncoming.active && oncoming.stationIndex === crowd.stationIndex && oncoming.doorsOpen;
  if (aiAtThisStation) {
    crowd.aiBoardingProgress = Math.min(1, crowd.aiBoardingProgress + dtSec * 0.25);
    const boardPhase = evaluatePlatformPassengerBehavior({
      trainDistanceToStopM: 0,
      trainSpeedMs: 0,
      doorsOpen: true,
      boardingCompleted: crowd.aiBoardingProgress >= 1,
      doorWarningActive: false,
    });
    updateUnitGroup(crowd.oppositeUnits, crowd.baseWaiting * 0.65, mult, true, crowd.aiBoardingProgress >= 1, crowd.aiBoardingProgress, walkClock, isInterchange, boardPhase);
    if (crowd.aiBoardingProgress >= 1) crowd.aiCleared = true;
    return;
  }
  if (crowd.aiCleared) return;
  const oppDistToStop = oncoming.active ? oncoming.positionM - (crowd.stationDistanceM - 116) : 999;
  const oppPhase = evaluatePlatformPassengerBehavior({
    trainDistanceToStopM: oppDistToStop,
    trainSpeedMs: oncoming.active ? oncoming.speedMs : 25,
    doorsOpen: false,
    boardingCompleted: false,
    doorWarningActive: oncoming.active && oncoming.stationIndex === crowd.stationIndex && oncoming.mode === 'station-departing',
  });
  const oppActiveCount = Math.min(crowd.oppositeUnits.length, Math.max(3, computeEffectivePassengers(Math.round(crowd.baseWaiting * 0.65), mult)));
  for (let j = 0; j < crowd.oppositeUnits.length; j += 1) {
    const u = crowd.oppositeUnits[j];
    u.group.visible = j < oppActiveCount;
    if (u.group.visible) applyStagedWaitingPose(u, walkClock, isInterchange, oppPhase);
  }
}

function applyStagedWaitingPose(
  u: IPassengerUnit,
  walkClock: number,
  isInterchange: boolean,
  phaseState: IPlatformPassengerPhaseResult,
): void {
  if (phaseState.phase === 'approach_doors') {
    const stepX = THREE.MathUtils.lerp(u.waitX, u.doorEntryX, phaseState.approachBlend * 0.42);
    const stepZ = THREE.MathUtils.lerp(u.baseZ, u.targetDoorZ, phaseState.approachBlend * 0.55);
    const walkPhase = walkClock * 6.4 + u.phaseOffset;
    const moving = phaseState.approachBlend > 0.06 && phaseState.approachBlend < 0.96;
    u.group.position.set(stepX, PLATFORM_TOP_Y + (moving ? Math.abs(Math.sin(walkPhase)) * 0.025 : 0), stepZ);
    u.group.rotation.y = phaseState.trackIncomingTrain ? u.faceYaw + (u.faceYaw >= 0 ? -0.35 : 0.35) : u.faceYaw;
    setPassengerLimbPose(u, moving ? Math.sin(walkPhase) * 0.24 : 0);
    return;
  }
  if (phaseState.phase === 'step_back_warning') {
    const awaySign = Math.sign(u.waitX - u.doorEntryX) || 1;
    u.group.position.set(u.waitX + awaySign * 0.28, PLATFORM_TOP_Y, u.baseZ);
    u.group.rotation.y = u.faceYaw;
    setPassengerLimbPose(u, 0);
    return;
  }
  applyWaitingPassengerPose(u, walkClock, isInterchange, setPassengerLimbPose);
}

function updateUnitGroup(
  units: readonly IPassengerUnit[], baseWaiting: number, multiplier: number,
  doorsOpen: boolean, completed: boolean, progress: number, walkClock: number, isInterchange: boolean,
  phaseState: IPlatformPassengerPhaseResult,
): void {
  const activeCount = Math.min(units.length, computeEffectivePassengers(Math.round(baseWaiting), multiplier));
  for (let i = 0; i < units.length; i += 1) {
    const u = units[i];
    if (i >= activeCount || completed || (doorsOpen && progress >= u.endProgress)) { u.group.visible = false; continue; }
    if (!doorsOpen || progress <= u.startProgress) {
      u.group.visible = true;
      applyStagedWaitingPose(u, walkClock, isInterchange, phaseState);
      continue;
    }
    const moveT = (progress - u.startProgress) / Math.max(0.01, u.endProgress - u.startProgress);
    const startX = THREE.MathUtils.lerp(u.waitX, u.doorEntryX, 0.42);
    const startZ = THREE.MathUtils.lerp(u.baseZ, u.targetDoorZ, 0.55);
    const nextX = THREE.MathUtils.lerp(startX, u.doorEntryX, moveT);
    const nextZ = THREE.MathUtils.lerp(startZ, u.targetDoorZ, Math.min(1, moveT * 1.15));
    const phase = walkClock * 10.5 + u.phaseOffset;
    u.group.visible = true;
    u.group.position.set(nextX, PLATFORM_TOP_Y + Math.abs(Math.sin(phase)) * 0.048, nextZ);
    u.group.rotation.y = Math.atan2(u.doorEntryX - startX, u.targetDoorZ - startZ);
    setPassengerLimbPose(u, Math.sin(phase) * 0.42);
  }
}

function updateAlightingGroup(
  units: readonly IAlightingPassengerUnit[], baseWaiting: number, multiplier: number,
  doorsOpen: boolean, progress: number, walkClock: number,
): void {
  const alightingCount = Math.min(units.length, Math.max(2, Math.round(computeEffectivePassengers(baseWaiting, multiplier) * 0.25)));
  for (let i = 0; i < units.length; i += 1) {
    const u = units[i];
    if (i >= alightingCount || (!doorsOpen && progress <= 0.01) || progress < u.startProgress) {
      u.group.visible = false;
      continue;
    }
    const walkT = Math.min(1, (progress - u.startProgress) / Math.max(0.01, u.endProgress - u.startProgress));
    const nextX = THREE.MathUtils.lerp(u.doorEntryX, u.disperseX, walkT);
    const nextZ = THREE.MathUtils.lerp(u.doorZ, u.disperseZ, walkT);
    const phase = walkClock * 10.2 + u.phaseOffset;
    const walking = walkT < 0.99;
    u.group.visible = true;
    u.group.position.set(nextX, PLATFORM_TOP_Y + (walking ? Math.abs(Math.sin(phase)) * 0.045 : 0), nextZ);
    u.group.rotation.y = Math.atan2(u.disperseX - u.doorEntryX, u.disperseZ - u.doorZ);
    setPassengerLimbPose(u, walking ? Math.sin(phase) * 0.4 : 0);
  }
}

function resetAllCrowds(
  crowds: readonly IStationCrowd[], baseMult: number, playerPosM: number,
  surgeStation?: string, surgeMult = 1, assets?: IPassengerAssets,
): void {
  for (let i = 0; i < crowds.length; i += 1) {
    const crowd = crowds[i];
    const isFan = Boolean(surgeStation && crowd.stationName === surgeStation);
    syncCrowdFanOutfits(crowd, isFan, assets);
    const mult = computeStationCrowdMultiplier(baseMult, crowd.stationName, surgeStation, surgeMult);
    crowd.stationGroup.visible = isWithinCullingRange(crowd.stationDistanceM, playerPosM, ACTIVE_SCENE_CULL_RANGE_M);
    const activeCount = Math.min(crowd.playerUnits.length, computeEffectivePassengers(crowd.baseWaiting, mult));
    const oppCount = Math.min(crowd.oppositeUnits.length, Math.max(3, computeEffectivePassengers(Math.round(crowd.baseWaiting * 0.65), mult)));
    crowd.cleared = false;
    crowd.aiBoardingProgress = 0;
    crowd.aiCleared = false;
    crowd.playerUnits.forEach((u, j) => { u.group.visible = j < activeCount; u.group.position.set(u.waitX, PLATFORM_TOP_Y, u.baseZ); setPassengerLimbPose(u, 0); });
    crowd.alightingUnits.forEach((u) => { u.group.visible = false; u.group.position.set(u.doorEntryX, PLATFORM_TOP_Y, u.doorZ); setPassengerLimbPose(u, 0); });
    crowd.oppositeUnits.forEach((u, j) => { u.group.visible = j < oppCount; u.group.position.set(u.waitX, PLATFORM_TOP_Y, u.baseZ); setPassengerLimbPose(u, 0); });
  }
}
