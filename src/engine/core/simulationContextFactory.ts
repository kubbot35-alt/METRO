import { ModeRulesCoordinator, type IModeRulesCoordinator } from '../../domain/simulation/modeRulesCoordinator';
import type { ISpeedLimitZone, IStationSpec, ITrainPhysicsModel } from '../../domain/types';
import { getLineTrackAlignment } from '../tracks/trackAlignment';
import {
  CabAndElectricalCommandCoordinator,
  type ICabAndElectricalCommandCoordinator,
} from './cabAndElectricalCommandCoordinator';
import { ControlStepCoordinator } from './controlStepCoordinator';
import { DoorBoardingCoordinator } from './doorBoardingCoordinator';
import type { ISimulationState, ISimulationSystems } from './runtimeContracts';
import {
  SessionLifecycleCoordinator,
  type ISessionLifecycleCoordinator,
} from './sessionLifecycleCoordinator';
import {
  SimulationCommandHandler,
  type ISimulationCommandHandler,
} from './simulationCommandHandler';
import { buildDefaultSystems, createInitialSimulationState } from './simulationState';
import {
  SimulationStepPipeline,
  type ISimulationStepPipeline,
} from './simulationStepPipeline';
import { SnapshotAssembler, type ISnapshotAssembler } from './snapshotAssembler';
import type { IScoringEvaluator } from './snapshotSlices';

export interface IMetroSimulationCollaborators {
  readonly modeRules?: IModeRulesCoordinator;
  readonly commands?: ISimulationCommandHandler;
  readonly lifecycle?: ISessionLifecycleCoordinator;
  readonly cabAndElectrical?: ICabAndElectricalCommandCoordinator;
  readonly pipeline?: ISimulationStepPipeline;
  readonly snapshotAssembler?: ISnapshotAssembler;
}

export interface IEngineRuntimeContext {
  readonly sys: ISimulationSystems;
  readonly state: ISimulationState;
  readonly modeRules: IModeRulesCoordinator;
  readonly commands: ISimulationCommandHandler;
  readonly lifecycle: ISessionLifecycleCoordinator;
  readonly cabAndElectrical: ICabAndElectricalCommandCoordinator;
  readonly pipeline: ISimulationStepPipeline;
  readonly snapshotAssembler: ISnapshotAssembler;
}

export function createEngineRuntimeContext(
  physics: ITrainPhysicsModel,
  scoring: IScoringEvaluator,
  stations: readonly IStationSpec[],
  speedZones: readonly ISpeedLimitZone[],
  overrides: Partial<ISimulationSystems>,
  collaborators?: IMetroSimulationCollaborators,
): IEngineRuntimeContext {
  const sys = buildDefaultSystems(physics, scoring, stations, overrides);
  const state = createInitialSimulationState(stations, speedZones);
  const modeRules = collaborators?.modeRules ?? new ModeRulesCoordinator();
  const commands = collaborators?.commands ?? new SimulationCommandHandler();
  const lifecycle = collaborators?.lifecycle ?? new SessionLifecycleCoordinator();
  const cabAndElectrical = collaborators?.cabAndElectrical ?? new CabAndElectricalCommandCoordinator();
  const pipeline =
    collaborators?.pipeline ??
    new SimulationStepPipeline(new ControlStepCoordinator(), new DoorBoardingCoordinator(), modeRules, commands);
  const snapshotAssembler = collaborators?.snapshotAssembler ?? new SnapshotAssembler();
  sys.traffic.setStations?.(stations);
  sys.leadingTrain.setStations(stations);
  sys.turnaround.setStations(stations);
  state.alignment = getLineTrackAlignment(state.line.id, stations);
  sys.deadZones.configureRoute(state.line.id, stations, state.alignment.hasSurfaceStart);
  sys.hermeticGates.configureForRoute(state.line.id, stations);
  sys.physics.setConfig?.(state.trainModel.physics);
  return {
    sys,
    state,
    modeRules,
    commands,
    lifecycle,
    cabAndElectrical,
    pipeline,
    snapshotAssembler,
  };
}
