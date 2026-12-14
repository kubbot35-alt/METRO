import { AcademyController } from '../../domain/academySystem';
import { StationAnnouncementTracker } from '../../domain/announcementTracker';
import { CabRadioSystem } from '../../domain/cabRadioSystem';
import { ColdDarkStartupSystem } from '../../domain/coldDarkSystem';
import { PassengerComfortSystem } from '../../domain/comfortSystem';
import { CrewHandoverSystem } from '../../domain/crewHandoverSystem';
import { DEPOT_HALL_START_M } from '../../domain/depotHallSystem';
import { EcoDrivingSystem } from '../../domain/ecoDrivingSystem';
import { EmergencyProceduresSystem } from '../../domain/emergencyProceduresSystem';
import { EquipmentCabinetSystem } from '../../domain/equipmentCabinetSystem';
import { LicenseExamSystem } from '../../domain/examSystem';
import { FeedbackTracker } from '../../domain/feedbackTracker';
import { HermeticGatesSystem } from '../../domain/hermeticGatesSystem';
import { HomologationTestSystem } from '../../domain/homologationTestSystem';
import { MetroIncidentSystem } from '../../domain/incidentSystem';
import { LiveDispatcherOrderSystem } from '../../domain/liveDispatcherOrders';
import { NightInspectionSystem } from '../../domain/nightInspectionSystem';
import { PaIntercomSystem } from '../../domain/paIntercomSystem';
import { PassengerFreeRoamSystem } from '../../domain/passengerFreeRoamSystem';
import { PassengerIntercomAndEvacuationSystem } from '../../domain/passengerIntercomAndEvacuationSystem';
import type { PassengerSeatId } from '../../domain/passengerViewModel';
import { PlatformScreenDoorsSystem } from '../../domain/platformScreenDoorsSystem';
import { DispatcherRadioSystem } from '../../domain/radioSystem';
import { RailfanCameraDirector } from '../../domain/railfanCameraDirector';
import { ScenarioEventRuntime } from '../../domain/scenarioStudioRuntime';
import { MetroScheduleController } from '../../domain/scheduleSystem';
import { StationDutySystem } from '../../domain/stationDutySystem';
import { StoryScenarioSystem } from '../../domain/storyScenarioSystem';
import { StpKabatyPulloutSystem } from '../../domain/stpKabatyPulloutScenario';
import { TachographRecorder } from '../../domain/tachographSystem';
import { TrafficDispatcherSystem } from '../../domain/trafficDispatcherSystem';
import { buildTrainspottingSpots, pickDefaultTrainspottingSpotIndex } from '../../domain/trainspottingSystem';
import { TunnelInterventionSystem } from '../../domain/tunnelInterventionSystem';
import { TunnelTechnicalEventsSystem } from '../../domain/tunnelTechnicalEvents';
import { TurnoutSwitchSystem } from '../../domain/turnoutSwitchSystem';
import type {
  AtoStatus,
  CameraMode,
  ChallengeId,
  DoorSide,
  DoorState,
  ExamId,
  GameModeId,
  GamePhase,
  ISpeedLimitZone,
  IStationSpec,
  ITrainPhysicsModel,
  TrainLiveryId,
} from '../../domain/types';
import { WalkAroundSystem } from '../../domain/walkAroundSystem';
import { BrakeThermalSystem } from '../physics/brakeThermalSystem';
import { PneumaticBrakeSystem } from '../physics/pneumaticBrakeSystem';
import { createInitialKinematics } from '../physics/trainPhysics';
import { METRO_LINE_M1 } from '../stations';
import { MetroAtoController } from '../systems/atoSystem';
import { CruiseControlSystem } from '../systems/cruiseAndEcoCoastSystem';
import { DepotLatheAndWashSystem } from '../systems/depotLatheAndWashSystem';
import { FleetMaintenanceSystem } from '../systems/fleetMaintenanceSystem';
import { LeadingTrainSystem } from '../systems/leadingTrainSystem';
import { LightingAndSparksSystem } from '../systems/lightingAndSparksSystem';
import { RescueTowingSystem } from '../systems/rescueTowingSystem';
import { TunnelSignalSystem } from '../systems/signalSystem';
import { Sop2System } from '../systems/sop2System';
import { RUSH_HOUR_SPEC } from '../systems/timeOfDayCatalog';
import { OppositeTrackTrafficSystem } from '../systems/trafficSystem';
import { TrailingTrafficQueueSystem } from '../systems/trailingTrafficQueueSystem';
import { TerminusTurnaroundSystem } from '../systems/turnaroundSystem';
import { MetroWeatherSystem } from '../systems/weatherSystem';
import { BogieTurnoutDetector } from '../tracks/bogieTurnoutDetector';
import { ThirdRailDeadZoneSystem } from '../tracks/thirdRailDeadZoneSystem';
import { getLineTrackAlignment } from '../tracks/trackAlignment';
import { TcmsSystem } from '../trains/tcms/tcmsSystem';
import { getTrainModelSpec } from '../trains/trainCatalog';
import { applyLiveryToTrainSpec } from '../trains/trainLiveryResolver';
import type { ISimulationState, ISimulationSystems } from './runtimeContracts';
import type { IScoringEvaluator } from './snapshotSlices';

export type { ISimulationState, ISimulationSystems };

function createOpenHallDepotSystem(): DepotLatheAndWashSystem {
  const sys = new DepotLatheAndWashSystem();
  sys.reset(96, true);
  return sys;
}

export function buildDefaultSystems(
  physics: ITrainPhysicsModel,
  scoring: IScoringEvaluator,
  stations: readonly IStationSpec[],
  overrides: Partial<ISimulationSystems>,
): ISimulationSystems {
  return {
    physics,
    scoring,
    signals: overrides.signals ?? new TunnelSignalSystem(),
    feedback: overrides.feedback ?? new FeedbackTracker(),
    announcements: overrides.announcements ?? new StationAnnouncementTracker(),
    schedule: overrides.schedule ?? new MetroScheduleController(stations),
    incidents: overrides.incidents ?? new MetroIncidentSystem(stations),
    traffic: overrides.traffic ?? new OppositeTrackTrafficSystem(),
    radio: overrides.radio ?? new DispatcherRadioSystem(stations),
    weather: overrides.weather ?? new MetroWeatherSystem(),
    academy: overrides.academy ?? new AcademyController(),
    tachograph: overrides.tachograph ?? new TachographRecorder(),
    ato: overrides.ato ?? new MetroAtoController(),
    lighting: overrides.lighting ?? new LightingAndSparksSystem(),
    nightInspection: overrides.nightInspection ?? new NightInspectionSystem(stations),
    comfort: overrides.comfort ?? new PassengerComfortSystem(),
    ecoDriving: overrides.ecoDriving ?? new EcoDrivingSystem(),
    paIntercom: overrides.paIntercom ?? new PaIntercomSystem(),
    turnaround: overrides.turnaround ?? new TerminusTurnaroundSystem(),
    sop2: overrides.sop2 ?? new Sop2System(),
    leadingTrain: overrides.leadingTrain ?? new LeadingTrainSystem(stations),
    technicalEvents: overrides.technicalEvents ?? new TunnelTechnicalEventsSystem(),
    tcms: overrides.tcms ?? new TcmsSystem(),
    rescueTowing: overrides.rescueTowing ?? new RescueTowingSystem(),
    trafficDispatcher: overrides.trafficDispatcher ?? new TrafficDispatcherSystem(),
    coldDark: overrides.coldDark ?? new ColdDarkStartupSystem(),
    emergencyProcedures: overrides.emergencyProcedures ?? new EmergencyProceduresSystem(),
    exam: overrides.exam ?? new LicenseExamSystem(),
    walkAround: overrides.walkAround ?? new WalkAroundSystem(),
    cabRadio: overrides.cabRadio ?? new CabRadioSystem(),
    fleetMaintenance: overrides.fleetMaintenance ?? new FleetMaintenanceSystem(),
    turnoutSwitches: overrides.turnoutSwitches ?? new TurnoutSwitchSystem(),
    trailingTraffic: overrides.trailingTraffic ?? new TrailingTrafficQueueSystem(),
    liveDispatcher: overrides.liveDispatcher ?? new LiveDispatcherOrderSystem(),
    bogieDetector: overrides.bogieDetector ?? new BogieTurnoutDetector(),
    deadZones: overrides.deadZones ?? new ThirdRailDeadZoneSystem(),
    storyScenario: overrides.storyScenario ?? new StoryScenarioSystem(),
    brakeThermal: overrides.brakeThermal ?? new BrakeThermalSystem(),
    customScenario: overrides.customScenario ?? new ScenarioEventRuntime(),
    cruiseControl: overrides.cruiseControl ?? new CruiseControlSystem(),
    homologationTest: overrides.homologationTest ?? new HomologationTestSystem(),
    psd: overrides.psd ?? new PlatformScreenDoorsSystem(),
    equipmentCabinet: overrides.equipmentCabinet ?? new EquipmentCabinetSystem(),
    crewHandover: overrides.crewHandover ?? new CrewHandoverSystem(),
    hermeticGates: overrides.hermeticGates ?? new HermeticGatesSystem(),
    tunnelIntervention: overrides.tunnelIntervention ?? new TunnelInterventionSystem(),
    stationDuty: overrides.stationDuty ?? new StationDutySystem(),
    depotLatheWash: overrides.depotLatheWash ?? createOpenHallDepotSystem(),
    intercomEvac: overrides.intercomEvac ?? new PassengerIntercomAndEvacuationSystem(),
    passengerFreeRoam: overrides.passengerFreeRoam ?? new PassengerFreeRoamSystem(),
    pneumatics: overrides.pneumatics ?? new PneumaticBrakeSystem(),
    railfanCamera: overrides.railfanCamera ?? new RailfanCameraDirector(),
    stpPullout: overrides.stpPullout ?? new StpKabatyPulloutSystem(),
  };
}

function createInitialModeAndConfig(stations: readonly IStationSpec[], speedZones: readonly ISpeedLimitZone[]) {
  return {
    line: METRO_LINE_M1,
    fullShiftBaseLine: null,
    stations,
    speedZones,
    alignment: getLineTrackAlignment(METRO_LINE_M1.id, stations),
    phase: 'title' as GamePhase,
    gameMode: 'duty' as GameModeId,
    atoEnabled: false,
    atoStatus: 'off' as AtoStatus,
    challengeId: 'inverter_fault' as ChallengeId,
    challengeOutcome: null,
    selectedLiveryId: 'default' as TrainLiveryId,
    customLiveryConfig: null,
    trainModel: applyLiveryToTrainSpec(getTrainModelSpec('inspiro'), 'default'),
    timeOfDay: RUSH_HOUR_SPEC,
    timeOfDayConfigured: false,
    cameraMode: 'cab' as CameraMode,
    cameraNotice: null,
    cameraNoticeId: 1,
  };
}

function createInitialTelemetryCounters() {
  return {
    kinematics: createInitialKinematics(),
    doorState: 'closed' as DoorState,
    openDoorSide: null as DoorSide | null,
    stationIndex: 0,
    boardingTimerSec: 0,
    boardingCompleted: false,
    stopAwarded: false,
    stationsServed: 0,
    stationsMissed: 0,
    score: 0,
    penaltiesCount: 0,
    overspeedViolations: 0,
    redSignalViolations: 0,
    czuwakViolations: 0,
    czuwakAcksCount: 0,
    doorFaultsResolvedCount: 0,
    bestStopErrorM: null as number | null,
    totalStopErrorM: 0,
    elapsedTimeSec: 0,
    legElapsedTimeSec: 0,
    overspeedCooldownSec: 0,
    lastJointIndex: 0,
  };
}

export function createInitialSimulationState(
  stations: readonly IStationSpec[],
  speedZones: readonly ISpeedLimitZone[],
): ISimulationState {
  return {
    ...createInitialModeAndConfig(stations, speedZones),
    ...createInitialTelemetryCounters(),
    hornActive: false,
    atpActive: false,
    activeCautionLimitKmh: null,
    leverTarget: 0,
    passengersCarried: 0,
    currentStationBoardedCount: 0,
    stationSplits: [],
    pendingPaAudio: false,
    pendingCabSwitchChime: false,
    pendingTcmsResolvedChime: false,
    pendingCouplerClank: false,
    activeScheduleStartClockSec: null,
    prevContactorNotch: 0,
    prevAirBrakeHeld: false,
    turnoutThudCooldownSec: 0,
    sop2SettingEnabled: true,
    sop2SandboxOverride: false,
    depotHallStart: false,
    passengerSeatId: 'window_left' as PassengerSeatId,
    passengerCarIndex: 0,
    trainspottingSpotIndex: pickDefaultTrainspottingSpotIndex(buildTrainspottingSpots(METRO_LINE_M1, stations)),
    trainspottingWalkOffsetM: -18,
    fullShiftStage: 1,
    fullShiftDepotDone: false,
    fullShiftOutboundDone: false,
    fullShiftTurnaroundDone: false,
    fullShiftReturnDone: false,
    priorLegsTotalStations: 0,
    coldDarkStart: false,
    pendingColdDarkBatteryClick: false,
    pendingColdDarkBreakerThump: false,
    pendingColdDarkBrakeTestHiss: false,
    pendingColdDarkReadyChime: false,
    pendingPassengerBrakeHiss: false,
    pendingPassengerBrakeResolvedChime: false,
    examId: 'exam_seria81' as ExamId,
    caShpSettingEnabled: true,
    lastLeverTarget: 0,
    s1AbortPending: false,
    s1Aborted: false,
    examScriptedFaultTriggered: false,
    examScriptedCzuwakTriggered: false,
    walkAroundMoveInput: { forward: false, backward: false, left: false, right: false, sprint: false },
    pendingRadioSquelch: false,
    pendingInspectionChime: false,
    dynamicTimeRate: 0,
    operationalEventsMode: 'realistic',
    pendingLiveDispatchAckChime: false,
    pendingWsBreakerCloseClunk: false,
    pendingMcbBreakerSnap: false,
    occJumpInTrainId: null,
    occJumpInTrainCode: null,
    occJumpInReturnLine: null,
    activeStoryScenarioId: null,
    storyScenarioSzTriggered: false,
    startupMode: 'quick',
    liveWarsawClock: false,
    liveWarsawClockSpec: null,
    pendingPneumaticCouplerHiss: false,
    nightHermeticAutoTriggered: false,
    wtpLiveSnapshot: null,
    lastWtpAlertRadioId: null,
    pendingWtpRadioSquelch: false,
    pendingFlashlightClick: false,
    pendingSomTaskChime: false,
    stationDutyStationIndex: 2,
  };
}

export function resolveInitialTrainPositionM(state: ISimulationState): number {
  const coldDarkHall = state.coldDarkStart && (state.gameMode === 'duty' || state.gameMode === 'full_shift' || state.gameMode === 'exam');
  const isDepotShunting = state.gameMode === 'challenge' && state.challengeId === 'depot_shunting';
  const canUseHall =
    (state.depotHallStart || state.gameMode === 'full_shift' || coldDarkHall || isDepotShunting) &&
    state.line.hasSurfaceStart &&
    state.gameMode !== 'academy' &&
    state.gameMode !== 'trainspotting';
  return canUseHall ? DEPOT_HALL_START_M : 0;
}

export function resetRunMetrics(state: ISimulationState): void {
  Object.assign(state, createInitialTelemetryCounters());
  const isDepotShunting = state.gameMode === 'challenge' && state.challengeId === 'depot_shunting';
  if (
    (state.gameMode === 'full_shift' ||
      isDepotShunting ||
      (state.coldDarkStart && (state.gameMode === 'duty' || state.gameMode === 'exam'))) &&
    state.line.hasSurfaceStart
  ) {
    state.depotHallStart = true;
  }
  state.kinematics = { ...state.kinematics, positionM: resolveInitialTrainPositionM(state) };
  state.phase = 'playing';
  state.activeScheduleStartClockSec = null;
  state.hornActive = false;
  state.atpActive = false;
  state.activeCautionLimitKmh = null;
  state.leverTarget = 0;
  state.lastLeverTarget = 0;
  state.s1AbortPending = false;
  state.s1Aborted = false;
  state.examScriptedFaultTriggered = false;
  state.examScriptedCzuwakTriggered = false;
  state.cameraMode = state.gameMode === 'passenger' ? 'interior' : state.gameMode === 'trainspotting' ? 'station' : 'cab';
  state.atoEnabled = state.gameMode === 'passenger';
  state.atoStatus = 'off';
  state.cameraNotice = null;
  state.passengersCarried = 0;
  state.currentStationBoardedCount = 0;
  state.stationSplits = [];
  state.pendingPaAudio = false;
  state.pendingCabSwitchChime = false;
  state.pendingTcmsResolvedChime = false;
  state.pendingCouplerClank = false;
  state.pendingColdDarkBatteryClick = false;
  state.pendingColdDarkBreakerThump = false;
  state.pendingColdDarkBrakeTestHiss = false;
  state.pendingColdDarkReadyChime = false;
  state.pendingPassengerBrakeHiss = false;
  state.pendingPassengerBrakeResolvedChime = false;
  state.challengeOutcome = null;
  state.prevContactorNotch = 0;
  state.prevAirBrakeHeld = false;
  state.turnoutThudCooldownSec = 0;
  state.trainspottingWalkOffsetM = -18;
  state.fullShiftStage = 1;
  state.fullShiftDepotDone = false;
  state.fullShiftOutboundDone = false;
  state.fullShiftTurnaroundDone = false;
  state.fullShiftReturnDone = false;
  state.priorLegsTotalStations = 0;
  state.pendingRadioSquelch = false;
  state.pendingInspectionChime = false;
  state.pendingLiveDispatchAckChime = false;
  state.pendingWsBreakerCloseClunk = false;
  state.pendingMcbBreakerSnap = false;
  state.pendingPneumaticCouplerHiss = false;
  state.nightHermeticAutoTriggered = false;
  state.lastWtpAlertRadioId = null;
  state.pendingWtpRadioSquelch = false;
  state.pendingFlashlightClick = false;
  state.pendingSomTaskChime = false;
  state.walkAroundMoveInput = { forward: false, backward: false, left: false, right: false, sprint: false };
}

export function resetSubsystemControllers(state: ISimulationState, sys: ISimulationSystems): void {
  const coldDarkActive = state.coldDarkStart && (state.gameMode === 'duty' || state.gameMode === 'full_shift' || state.gameMode === 'exam');
  sys.coldDark.reset(coldDarkActive);
  sys.lighting.reset(state.gameMode === 'academy' || coldDarkActive ? 'off' : 'low');
  sys.feedback.reset();
  sys.signals.reset();
  sys.announcements.reset();
  sys.schedule.reset();
  sys.incidents.reset();
  sys.traffic.reset();
  sys.radio.reset();
  sys.weather.reset();
  sys.academy.reset();
  sys.tachograph.reset();
  sys.ato.reset();
  sys.nightInspection.reset();
  sys.comfort.reset();
  sys.ecoDriving.reset();
  sys.paIntercom.reset();
  sys.turnaround.reset();
  sys.sop2.reset();
  sys.leadingTrain.reset();
  sys.technicalEvents.reset();
  sys.tcms.reset();
  sys.rescueTowing.reset();
  sys.trafficDispatcher.reset(state.line);
  sys.emergencyProcedures.reset();
  sys.exam.configure(state.gameMode === 'exam', state.examId);
  sys.walkAround.reset();
  sys.cabRadio.reset(state.line.id === 'M2' ? 2 : 1);
  sys.turnoutSwitches.reset();
  sys.trailingTraffic.reset();
  sys.liveDispatcher.reset();
  sys.bogieDetector.reset();
  sys.deadZones.configureRoute(state.line.id, state.stations, state.alignment.hasSurfaceStart);
  sys.deadZones.reset();
  sys.storyScenario.reset();
  sys.brakeThermal.reset();
  sys.customScenario.reset();
  sys.cruiseControl.reset();
  sys.homologationTest.reset(state.gameMode === 'challenge' && state.challengeId === 'homologation_test', state.trainModel.id);
  sys.psd.reset();
  sys.equipmentCabinet.reset(false);
  sys.crewHandover.reset();
  sys.hermeticGates.configureForRoute(state.line.id, state.stations);
  sys.hermeticGates.reset();
  sys.tunnelIntervention.reset();
  sys.stationDuty.reset();
  const isDepotShunting = state.gameMode === 'challenge' && state.challengeId === 'depot_shunting';
  const storedWheelPct = sys.fleetMaintenance.getRecord(state.trainModel.id).wheelConditionPct ?? 96;
  sys.depotLatheWash.reset(isDepotShunting ? 62 : storedWheelPct, state.line.hasSurfaceStart);
  sys.intercomEvac.reset();
  sys.passengerFreeRoam.reset('onboard_seated');
  sys.pneumatics.reset(state.trainModel.id);
  sys.railfanCamera.deactivate();
  sys.stpPullout.stop();
}
