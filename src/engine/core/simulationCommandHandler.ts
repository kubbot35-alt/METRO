import { clampPassengerCarIndex, type PassengerSeatId } from '../../domain/passengerViewModel';
import type { IModeRulesCoordinator } from '../../domain/simulation/modeRulesCoordinator';
import {
  executeAdvanceTurnaroundProcedure,
  executeBeginCabSwitch,
  executeCompleteCabSwitch,
  executeConfirmLiveDispatchOrder,
  executeEnterDirectTerminusTurnaround,
  executeEnterShortTurnSiding,
  executeEnterTechnicalSidingFinish,
  executeEnterTurnaroundSiding,
  executeTurnaroundProcedureAction,
} from '../../domain/simulation/turnaroundCommandHandler';
import { buildTrainspottingSpots, clampTrainspottingWalkOffset } from '../../domain/trainspottingSystem';
import type {
  HeadlightMode,
  IMetroLineSpec,
  PaAnnouncementId,
  TimeOfDayId,
  TrainModelId,
  TurnaroundProcedureActionId,
} from '../../domain/types';
import { canEnableAtoForMode, canEnableAtoForTrainAndMode } from '../systems/atoSystem';
import { getTimeOfDaySpec } from '../systems/timeOfDayCatalog';
import { getLineTrackAlignment } from '../tracks/trackAlignment';
import { getTrainModelSpec } from '../trains/trainCatalog';
import { applyLiveryToTrainSpec } from '../trains/trainLiveryResolver';
import type { ISimulationState, ISimulationSystems } from './runtimeContracts';
import {
  buildNextSignalProgress,
  buildStationProgress,
  getActiveBoardingDurationSec,
  isFreeRideMode,
} from './simulationHelpers';
import { resolveInitialTrainPositionM } from './simulationState';

export interface ISimulationCommandHandler {
  toggleAto(state: ISimulationState, sys: ISimulationSystems): boolean;
  cycleHeadlightMode(state: ISimulationState, sys: ISimulationSystems): HeadlightMode;
  triggerPaAnnouncement(
    state: ISimulationState,
    sys: ISimulationSystems,
    id: PaAnnouncementId,
  ): { readonly accepted: boolean; readonly announcementId: number; readonly specId: PaAnnouncementId };
  enterTurnaroundSiding(state: ISimulationState, sys: ISimulationSystems): boolean;
  enterDirectTerminusTurnaround(state: ISimulationState, sys: ISimulationSystems): boolean;
  enterTechnicalSidingFinish(state: ISimulationState, sys: ISimulationSystems): boolean;
  performTurnaroundProcedureAction(
    state: ISimulationState,
    sys: ISimulationSystems,
    action: TurnaroundProcedureActionId,
  ): boolean;
  advanceTurnaroundProcedure(state: ISimulationState, sys: ISimulationSystems): boolean;
  beginCabSwitch(state: ISimulationState, sys: ISimulationSystems): boolean;
  completeCabSwitch(
    state: ISimulationState,
    sys: ISimulationSystems,
    modeRules: IModeRulesCoordinator,
    reversedLine: IMetroLineSpec,
  ): boolean;
  confirmLiveDispatchOrder(state: ISimulationState, sys: ISimulationSystems): boolean;
  enterShortTurnSiding(state: ISimulationState, sys: ISimulationSystems): boolean;
  triggerSandboxOncomingTrain(state: ISimulationState, sys: ISimulationSystems): void;
  cycleSandboxNextSignal(state: ISimulationState, sys: ISimulationSystems): void;
  applyTrainModel(state: ISimulationState, sys: ISimulationSystems, modelId: TrainModelId): void;
  applyTimeOfDay(
    state: ISimulationState,
    sys: ISimulationSystems,
    modeRules: IModeRulesCoordinator,
    timeOfDayId: TimeOfDayId,
  ): void;
  setDepotHallStart(state: ISimulationState, enabled: boolean): void;
  setPassengerSeat(state: ISimulationState, seatId: PassengerSeatId): void;
  setPassengerCarIndex(state: ISimulationState, carIndex: number): void;
  setTrainspottingSpotIndex(state: ISimulationState, sys: ISimulationSystems, spotIndex: number): void;
  stepTrainspottingWalk(state: ISimulationState, deltaM: number): void;
}

export class SimulationCommandHandler implements ISimulationCommandHandler {
  public toggleAto(state: ISimulationState, sys: ISimulationSystems): boolean {
    if (!canEnableAtoForTrainAndMode(state.gameMode, state.trainModel.id)) {
      sys.feedback.push('ATO dostępne tylko w Sandbox / trybie Pasażera', 0, 'warning');
      return false;
    }
    const supervised = !canEnableAtoForMode(state.gameMode);
    if (!state.atoEnabled && supervised && state.doorState === 'open') {
      sys.feedback.push('Zamknij drzwi [Q/E], aby odblokować start Nadzorowanego ATO', 0, 'warning');
      return false;
    }
    state.atoEnabled = !state.atoEnabled;
    if (state.atoEnabled) {
      sys.ato.reset();
      const msg = supervised
        ? 'Nadzorowane ATO aktywne (W4 ±0.3m) — czuwaj nad drzwiami [Q/E], CA/SHP [Spacja] i szlakiem'
        : 'Autopilot ATO aktywny — automatyczne prowadzenie pociągu';
      sys.feedback.push(msg, 0, 'success');
    } else {
      state.atoStatus = 'off';
      sys.feedback.push('Autopilot ATO wyłączony — przejęto sterowanie ręczne', 0, 'neutral');
    }
    return state.atoEnabled;
  }

  public cycleHeadlightMode(state: ISimulationState, sys: ISimulationSystems): HeadlightMode {
    const result = sys.lighting.step({
      playerPositionM: state.kinematics.positionM,
      speedKmh: state.kinematics.speedKmh,
      throttle: state.kinematics.throttle,
      serviceBrake: state.kinematics.serviceBrake,
      emergencyBrake: state.kinematics.emergencyBrake,
      netAccelerationMs2: state.kinematics.netAccelerationMs2,
      turnoutSwayFactor: 0,
      oncomingTrain: sys.traffic.getState(),
      toggleHeadlightsPressed: true,
      toggleCabLightPressed: false,
      dtSec: 0,
    });
    const mode = sys.lighting.getState().headlightMode;
    if (result.dimCourtesyBonusAwarded) {
      const pts = isFreeRideMode(state) ? 0 : result.courtesyBonusPoints;
      state.score = Math.max(0, state.score + pts);
      sys.feedback.push('Przygaszono długie przed pociągiem z naprzeciwka', pts, 'success');
    } else {
      sys.feedback.push(
        mode === 'high' ? 'Światła długie (drogowe)' : mode === 'low' ? 'Światła krótkie (mijania)' : 'Reflektory wyłączone',
        0,
        'neutral',
      );
    }
    return mode;
  }

  public triggerPaAnnouncement(state: ISimulationState, sys: ISimulationSystems, id: PaAnnouncementId) {
    const paxActive = sys.emergencyProcedures.getState().passengerBrakeActive;
    const result = sys.paIntercom.trigger(id, {
      doorState: state.doorState,
      boardingCompleted: state.boardingCompleted,
      timeOfDayId: state.timeOfDay.id,
      speedKmh: state.kinematics.speedKmh,
      nextSignal: buildNextSignalProgress(state, sys),
      weatherMode: sys.weather.getState().mode,
      stationIndex: state.stationIndex,
      passengerBrakeActive: paxActive,
    });
    if (!result.accepted) return { accepted: false, announcementId: 0, specId: id };
    if (id === 'passenger_ebrake_check' && paxActive) sys.emergencyProcedures.acknowledgePassengerBrakeViaPa();
    let photocellClearedMsg: string | null = null;
    if (id === 'stand_clear_doors') {
      const cleared = sys.incidents.clearPhotocellViaPa?.();
      if (cleared?.cleared) {
        sys.tcms.clearDoorLockFault?.();
        state.doorFaultsResolvedCount += 1;
        state.score += 20;
        const carSuffix = cleared.carNumber ? ` (Wagon #${cleared.carNumber})` : '';
        const closeKey = state.openDoorSide === 'right' ? 'E' : 'Q';
        photocellClearedMsg = `PA: Pasażer odsunął się od drzwi${carSuffix} — fotokomórka czysta, zamknij drzwi [${closeKey}] (+20 pkt)`;
      }
    }
    if (result.boardingSpeedupSec > 0 && state.doorState === 'open' && !state.boardingCompleted) {
      state.boardingTimerSec = Math.min(
        getActiveBoardingDurationSec(state),
        state.boardingTimerSec + result.boardingSpeedupSec,
      );
    }
    if (result.comfortBonus > 0) sys.comfort.applyBoost(result.comfortBonus);
    if (photocellClearedMsg) sys.feedback.push(photocellClearedMsg, 20, 'success');
    else if (result.effectFeedbackPl) sys.feedback.push(result.effectFeedbackPl, 0, result.effectTone);
    state.pendingPaAudio = true;
    return { accepted: true, announcementId: result.announcementId, specId: result.spec.id };
  }

  public enterTurnaroundSiding(state: ISimulationState, sys: ISimulationSystems): boolean {
    return executeEnterTurnaroundSiding(state, sys);
  }

  public enterDirectTerminusTurnaround(state: ISimulationState, sys: ISimulationSystems): boolean {
    return executeEnterDirectTerminusTurnaround(state, sys);
  }

  public enterTechnicalSidingFinish(state: ISimulationState, sys: ISimulationSystems): boolean {
    return executeEnterTechnicalSidingFinish(state, sys);
  }

  public performTurnaroundProcedureAction(
    state: ISimulationState,
    sys: ISimulationSystems,
    action: TurnaroundProcedureActionId,
  ): boolean {
    return executeTurnaroundProcedureAction(state, sys, action);
  }

  public advanceTurnaroundProcedure(state: ISimulationState, sys: ISimulationSystems): boolean {
    return executeAdvanceTurnaroundProcedure(state, sys);
  }

  public beginCabSwitch(state: ISimulationState, sys: ISimulationSystems): boolean {
    return executeBeginCabSwitch(state, sys);
  }

  public completeCabSwitch(
    state: ISimulationState,
    sys: ISimulationSystems,
    modeRules: IModeRulesCoordinator,
    reversedLine: IMetroLineSpec,
  ): boolean {
    return executeCompleteCabSwitch(state, sys, modeRules, reversedLine);
  }

  public confirmLiveDispatchOrder(state: ISimulationState, sys: ISimulationSystems): boolean {
    return executeConfirmLiveDispatchOrder(state, sys);
  }

  public enterShortTurnSiding(state: ISimulationState, sys: ISimulationSystems): boolean {
    return executeEnterShortTurnSiding(state, sys);
  }

  public triggerSandboxOncomingTrain(state: ISimulationState, sys: ISimulationSystems): void {
    if (state.gameMode !== 'sandbox') return;
    const progress = buildStationProgress(state);
    if (progress.distanceToTargetM <= 240 && progress.distanceToTargetM >= -25) {
      sys.traffic.forceSpawnAtStation?.(progress.station, progress.stationIndex, false);
      sys.feedback.push(`Sandbox: podstawiono skład AI przy stacji ${progress.station.name}`, 0, 'neutral');
      return;
    }
    sys.traffic.forceSpawnAhead?.(state.kinematics.positionM);
    sys.feedback.push('Sandbox: wywołano mijankę na sąsiednim torze', 0, 'neutral');
  }

  public cycleSandboxNextSignal(state: ISimulationState, sys: ISimulationSystems): void {
    if (state.gameMode !== 'sandbox') return;
    const aspect = sys.signals.cycleNextSignalAspect?.(state.kinematics.positionM);
    if (!aspect) return;
    sys.feedback.push(
      `Sandbox: najbliższy semafor → ${aspect === 'green' ? 'ZIELONY' : aspect === 'yellow' ? 'ŻÓŁTY' : 'CZERWONY'}`,
      0,
      'neutral',
    );
  }

  public applyTrainModel(state: ISimulationState, sys: ISimulationSystems, modelId: TrainModelId): void {
    state.trainModel = applyLiveryToTrainSpec(getTrainModelSpec(modelId), state.selectedLiveryId);
    sys.physics.setConfig?.(state.trainModel.physics);
  }

  public applyTimeOfDay(
    state: ISimulationState,
    sys: ISimulationSystems,
    modeRules: IModeRulesCoordinator,
    timeOfDayId: TimeOfDayId,
  ): void {
    state.timeOfDay = getTimeOfDaySpec(timeOfDayId);
    state.timeOfDayConfigured = true;
    modeRules.applyActiveModeOverrides(state, sys);
  }

  public setDepotHallStart(state: ISimulationState, enabled: boolean): void {
    state.depotHallStart = enabled;
    state.alignment = getLineTrackAlignment(state.line.id, state.stations, {
      hasSurfaceStart: state.line.hasSurfaceStart,
      tunnelPortalDistanceM: state.line.tunnelPortalDistanceM,
      alignmentIntensity: state.line.alignmentIntensity,
      depotHallStart: enabled && state.line.hasSurfaceStart,
    });
    if (state.phase === 'title') {
      state.kinematics = { ...state.kinematics, positionM: resolveInitialTrainPositionM(state) };
    }
  }

  public setPassengerSeat(state: ISimulationState, seatId: PassengerSeatId): void {
    state.passengerSeatId = seatId;
  }

  public setPassengerCarIndex(state: ISimulationState, carIndex: number): void {
    state.passengerCarIndex = clampPassengerCarIndex(carIndex);
  }

  public setTrainspottingSpotIndex(state: ISimulationState, sys: ISimulationSystems, spotIndex: number): void {
    const spots = buildTrainspottingSpots(state.line, state.stations);
    state.trainspottingSpotIndex = Math.max(0, Math.min(Math.max(0, spots.length - 1), spotIndex));
    state.trainspottingWalkOffsetM = 0;
    const spot = spots[state.trainspottingSpotIndex];
    if (spot && state.gameMode === 'trainspotting') {
      state.stationIndex = Math.max(0, spot.stationIndex);
      state.kinematics = { ...state.kinematics, positionM: spot.distanceM, speedMs: 0, speedKmh: 0 };
      sys.traffic.reset();
      sys.leadingTrain.reset();
    }
  }

  public stepTrainspottingWalk(state: ISimulationState, deltaM: number): void {
    state.trainspottingWalkOffsetM = clampTrainspottingWalkOffset(state.trainspottingWalkOffsetM + deltaM);
  }
}
