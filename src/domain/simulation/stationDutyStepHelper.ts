import { getStationPlatformSide } from '../trackGeometry';
import type { IAudioEvents } from '../types';
import type { ISimulationState, ISimulationSystems } from './simulationContracts';
import { createIdleAudioEvents } from './simulationHelpers';
import { buildWalkAroundContext } from './walkAroundAndRadioStepHelper';

function ensureSomLeadingTrain(
  sys: ISimulationSystems,
  targetDistM: number,
  nonStopPass: boolean,
): void {
  sys.leadingTrain.setEnabled(true);
  const lead = sys.leadingTrain.getState();
  const outOfRange = !lead.active || lead.positionM > targetDistM + 240 || lead.positionM < targetDistM - 280;
  if (outOfRange) {
    const spawnM = Math.max(-110, targetDistM - 95);
    sys.leadingTrain.forcePosition?.(spawnM, nonStopPass ? 16.5 : 13.5);
  }
}

function ensureSomOncomingTrain(
  state: ISimulationState,
  sys: ISimulationSystems,
  targetDistM: number,
  stationIndex: number,
  nonStopPass: boolean,
): void {
  const oncoming = sys.traffic.getState();
  const outOfRange = !oncoming.active || oncoming.positionM < targetDistM - 240 || oncoming.positionM > targetDistM + 340;
  if (!outOfRange) return;
  const st = stationIndex >= 0 ? state.stations[stationIndex] : undefined;
  if (!nonStopPass && st && sys.traffic.forceSpawnAtStation) {
    sys.traffic.forceSpawnAtStation(st, stationIndex, true);
  } else {
    sys.traffic.forceSpawnAhead?.(targetDistM + 110);
  }
}

export function startStationDutySession(state: ISimulationState, sys: ISimulationSystems): void {
  const idx = Math.max(0, Math.min(state.stations.length - 1, state.stationDutyStationIndex));
  const station = state.stations[idx] ?? state.stations[0];
  if (!station) return;
  const platformSide = getStationPlatformSide(station);
  state.stationIndex = idx;
  state.cameraMode = 'cab';
  state.atoEnabled = false;
  state.kinematics = {
    ...state.kinematics,
    positionM: station.distanceM,
    speedMs: 0,
    speedKmh: 0,
    throttle: 0,
    serviceBrake: 0,
    emergencyBrake: false,
  };
  sys.stationDuty.start(state.line.id, idx, station.name, station.distanceM, platformSide);
  sys.walkAround.forceEnterSomStation(platformSide);
  sys.feedback.push(
    `Patrol SOM aktywny na stacji ${station.name} (${state.line.id}) — WSAD ruch, [F] latarka, [E] interakcja, [R] radio OCC`,
    0,
    'success',
  );
}

export function stepStationDutySimulation(
  state: ISimulationState,
  sys: ISimulationSystems,
  dt: number,
): IAudioEvents {
  const dutyState = sys.stationDuty.getState();
  if (!dutyState.active) {
    startStationDutySession(state, sys);
  }
  const activeDuty = sys.stationDuty.getState();
  const focusPosM = activeDuty.stationDistanceM;
  state.stationIndex = activeDuty.stationIndex;
  state.kinematics = {
    ...state.kinematics,
    positionM: focusPosM,
    speedMs: 0,
    speedKmh: 0,
    throttle: 0,
    serviceBrake: 0,
    emergencyBrake: false,
  };

  const nonStopPass = activeDuty.nonStopPassActive;
  ensureSomLeadingTrain(sys, focusPosM, nonStopPass);
  ensureSomOncomingTrain(state, sys, focusPosM, activeDuty.stationIndex, nonStopPass);

  const prevLeadDoors = sys.leadingTrain.getState().doorsOpen;
  const prevOnDoors = sys.traffic.getState().doorsOpen;
  sys.leadingTrain.step(focusPosM - 380, 0, sys.signals.getSignals(), dt);
  const trafficRes = sys.traffic.step(focusPosM, dt);
  sys.weather.step(
    state.alignment.hasSurfaceStart,
    focusPosM,
    state.alignment.sample(focusPosM).outdoorBlend,
    0,
    0,
    false,
    false,
    dt,
  );
  sys.cabRadio.step(dt, false);
  sys.feedback.tick(dt);

  const dutyStep = sys.stationDuty.step(dt);
  if (dutyStep.scoreDelta > 0) state.score += dutyStep.scoreDelta;
  if (dutyStep.feedbackPl) {
    sys.feedback.push(dutyStep.feedbackPl, dutyStep.scoreDelta, 'success');
  }
  if (dutyStep.completedNow) {
    state.pendingSomTaskChime = true;
  }

  const walkCtx = buildWalkAroundContext(state, sys);
  const walkStep = sys.walkAround.step(state.walkAroundMoveInput, walkCtx, dt);

  const flashlightClick = state.pendingFlashlightClick;
  const somChime = state.pendingSomTaskChime;
  const squelch = state.pendingRadioSquelch;
  state.pendingFlashlightClick = false;
  state.pendingSomTaskChime = false;
  state.pendingRadioSquelch = false;

  const nextLeadDoors = sys.leadingTrain.getState().doorsOpen;
  const nextOnDoors = sys.traffic.getState().doorsOpen;
  const doorChanged = !nonStopPass && (nextLeadDoors !== prevLeadDoors || nextOnDoors !== prevOnDoors);
  const openedNow = (nextLeadDoors && !prevLeadDoors) || (nextOnDoors && !prevOnDoors);

  return {
    ...createIdleAudioEvents(),
    passingTrainWhoosh: trafficRes.passingTrainWhoosh,
    doorToggledTo: doorChanged ? (openedNow ? 'open' : 'closed') : null,
    footstepSurface: walkStep.footstepTriggered ? walkStep.surfaceType : null,
    flashlightToggleClick: flashlightClick,
    somTaskChime: somChime,
    radioSquelchClick: squelch,
  };
}
