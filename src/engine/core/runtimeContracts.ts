import type { IAcademyController } from '../../domain/academySystem';
import type { IAnnouncementTracker } from '../../domain/announcementTracker';
import type { ICabRadioController } from '../../domain/cabRadioSystem';
import type { IColdDarkController } from '../../domain/coldDarkSystem';
import type { IPassengerComfortController } from '../../domain/comfortSystem';
import type { ICrewHandoverSystem, StartupModeId } from '../../domain/crewHandoverSystem';
import type { ICustomLiveryConfig } from '../../domain/customLiveryTypes';
import type { IEcoDrivingController } from '../../domain/ecoDrivingSystem';
import type { IEmergencyProceduresController } from '../../domain/emergencyProceduresSystem';
import type { IEquipmentCabinetSystem } from '../../domain/equipmentCabinetSystem';
import type { ILicenseExamController } from '../../domain/examSystem';
import type { IFeedbackTracker } from '../../domain/feedbackTracker';
import type { FullShiftStageId } from '../../domain/fullShiftSystem';
import type { IHermeticGatesSystem } from '../../domain/hermeticGatesSystem';
import type { HomologationTestSystem } from '../../domain/homologationTestSystem';
import type { IIncidentController } from '../../domain/incidentSystem';
import type { ILiveDispatchOrderController } from '../../domain/liveDispatcherOrders';
import type { INightInspectionController } from '../../domain/nightInspectionSystem';
import type { IPaIntercomController } from '../../domain/paIntercomSystem';
import type { PassengerFreeRoamSystem } from '../../domain/passengerFreeRoamSystem';
import type { PassengerIntercomAndEvacuationSystem } from '../../domain/passengerIntercomAndEvacuationSystem';
import type { PassengerSeatId } from '../../domain/passengerViewModel';
import type { IPlatformScreenDoorsSystem } from '../../domain/platformScreenDoorsSystem';
import type { IRadioController } from '../../domain/radioSystem';
import type { IRailfanCameraDirector } from '../../domain/railfanCameraDirector';
import type { IScenarioEventRunner } from '../../domain/scenarioStudioRuntime';
import type { IScheduleController } from '../../domain/scheduleSystem';
import type { IStationDutyController } from '../../domain/stationDutySystem';
import type { IStoryScenarioController } from '../../domain/storyScenarioSystem';
import type { IStpKabatyPulloutController } from '../../domain/stpKabatyPulloutScenario';
import type { ITachographRecorder } from '../../domain/tachographSystem';
import type { ITrafficDispatcherController } from '../../domain/trafficDispatcherTypes';
import type { ITunnelInterventionController } from '../../domain/tunnelInterventionSystem';
import type { ITunnelTechnicalEventsController } from '../../domain/tunnelTechnicalEvents';
import type { ITurnoutSwitchController } from '../../domain/turnoutSwitchSystem';
import type {
  AtoStatus,
  CameraMode,
  ChallengeId,
  DoorSide,
  DoorState,
  ExamId,
  GameModeId,
  GamePhase,
  ICameraNotice,
  IChallengeOutcome,
  IGhostStationSplit,
  IMetroLineSpec,
  ISpeedLimitZone,
  IStationSpec,
  ITimeOfDaySpec,
  ITrainKinematics,
  ITrainModelSpec,
  ITrainPhysicsModel,
  OperationalEventsMode,
  StoryScenarioId,
  TrainLiveryId,
} from '../../domain/types';
import type { IWalkAroundController, IWalkAroundMoveInput } from '../../domain/walkAroundTypes';
import type { IWtpLiveSnapshot } from '../../domain/wtp/wtpTypes';
import type { IBrakeThermalController } from '../physics/brakeThermalSystem';
import type { IPneumaticBrakeController } from '../physics/pneumaticBrakeSystem';
import type { IAtoController } from '../systems/atoContracts';
import type { CruiseControlSystem } from '../systems/cruiseAndEcoCoastSystem';
import type { IDepotLatheAndWashController } from '../systems/depotLatheAndWashSystem';
import type { DynamicTimeRate } from '../systems/dynamicCycleSystem';
import type { IFleetMaintenanceController } from '../systems/fleetMaintenanceTypes';
import type { ILeadingTrainController } from '../systems/leadingTrainContracts';
import type { ILightingAndSparksController } from '../systems/lightingAndSparksSystem';
import type { ILiveWarsawClockSpec } from '../systems/liveWarsawClock';
import type { IRescueTowingController } from '../systems/rescueTowingSystem';
import type { ISignalController } from '../systems/signalSystem';
import type { ISop2Controller } from '../systems/sop2System';
import type { ITrafficController } from '../systems/trafficContracts';
import type { ITrailingTrafficQueueController } from '../systems/trailingTrafficQueueTypes';
import type { ITurnaroundController } from '../systems/turnaroundSystem';
import type { IWeatherController } from '../systems/weatherSystem';
import type { IBogieTurnoutDetector } from '../tracks/bogieTurnoutDetector';
import type { IThirdRailDeadZoneController } from '../tracks/thirdRailDeadZoneSystem';
import type { TrackAlignment } from '../tracks/trackAlignment';
import type { ITcmsSystem } from '../trains/tcms/tcmsTypes';
import type { IScoringEvaluator } from './snapshotSlices';

export interface ISimulationSystems {
  readonly physics: ITrainPhysicsModel;
  readonly scoring: IScoringEvaluator;
  readonly signals: ISignalController;
  readonly feedback: IFeedbackTracker;
  readonly announcements: IAnnouncementTracker;
  readonly schedule: IScheduleController;
  readonly incidents: IIncidentController;
  readonly traffic: ITrafficController;
  readonly radio: IRadioController;
  readonly weather: IWeatherController;
  readonly academy: IAcademyController;
  readonly tachograph: ITachographRecorder;
  readonly ato: IAtoController;
  readonly lighting: ILightingAndSparksController;
  readonly nightInspection: INightInspectionController;
  readonly comfort: IPassengerComfortController;
  readonly ecoDriving: IEcoDrivingController;
  readonly paIntercom: IPaIntercomController;
  readonly turnaround: ITurnaroundController;
  readonly sop2: ISop2Controller;
  readonly leadingTrain: ILeadingTrainController;
  readonly technicalEvents: ITunnelTechnicalEventsController;
  readonly tcms: ITcmsSystem;
  readonly rescueTowing: IRescueTowingController;
  readonly trafficDispatcher: ITrafficDispatcherController;
  readonly coldDark: IColdDarkController;
  readonly emergencyProcedures: IEmergencyProceduresController;
  readonly exam: ILicenseExamController;
  readonly walkAround: IWalkAroundController;
  readonly cabRadio: ICabRadioController;
  readonly fleetMaintenance: IFleetMaintenanceController;
  readonly turnoutSwitches: ITurnoutSwitchController;
  readonly trailingTraffic: ITrailingTrafficQueueController;
  readonly liveDispatcher: ILiveDispatchOrderController;
  readonly bogieDetector: IBogieTurnoutDetector;
  readonly deadZones: IThirdRailDeadZoneController;
  readonly storyScenario: IStoryScenarioController;
  readonly brakeThermal: IBrakeThermalController;
  readonly customScenario: IScenarioEventRunner;
  readonly cruiseControl: CruiseControlSystem;
  readonly homologationTest: HomologationTestSystem;
  readonly psd: IPlatformScreenDoorsSystem;
  readonly equipmentCabinet: IEquipmentCabinetSystem;
  readonly crewHandover: ICrewHandoverSystem;
  readonly hermeticGates: IHermeticGatesSystem;
  readonly tunnelIntervention: ITunnelInterventionController;
  readonly stationDuty: IStationDutyController;
  readonly depotLatheWash: IDepotLatheAndWashController;
  readonly intercomEvac: PassengerIntercomAndEvacuationSystem;
  readonly passengerFreeRoam: PassengerFreeRoamSystem;
  readonly pneumatics: IPneumaticBrakeController;
  readonly railfanCamera: IRailfanCameraDirector;
  readonly stpPullout: IStpKabatyPulloutController;
}

export interface ISimulationRouteAndConfigState {
  line: IMetroLineSpec;
  fullShiftBaseLine: IMetroLineSpec | null;
  stations: readonly IStationSpec[];
  speedZones: readonly ISpeedLimitZone[];
  alignment: TrackAlignment;
  phase: GamePhase;
  gameMode: GameModeId;
  atoEnabled: boolean;
  atoStatus: AtoStatus;
  challengeId: ChallengeId;
  challengeOutcome: IChallengeOutcome | null;
  selectedLiveryId: TrainLiveryId;
  customLiveryConfig: ICustomLiveryConfig | null;
  trainModel: ITrainModelSpec;
  timeOfDay: ITimeOfDaySpec;
  timeOfDayConfigured: boolean;
  cameraMode: CameraMode;
  cameraNotice: ICameraNotice | null;
  cameraNoticeId: number;
  dynamicTimeRate: DynamicTimeRate;
  operationalEventsMode: OperationalEventsMode;
  startupMode: StartupModeId;
  liveWarsawClock: boolean;
  liveWarsawClockSpec: ILiveWarsawClockSpec | null;
  sop2SettingEnabled: boolean;
  sop2SandboxOverride: boolean;
  caShpSettingEnabled: boolean;
  depotHallStart: boolean;
  coldDarkStart: boolean;
}

export interface ISimulationKinematicsAndScoreState {
  kinematics: ITrainKinematics;
  doorState: DoorState;
  openDoorSide: DoorSide | null;
  stationIndex: number;
  boardingTimerSec: number;
  boardingCompleted: boolean;
  stopAwarded: boolean;
  stationsServed: number;
  stationsMissed: number;
  score: number;
  penaltiesCount: number;
  overspeedViolations: number;
  redSignalViolations: number;
  czuwakViolations: number;
  czuwakAcksCount: number;
  doorFaultsResolvedCount: number;
  bestStopErrorM: number | null;
  totalStopErrorM: number;
  elapsedTimeSec: number;
  legElapsedTimeSec: number;
  overspeedCooldownSec: number;
  lastJointIndex: number;
  hornActive: boolean;
  atpActive: boolean;
  activeCautionLimitKmh: number | null;
  leverTarget: number;
  lastLeverTarget: number;
  passengersCarried: number;
  currentStationBoardedCount: number;
  stationSplits: IGhostStationSplit[];
  activeScheduleStartClockSec: number | null;
  prevContactorNotch: number;
  prevAirBrakeHeld: boolean;
  turnoutThudCooldownSec: number;
}

export interface ISimulationPendingAudioFlagsState {
  pendingPaAudio: boolean;
  pendingCabSwitchChime: boolean;
  pendingTcmsResolvedChime: boolean;
  pendingCouplerClank: boolean;
  pendingColdDarkBatteryClick: boolean;
  pendingColdDarkBreakerThump: boolean;
  pendingColdDarkBrakeTestHiss: boolean;
  pendingColdDarkReadyChime: boolean;
  pendingPassengerBrakeHiss: boolean;
  pendingPassengerBrakeResolvedChime: boolean;
  pendingRadioSquelch: boolean;
  pendingInspectionChime: boolean;
  pendingLiveDispatchAckChime: boolean;
  pendingWsBreakerCloseClunk: boolean;
  pendingMcbBreakerSnap: boolean;
  pendingPneumaticCouplerHiss: boolean;
  pendingWtpRadioSquelch: boolean;
  pendingFlashlightClick: boolean;
  pendingSomTaskChime: boolean;
}

export interface ISimulationModeSessionState {
  passengerSeatId: PassengerSeatId;
  passengerCarIndex: number;
  trainspottingSpotIndex: number;
  trainspottingWalkOffsetM: number;
  fullShiftStage: FullShiftStageId;
  fullShiftDepotDone: boolean;
  fullShiftOutboundDone: boolean;
  fullShiftTurnaroundDone: boolean;
  fullShiftReturnDone: boolean;
  priorLegsTotalStations: number;
  examId: ExamId;
  s1AbortPending: boolean;
  s1Aborted: boolean;
  examScriptedFaultTriggered: boolean;
  examScriptedCzuwakTriggered: boolean;
  walkAroundMoveInput: IWalkAroundMoveInput;
  occJumpInTrainId: string | null;
  occJumpInTrainCode: string | null;
  occJumpInReturnLine: IMetroLineSpec | null;
  activeStoryScenarioId: StoryScenarioId | null;
  storyScenarioSzTriggered: boolean;
  nightHermeticAutoTriggered: boolean;
  wtpLiveSnapshot: IWtpLiveSnapshot | null;
  lastWtpAlertRadioId: string | null;
  stationDutyStationIndex: number;
}

export interface ISimulationState
  extends ISimulationRouteAndConfigState,
    ISimulationKinematicsAndScoreState,
    ISimulationPendingAudioFlagsState,
    ISimulationModeSessionState {}
