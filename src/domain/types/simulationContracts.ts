import type {
  AtoStatus, CameraMode, DoorSide, DoorState, FeedbackTone, GameModeId, GamePhase,
  HeadlightMode, ILightingAndSparksState, INightInspectionState, IWeatherState,
} from './coreTypes';
import type {
  IAcademySnapshot, IAnnouncementState, ICameraNotice, IChallengeOutcome, IChallengeSpec,
  ICzuwakState, IDoorFaultState, IFeedbackMessage, ILiveDispatchOrderState, IPaIntercomState,
  IPassengerComfortState, IRadioDispatchState, IScheduleSnapshot, ISop2State, ITurnaroundState,
} from './gameplaySystemsTypes';
import type {
  ILeadingTrainState, IMetroLineSpec, IOncomingTrainState, ISemaphoreProgress, ISemaphoreState,
  IStationProgress, IStationSpec, ITimeOfDaySpec, ITrackProfileSnapshot, ITrackworkZone,
} from './routeAndTrackTypes';
import type {
  DriverGrade, IDriverRunReportCard, IGhostStationSplit, ITachographSnapshot,
} from './telemetryAndCareerTypes';
import type { IEcoDrivingState, ITrainKinematics, ITrainModelSpec } from './trainAndPhysicsTypes';
import type { IColdDarkState } from '../coldDarkSystem';
import type { IDepotZoneState } from '../depotHallSystem';
import type { IFullShiftState } from '../fullShiftSystem';
import type { IPassengerViewState } from '../passengerViewModel';
import type { IRescueTowingState } from '../rescueTowingSystem';
import type { ITcmsState } from '../tcmsSystem';
import type { ITrafficDispatcherState } from '../trafficDispatcherTypes';
import type { ITrainspottingState } from '../trainspottingSystem';
import type { IPowerOutageState } from '../tunnelTechnicalEvents';
import type { IEmergencyProcedureState } from '../emergencyProceduresSystem';
import type { IPassengerLoadState } from '../passengerLoadPhysics';
import type { IExamState } from '../examCatalog';
import type { ICabRadioState } from '../cabRadioCatalog';
import type { IWalkAroundState, WalkSurfaceType } from '../walkAroundTypes';
import type { IFleetMaintenanceSnapshot } from '../fleetMaintenanceTypes';
import type { ITurnoutSwitchState } from '../turnoutSwitchSystem';
import type { IDynamicCycleState } from '../dynamicCycleSystem';
import type { ITrailingTrafficQueueState } from '../trailingTrafficQueueTypes';
import type { IThirdRailDeadZoneState } from '../thirdRailDeadZoneSystem';
import type { IStoryScenarioState } from '../storyScenarioCatalog';

export interface IStopEvaluation {
  readonly points: number;
  readonly label: string;
  readonly tone: FeedbackTone;
  readonly offsetM: number;
}

export interface IGradeInput {
  readonly score: number;
  readonly stationsServed: number;
  readonly totalStations: number;
  readonly overspeedViolations: number;
  readonly redSignalViolations: number;
  readonly czuwakViolations: number;
}

export interface IScoringEvaluator {
  evaluateStop(offsetM: number): IStopEvaluation;
  evaluatePunctuality(deviationSec: number): {
    readonly points: number;
    readonly label: string;
    readonly tone: FeedbackTone;
  };
  evaluateGrade(stats: IGradeInput): DriverGrade;
  getOverspeedPenalty(): number;
  getMissedStationPenalty(): number;
  getEmergencyBrakePenalty(): number;
  getRedSignalPenalty(): number;
  getCzuwakPenalty(): number;
  getWrongDoorSidePenalty?(): number;
}

export interface IAudioEvents {
  readonly hornActive: boolean;
  readonly doorToggledTo: DoorState | null;
  readonly boardingCompleteChime: boolean;
  readonly overspeedWarning: boolean;
  readonly emergencyBrakeTriggered: boolean;
  readonly railJointPulse: boolean;
  readonly brakeStopHiss: boolean;
  readonly atpTriggered: boolean;
  readonly signalClearedChime: boolean;
  readonly czuwakAlertTriggered: boolean;
  readonly czuwakBuzzerPulse?: boolean;
  readonly czuwakAckChime: boolean;
  readonly doorFaultBeep: boolean;
  readonly passingTrainWhoosh: boolean;
  readonly radioDispatchTriggered?: boolean;
  readonly radioAckChime?: boolean;
  readonly wiperSweepTick?: boolean;
  readonly academyStepCompleted?: boolean;
  readonly thirdRailSparkCrackle?: boolean;
  readonly highBeamDimBonusChime?: boolean;
  readonly nightCrewClearedChime?: boolean;
  readonly nightCrewViolationBuzz?: boolean;
  readonly paAnnouncementTriggered?: boolean;
  readonly cabSwitchChime?: boolean;
  readonly contactorClick?: boolean;
  readonly airReleaseHiss?: boolean;
  readonly turnoutThud?: boolean;
  readonly sop2WarningBeep?: boolean;
  readonly sop2InterventionTriggered?: boolean;
  readonly powerOutageTriggered?: boolean;
  readonly powerRestoredClick?: boolean;
  readonly trackworkBhpChime?: boolean;
  readonly tcmsFaultBeep?: boolean;
  readonly tcmsResolvedChime?: boolean;
  readonly couplerLatchClank?: boolean;
  readonly couplerDamageThud?: boolean;
  readonly coldDarkBatteryClick?: boolean;
  readonly coldDarkBreakerThump?: boolean;
  readonly coldDarkBrakeTestHiss?: boolean;
  readonly coldDarkReadyChime?: boolean;
  readonly passengerBrakeAirHiss?: boolean;
  readonly passengerBrakeResolvedChime?: boolean;
  readonly footstepSurface?: WalkSurfaceType | null;
  readonly radioSquelchClick?: boolean;
  readonly inspectionCheckChime?: boolean;
  readonly switchMotorThrow?: boolean;
  readonly brakeSquealIntensity?: number;
  readonly turnoutBogiePulse?: 'front' | 'rear' | null;
  readonly wspValveHiss?: boolean;
  readonly railGrinderActive?: boolean;
  readonly wsBreakerTripArc?: boolean;
  readonly wsBreakerCloseClunk?: boolean;
  readonly passingTrainCombinedSpeedKmh?: number;
  readonly passingTrainUnderground?: boolean;
  readonly sipGongTriggered?: boolean;
  readonly mcbBreakerSnap?: boolean;
  readonly thunderRumbleTriggered?: boolean;
  readonly psdAlarmBeep?: boolean;
  readonly hermeticGateHydraulicsPulse?: boolean;
  readonly pneumaticCouplerHiss?: boolean;
  readonly flashlightToggleClick?: boolean;
  readonly somTaskChime?: boolean;
  readonly wheelFlatThumpPulse?: boolean;
  readonly depotGateMotorHum?: boolean;
  readonly latheCuttingActive?: boolean;
  readonly passengerIntercomRing?: boolean;
  readonly compressorAirDryerPurge?: boolean;
  readonly pneumaticBrakeReleaseHiss?: boolean;
  readonly seria81CamshaftClack?: boolean;
  readonly springBrakeLockClank?: boolean;
  readonly railJointLoudness?: number;
}

export interface ISimulationSnapshot {
  readonly phase: GamePhase;
  readonly gameMode: GameModeId;
  readonly challenge: IChallengeSpec | null;
  readonly challengeOutcome: IChallengeOutcome | null;
  readonly academy: IAcademySnapshot | null;
  readonly line: IMetroLineSpec;
  readonly stations: readonly IStationSpec[];
  readonly trainModel: ITrainModelSpec;
  readonly timeOfDay: ITimeOfDaySpec;
  readonly cameraMode: CameraMode;
  readonly cameraNotice: ICameraNotice | null;
  readonly oncomingTrain: IOncomingTrainState;
  readonly leadingTrain: ILeadingTrainState;
  readonly kinematics: ITrainKinematics;
  readonly trackProfile: ITrackProfileSnapshot;
  readonly speedLimitKmh: number;
  readonly isOverspeeding: boolean;
  readonly doorState: DoorState;
  readonly openDoorSide: DoorSide | null;
  readonly canToggleDoors: boolean;
  readonly boardingTimerSec: number;
  readonly boardingDurationSec: number;
  readonly boardingProgress: number;
  readonly boardingCompletedForCurrent: boolean;
  readonly currentStation: IStationProgress;
  readonly signals: readonly ISemaphoreState[];
  readonly nextSignal: ISemaphoreProgress | null;
  readonly atpActive: boolean;
  readonly sop2: ISop2State;
  readonly headlightsOn: boolean;
  readonly headlightMode: HeadlightMode;
  readonly cabLightOn: boolean;
  readonly sunVisorDown: boolean;
  readonly lightingEffects: ILightingAndSparksState;
  readonly nightInspection: INightInspectionState;
  readonly comfort: IPassengerComfortState;
  readonly ecoDriving: IEcoDrivingState;
  readonly paIntercom: IPaIntercomState;
  readonly turnaround: ITurnaroundState;
  readonly leverTarget: number;
  readonly passengersCarried: number;
  readonly currentStationBoardedCount: number;
  readonly effectiveWaitingPassengers: number;
  readonly announcement: IAnnouncementState | null;
  readonly schedule: IScheduleSnapshot;
  readonly trackworkZones: readonly ITrackworkZone[];
  readonly activeTrackworkZone: ITrackworkZone | null;
  readonly upcomingTrackworkDistanceM: number | null;
  readonly doorFault: IDoorFaultState;
  readonly czuwak: ICzuwakState;
  readonly radio: IRadioDispatchState;
  readonly weather: IWeatherState;
  readonly totalStations: number;
  readonly stationsServed: number;
  readonly stationsMissed: number;
  readonly score: number;
  readonly penaltiesCount: number;
  readonly overspeedViolations: number;
  readonly redSignalViolations: number;
  readonly czuwakViolations: number;
  readonly czuwakAcksCount: number;
  readonly doorFaultsResolvedCount: number;
  readonly bestStopErrorM: number | null;
  readonly driverGrade: DriverGrade;
  readonly totalStopErrorM: number;
  readonly elapsedTimeSec: number;
  readonly feedback: IFeedbackMessage | null;
  readonly hornActive: boolean;
  readonly atoEnabled: boolean;
  readonly atoStatus: AtoStatus;
  readonly tachograph: ITachographSnapshot;
  readonly stationSplits: readonly IGhostStationSplit[];
  readonly depotZone: IDepotZoneState;
  readonly passengerView: IPassengerViewState;
  readonly trainspotting: ITrainspottingState;
  readonly powerOutage: IPowerOutageState;
  readonly fullShift: IFullShiftState;
  readonly tcms: ITcmsState;
  readonly rescueTowing: IRescueTowingState;
  readonly trafficDispatcher: ITrafficDispatcherState;
  readonly coldDark: IColdDarkState;
  readonly emergencyProcedure: IEmergencyProcedureState;
  readonly passengerLoad: IPassengerLoadState;
  readonly exam?: IExamState | null; readonly s1Aborted?: boolean;
  readonly walkAround?: IWalkAroundState; readonly cabRadio?: ICabRadioState;
  readonly turnoutSwitches?: readonly ITurnoutSwitchState[];
  readonly fleetMaintenance?: IFleetMaintenanceSnapshot;
  readonly dynamicCycle?: IDynamicCycleState; readonly trailingTraffic?: ITrailingTrafficQueueState;
  readonly liveDispatchOrder?: ILiveDispatchOrderState;
  readonly driverReportCard?: IDriverRunReportCard;
  readonly deadZone?: IThirdRailDeadZoneState;
  readonly storyScenario?: IStoryScenarioState;
  readonly occJumpInActive?: boolean;
  readonly occJumpInTrainCode?: string | null;
  readonly cruiseControl?: import('../cruiseAndEcoCoastSystem').ICruiseControlState;
  readonly ecoCoast?: import('../cruiseAndEcoCoastSystem').IEcoCoastAdvisorState;
  readonly homologationTest?: import('../homologationTestSystem').IHomologationTestState;
  readonly psd?: import('../platformScreenDoorsSystem').IPsdState;
  readonly equipmentCabinet?: import('../equipmentCabinetSystem').IEquipmentCabinetState;
  readonly startupMode?: import('../crewHandoverSystem').StartupModeId;
  readonly liveWarsawClock?: boolean;
  readonly liveWarsawClockSpec?: import('../liveWarsawClock').ILiveWarsawClockSpec | null;
  readonly crewHandover?: import('../crewHandoverSystem').ICrewHandoverSnapshot;
  readonly hermeticGates?: import('../hermeticGatesSystem').IHermeticGatesSnapshot;
  readonly museumNightActive?: boolean;
  readonly wtpLive?: import('../wtp/wtpTypes').IWtpLiveSnapshot;
  readonly tunnelIntervention?: import('../tunnelInterventionSystem').ITunnelInterventionState;
  readonly stationDuty?: import('../stationDutySystem').IStationDutyState;
  readonly depotLatheWash?: import('../depotLatheAndWashSystem').IDepotLatheAndWashState;
  readonly passengerIntercom?: import('../passengerIntercomAndEvacuationSystem').IPassengerIntercomState;
  readonly tunnelEvacuation?: import('../passengerIntercomAndEvacuationSystem').ITunnelEvacuationState;
  readonly passengerFreeRoam?: import('../passengerFreeRoamSystem').IPassengerFreeRoamState;
  readonly pneumatics?: import('../pneumaticBrakeSystem').IPneumaticState;
  readonly railfanCamera?: import('../railfanCameraDirector').IRailfanCameraState;
}
