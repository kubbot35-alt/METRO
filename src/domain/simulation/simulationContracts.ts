import type { IAcademyController } from '../academySystem';
import type { IAnnouncementTracker } from '../announcementTracker';
import type { IAtoController } from '../atoSystem';
import type { IBogieTurnoutDetector } from '../bogieTurnoutDetector';
import type { ICabRadioController } from '../cabRadioSystem';
import type { IColdDarkController } from '../coldDarkSystem';
import type { IPassengerComfortController } from '../comfortSystem';
import type { IEcoDrivingController } from '../ecoDrivingSystem';
import type { IEmergencyProceduresController } from '../emergencyProceduresSystem';
import type { ICustomLiveryConfig } from '../customLiveryTypes';
import type { ILicenseExamController } from '../examSystem';
import type { IFeedbackTracker } from '../feedbackTracker';
import type { IFleetMaintenanceController } from '../fleetMaintenanceTypes';
import type { ITurnoutSwitchController } from '../turnoutSwitchSystem';
import type { DynamicTimeRate } from '../dynamicCycleSystem';
import type { ITrailingTrafficQueueController } from '../trailingTrafficQueueTypes';
import type { IWalkAroundController, IWalkAroundMoveInput } from '../walkAroundTypes';
import type { IIncidentController } from '../incidentSystem';
import type { ILeadingTrainController } from '../leadingTrainSystem';
import type { ILightingAndSparksController } from '../lightingAndSparksSystem';
import type { ILiveDispatchOrderController } from '../liveDispatcherOrders';
import type { INightInspectionController } from '../nightInspectionSystem';
import type { IPaIntercomController } from '../paIntercomSystem';
import type { IRadioController } from '../radioSystem';
import type { IScheduleController } from '../scheduleSystem';
import type { ISignalController } from '../signalSystem';
import type { ISop2Controller } from '../sop2System';
import type { ITachographRecorder } from '../tachographSystem';
import type { TrackAlignment } from '../trackAlignment';
import type { ITrafficController } from '../trafficSystem';
import type { FullShiftStageId } from '../fullShiftSystem';
import type { PassengerSeatId } from '../passengerViewModel';
import type { IRescueTowingController } from '../rescueTowingSystem';
import type { ITcmsSystem } from '../tcmsSystem';
import type { ITrafficDispatcherController } from '../trafficDispatcherTypes';
import type { ITunnelTechnicalEventsController } from '../tunnelTechnicalEvents';
import type { ITurnaroundController } from '../turnaroundSystem';
import type { IThirdRailDeadZoneController } from '../thirdRailDeadZoneSystem';
import type { IStoryScenarioController } from '../storyScenarioSystem';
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
  IScoringEvaluator,
  ISpeedLimitZone,
  IStationSpec,
  ITimeOfDaySpec,
  ITrainKinematics,
  ITrainModelSpec,
  ITrainPhysicsModel,
  OperationalEventsMode,
  StoryScenarioId,
  TrainLiveryId,
} from '../types';
import type { IWeatherController } from '../weatherSystem';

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
}

export interface ISimulationState {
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
  passengersCarried: number;
  currentStationBoardedCount: number;
  stationSplits: IGhostStationSplit[];
  pendingPaAudio: boolean;
  pendingCabSwitchChime: boolean;
  pendingTcmsResolvedChime: boolean;
  pendingCouplerClank: boolean;
  activeScheduleStartClockSec: number | null;
  prevContactorNotch: number;
  prevAirBrakeHeld: boolean;
  turnoutThudCooldownSec: number;
  sop2SettingEnabled: boolean;
  sop2SandboxOverride: boolean;
  depotHallStart: boolean;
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
  coldDarkStart: boolean;
  pendingColdDarkBatteryClick: boolean;
  pendingColdDarkBreakerThump: boolean;
  pendingColdDarkBrakeTestHiss: boolean;
  pendingColdDarkReadyChime: boolean;
  pendingPassengerBrakeHiss: boolean;
  pendingPassengerBrakeResolvedChime: boolean;
  examId: ExamId;
  caShpSettingEnabled: boolean;
  lastLeverTarget: number;
  s1AbortPending: boolean;
  s1Aborted: boolean;
  examScriptedFaultTriggered: boolean;
  examScriptedCzuwakTriggered: boolean;
  walkAroundMoveInput: IWalkAroundMoveInput;
  pendingRadioSquelch: boolean;
  pendingInspectionChime: boolean;
  dynamicTimeRate: DynamicTimeRate;
  operationalEventsMode: OperationalEventsMode;
  pendingLiveDispatchAckChime: boolean;
  pendingWsBreakerCloseClunk: boolean;
  occJumpInTrainId: string | null;
  occJumpInTrainCode: string | null;
  occJumpInReturnLine: IMetroLineSpec | null;
  activeStoryScenarioId: StoryScenarioId | null;
  storyScenarioSzTriggered: boolean;
}
