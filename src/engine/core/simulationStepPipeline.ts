import { FULL_SHIFT_STAGE1_BONUS_PTS } from '../../domain/fullShiftSystem';
import { resolveOperationalEventScales } from '../../domain/operationalEventsConfig';
import { stepColdDarkSubsystem } from '../../domain/simulation/coldDarkStepHelper';
import {
  handleCruiseAndAtoInputCommands,
  stepHomologationSubstep,
} from '../../domain/simulation/cruiseEcoHomologationHelper';
import { stepCustomScenarioSubstep } from '../../domain/simulation/customScenarioStepHelper';
import { stepDepotEvacPassengerSubsystems } from '../../domain/simulation/depotEvacPassengerStepHelper';
import { stepTrailingTrafficQueue } from '../../domain/simulation/dynamicCycleAndTrafficStepHelper';
import { stepEmergencyProcedures } from '../../domain/simulation/emergencyStepHelper';
import { buildExamTelemetry, stepExamSubstep } from '../../domain/simulation/examStepHelper';
import { stepFleetAndTurnoutSubsystems } from '../../domain/simulation/fleetAndTurnoutStepHelper';
import {
  executeToggleCouplerCamera,
  stepHandoverAndHermeticSubsystems,
} from '../../domain/simulation/handoverAndGatesHelper';
import type { IModeRulesCoordinator } from '../../domain/simulation/modeRulesCoordinator';
import {
  executeToggleRailfanCamera,
  stepPneumaticsAndRailfan,
} from '../../domain/simulation/pneumaticsAndRailfanHelper';
import {
  executeToggleCabinetView,
  stepPsdAndEquipmentCabinet,
} from '../../domain/simulation/psdAndMcbHelper';
import {
  executeCoupleRescueTrain,
  stepDispatcherMode,
  stepRescueTowingSubstep,
} from '../../domain/simulation/rescueAndDispatcherStepHelper';
import { stepStationDutySimulation } from '../../domain/simulation/stationDutyStepHelper';
import { stepStoryScenarioSubstep } from '../../domain/simulation/storyScenarioStepHelper';
import { stepStpKabatyPulloutSubstep } from '../../domain/simulation/stpPulloutStepHelper';
import { stepTrainspottingSimulation } from '../../domain/simulation/trainspottingStepHelper';
import { stepWalkAroundAndRadio } from '../../domain/simulation/walkAroundAndRadioStepHelper';
import { TRACKWORK_BHP_BONUS_PTS, type ITunnelTechnicalStepResult } from '../../domain/tunnelTechnicalEvents';
import type { IControlInput } from '../../domain/types';
import { getStationPlatformSide } from '../tracks/trackGeometry';
import type { IControlStepCoordinator } from './controlStepCoordinator';
import type { IDoorBoardingCoordinator } from './doorBoardingCoordinator';
import type { ISimulationState, ISimulationSystems } from './runtimeContracts';
import type { ISimulationCommandHandler } from './simulationCommandHandler';
import {
  applyPenalty,
  buildNextSignalProgress,
  buildStationProgress,
  checkRailJoint,
  computeEffectiveSpeedLimit,
  computeLeverTarget,
  createIdleAudioEvents,
  shouldSkipPassengerStations,
  updateCameraState,
} from './simulationHelpers';
import type { IAudioEvents } from './snapshotSlices';

export interface ISimulationStepPipeline {
  step(state: ISimulationState, sys: ISimulationSystems, input: IControlInput, dtSec: number): IAudioEvents;
}

export class SimulationStepPipeline implements ISimulationStepPipeline {
  public constructor(
    private readonly controls: IControlStepCoordinator,
    private readonly doors: IDoorBoardingCoordinator,
    private readonly modeRules: IModeRulesCoordinator,
    private readonly commands: ISimulationCommandHandler,
  ) {}

  public step(state: ISimulationState, sys: ISimulationSystems, input: IControlInput, dtSec: number): IAudioEvents {
    const dt = Math.max(0, Math.min(dtSec, 0.05));
    if (state.phase !== 'playing') return createIdleAudioEvents();
    state.elapsedTimeSec += dt;
    state.legElapsedTimeSec += dt;
    sys.paIntercom.step(dt);
    if (input.toggleCabinetViewPressed) {
      executeToggleCabinetView(state, sys);
    }
    if (input.toggleCouplerCameraPressed) {
      executeToggleCouplerCamera(state, sys);
    }
    if (input.toggleRailfanCameraPressed) {
      executeToggleRailfanCamera(state, sys);
    }
    const paAudioNow = state.pendingPaAudio;
    const cabSwitchChimeNow = state.pendingCabSwitchChime;
    const tcmsResolvedNow = state.pendingTcmsResolvedChime;
    const liveDispatchAckNow = state.pendingLiveDispatchAckChime;
    const wsCloseClunkNow = state.pendingWsBreakerCloseClunk;
    state.pendingPaAudio = false;
    state.pendingCabSwitchChime = false;
    state.pendingTcmsResolvedChime = false;
    state.pendingLiveDispatchAckChime = false;
    state.pendingWsBreakerCloseClunk = false;
    if (state.gameMode === 'dispatcher') return stepDispatcherMode(state, sys, dt);
    if (state.gameMode === 'trainspotting') return stepTrainspottingSimulation(state, sys, input, dt);
    if (state.gameMode === 'station_duty') return stepStationDutySimulation(state, sys, dt);
    if (sys.turnaround.getState(state.kinematics.positionM).phase === 'switching_cab') {
      sys.turnaround.step(state.kinematics.positionM, 0, dt);
      sys.feedback.tick(dt);
      const mcbSnapIdle = state.pendingMcbBreakerSnap;
      state.pendingMcbBreakerSnap = false;
      return {
        ...createIdleAudioEvents(),
        paAnnouncementTriggered: paAudioNow,
        cabSwitchChime: cabSwitchChimeNow,
        tcmsResolvedChime: tcmsResolvedNow,
        radioAckChime: liveDispatchAckNow,
        wsBreakerCloseClunk: wsCloseClunkNow,
        mcbBreakerSnap: mcbSnapIdle,
      };
    }
    return this.executeActiveStep(
      state,
      sys,
      input,
      dt,
      paAudioNow,
      cabSwitchChimeNow,
      tcmsResolvedNow,
      liveDispatchAckNow,
      wsCloseClunkNow,
    );
  }

  private executeActiveStep(
    state: ISimulationState,
    sys: ISimulationSystems,
    input: IControlInput,
    dt: number,
    paAudioNow: boolean,
    cabSwitchChimeNow: boolean,
    tcmsResolvedNow: boolean,
    liveDispatchAckNow: boolean,
    wsCloseClunkNow: boolean,
  ): IAudioEvents {
    handleCruiseAndAtoInputCommands(state, sys, input, this.commands);
    if (input.coupleConsistPressed) {
      if (
        sys.nightInspection.getState().active &&
        state.challengeId !== 'rescue_towing' &&
        state.challengeId !== 'rescue_vistula_m2'
      ) {
        const on = sys.nightInspection.toggleGrinder?.() ?? false;
        sys.feedback.push(
          on
            ? 'Szlifierka torowa WŁĄCZONA [G] — utrzymuj 5–30 km/h w strefie szlifowania'
            : 'Szlifierka torowa WYŁĄCZONA [G]',
          0,
          on ? 'success' : 'neutral',
        );
      } else {
        executeCoupleRescueTrain(state, sys);
      }
    }
    const eff = this.controls.resolveEffectiveInput(state, sys, input);
    if (eff.cycleCameraPressed) {
      sys.equipmentCabinet.setCabinetView(false);
      sys.rescueTowing.setCouplerCamera(false);
    }
    state.hornActive = eff.hornActive;
    updateCameraState(state, Boolean(eff.cycleCameraPressed), dt);
    sys.feedback.tick(dt);
    const prevPosM = state.kinematics.positionM;
    const prevSpeedKmh = state.kinematics.speedKmh;
    const sample = state.alignment.sample(prevPosM);
    const weatherRes = sys.weather.step(
      state.alignment.hasSurfaceStart,
      prevPosM,
      sample.outdoorBlend,
      prevSpeedKmh,
      state.kinematics.serviceBrake,
      state.kinematics.emergencyBrake,
      Boolean(eff.toggleWipersPressed),
      dt,
      state.kinematics.throttle,
      sample.gradePercent,
      Boolean(eff.sanderActive),
      sys.radio.getState().slipperyRailsActive,
    );
    const emergencyTriggered = this.controls.advancePhysics(
      state,
      sys,
      eff,
      dt,
      weatherRes.brakeGripMultiplier,
      weatherRes.tractionGripMultiplier,
    );
    if (state.s1Aborted && state.gameMode === 'exam' && state.phase === 'gameover') {
      sys.exam.finalize(buildExamTelemetry(state, sys), true);
    }
    state.leverTarget = computeLeverTarget(state, eff);
    sys.turnaround.syncProcedureKinematics?.(state.leverTarget, state.kinematics.speedKmh);
    const turnaroundStep = this.handleTurnaroundStep(state, sys, dt);
    return this.evaluatePostPhysics(
      state,
      sys,
      input,
      eff,
      dt,
      prevPosM,
      prevSpeedKmh,
      emergencyTriggered,
      turnaroundStep.bufferCollision,
      weatherRes.wiperSweepTick,
      weatherRes.wspValveHiss,
      Boolean(weatherRes.thunderRumbleTriggered),
      paAudioNow,
      cabSwitchChimeNow,
      tcmsResolvedNow,
      liveDispatchAckNow,
      wsCloseClunkNow,
    );
  }

  private handleTurnaroundStep(state: ISimulationState, sys: ISimulationSystems, dt: number) {
    const res = sys.turnaround.step(state.kinematics.positionM, state.kinematics.speedKmh, dt);
    if (res.clampedPositionM !== null) {
      state.kinematics = {
        ...state.kinematics,
        positionM: res.clampedPositionM,
        speedMs: 0,
        speedKmh: 0,
        throttle: 0,
        emergencyBrake: res.bufferCollision || state.kinematics.emergencyBrake,
      };
      if (res.bufferCollision) applyPenalty(state, sys, -50, 'Zderzenie z kozłem oporowym! Hamulec awaryjny', 'danger');
    }
    if (res.cabSwitchFinished && sys.turnaround.getState(state.kinematics.positionM).technicalDiversionCompleted) {
      state.score += 150;
      sys.feedback.push('Zjazd techniczny na tor odstawczy ukończony! Służba zamknięta', 150, 'success');
      state.phase = 'gameover';
    }
    return res;
  }

  private evaluatePostPhysics(
    state: ISimulationState,
    sys: ISimulationSystems,
    rawInput: IControlInput,
    eff: IControlInput,
    dt: number,
    prevPosM: number,
    prevSpeedKmh: number,
    emergencyTriggered: boolean,
    bufferCollision: boolean,
    wiperSweepTick: boolean,
    wspValveHiss: boolean,
    thunderRumbleTriggered: boolean,
    paAudioNow: boolean,
    cabSwitchChimeNow: boolean,
    tcmsResolvedNow: boolean,
    liveDispatchAckNow: boolean,
    wsCloseClunkNow: boolean,
  ): IAudioEvents {
    const step = this.stepPostPhysicsSubsystems(state, sys, eff, dt, prevPosM, emergencyTriggered);
    const mcbSnapNow = state.pendingMcbBreakerSnap;
    state.pendingMcbBreakerSnap = false;
    const brakeStopHiss =
      (state.kinematics.serviceBrake > 0.08 || state.kinematics.emergencyBrake) &&
      prevSpeedKmh > 0.5 &&
      state.kinematics.speedKmh <= 0.01;
    const trackworkRadio =
      Boolean(step.inc.enteredTrackworkWarning) && (state.gameMode === 'duty' || state.gameMode === 'full_shift');
    const oncomingNow = sys.traffic.getState();
    const combinedSpeedKmh = state.kinematics.speedKmh + oncomingNow.speedMs * 3.6;
    const postOutdoor = state.alignment.sample(state.kinematics.positionM).outdoorBlend;
    return {
      hornActive: rawInput.hornActive,
      doorToggledTo: step.doorRes.toggledTo,
      boardingCompleteChime: step.boardingDone,
      overspeedWarning: this.controls.evaluateOverspeed(state, sys, dt),
      emergencyBrakeTriggered:
        emergencyTriggered ||
        bufferCollision ||
        step.rescue.couplerDamageThud ||
        (state.gameMode !== 'academy' && step.inc.czuwakTimedOut),
      railJointPulse: checkRailJoint(state),
      brakeStopHiss,
      atpTriggered: step.atp.violated,
      signalClearedChime: step.atp.cleared,
      czuwakAlertTriggered: step.inc.czuwakAlertTriggered || step.acad.czuwakTriggered || step.exam.scriptedCzuwakNow,
      czuwakBuzzerPulse: Boolean(step.inc.czuwakBuzzerPulse),
      czuwakAckChime: step.inc.czuwakAckChime,
      doorFaultBeep: step.doorRes.faultBeep,
      passingTrainWhoosh: step.traffic.passingTrainWhoosh,
      passingTrainCombinedSpeedKmh: step.traffic.passingTrainWhoosh ? combinedSpeedKmh : undefined,
      passingTrainUnderground: step.traffic.passingTrainWhoosh ? postOutdoor < 0.35 : undefined,
      radioDispatchTriggered:
        step.radio.dispatchTriggered ||
        step.night.radioTriggered ||
        step.acad.radioTriggered ||
        step.headwayRadio ||
        step.trailingTraffic.trailingUrgeRadioTriggered ||
        trackworkRadio ||
        step.tech.powerRestoredNow ||
        Boolean(step.rescue.connectorRadioTriggered) ||
        step.em.radioTriggered ||
        step.liveDispatch.triggeredNow,
      radioAckChime: step.radio.acknowledgedNow || liveDispatchAckNow,
      wiperSweepTick,
      academyStepCompleted: step.acad.stepCompleted,
      thirdRailSparkCrackle: step.light.sparkTriggeredNow || step.deadZoneStep.wsTrippedNow,
      highBeamDimBonusChime: step.light.dimCourtesyBonusAwarded,
      nightCrewClearedChime: step.night.clearedNow,
      nightCrewViolationBuzz: step.night.violatedNow,
      paAnnouncementTriggered: paAudioNow,
      cabSwitchChime: cabSwitchChimeNow,
      sop2WarningBeep: step.sop2.warningBeep,
      sop2InterventionTriggered: step.sop2.interventionTriggeredNow,
      powerOutageTriggered: step.tech.powerOutageTriggeredNow,
      powerRestoredClick: step.tech.powerRestoredNow,
      trackworkBhpChime: step.tech.trackworkBhpBonusAwarded,
      contactorClick: step.mech.contactorClick || step.tech.powerRestoredNow,
      airReleaseHiss: step.mech.airReleaseHiss,
      turnoutThud: step.mech.turnoutThud,
      tcmsFaultBeep: step.tcms.faultTriggeredNow || step.em.passengerBrakeAirHiss || step.exam.scriptedFaultNow,
      tcmsResolvedChime: tcmsResolvedNow || step.em.passengerBrakeResolvedChime,
      couplerLatchClank: step.rescue.couplerLatchClank,
      couplerDamageThud: step.rescue.couplerDamageThud,
      coldDarkBatteryClick: step.cd.batteryClick,
      coldDarkBreakerThump: step.cd.breakerThump,
      coldDarkBrakeTestHiss: step.cd.brakeTestHiss,
      coldDarkReadyChime: step.cd.readyChime,
      passengerBrakeAirHiss: step.em.passengerBrakeAirHiss,
      passengerBrakeResolvedChime: step.em.passengerBrakeResolvedChime,
      footstepSurface: step.walkRadio.footstepSurface,
      radioSquelchClick:
        step.walkRadio.radioSquelchClick ||
        ((): boolean => {
          const w = state.pendingWtpRadioSquelch;
          state.pendingWtpRadioSquelch = false;
          return w;
        })(),
      inspectionCheckChime: step.walkRadio.inspectionCheckChime,
      switchMotorThrow: step.fleetTurnout.switchMotorThrow,
      brakeSquealIntensity: step.fleetTurnout.brakeSquealIntensity,
      turnoutBogiePulse: step.fleetTurnout.turnoutBogiePulse,
      wspValveHiss,
      railGrinderActive: Boolean(sys.nightInspection.getState().grinderSparkingNow),
      wsBreakerTripArc: step.deadZoneStep.wsTrippedNow,
      wsBreakerCloseClunk: wsCloseClunkNow,
      sipGongTriggered: step.sipGongNow || paAudioNow,
      mcbBreakerSnap: mcbSnapNow,
      thunderRumbleTriggered,
      psdAlarmBeep: Boolean(step.doorRes.psdAlarmBeep),
      hermeticGateHydraulicsPulse: step.handoverGates.hermeticHydraulicsPulse,
      pneumaticCouplerHiss: step.handoverGates.pneumaticCouplerHiss,
      flashlightToggleClick: step.walkRadio.flashlightToggleClick,
      somTaskChime: step.walkRadio.somTaskChime,
      wheelFlatThumpPulse: step.depotEvacPax.wheelFlatThumpPulse,
      depotGateMotorHum: step.depotEvacPax.depotGateMotorHum,
      latheCuttingActive: step.depotEvacPax.latheCuttingActive,
      passengerIntercomRing: step.depotEvacPax.passengerIntercomRing,
      compressorAirDryerPurge: step.pneuRail.airDryerPurgeNow,
      pneumaticBrakeReleaseHiss: step.pneuRail.brakeReleaseHissNow,
      seria81CamshaftClack: step.mech.contactorClick,
      springBrakeLockClank: step.pneuRail.springBrakeLockChanged,
      railJointLoudness: step.pneuRail.railJointLoudness,
    };
  }

  private stepPostPhysicsSubsystems(
    state: ISimulationState,
    sys: ISimulationSystems,
    eff: IControlInput,
    dt: number,
    prevPosM: number,
    emergencyTriggered: boolean,
  ) {
    const rescue = stepRescueTowingSubstep(state, sys, prevPosM);
    const inSiding = sys.turnaround.getState(state.kinematics.positionM).phase !== 'inactive';
    const leadStep = sys.leadingTrain.step(state.kinematics.positionM, state.kinematics.speedKmh, sys.signals.getSignals(), dt);
    const leadState = sys.leadingTrain.getState();
    const trailingSnap = sys.trailingTraffic.getState();
    const nearestTrailingPosM = trailingSnap.active && trailingSnap.trains.length > 0 ? trailingSnap.trains[0].positionM : null;
    sys.signals.syncLeadingTrainBlocks?.(leadState.active ? leadState.positionM : null, 118, nearestTrailingPosM);
    const headwayRadio =
      leadStep.headwayWarningTriggeredNow &&
      Boolean(
        sys.radio.forceTriggerDispatch?.(
          'Dyspozytor: Zwolnij, przed tobą opóźniony skład — zachowaj odstęp blokowy!',
          15,
          'headway',
        ),
      );
    const atp = this.controls.evaluateSignals(state, sys, prevPosM, dt);
    const inc = this.controls.evaluateIncidents(state, sys, Boolean(eff.acknowledgeCzuwakPressed), dt);
    const tech = this.stepTechnicalAndFullShift(state, sys, inSiding, dt);
    const radio = this.controls.evaluateRadio(state, sys, Boolean(eff.acknowledgeRadioPressed), dt);
    const traffic = sys.traffic.step(state.kinematics.positionM, dt);
    const postSample = state.alignment.sample(state.kinematics.positionM);
    const light = this.controls.evaluateComfortAndLighting(state, sys, eff, dt, postSample, emergencyTriggered);
    const mech = this.controls.evaluateMechanicalAudio(state, dt, postSample);
    const night = this.modeRules.evaluateNightInspection(state, sys, dt);
    const { doorRes, boardingDone, acad, sipGongNow } = this.stepDoorsAndAcademy(
      state,
      sys,
      eff,
      dt,
      inSiding,
      atp.cleared,
      inc.czuwakAckChime,
      radio.acknowledgedNow,
      inc.doorFaultResolvedClose,
    );
    const sop2 = this.controls.evaluateSop2(state, sys, dt);
    const wearImpact = sys.fleetMaintenance.getWearImpact(state.trainModel.id);
    const opScales = resolveOperationalEventScales(state.operationalEventsMode);
    const weatherNow = sys.weather.getState();
    const deadZoneTripsEnabled =
      state.gameMode !== 'sandbox' &&
      state.gameMode !== 'academy' &&
      state.gameMode !== 'passenger' &&
      state.gameMode !== 'trainspotting' &&
      state.gameMode !== 'dispatcher' &&
      !state.atoEnabled;
    const deadZoneStep = sys.deadZones.step({
      enabled: deadZoneTripsEnabled,
      positionM: state.kinematics.positionM,
      speedKmh: state.kinematics.speedKmh,
      throttle: state.kinematics.throttle,
      serviceBrake: state.kinematics.serviceBrake,
      leverTarget: state.leverTarget,
      regeneratingActive: sys.ecoDriving.getState().regeneratingActive,
      dtSec: dt,
    });
    if (deadZoneStep.wsTrippedNow) {
      sys.feedback.push(
        'WYBITY WYŁĄCZNIK SZYBKI (WS)! Łuk 750V w strefie martwej — wyzeruj nastawnik (0) i załącz WS na pulpicie lub w TCMS [T]',
        0,
        'danger',
      );
      sys.tachograph.recordEvent?.(
        state.elapsedTimeSec,
        state.kinematics.positionM,
        state.kinematics.speedKmh,
        'emergency_brake',
        'Wybicie WS w strefie martwej',
        'WS Breaker Trip (Dead Zone)',
      );
    } else if (deadZoneStep.cleanPassAwarded) {
      state.score += deadZoneStep.cleanPassPoints;
      sys.feedback.push(
        'Technika jazdy: czysty wybieg przez strefę martwą 750V (+25 pkt)',
        deadZoneStep.cleanPassPoints,
        'success',
      );
    }
    const depotEvacPax = stepDepotEvacPassengerSubsystems(state, sys, dt, postSample.outdoorBlend);
    const evac0V = sys.intercomEvac.getEvacuationState().thirdRailDeenergized0V;
    const doorFaultNow = sys.incidents.getDoorFaultState();
    const deadZoneNow = sys.deadZones.getState();
    const tcms = sys.tcms.step({
      enabled: state.gameMode === 'duty' || state.gameMode === 'full_shift' || state.gameMode === 'challenge',
      trainModelId: state.trainModel.id,
      speedKmh: state.kinematics.speedKmh,
      throttle: state.kinematics.throttle,
      serviceBrake: state.kinematics.serviceBrake,
      emergencyBrake: state.kinematics.emergencyBrake,
      doorState: state.doorState,
      doorFaultActive: doorFaultNow.phase !== 'none',
      doorFaultCarNumber: doorFaultNow.blockedCarNumber ?? null,
      photocellBlocked: Boolean(doorFaultNow.photocellBlocked),
      powerOutageActive: sys.technicalEvents.getPowerOutageState().active || evac0V,
      deadZoneVoltageV: evac0V ? 0 : deadZoneNow.effectiveVoltageV,
      wsBreakerTripped: deadZoneNow.breakerTripped,
      dtSec: dt,
      faultChanceMultiplier: wearImpact.tcmsFaultChanceMultiplier * opScales.tcmsFaultChanceScale,
      wheelSlipKind: weatherNow.wheelSlipKind,
      wheelSlipIntensity: weatherNow.wheelSlipIntensity,
    });
    if (tcms.faultTriggeredNow) sys.feedback.push(sys.tcms.getState().faultTitlePl, 0, 'warning');
    stepPsdAndEquipmentCabinet(state, sys, dt, tcms.faultTriggeredNow);
    const em = stepEmergencyProcedures(state, sys, () => this.modeRules.advanceToNextStation(state, sys), dt);
    const cd = stepColdDarkSubsystem(state, sys, dt);
    stepStpKabatyPulloutSubstep(state, sys, eff, dt);
    const exam = stepExamSubstep(state, sys);
    stepStoryScenarioSubstep(state, sys);
    stepCustomScenarioSubstep(state, sys);
    stepHomologationSubstep(state, sys, dt);
    const handoverGates = stepHandoverAndHermeticSubsystems(state, sys, dt);
    const tunnelIntStep = sys.tunnelIntervention.step({
      enabled: state.operationalEventsMode !== 'off',
      gameMode: state.gameMode,
      positionM: state.kinematics.positionM,
      speedKmh: state.kinematics.speedKmh,
      outdoorBlend: postSample.outdoorBlend,
      distanceToStationM: buildStationProgress(state).distanceToTargetM,
      nightServiceActive: sys.nightInspection.getState().active,
      dtSec: dt,
      chanceScale: opScales.tcmsFaultChanceScale,
    });
    if (tunnelIntStep.triggeredNow && tunnelIntStep.feedbackPl) {
      sys.feedback.push(tunnelIntStep.feedbackPl, 0, 'warning');
    }
    const walkRadio = stepWalkAroundAndRadio(state, sys, state.walkAroundMoveInput, dt);
    const fleetTurnout = stepFleetAndTurnoutSubsystems(state, sys, prevPosM, sop2.interventionTriggeredNow, dt);
    const trailingTraffic = stepTrailingTrafficQueue(state, sys, dt);
    const turnaroundNow = sys.turnaround.getState(state.kinematics.positionM);
    const liveDispatch = sys.liveDispatcher.step({
      enabled: state.gameMode === 'duty' || state.gameMode === 'full_shift',
      gameMode: state.gameMode,
      opMode: state.operationalEventsMode,
      positionM: state.kinematics.positionM,
      speedKmh: state.kinematics.speedKmh,
      stationIndex: state.stationIndex,
      stations: state.stations,
      distanceToTargetM: buildStationProgress(state).distanceToTargetM,
      doorState: state.doorState,
      boardingCompleted: state.boardingCompleted,
      turnaroundPhase: turnaroundNow.phase,
      turnaroundLegsCompleted: turnaroundNow.legsCompleted,
      nextSignal: buildNextSignalProgress(state, sys),
      dtSec: dt,
    });
    if (liveDispatch.holdTickSec > 0) sys.schedule.addAuthorizedHoldSec?.(liveDispatch.holdTickSec);
    if (liveDispatch.scoreDelta !== 0) state.score = Math.max(0, state.score + liveDispatch.scoreDelta);
    if (liveDispatch.feedbackPl) {
      sys.feedback.push(
        liveDispatch.feedbackPl,
        liveDispatch.scoreDelta,
        liveDispatch.violatedNow ? 'danger' : liveDispatch.completedNow ? 'success' : 'neutral',
      );
    }
    sys.tachograph.recordStep(
      state.elapsedTimeSec,
      state.kinematics.positionM,
      state.kinematics.speedKmh,
      computeEffectiveSpeedLimit(state, sys),
    );
    if (emergencyTriggered || sop2.interventionTriggeredNow) {
      sys.tachograph.recordEvent?.(
        state.elapsedTimeSec,
        state.kinematics.positionM,
        state.kinematics.speedKmh,
        'emergency_brake',
        sop2.interventionTriggeredNow ? 'Interwencja SOP-2' : 'Hamulec awaryjny',
        sop2.interventionTriggeredNow ? 'SOP-2 Intervention' : 'Emergency Brake',
      );
    }
    if (weatherNow.wheelSlipActive) {
      sys.tachograph.recordEvent?.(
        state.elapsedTimeSec,
        state.kinematics.positionM,
        state.kinematics.speedKmh,
        'wheel_slip',
        weatherNow.wspActive ? 'Poślizg hamowania (WSP)' : 'Poślizg osi napędowych',
        weatherNow.wspActive ? 'Brake Slide (WSP)' : 'Drive Axle Slip',
      );
    }
    if (eff.hornActive && state.kinematics.speedKmh > 1) {
      sys.tachograph.recordEvent?.(
        state.elapsedTimeSec,
        state.kinematics.positionM,
        state.kinematics.speedKmh,
        'horn_rp1',
        'Sygnał Rp1 Baczność',
        'Rp1 Warning Horn',
      );
    }
    if (sys.ecoDriving.getState().regeneratingActive && state.kinematics.speedKmh > 20) {
      sys.tachograph.recordEvent?.(
        state.elapsedTimeSec,
        state.kinematics.positionM,
        state.kinematics.speedKmh,
        'regen_brake',
        'Rekuperacja energii',
        'Regenerative Braking',
      );
    }
    const pneuRail = stepPneumaticsAndRailfan(state, sys, doorRes.toggledTo !== null, dt);
    return {
      atp,
      inc,
      tech,
      radio,
      traffic,
      light,
      mech,
      night,
      doorRes,
      boardingDone,
      acad,
      sop2,
      headwayRadio,
      tcms,
      rescue,
      cd,
      em,
      exam,
      walkRadio,
      fleetTurnout,
      trailingTraffic,
      liveDispatch,
      deadZoneStep,
      sipGongNow,
      handoverGates,
      depotEvacPax,
      pneuRail,
    };
  }

  private stepTechnicalAndFullShift(
    state: ISimulationState,
    sys: ISimulationSystems,
    inSiding: boolean,
    dt: number,
  ): ITunnelTechnicalStepResult {
    if (state.gameMode === 'full_shift' && state.fullShiftStage === 1 && !state.fullShiftDepotDone) {
      if (state.kinematics.positionM >= (state.alignment.hasSurfaceStart ? 5 : 35)) {
        state.fullShiftDepotDone = true;
        state.fullShiftStage = 2;
        state.score += FULL_SHIFT_STAGE1_BONUS_PTS;
        sys.feedback.push(
          'Etap 1 zaliczony: Wyjazd na szlak ukończony — Etap 2/3: Kurs pasażerski',
          FULL_SHIFT_STAGE1_BONUS_PTS,
          'success',
        );
      }
    }
    const posM = state.kinematics.positionM;
    const progress = buildStationProgress(state);
    const opScales = resolveOperationalEventScales(state.operationalEventsMode);
    const tech = sys.technicalEvents.step({
      enabled: state.gameMode === 'duty' || state.gameMode === 'full_shift',
      positionM: posM,
      speedKmh: state.kinematics.speedKmh,
      doorsOpen: state.doorState === 'open' || inSiding,
      hornActive: state.hornActive,
      outdoorBlend: state.alignment.sample(posM).outdoorBlend,
      stationIndex: state.stationIndex,
      distanceToStationM: progress.distanceToTargetM,
      trackworkZones: sys.incidents.getTrackworkZones(),
      dtSec: dt,
      powerOutageScale: opScales.powerOutageScale,
    });
    if (tech.trackworkBhpBonusAwarded) {
      state.score += TRACKWORK_BHP_BONUS_PTS;
      sys.feedback.push(
        'Bonus BHP: Sygnał Baczność [H] i bezpieczny przejazd przy robotach torowych',
        TRACKWORK_BHP_BONUS_PTS,
        'success',
      );
    }
    if (tech.powerOutageTriggeredNow) {
      sys.feedback.push('ZANIK NAPIĘCIA 750V w 3. szynie! Oświetlenie awaryjne — jazda z rozpędu', 0, 'warning');
    }
    if (tech.powerRestoredNow) {
      sys.feedback.push('Zasilanie 750V przywrócone — potwierdź radio [R] i kontynuuj jazdę', 0, 'neutral');
      sys.radio.forceTriggerDispatch?.(
        'Dyspozytor: Zasilanie 750V w 3. szynie przywrócone — potwierdź odbiór [R] i kontynuuj jazdę.',
        16,
        'inspection',
      );
    }
    return tech;
  }

  private stepDoorsAndAcademy(
    state: ISimulationState,
    sys: ISimulationSystems,
    eff: IControlInput,
    dt: number,
    inSiding: boolean,
    cleared: boolean,
    czuwakAckChime: boolean,
    radioAck: boolean,
    faultResolvedClose: boolean,
  ) {
    const prevServed = state.stationsServed;
    const prevAnnText = sys.announcements.getCurrent()?.text ?? null;
    const doorRes = inSiding
      ? { toggledTo: null, faultBeep: false }
      : this.doors.handleDoorToggle(state, sys, eff, faultResolvedClose, () =>
          this.modeRules.advanceToNextStation(state, sys),
        );
    const boardingDone = inSiding ? false : this.doors.updateBoarding(state, sys, dt);
    if (!inSiding) {
      this.doors.checkStationOvershoot(state, sys, () => this.modeRules.advanceToNextStation(state, sys));
    }
    const progress = buildStationProgress(state);
    if (!shouldSkipPassengerStations(state) && !inSiding) {
      sys.announcements.update(
        progress.stationIndex,
        progress.station.name,
        progress.distanceToTargetM,
        state.kinematics.speedKmh,
        dt,
        getStationPlatformSide(progress.station),
        state.line.id,
      );
    }
    if (boardingDone && state.doorState === 'open' && !inSiding) {
      sys.announcements.triggerDoorClosingWarning?.(progress.station.name);
    }
    const nextAnnText = sys.announcements.getCurrent()?.text ?? null;
    const sipGongNow = Boolean(nextAnnText && nextAnnText !== prevAnnText);
    const acad =
      state.gameMode === 'academy'
        ? this.modeRules.evaluateAcademyStep(state, sys, {
            redSignalClearedNow: cleared,
            czuwakAckChime,
            radioAcknowledgedNow: radioAck,
            stationServedNow: state.stationsServed > prevServed,
            dtSec: dt,
          })
        : { czuwakTriggered: false, radioTriggered: false, stepCompleted: false };
    return { doorRes, boardingDone, acad, sipGongNow };
  }
}
