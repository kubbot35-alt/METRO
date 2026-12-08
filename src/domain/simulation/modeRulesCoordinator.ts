import { ACADEMY_SEMAPHORE_SPECS } from '../academySystem';
import { evaluateChallengeOutcome } from '../challengeCatalog';
import { resolveConnectorZoneSpan } from '../connectorRouteSpec';
import { getLicenseExamSpec } from '../examCatalog';
import { FULL_SHIFT_STAGE2_BONUS_PTS, FULL_SHIFT_STAGE3_BONUS_PTS } from '../fullShiftSystem';
import { getMetroLineSpec } from '../routeData';
import { buildSemaphoreDistances } from '../signalSystem';
import { getTimeOfDaySpec } from '../timeOfDayCatalog';
import { getLineTrackAlignment } from '../trackAlignment';
import { getTrainModelSpec } from '../trainCatalog';
import { buildTrainspottingSpots, pickDefaultTrainspottingSpotIndex } from '../trainspottingSystem';
import { resolveOperationalEventScales } from '../operationalEventsConfig';
import type { IMetroLineSpec } from '../types';
import { buildExamTelemetry } from './examStepHelper';
import {
  evaluateAcademyStepRun,
  evaluateNightInspectionStep,
  type IAcademyStepContext,
  type IAcademyStepOutcome,
  type INightEvalOutcome,
} from './modeEvaluators';
import type { ISimulationState, ISimulationSystems } from './simulationContracts';
import {
  computeEffectiveSpeedLimit,
  getActiveChallenge,
  isFreeRideMode,
  isNightServiceActive,
  shouldSkipPassengerStations,
} from './simulationHelpers';
import { applyWtpTrafficCalibration } from './wtpStepHelper';

export type { IAcademyStepContext, IAcademyStepOutcome, INightEvalOutcome };

export interface IModeRulesCoordinator {
  applyLineSpec(
    state: ISimulationState,
    sys: ISimulationSystems,
    nextLine: IMetroLineSpec,
    alignmentOverride?: { readonly hasSurfaceStart: boolean; readonly tunnelPortalDistanceM: number | null },
  ): void;
  applyActiveModeOverrides(state: ISimulationState, sys: ISimulationSystems): void;
  evaluateNightInspection(state: ISimulationState, sys: ISimulationSystems, dtSec?: number): INightEvalOutcome;
  evaluateAcademyStep(state: ISimulationState, sys: ISimulationSystems, ctx: IAcademyStepContext): IAcademyStepOutcome;
  advanceToNextStation(state: ISimulationState, sys: ISimulationSystems): void;
}

export class ModeRulesCoordinator implements IModeRulesCoordinator {
  public applyLineSpec(
    state: ISimulationState,
    sys: ISimulationSystems,
    nextLine: IMetroLineSpec,
    alignmentOverride?: { readonly hasSurfaceStart: boolean; readonly tunnelPortalDistanceM: number | null },
  ): void {
    state.line = nextLine;
    state.stations = nextLine.stations;
    state.speedZones = nextLine.speedZones;
    const surface = alignmentOverride?.hasSurfaceStart ?? nextLine.hasSurfaceStart;
    const isDepotShunting = state.gameMode === 'challenge' && state.challengeId === 'depot_shunting';
    state.alignment = getLineTrackAlignment(nextLine.id, nextLine.stations, {
      hasSurfaceStart: surface,
      tunnelPortalDistanceM: alignmentOverride?.tunnelPortalDistanceM ?? nextLine.tunnelPortalDistanceM,
      alignmentIntensity: nextLine.alignmentIntensity,
      depotHallStart: (state.depotHallStart || state.gameMode === 'full_shift' || isDepotShunting) && surface,
    });
    state.stationIndex = 0;
    state.trainspottingSpotIndex = pickDefaultTrainspottingSpotIndex(buildTrainspottingSpots(nextLine, nextLine.stations));
    state.trainspottingWalkOffsetM = 0;
    sys.signals.setDistances?.(buildSemaphoreDistances(nextLine.stations));
    this.syncWarsawSignalingContext(state, sys);
    sys.schedule.setStations?.(nextLine.stations);
    sys.incidents.setStations?.(nextLine.stations);
    sys.traffic.setStations?.(nextLine.stations);
    sys.leadingTrain.setStations(nextLine.stations);
    sys.radio.setStations(nextLine.stations);
    sys.nightInspection.setStations(nextLine.stations);
    sys.turnaround.setStations(nextLine.stations);
    sys.deadZones.configureRoute(nextLine.id, nextLine.stations, surface);
    sys.hermeticGates.configureForRoute(nextLine.id, nextLine.stations);
    sys.announcements.reset();
  }

  public applyActiveModeOverrides(state: ISimulationState, sys: ISimulationSystems): void {
    if (state.gameMode === 'academy') { this.applyAcademyOverrides(state, sys); return; }
    const challenge = getActiveChallenge(state);
    if (challenge?.forceLineId && state.line.id !== challenge.forceLineId) {
      this.applyLineSpec(state, sys, getMetroLineSpec(challenge.forceLineId));
    }
    if (challenge?.forceTimeOfDay && state.timeOfDay.id !== challenge.forceTimeOfDay) {
      state.timeOfDay = getTimeOfDaySpec(challenge.forceTimeOfDay);
      state.timeOfDayConfigured = true;
    }
    if (challenge?.id === 'museum_night' && state.trainModel.id !== 'seria81') {
      state.trainModel = getTrainModelSpec('seria81');
    }
    if (challenge?.id === 'depot_shunting' && state.line.hasSurfaceStart && !state.depotHallStart) {
      state.depotHallStart = true;
      this.applyLineSpec(state, sys, state.line);
    }
    const isNight = isNightServiceActive(state);
    const isExam = state.gameMode === 'exam';
    const examSpec = isExam ? getLicenseExamSpec(state.examId) : null;
    sys.nightInspection.setActive(isNight);
    this.syncWarsawSignalingContext(state, sys);
    sys.signals.setRedProbability?.(isExam ? 0.14 : (challenge?.redSignalProbability ?? state.timeOfDay.redSignalProbability));
    sys.traffic.setSpawnIntervalRange?.(state.timeOfDay.trafficSpawnMinSec, state.timeOfDay.trafficSpawnMaxSec);
    sys.schedule.configure?.(state.activeScheduleStartClockSec ?? state.timeOfDay.startClockSec, state.timeOfDay.boardingDurationSec);
    const opScales = resolveOperationalEventScales(state.operationalEventsMode);
    const baseDoorFaultProb = isNight || isExam ? 0 : (challenge?.doorFaultProbability ?? null);
    const effectiveDoorFaultProb =
      baseDoorFaultProb !== null
        ? baseDoorFaultProb
        : opScales.incidentProbabilityScale === 1.0
          ? null
          : 0.28 * opScales.incidentProbabilityScale;
    sys.incidents.setEnabled?.(state.gameMode !== 'sandbox');
    sys.incidents.configureOverrides?.({
      doorFaultProbability: effectiveDoorFaultProb,
      czuwakMinSec: challenge?.czuwakMinSec ?? 35, czuwakMaxSec: challenge?.czuwakMaxSec ?? 45,
      czuwakActiveSpeedKmh: 15, czuwakLampSec: 4.0, czuwakBuzzerSec: 3.0,
      caShpEnabled: isExam ? true : state.caShpSettingEnabled,
      disableTrackwork: isNight || isExam || opScales.trackworkZoneCountScale <= 0,
      trackworkCountScale: opScales.trackworkZoneCountScale,
    });
    sys.radio.setEnabled(true); sys.radio.setAutoTrigger?.(!isNight && !isExam);
    const sop2Enabled = state.gameMode === 'sandbox'
      ? (state.sop2SandboxOverride ? state.sop2SettingEnabled : false)
      : (isExam ? true : state.sop2SettingEnabled);
    sys.sop2.setInterventionEnabled(sop2Enabled);
    const isDutyOrFull = state.gameMode === 'duty' || state.gameMode === 'full_shift' || isExam;
    const wantColdDark = state.coldDarkStart && isDutyOrFull;
    if (state.phase === 'title' && sys.coldDark.isEnabled() !== wantColdDark) sys.coldDark.setEnabled(wantColdDark);
    sys.leadingTrain.setEnabled(Boolean(challenge?.forceLeadingTrain) || Boolean(examSpec?.forceLeadingTrain) || ((state.gameMode === 'duty' || state.gameMode === 'full_shift') && state.timeOfDay.id === 'rush'));
    const lead = sys.leadingTrain.getState();
    sys.signals.syncLeadingTrainBlocks?.(lead.active ? lead.positionM : null);
    const isRescueM1 = state.gameMode === 'challenge' && state.challengeId === 'rescue_towing';
    const isRescueVistula = state.gameMode === 'challenge' && state.challengeId === 'rescue_vistula_m2';
    sys.rescueTowing.configure(
      isRescueM1 || isRescueVistula,
      state.stations,
      state.kinematics.positionM,
      isRescueVistula ? 'vistula_m2' : 'tunnel_m1',
    );
    sys.trafficDispatcher.setActive(state.gameMode === 'dispatcher', state.line);
    sys.exam.configure(isExam, state.examId);
    applyWtpTrafficCalibration(state, sys);
  }

  public evaluateNightInspection(state: ISimulationState, sys: ISimulationSystems, dtSec = 0.05): INightEvalOutcome {
    return evaluateNightInspectionStep(state, sys, dtSec);
  }

  public evaluateAcademyStep(state: ISimulationState, sys: ISimulationSystems, ctx: IAcademyStepContext): IAcademyStepOutcome {
    return evaluateAcademyStepRun(state, sys, ctx);
  }

  public advanceToNextStation(state: ISimulationState, sys: ISimulationSystems): void {
    state.boardingTimerSec = 0; state.boardingCompleted = false; state.stopAwarded = false; state.currentStationBoardedCount = 0;
    if (state.stationIndex + 1 >= state.stations.length) {
      this.finalizeTerminusArrival(state, sys);
      return;
    }
    state.stationIndex += 1;
  }

  private syncWarsawSignalingContext(state: ISimulationState, sys: ISimulationSystems): void {
    const conn = resolveConnectorZoneSpan(state.line.id, state.stations);
    const lastDist = state.stations[state.stations.length - 1]?.distanceM ?? null;
    const isDepotShunting = state.gameMode === 'challenge' && state.challengeId === 'depot_shunting';
    sys.signals.configureWarsawContext?.({
      hasSurfaceStart: state.alignment.hasSurfaceStart,
      tunnelPortalDistanceM: state.line.tunnelPortalDistanceM,
      connectorSpan: conn ? { startM: conn.startM, endM: conn.endM } : null,
      sidingStartM: state.gameMode === 'full_shift' && lastDist !== null ? lastDist + 65 : null,
      depotExitActive: (state.depotHallStart || state.gameMode === 'full_shift' || isDepotShunting || (state.gameMode === 'exam' && state.coldDarkStart)) && state.alignment.hasSurfaceStart,
      rescueTowingActive: state.gameMode === 'challenge' && (state.challengeId === 'rescue_towing' || state.challengeId === 'rescue_vistula_m2'),
    });
  }

  private applyAcademyOverrides(state: ISimulationState, sys: ISimulationSystems): void {
    sys.signals.configureScriptedSignals?.(ACADEMY_SEMAPHORE_SPECS);
    sys.traffic.setSpawnIntervalRange?.(22, 36);
    sys.schedule.configure?.(state.timeOfDay.startClockSec, 3.0);
    sys.incidents.setEnabled?.(true);
    sys.incidents.configureOverrides?.({ doorFaultProbability: 0, czuwakMinSec: 9999, czuwakMaxSec: 9999, caShpEnabled: true, disableTrackwork: true });
    sys.radio.setEnabled(true); sys.radio.setAutoTrigger?.(false); sys.nightInspection.setActive(false);
    sys.sop2.setInterventionEnabled(state.sop2SettingEnabled); sys.leadingTrain.setEnabled(false);
    sys.signals.syncLeadingTrainBlocks?.(null);
    sys.rescueTowing.configure(false, state.stations, state.kinematics.positionM);
    sys.trafficDispatcher.setActive(false, state.line);
    sys.exam.configure(false, state.examId);
    if (state.phase === 'title' && sys.coldDark.isEnabled()) sys.coldDark.setEnabled(false);
  }

  private finalizeTerminusArrival(state: ISimulationState, sys: ISimulationSystems): void {
    const comfortBonus = sys.comfort.computeEndBonus(isFreeRideMode(state));
    if (comfortBonus > 0) {
      state.score += comfortBonus;
      sys.feedback.push(`Bonus za płynną jazdę (komfort ${sys.comfort.getState().averagePercent}%)`, comfortBonus, 'success');
    }
    const lastDist = state.stations[state.stations.length - 1]?.distanceM ?? 0;
    const turnaroundState = sys.turnaround.getState(state.kinematics.positionM);
    if (state.gameMode === 'full_shift' && turnaroundState.legsCompleted === 0) {
      this.transitionFullShiftToStage3(state, sys);
      return;
    }
    if (state.gameMode === 'full_shift') {
      state.fullShiftReturnDone = true; state.score += FULL_SHIFT_STAGE3_BONUS_PTS;
      sys.feedback.push('Pełna Służba ukończona! Wszystkie 3 etapy zaliczone (+150% XP)', FULL_SHIFT_STAGE3_BONUS_PTS, 'success');
    }
    sys.turnaround.setCanEnterSiding(
      state.gameMode !== 'academy' && state.gameMode !== 'exam' && !shouldSkipPassengerStations(state) && state.stations.length >= 2 && state.kinematics.positionM <= lastDist + 35,
    );
    this.recordChallengeOutcome(state, sys);
    if (state.gameMode === 'exam') sys.exam.finalize(buildExamTelemetry(state, sys), state.s1Aborted);
    sys.tachograph.recordFinalSample(state.elapsedTimeSec, state.kinematics.positionM, state.kinematics.speedKmh, computeEffectiveSpeedLimit(state, sys));
    state.phase = 'gameover';
  }

  private transitionFullShiftToStage3(state: ISimulationState, sys: ISimulationSystems): void {
    state.fullShiftDepotDone = true; state.fullShiftOutboundDone = true; state.fullShiftStage = 3;
    state.score += FULL_SHIFT_STAGE2_BONUS_PTS;
    sys.turnaround.setCanEnterSiding(true); sys.turnaround.enterSiding();
    state.atoEnabled = false; state.atoStatus = 'off'; state.atpActive = false; state.doorState = 'closed'; state.openDoorSide = null;
    state.kinematics = { ...state.kinematics, emergencyBrake: false, serviceBrake: 0, throttle: 0 };
    sys.feedback.push('Etap 2 zaliczony! Etap 3/3: Wjedź na tor odstawczy (max 20 km/h) i zmień kabinę [T]', FULL_SHIFT_STAGE2_BONUS_PTS, 'success');
  }

  private recordChallengeOutcome(state: ISimulationState, sys: ISimulationSystems): void {
    const challenge = getActiveChallenge(state);
    if (!challenge) return;
    const sched = sys.schedule.getSnapshot(state.stationIndex, state.kinematics.positionM, state.legElapsedTimeSec);
    const nightState = sys.nightInspection.getState();
    const rescue = sys.rescueTowing.getState(state.kinematics.positionM);
    state.challengeOutcome = evaluateChallengeOutcome({
      challenge, stationsServed: state.stationsServed, stationsMissed: state.stationsMissed, totalStations: state.stations.length,
      averageDeviationSec: sched.averageDeviationSec, finalDeviationSec: sched.deviationSec,
      redSignalViolations: state.redSignalViolations, overspeedViolations: state.overspeedViolations,
      czuwakViolations: state.czuwakViolations, nightCrewTotal: nightState.totalCount,
      nightCrewPassed: nightState.passedCount, nightCrewViolated: nightState.violatedCount,
      rescueCoupled: rescue.coupled, rescueCompleted: rescue.phase === 'completed', rescueDamageCount: rescue.damageCount,
      comfortAveragePercent: sys.comfort.getState().averagePercent,
    });
  }
}
