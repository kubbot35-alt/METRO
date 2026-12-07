import { applyCustomLiveryToTrainSpec } from '../customLiveryStorage';
import type { ICustomLiveryConfig } from '../customLiveryTypes';
import { computeDepotZoneState } from '../depotHallSystem';
import type { IFleetMaintenanceStepResult, ITrainMaintenanceRecord } from '../fleetMaintenanceTypes';
import { getTrainModelSpec } from '../trainCatalog';
import { applyLiveryToTrainSpec } from '../trainLiveryCatalog';
import type { ITrainModelSpec, TrainModelId } from '../types';
import type { ISimulationState, ISimulationSystems } from './simulationContracts';
import { buildStationProgress } from './simulationHelpers';

import type { BogiePulseKind } from '../bogieTurnoutDetector';

export interface IFleetAndTurnoutStepOutput {
  readonly switchMotorThrow: boolean;
  readonly brakeSquealIntensity: number;
  readonly washedNow: boolean;
  readonly turnoutBogiePulse: BogiePulseKind | null;
}

export function resolveTrainSpecWithLiveryAndWear(
  modelId: TrainModelId,
  state: ISimulationState,
  sys: ISimulationSystems,
): ITrainModelSpec {
  const base = getTrainModelSpec(modelId);
  const withLivery = state.customLiveryConfig && state.customLiveryConfig.trainModelId === modelId
    ? applyCustomLiveryToTrainSpec(base, state.customLiveryConfig)
    : applyLiveryToTrainSpec(base, state.selectedLiveryId);
  const dirtRatio = sys.fleetMaintenance.getWearImpact(modelId).dirtRatio;
  return {
    ...withLivery,
    visual: { ...withLivery.visual, dirtRatio },
  };
}

export function applyCustomLiveryToState(
  state: ISimulationState,
  sys: ISimulationSystems,
  config: ICustomLiveryConfig | null,
): void {
  state.customLiveryConfig = config;
  if (config) {
    state.selectedLiveryId = config.slotId;
  }
  state.trainModel = resolveTrainSpecWithLiveryAndWear(state.trainModel.id, state, sys);
}

export function performFleetTechnicalService(
  state: ISimulationState,
  sys: ISimulationSystems,
  trainModelId?: TrainModelId,
): ITrainMaintenanceRecord {
  const id = trainModelId ?? state.trainModel.id;
  const serviced = sys.fleetMaintenance.performTechnicalService(id);
  if (id === state.trainModel.id) {
    state.trainModel = resolveTrainSpecWithLiveryAndWear(id, state, sys);
    sys.weather.refillSand?.();
  }
  sys.feedback.push('Przegląd Techniczny STP Kabaty ukończony — stan taboru i piasecznica 100%!', 0, 'success');
  return serviced;
}

export function stepFleetAndTurnoutSubsystems(
  state: ISimulationState,
  sys: ISimulationSystems,
  prevPosM: number,
  sop2TriggeredNow: boolean,
  dtSec: number,
): IFleetAndTurnoutStepOutput {
  const posM = state.kinematics.positionM;
  const depotEnabled = state.depotHallStart || (state.gameMode === 'full_shift' && state.line.hasSurfaceStart);
  const depotZone = computeDepotZoneState(posM, state.kinematics.speedKmh, state.alignment.hasSurfaceStart, depotEnabled);
  const weather = sys.weather.getState();
  if (depotZone.inHall && state.kinematics.speedKmh < 0.5 && (weather.sandLevelPercent ?? 100) < 99.5) {
    sys.weather.refillSand?.();
  }
  const isSurfaceWet = state.alignment.sample(posM).outdoorBlend > 0.25 && (weather.mode === 'rain' || weather.mode === 'snow');
  const progress = buildStationProgress(state);
  const maintRes: IFleetMaintenanceStepResult = sys.fleetMaintenance.step({
    trainModelId: state.trainModel.id,
    distanceDeltaM: Math.abs(posM - prevPosM),
    speedKmh: state.kinematics.speedKmh,
    serviceBrake: state.kinematics.serviceBrake,
    emergencyBrake: state.kinematics.emergencyBrake,
    sop2InterventionNow: sop2TriggeredNow,
    isSurfaceWeatherWet: isSurfaceWet,
    inWashBay: depotZone.inWashZone,
    distanceToStationM: progress.distanceToTargetM,
    dtSec,
  });
  if (maintRes.washedNow) {
    sys.feedback.push('Myjnia automatyczna STP Kabaty: lakier i szyba czołowa 100% czyste!', 0, 'success');
  }
  const dirtRatio = sys.fleetMaintenance.getWearImpact(state.trainModel.id).dirtRatio;
  if (Math.abs((state.trainModel.visual.dirtRatio ?? 0) - dirtRatio) >= 0.02) {
    state.trainModel = { ...state.trainModel, visual: { ...state.trainModel.visual, dirtRatio } };
  }
  const turnoutRes = sys.turnoutSwitches.step({
    line: state.line,
    stations: state.stations,
    playerPositionM: posM,
    depotHallStart: state.depotHallStart,
    turnaroundPhase: sys.turnaround.getState(posM).phase,
    dtSec,
  });
  const bogieRes = sys.bogieDetector.step(prevPosM, posM, state.kinematics.speedKmh, turnoutRes.switches, dtSec);
  return {
    switchMotorThrow: turnoutRes.switchMotorTriggered,
    brakeSquealIntensity: maintRes.brakeSquealIntensity,
    washedNow: maintRes.washedNow,
    turnoutBogiePulse: bogieRes.pulse,
  };
}
