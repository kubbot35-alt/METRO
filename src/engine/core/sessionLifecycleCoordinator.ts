import { ACADEMY_LINE_SPEC } from '../../domain/academySystem';
import { sliceOutboundLineForFullShift } from '../../domain/fullShiftSystem';
import type { ICustomScenarioSpec } from '../../domain/scenarioStudioTypes';
import { applyColdDarkOnSessionStart } from '../../domain/simulation/coldDarkStepHelper';
import { applyCustomScenarioPresetToState } from '../../domain/simulation/customScenarioStepHelper';
import { applyExamPresetToState } from '../../domain/simulation/examStepHelper';
import {
  applyCrewHandoverOnSessionStart,
  applyLiveWarsawClockConfig,
} from '../../domain/simulation/handoverAndGatesHelper';
import type { IModeRulesCoordinator } from '../../domain/simulation/modeRulesCoordinator';
import { startStationDutySession } from '../../domain/simulation/stationDutyStepHelper';
import { applyStoryScenarioPresetToState } from '../../domain/simulation/storyScenarioStepHelper';
import type { ExamId, GameModeId, IMetroLineSpec, StoryScenarioId } from '../../domain/types';
import { getMetroLineSpec } from '../stations';
import { canEnableAtoForMode } from '../systems/atoSystem';
import type { ISimulationState, ISimulationSystems } from './runtimeContracts';
import type { ISimulationCommandHandler } from './simulationCommandHandler';
import {
  resetRunMetrics,
  resetSubsystemControllers,
  resolveInitialTrainPositionM,
} from './simulationState';

export interface ISessionLifecycleCoordinator {
  setMetroLineSpec(
    state: ISimulationState,
    sys: ISimulationSystems,
    modeRules: IModeRulesCoordinator,
    nextLine: IMetroLineSpec,
  ): void;
  setGameMode(
    state: ISimulationState,
    sys: ISimulationSystems,
    modeRules: IModeRulesCoordinator,
    mode: GameModeId,
  ): void;
  setExam(
    state: ISimulationState,
    sys: ISimulationSystems,
    modeRules: IModeRulesCoordinator,
    examId: ExamId,
  ): void;
  startStoryScenario(
    state: ISimulationState,
    sys: ISimulationSystems,
    modeRules: IModeRulesCoordinator,
    commands: ISimulationCommandHandler,
    scenarioId: StoryScenarioId,
  ): void;
  startCustomScenario(
    state: ISimulationState,
    sys: ISimulationSystems,
    modeRules: IModeRulesCoordinator,
    commands: ISimulationCommandHandler,
    spec: ICustomScenarioSpec,
  ): void;
  start(
    state: ISimulationState,
    sys: ISimulationSystems,
    modeRules: IModeRulesCoordinator,
    commands: ISimulationCommandHandler,
  ): void;
  reset(
    state: ISimulationState,
    sys: ISimulationSystems,
    modeRules: IModeRulesCoordinator,
  ): void;
}

export class SessionLifecycleCoordinator implements ISessionLifecycleCoordinator {
  public setMetroLineSpec(
    state: ISimulationState,
    sys: ISimulationSystems,
    modeRules: IModeRulesCoordinator,
    nextLine: IMetroLineSpec,
  ): void {
    state.fullShiftBaseLine = nextLine;
    const effective = state.gameMode === 'full_shift' ? sliceOutboundLineForFullShift(nextLine) : nextLine;
    modeRules.applyLineSpec(state, sys, effective);
    modeRules.applyActiveModeOverrides(state, sys);
  }

  public setGameMode(
    state: ISimulationState,
    sys: ISimulationSystems,
    modeRules: IModeRulesCoordinator,
    mode: GameModeId,
  ): void {
    const prevMode = state.gameMode;
    state.gameMode = mode;
    state.sop2SandboxOverride = false;
    if (!canEnableAtoForMode(mode)) {
      state.atoEnabled = false;
      state.atoStatus = 'off';
    } else if (mode === 'passenger') {
      state.atoEnabled = true;
      state.cameraMode = 'interior';
      sys.ato.reset();
    }
    if (mode === 'trainspotting') {
      state.cameraMode = 'station';
      state.atoEnabled = false;
    }
    if (mode === 'academy' && state.line.id !== ACADEMY_LINE_SPEC.id) {
      this.setMetroLineSpec(state, sys, modeRules, ACADEMY_LINE_SPEC);
      return;
    }
    if (mode === 'exam') {
      applyExamPresetToState(state, sys, state.examId, (l) => modeRules.applyLineSpec(state, sys, l));
      modeRules.applyActiveModeOverrides(state, sys);
      return;
    }
    if (mode === 'full_shift') {
      const base = state.fullShiftBaseLine ?? state.line;
      state.fullShiftBaseLine = base;
      if (base.hasSurfaceStart) state.depotHallStart = true;
      modeRules.applyLineSpec(state, sys, sliceOutboundLineForFullShift(base));
    } else if (prevMode === 'full_shift' && state.fullShiftBaseLine) {
      modeRules.applyLineSpec(state, sys, state.fullShiftBaseLine);
    }
    modeRules.applyActiveModeOverrides(state, sys);
  }

  public setExam(
    state: ISimulationState,
    sys: ISimulationSystems,
    modeRules: IModeRulesCoordinator,
    examId: ExamId,
  ): void {
    state.examId = examId;
    if (state.gameMode !== 'exam') return;
    applyExamPresetToState(state, sys, examId, (l) => modeRules.applyLineSpec(state, sys, l));
    modeRules.applyActiveModeOverrides(state, sys);
  }

  public startStoryScenario(
    state: ISimulationState,
    sys: ISimulationSystems,
    modeRules: IModeRulesCoordinator,
    commands: ISimulationCommandHandler,
    scenarioId: StoryScenarioId,
  ): void {
    applyStoryScenarioPresetToState(state, sys, scenarioId, (l) => modeRules.applyLineSpec(state, sys, l));
    modeRules.applyActiveModeOverrides(state, sys);
    this.start(state, sys, modeRules, commands);
  }

  public startCustomScenario(
    state: ISimulationState,
    sys: ISimulationSystems,
    modeRules: IModeRulesCoordinator,
    commands: ISimulationCommandHandler,
    spec: ICustomScenarioSpec,
  ): void {
    applyCustomScenarioPresetToState(state, sys, spec, (l) => modeRules.applyLineSpec(state, sys, l));
    modeRules.applyActiveModeOverrides(state, sys);
    this.start(state, sys, modeRules, commands);
  }

  public start(
    state: ISimulationState,
    sys: ISimulationSystems,
    modeRules: IModeRulesCoordinator,
    commands: ISimulationCommandHandler,
  ): void {
    if (state.phase === 'gameover') {
      this.reset(state, sys, modeRules);
    }
    if (state.gameMode === 'exam') {
      applyExamPresetToState(state, sys, state.examId, (l) => modeRules.applyLineSpec(state, sys, l));
    }
    if (state.gameMode === 'full_shift') {
      const base = state.fullShiftBaseLine ?? state.line;
      state.fullShiftBaseLine = base;
      if (base.hasSurfaceStart) state.depotHallStart = true;
      modeRules.applyLineSpec(state, sys, sliceOutboundLineForFullShift(base));
    }
    if (state.gameMode === 'challenge' && state.challengeId === 'depot_shunting') {
      if (!state.line.hasSurfaceStart) {
        modeRules.applyLineSpec(state, sys, getMetroLineSpec('M1'));
      }
      state.depotHallStart = true;
      modeRules.applyLineSpec(state, sys, state.line);
      sys.depotLatheWash.reset(62, true);
      sys.fleetMaintenance.updateWheelCondition?.(state.trainModel.id, 62);
    }
    if (state.gameMode === 'academy') {
      sys.lighting.setHeadlightMode('off');
      sys.academy.reset();
    }
    if (state.gameMode === 'passenger') {
      state.cameraMode = 'interior';
      state.atoEnabled = true;
      sys.ato.reset();
      sys.passengerFreeRoam.reset('onboard_seated');
    } else if (state.gameMode === 'trainspotting') {
      state.cameraMode = 'station';
      state.atoEnabled = false;
      commands.setTrainspottingSpotIndex(state, sys, state.trainspottingSpotIndex);
    } else if (!canEnableAtoForMode(state.gameMode)) {
      state.atoEnabled = false;
      state.atoStatus = 'off';
    }
    applyColdDarkOnSessionStart(state, sys);
    if (state.gameMode !== 'trainspotting' && state.phase === 'title') {
      state.kinematics = { ...state.kinematics, positionM: resolveInitialTrainPositionM(state) };
    }
    if (state.liveWarsawClock) {
      applyLiveWarsawClockConfig(state, sys, true);
    }
    state.challengeOutcome = null;
    modeRules.applyActiveModeOverrides(state, sys);
    applyCrewHandoverOnSessionStart(state, sys);
    if (state.gameMode === 'challenge' && state.challengeId === 'rescue_vistula_m2') {
      const stadion = state.stations.find((st) => st.name.includes('Stadion Narodowy'));
      if (stadion) {
        state.kinematics = { ...state.kinematics, positionM: Math.max(0, stadion.distanceM - 40) };
        sys.rescueTowing.configure(true, state.stations, state.kinematics.positionM, 'vistula_m2');
      }
    }
    if (state.gameMode === 'challenge' && state.challengeId === 'tunnel_evacuation') {
      const firstDist = state.stations[0]?.distanceM ?? 550;
      state.kinematics = { ...state.kinematics, positionM: Math.max(120, firstDist - 220), speedMs: 0, speedKmh: 0 };
      sys.intercomEvac.startTunnelEvacuationCrisis();
    }
    if (state.gameMode === 'station_duty') {
      startStationDutySession(state, sys);
    }
    state.phase = 'playing';
  }

  public reset(
    state: ISimulationState,
    sys: ISimulationSystems,
    modeRules: IModeRulesCoordinator,
  ): void {
    if (state.gameMode === 'full_shift' && state.fullShiftBaseLine) {
      modeRules.applyLineSpec(state, sys, sliceOutboundLineForFullShift(state.fullShiftBaseLine));
    } else if (state.gameMode === 'exam') {
      applyExamPresetToState(state, sys, state.examId, (l) => modeRules.applyLineSpec(state, sys, l));
    }
    resetRunMetrics(state);
    resetSubsystemControllers(state, sys);
    modeRules.applyActiveModeOverrides(state, sys);
  }
}
