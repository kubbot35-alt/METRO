import {
  VSET_STEP_KMH,
  evaluateEcoCoastAdvisor,
  isCruiseControlSupported,
  type ICruiseControlState,
  type IEcoCoastAdvisorState,
} from '../cruiseAndEcoCoastSystem';
import type { IHomologationTestState } from '../homologationTestSystem';
import type { IControlInput, IStationProgress } from '../types';
import type { ISimulationCommandHandler } from './simulationCommandHandler';
import type { ISimulationState, ISimulationSystems } from './simulationContracts';
import { buildStationProgress, computeEffectiveSpeedLimit } from './simulationHelpers';

export function handleCruiseAndAtoInputCommands(
  state: ISimulationState,
  sys: ISimulationSystems,
  input: IControlInput,
  commands: ISimulationCommandHandler,
): void {
  if (input.toggleAtoPressed) {
    commands.toggleAto(state, sys);
  }
  if (input.cruiseUpPressed) {
    adjustCruiseTargetKmh(state, sys, VSET_STEP_KMH);
  } else if (input.cruiseDownPressed) {
    adjustCruiseTargetKmh(state, sys, -VSET_STEP_KMH);
  }
}

export function adjustCruiseTargetKmh(
  state: ISimulationState,
  sys: ISimulationSystems,
  deltaKmh: number,
): number {
  if (!isCruiseControlSupported(state.trainModel.id)) {
    sys.feedback.push('Zadajnik prędkości V-SET dostępny dla Varsovia / Inspiro / Alstom 98B', 0, 'warning');
    return 0;
  }
  const res = sys.cruiseControl.adjustTarget(deltaKmh, state.trainModel.id, state.kinematics.speedKmh);
  if (res.targetKmh > 0) {
    sys.feedback.push(`Tempomat V-SET: ${res.targetKmh} km/h (utrzymanie prędkości + rekuperacja)`, 0, 'neutral');
  } else {
    sys.feedback.push('Tempomat V-SET: WYŁĄCZONY', 0, 'neutral');
  }
  return res.targetKmh;
}

export function setCruiseTargetKmh(
  state: ISimulationState,
  sys: ISimulationSystems,
  targetKmh: number,
): number {
  const res = sys.cruiseControl.setTarget(targetKmh, state.trainModel.id, state.kinematics.speedKmh);
  return res.targetKmh;
}

export function stepHomologationSubstep(
  state: ISimulationState,
  sys: ISimulationSystems,
  dt: number,
): IHomologationTestState {
  const active = state.gameMode === 'challenge' && state.challengeId === 'homologation_test';
  const prev = sys.homologationTest.getState();
  const tcms = sys.tcms.getState();
  const dz = sys.deadZones.getState();
  const thermal = sys.brakeThermal.getState();
  const powerNotch = state.leverTarget > 0.05 ? Math.ceil(state.leverTarget * 4) : 0;
  const brakeNotch = state.leverTarget < -0.05 ? Math.ceil(Math.abs(state.leverTarget) * 5) : 0;
  const next = sys.homologationTest.step({
    active,
    trainModelId: state.trainModel.id,
    speedKmh: state.kinematics.speedKmh,
    positionM: state.kinematics.positionM,
    tractionCurrentA: Math.abs(tcms.motorCurrentA ?? 0),
    powerNotch,
    brakeNotch,
    emergencyBrakeActive: state.kinematics.emergencyBrake,
    inDeadZone: dz.activeZone !== null,
    deadZonesPassedCleanCount: dz.cleanPassesCount,
    discTempC: thermal.discTempC,
    dtSec: dt,
  });
  notifyHomologationStageProgress(state, sys, prev, next);
  return next;
}

function notifyHomologationStageProgress(
  state: ISimulationState,
  sys: ISimulationSystems,
  prev: IHomologationTestState,
  next: IHomologationTestState,
): void {
  if (!next.active) return;
  if (!prev.stage1Done && next.stage1Done) {
    state.score += 120;
    sys.feedback.push(
      `Homologacja Etap 1/3 OK: 0→80 km/h w ${next.accel0To80Sec}s (Imax ${next.peakStartCurrentA}A) — wykonaj próbę hamowania 80→0 km/h!`,
      120,
      'success',
    );
  } else if (!prev.stage2Done && next.stage2Done) {
    state.score += 150;
    sys.feedback.push(
      `Homologacja Etap 2/3 OK: Droga hamowania ${next.brakingDistanceM} m (${next.meanDecelMs2} m/s²) — przejedź strefę martwą 750V!`,
      150,
      'success',
    );
  } else if (!prev.certificateIssued && next.certificateIssued) {
    state.score += 250;
    sys.feedback.push(
      `CERTYFIKAT HOMOLOGACJI WYDANY (${next.certificateCode})! Wszystkie 3 próby zaliczone (+250 pkt / +350 XP)`,
      250,
      'success',
    );
  }
}

export function buildCruiseEcoHomologationSnapshot(
  state: ISimulationState,
  sys: ISimulationSystems,
  currentStation?: IStationProgress,
  speedLimitKmh?: number,
): {
  readonly cruiseControl: ICruiseControlState;
  readonly ecoCoast: IEcoCoastAdvisorState;
  readonly homologationTest: IHomologationTestState;
} {
  const station = currentStation ?? buildStationProgress(state);
  const limit = speedLimitKmh ?? computeEffectiveSpeedLimit(state, sys);
  const sample = state.alignment.sample(state.kinematics.positionM);
  const dz = sys.deadZones.getState();
  const cruiseControl = sys.cruiseControl.step({
    trainModelId: state.trainModel.id,
    speedKmh: state.kinematics.speedKmh,
    gradeFraction: sample.gradeFraction,
    sop2CeilingKmh: limit,
    doorState: state.doorState,
    emergencyBrakeActive: state.kinematics.emergencyBrake,
    inDeadZone: dz.activeZone !== null,
    atoEnabled: state.atoEnabled,
  });
  const powerNotch = state.leverTarget > 0.05 ? Math.ceil(state.leverTarget * 4) : 0;
  const brakeNotch = state.leverTarget < -0.05 ? Math.ceil(Math.abs(state.leverTarget) * 5) : 0;
  const ecoCoast = evaluateEcoCoastAdvisor({
    speedKmh: state.kinematics.speedKmh,
    distanceToStationM: station.distanceToTargetM,
    gradeFraction: sample.gradeFraction,
    consistMassTons: Math.round(state.trainModel.physics.massKg / 1000),
    powerNotch,
    brakeNotch,
    inStopZone: station.inStopZone,
    boarded: station.boarded,
  });
  return {
    cruiseControl,
    ecoCoast,
    homologationTest: sys.homologationTest.getState(),
  };
}
