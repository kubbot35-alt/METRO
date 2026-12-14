import { computeDepotZoneState } from '../../domain/depotHallSystem';
import { buildDriverRunReportCard } from '../../domain/driverRunReportCard';
import { buildFullShiftState } from '../../domain/fullShiftSystem';
import { buildCruiseEcoHomologationSnapshot } from '../../domain/simulation/cruiseEcoHomologationHelper';
import {
  buildDynamicCycleState,
  resolveLiveDynamicClockSec,
} from '../../domain/simulation/dynamicCycleAndTrafficStepHelper';
import { buildExamTelemetry } from '../../domain/simulation/examStepHelper';
import { buildWalkAroundContext } from '../../domain/simulation/walkAroundAndRadioStepHelper';
import { buildEnrichedWtpSnapshot } from '../../domain/simulation/wtpStepHelper';
import { buildTrainspottingSpots, buildTrainspottingState } from '../../domain/trainspottingSystem';
import type { ISop2State, IStationProgress } from '../../domain/types';
import { computePassengerLoadState } from '../physics/passengerLoadPhysics';
import { SOP2_LOOKAHEAD_M, resolveSop2Target } from '../systems/sop2TargetResolver';
import { getStationPlatformSide } from '../tracks/trackGeometry';
import type { ISimulationState, ISimulationSystems } from './runtimeContracts';
import {
  OVERSPEED_TOLERANCE_KMH,
  buildNextSignalProgress,
  buildStationProgress,
  canToggleDoorsNow,
  computeEffectiveSpeedLimit,
  getActiveBoardingDurationSec,
  getActiveChallenge,
  getEffectiveWaitingPassengers,
  shouldSkipPassengerStations,
} from './simulationHelpers';
import type { ISimulationSnapshot } from './snapshotSlices';

export interface ISnapshotAssembler {
  assemble(state: ISimulationState, sys: ISimulationSystems): ISimulationSnapshot;
}

function buildTrackProfileSnapshot(
  state: ISimulationState,
  sys: ISimulationSystems,
  posM: number,
): ISimulationSnapshot['trackProfile'] {
  const trackSample = state.alignment.sample(posM);
  const activeCurveLimit = state.alignment.getCurveSpeedLimitAt(posM);
  const upcomingCurve = state.alignment.getUpcomingCurveLimit(posM, 130);
  const bogieImpulse = sys.bogieDetector.getImpulse();
  return {
    gradePercent: trackSample.gradePercent,
    gradePermille: Math.round(trackSample.gradeFraction * 1000),
    elevationM: trackSample.y,
    curvatureRadPerM: trackSample.curvatureRadPerM,
    cantRollRad: trackSample.cantRollRad,
    turnoutSwayFactor: trackSample.turnoutSwayFactor,
    outdoorBlend: trackSample.outdoorBlend,
    inCurveLimitZone: activeCurveLimit !== null,
    upcomingCurveLimitKmh: upcomingCurve?.limitKmh ?? null,
    upcomingCurveDistanceM: upcomingCurve?.distanceAheadM ?? null,
    turnoutBogieImpulseY: bogieImpulse.impulseY,
    turnoutBogieImpulseRollRad: bogieImpulse.impulseRollRad,
    elevationAhead: state.alignment.sampleElevationAhead(posM, 500, 21),
    brakeThermal: sys.brakeThermal.getState(),
  };
}

function buildSop2Snapshot(
  state: ISimulationState,
  sys: ISimulationSystems,
  currentStation: IStationProgress,
  speedLimitKmh: number,
  nextSignal: ISimulationSnapshot['nextSignal'],
): ISop2State {
  const base = sys.sop2.getState();
  const posM = state.kinematics.positionM;
  const em = sys.emergencyProcedures.getState();
  const upcomingTsr = sys.incidents.getUpcomingTrackworkZone?.(posM) ?? null;
  const target = resolveSop2Target({
    positionM: posM,
    currentLimitKmh: speedLimitKmh,
    speedZones: state.speedZones,
    upcomingCurve: state.alignment.getUpcomingCurveLimit(posM, SOP2_LOOKAHEAD_M),
    upcomingTrackworkDistanceM: upcomingTsr?.distanceM ?? sys.incidents.getUpcomingTrackworkDistance(posM),
    upcomingTrackworkLimitKmh: upcomingTsr?.zone.limitKmh ?? null,
    nextSignal,
    currentStation,
    skipStations: shouldSkipPassengerStations(state),
    stationPassLimitKmh: getActiveChallenge(state)?.stationPassLimitKmh ?? null,
    closedStationIndex: em.closedStationIndex,
    closedStationLimitKmh: em.closedStationLimitKmh,
  });
  return { ...base, currentLimitKmh: Math.round(speedLimitKmh), ...target };
}

function buildDoorSignalSnapshot(
  state: ISimulationState,
  sys: ISimulationSystems,
  currentStation: IStationProgress,
  speedLimitKmh: number,
) {
  const boardingDurationSec = getActiveBoardingDurationSec(state);
  const nextSignal = buildNextSignalProgress(state, sys);
  return {
    speedLimitKmh,
    isOverspeeding: state.kinematics.speedKmh > speedLimitKmh + OVERSPEED_TOLERANCE_KMH,
    doorState: state.doorState,
    openDoorSide: state.openDoorSide,
    canToggleDoors: canToggleDoorsNow(state, currentStation),
    boardingTimerSec: state.boardingTimerSec,
    boardingDurationSec,
    boardingProgress: Math.min(1, state.boardingTimerSec / boardingDurationSec),
    boardingCompletedForCurrent: state.boardingCompleted,
    currentStation,
    signals: sys.signals.getSignals(),
    nextSignal,
    atpActive: state.atpActive,
    sop2: buildSop2Snapshot(state, sys, currentStation, speedLimitKmh, nextSignal),
  };
}

function buildTrainSubsystemsSnapshot(_state: ISimulationState, sys: ISimulationSystems, posM: number) {
  const lightingState = sys.lighting.getState();
  return {
    headlightsOn: lightingState.headlightMode !== 'off',
    headlightMode: lightingState.headlightMode,
    cabLightOn: lightingState.cabLightOn,
    sunVisorDown: lightingState.sunVisorDown,
    lightingEffects: lightingState,
    nightInspection: sys.nightInspection.getState(),
    comfort: sys.comfort.getState(),
    ecoDriving: sys.ecoDriving.getState(),
    paIntercom: sys.paIntercom.getState(),
    turnaround: sys.turnaround.getState(posM),
  };
}

function buildWorldAndIncidentsSnapshot(
  state: ISimulationState,
  sys: ISimulationSystems,
  currentStation: IStationProgress,
  posM: number,
) {
  return {
    leverTarget: state.leverTarget,
    passengersCarried: state.passengersCarried,
    currentStationBoardedCount: state.currentStationBoardedCount,
    effectiveWaitingPassengers: getEffectiveWaitingPassengers(state, currentStation.station),
    announcement: sys.announcements.getCurrent(),
    schedule: sys.schedule.getSnapshot(
      state.stationIndex,
      posM,
      state.legElapsedTimeSec,
      state.dynamicTimeRate > 0 ? resolveLiveDynamicClockSec(state) : undefined,
    ),
    trackworkZones: sys.incidents.getTrackworkZones(),
    activeTrackworkZone: sys.incidents.getActiveTrackworkZone(posM),
    upcomingTrackworkDistanceM: sys.incidents.getUpcomingTrackworkDistance(posM),
    doorFault: sys.incidents.getDoorFaultState(),
    czuwak: sys.incidents.getCzuwakState(),
    radio: sys.radio.getState(),
    weather: sys.weather.getState(),
  };
}

function buildRunSummarySnapshot(state: ISimulationState, sys: ISimulationSystems) {
  const disp = sys.trafficDispatcher.getState();
  const isDisp = state.gameMode === 'dispatcher';
  const totalStations = state.priorLegsTotalStations + state.stations.length;
  const driverGrade = isDisp
    ? disp.evaluatedGrade
    : sys.scoring.evaluateGrade({
        score: state.score,
        stationsServed: state.stationsServed,
        totalStations,
        overspeedViolations: state.overspeedViolations,
        redSignalViolations: state.redSignalViolations,
        czuwakViolations: state.czuwakViolations,
      });
  return {
    totalStations,
    stationsServed: isDisp ? disp.trainsDispatchedCount : state.stationsServed,
    stationsMissed: state.stationsMissed,
    score: isDisp ? disp.score : state.score,
    penaltiesCount: state.penaltiesCount,
    overspeedViolations: state.overspeedViolations,
    redSignalViolations: state.redSignalViolations,
    czuwakViolations: state.czuwakViolations,
    czuwakAcksCount: state.czuwakAcksCount,
    doorFaultsResolvedCount: state.doorFaultsResolvedCount,
    bestStopErrorM: state.bestStopErrorM,
    driverGrade,
    totalStopErrorM: state.totalStopErrorM,
    elapsedTimeSec: isDisp ? disp.elapsedShiftSec : state.elapsedTimeSec,
    feedback: sys.feedback.getCurrent(),
    hornActive: state.hornActive,
    tachograph: sys.tachograph.getSnapshot(),
    stationSplits: state.stationSplits.slice(),
  };
}

export class SnapshotAssembler implements ISnapshotAssembler {
  public assemble(state: ISimulationState, sys: ISimulationSystems): ISimulationSnapshot {
    const currentStation = buildStationProgress(state);
    const posM = state.kinematics.positionM;
    const speedLimitKmh = computeEffectiveSpeedLimit(state, sys);
    const depotEnabled =
      state.depotHallStart ||
      (state.gameMode === 'full_shift' && state.line.hasSurfaceStart) ||
      (state.gameMode === 'challenge' && state.challengeId === 'depot_shunting');
    const depotZone = computeDepotZoneState(posM, state.kinematics.speedKmh, state.alignment.hasSurfaceStart, depotEnabled);
    const spots = buildTrainspottingSpots(state.line, state.stations);
    const trainspotting = buildTrainspottingState(
      state.gameMode === 'trainspotting',
      spots,
      state.trainspottingSpotIndex,
      state.trainspottingWalkOffsetM,
    );
    const turnaround = sys.turnaround.getState(posM);
    const totalDistanceM = turnaround.cumulativeDistanceM + Math.max(0, posM) + (depotEnabled ? 132 : 0);
    const fullShift = buildFullShiftState({
      active: state.gameMode === 'full_shift',
      currentStage: state.fullShiftStage,
      hasSurfaceDepot: (state.fullShiftBaseLine ?? state.line).hasSurfaceStart,
      depotWashCompleted: state.fullShiftDepotDone,
      outboundLegCompleted: state.fullShiftOutboundDone,
      turnaroundCompleted: state.fullShiftTurnaroundDone,
      returnLegCompleted: state.fullShiftReturnDone,
      totalDistanceM,
      sop2Interventions: sys.sop2.getState().interventionsCount,
      overspeedViolations: state.overspeedViolations,
      redSignalViolations: state.redSignalViolations,
      czuwakViolations: state.czuwakViolations,
    });
    const rescueTowing = sys.rescueTowing.getState(posM);
    const trafficDispatcher = sys.trafficDispatcher.getState();
    const emergencyProcedure = sys.emergencyProcedures.getState();
    const rawTcms = sys.tcms.getState();
    const pneuState = sys.pneumatics.getState();
    const tcms = emergencyProcedure.passengerBrakeActive
      ? {
          ...rawTcms,
          mainPipePressureBar: emergencyProcedure.brakePipeBar,
          motorCurrentA: (rawTcms.motorCurrentA ?? 0) + pneuState.compressorCurrentA,
        }
      : {
          ...rawTcms,
          mainPipePressureBar: pneuState.brakePipeBar,
          motorCurrentA: (rawTcms.motorCurrentA ?? 0) + pneuState.compressorCurrentA,
        };
    const trackProfile = buildTrackProfileSnapshot(state, sys, posM);
    const passengerLoad = computePassengerLoadState({
      passengersCarried: state.passengersCarried,
      stationIndex: state.stationIndex,
      challengeId: getActiveChallenge(state)?.id ?? null,
      netAccelerationMs2: state.kinematics.netAccelerationMs2,
      curvatureRadPerM: trackProfile.curvatureRadPerM,
      speedMs: state.kinematics.speedMs,
      skipStations: shouldSkipPassengerStations(state),
    });
    const partialSnap: ISimulationSnapshot = {
      phase: state.phase,
      gameMode: state.gameMode,
      atoEnabled: state.atoEnabled,
      atoStatus: state.atoEnabled ? state.atoStatus : 'off',
      challenge: getActiveChallenge(state),
      challengeOutcome: state.challengeOutcome,
      academy:
        state.gameMode === 'academy'
          ? sys.academy.getSnapshot(currentStation.inStopZone, getStationPlatformSide(currentStation.station), state.doorState)
          : null,
      line: state.line,
      stations: state.stations,
      trainModel: state.trainModel,
      timeOfDay: state.timeOfDay,
      cameraMode: state.cameraMode,
      cameraNotice: state.cameraNotice,
      oncomingTrain: sys.traffic.getState(),
      leadingTrain: sys.leadingTrain.getState(),
      kinematics: state.kinematics,
      trackProfile,
      ...buildDoorSignalSnapshot(state, sys, currentStation, speedLimitKmh),
      ...buildTrainSubsystemsSnapshot(state, sys, posM),
      ...buildWorldAndIncidentsSnapshot(state, sys, currentStation, posM),
      ...buildRunSummarySnapshot(state, sys),
      depotZone,
      passengerView: { seatId: state.passengerSeatId, carIndex: state.passengerCarIndex },
      trainspotting,
      powerOutage: sys.technicalEvents.getPowerOutageState(),
      fullShift,
      tcms,
      rescueTowing,
      trafficDispatcher,
      coldDark: sys.coldDark.getState(),
      emergencyProcedure,
      passengerLoad,
      exam: state.gameMode === 'exam' ? sys.exam.getState(buildExamTelemetry(state, sys)) : null,
      s1Aborted: state.s1Aborted,
      walkAround: sys.walkAround.getState(buildWalkAroundContext(state, sys)),
      cabRadio: sys.cabRadio.getState(),
      turnoutSwitches: sys.turnoutSwitches.getSwitches(),
      fleetMaintenance: sys.fleetMaintenance.getSnapshot(
        state.trainModel.id,
        state.kinematics.speedKmh,
        state.kinematics.serviceBrake > 0.08 || state.kinematics.emergencyBrake,
        currentStation.distanceToTargetM,
      ),
      dynamicCycle: buildDynamicCycleState(state),
      trailingTraffic: sys.trailingTraffic.getState(),
      liveDispatchOrder: sys.liveDispatcher.getState(),
      deadZone: sys.deadZones.getState(),
      storyScenario: sys.storyScenario.getState(),
      occJumpInActive: state.occJumpInTrainId !== null,
      occJumpInTrainCode: state.occJumpInTrainCode,
      ...buildCruiseEcoHomologationSnapshot(state, sys, currentStation, speedLimitKmh),
      psd: sys.psd.step({
        lineId: state.line.id,
        stationName: currentStation.station.name,
        inStopZone: currentStation.inStopZone,
        distanceToTargetM: currentStation.distanceToTargetM,
        speedKmh: state.kinematics.speedKmh,
        trainDoorState: state.doorState,
        dtSec: 0,
      }),
      equipmentCabinet: sys.equipmentCabinet.getState(),
      startupMode: state.startupMode,
      liveWarsawClock: state.liveWarsawClock,
      liveWarsawClockSpec: state.liveWarsawClockSpec,
      crewHandover: sys.crewHandover.getSnapshot(),
      hermeticGates: sys.hermeticGates.getSnapshot(),
      museumNightActive:
        state.line.id === 'MUSEUM_NIGHT' || (state.gameMode === 'challenge' && state.challengeId === 'museum_night'),
      wtpLive: buildEnrichedWtpSnapshot(state, sys, state.wtpLiveSnapshot),
      tunnelIntervention: sys.tunnelIntervention.getState(),
      stationDuty: sys.stationDuty.getState(),
      depotLatheWash: sys.depotLatheWash.getState(),
      passengerIntercom: sys.intercomEvac.getIntercomState(),
      tunnelEvacuation: sys.intercomEvac.getEvacuationState(),
      passengerFreeRoam: sys.passengerFreeRoam.getState(),
      pneumatics: pneuState,
      railfanCamera: sys.railfanCamera.getState(),
      stpPullout: sys.stpPullout.getState(),
    };
    return {
      ...partialSnap,
      driverReportCard: buildDriverRunReportCard(partialSnap),
    };
  }
}
