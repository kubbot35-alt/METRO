import type {
  AtoStatus,
  CameraMode,
  DoorSide,
  DoorState,
  FeedbackTone,
  GameModeId,
  GamePhase,
  HeadlightMode,
  ILightingAndSparksState,
  INightInspectionState,
  IWeatherState,
} from '../../domain/types/coreTypes';
import type {
  IAcademySnapshot,
  IAnnouncementState,
  ICameraNotice,
  IChallengeOutcome,
  IChallengeSpec,
  ICzuwakState,
  IDoorFaultState,
  IFeedbackMessage,
  ILiveDispatchOrderState,
  IPaIntercomState,
  IPassengerComfortState,
  IRadioDispatchState,
  IScheduleSnapshot,
  ISop2State,
  ITurnaroundState,
} from '../../domain/types/gameplaySystemsTypes';
import type {
  ILeadingTrainState,
  IMetroLineSpec,
  IOncomingTrainState,
  ISemaphoreProgress,
  ISemaphoreState,
  IStationProgress,
  IStationSpec,
  ITimeOfDaySpec,
  ITrackProfileSnapshot,
  ITrackworkZone,
} from '../../domain/types/routeAndTrackTypes';
import type {
  DriverGrade,
  IDriverRunReportCard,
  IGhostStationSplit,
  ITachographSnapshot,
} from '../../domain/types/telemetryAndCareerTypes';
import type { IEcoDrivingState, ITrainKinematics, ITrainModelSpec } from '../../domain/types/trainAndPhysicsTypes';
import type { ICabRadioState } from '../../domain/cabRadioCatalog';
import type { IColdDarkState } from '../../domain/coldDarkSystem';
import type { ICrewHandoverSnapshot, StartupModeId } from '../../domain/crewHandoverSystem';
import type { IDepotZoneState } from '../../domain/depotHallSystem';
import type { IEmergencyProcedureState } from '../../domain/emergencyProceduresSystem';
import type { IEquipmentCabinetState } from '../../domain/equipmentCabinetSystem';
import type { IExamState } from '../../domain/examCatalog';
import type { IFullShiftState } from '../../domain/fullShiftSystem';
import type { IHermeticGatesSnapshot } from '../../domain/hermeticGatesSystem';
import type { IHomologationTestState } from '../../domain/homologationTestSystem';
import type { IPassengerFreeRoamState } from '../../domain/passengerFreeRoamSystem';
import type { IPassengerIntercomState, ITunnelEvacuationState } from '../../domain/passengerIntercomAndEvacuationSystem';
import type { IPassengerViewState } from '../../domain/passengerViewModel';
import type { IPsdState } from '../../domain/platformScreenDoorsSystem';
import type { IRailfanCameraState } from '../../domain/railfanCameraDirector';
import type { IStationDutyState } from '../../domain/stationDutySystem';
import type { IStoryScenarioState } from '../../domain/storyScenarioCatalog';
import type { IStpKabatyPulloutState } from '../../domain/stpKabatyPulloutScenario';
import type { ITrafficDispatcherState } from '../../domain/trafficDispatcherTypes';
import type { ITrainspottingState } from '../../domain/trainspottingSystem';
import type { ITunnelInterventionState } from '../../domain/tunnelInterventionSystem';
import type { IPowerOutageState } from '../../domain/tunnelTechnicalEvents';
import type { ITurnoutSwitchState } from '../../domain/turnoutSwitchSystem';
import type { IWalkAroundState, WalkSurfaceType } from '../../domain/walkAroundTypes';
import type { IWtpLiveSnapshot } from '../../domain/wtp/wtpTypes';
import type { IPassengerLoadState, IPneumaticState } from '../physics';
import type { IThirdRailDeadZoneState } from '../tracks/thirdRailDeadZoneSystem';
import type { ITcmsState } from '../trains/tcms/tcmsTypes';
import type {
  ICruiseControlState,
  IDepotLatheAndWashState,
  IDynamicCycleState,
  IEcoCoastAdvisorState,
  IFleetMaintenanceSnapshot,
  ILiveWarsawClockSpec,
  IRescueTowingState,
  ITrailingTrafficQueueState,
} from '../systems';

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

/**
 * ISP slice 1: Train kinematics, track profile, cab controls, electrical/pneumatic & TCMS telemetry.
 */
export interface ITrainAndCabTelemetrySnapshot {
  readonly kinematics: ITrainKinematics;
  readonly trackProfile: ITrackProfileSnapshot;
  readonly speedLimitKmh: number;
  readonly isOverspeeding: boolean;
  readonly leverTarget: number;
  readonly hornActive: boolean;
  readonly atoEnabled: boolean;
  readonly atoStatus: AtoStatus;
  readonly headlightsOn: boolean;
  readonly headlightMode: HeadlightMode;
  readonly cabLightOn: boolean;
  readonly sunVisorDown: boolean;
  readonly lightingEffects: ILightingAndSparksState;
  readonly tcms: ITcmsState;
  readonly coldDark: IColdDarkState;
  readonly equipmentCabinet?: IEquipmentCabinetState;
  readonly pneumatics?: IPneumaticState;
  readonly cruiseControl?: ICruiseControlState;
  readonly ecoCoast?: IEcoCoastAdvisorState;
  readonly deadZone?: IThirdRailDeadZoneState;
  readonly fleetMaintenance?: IFleetMaintenanceSnapshot;
  readonly depotLatheWash?: IDepotLatheAndWashState;
}

/**
 * ISP slice 2: Route, stations, doors, boarding, semaphores, SOP-2, turnouts, PSD, hermetic gates & depot zone.
 */
export interface IRouteAndSignalingSnapshot {
  readonly line: IMetroLineSpec;
  readonly stations: readonly IStationSpec[];
  readonly currentStation: IStationProgress;
  readonly doorState: DoorState;
  readonly openDoorSide: DoorSide | null;
  readonly canToggleDoors: boolean;
  readonly boardingTimerSec: number;
  readonly boardingDurationSec: number;
  readonly boardingProgress: number;
  readonly boardingCompletedForCurrent: boolean;
  readonly signals: readonly ISemaphoreState[];
  readonly nextSignal: ISemaphoreProgress | null;
  readonly atpActive: boolean;
  readonly sop2: ISop2State;
  readonly turnaround: ITurnaroundState;
  readonly trackworkZones: readonly ITrackworkZone[];
  readonly activeTrackworkZone: ITrackworkZone | null;
  readonly upcomingTrackworkDistanceM: number | null;
  readonly turnoutSwitches?: readonly ITurnoutSwitchState[];
  readonly psd?: IPsdState;
  readonly hermeticGates?: IHermeticGatesSnapshot;
  readonly depotZone: IDepotZoneState;
}

/**
 * ISP slice 3: Weather, time of day, dynamic 24h cycle, AI traffic, WTP live feed & power outage.
 */
export interface ITrafficAndEnvironmentSnapshot {
  readonly timeOfDay: ITimeOfDaySpec;
  readonly weather: IWeatherState;
  readonly dynamicCycle?: IDynamicCycleState;
  readonly liveWarsawClock?: boolean;
  readonly liveWarsawClockSpec?: ILiveWarsawClockSpec | null;
  readonly oncomingTrain: IOncomingTrainState;
  readonly leadingTrain: ILeadingTrainState;
  readonly trailingTraffic?: ITrailingTrafficQueueState;
  readonly wtpLive?: IWtpLiveSnapshot;
  readonly powerOutage: IPowerOutageState;
}

/**
 * ISP slice 4: Safety vigilance (CA/SHP), door faults, dispatcher radio, cab radio, PA/SIP intercom & emergencies.
 */
export interface ICabSafetyAndCommsSnapshot {
  readonly czuwak: ICzuwakState;
  readonly doorFault: IDoorFaultState;
  readonly radio: IRadioDispatchState;
  readonly cabRadio?: ICabRadioState;
  readonly paIntercom: IPaIntercomState;
  readonly announcement: IAnnouncementState | null;
  readonly passengerIntercom?: IPassengerIntercomState;
  readonly tunnelEvacuation?: ITunnelEvacuationState;
  readonly emergencyProcedure: IEmergencyProcedureState;
  readonly tunnelIntervention?: ITunnelInterventionState;
  readonly liveDispatchOrder?: ILiveDispatchOrderState;
}

/**
 * ISP slice 5: Run scoring, violations, passenger load, comfort, eco-driving, schedule & tachograph telemetry.
 */
export interface IScoringAndTelemetrySnapshot {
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
  readonly passengersCarried: number;
  readonly currentStationBoardedCount: number;
  readonly effectiveWaitingPassengers: number;
  readonly passengerLoad: IPassengerLoadState;
  readonly comfort: IPassengerComfortState;
  readonly ecoDriving: IEcoDrivingState;
  readonly schedule: IScheduleSnapshot;
  readonly tachograph: ITachographSnapshot;
  readonly stationSplits: readonly IGhostStationSplit[];
  readonly driverReportCard?: IDriverRunReportCard;
  readonly feedback: IFeedbackMessage | null;
}

/**
 * ISP slice 6: Game phase, active game mode state, camera director, walk-around, passenger & railfan views.
 */
export interface IGameModeAndCameraSnapshot {
  readonly phase: GamePhase;
  readonly gameMode: GameModeId;
  readonly trainModel: ITrainModelSpec;
  readonly cameraMode: CameraMode;
  readonly cameraNotice: ICameraNotice | null;
  readonly challenge: IChallengeSpec | null;
  readonly challengeOutcome: IChallengeOutcome | null;
  readonly academy: IAcademySnapshot | null;
  readonly exam?: IExamState | null;
  readonly s1Aborted?: boolean;
  readonly fullShift: IFullShiftState;
  readonly nightInspection: INightInspectionState;
  readonly rescueTowing: IRescueTowingState;
  readonly trafficDispatcher: ITrafficDispatcherState;
  readonly occJumpInActive?: boolean;
  readonly occJumpInTrainCode?: string | null;
  readonly storyScenario?: IStoryScenarioState;
  readonly homologationTest?: IHomologationTestState;
  readonly startupMode?: StartupModeId;
  readonly crewHandover?: ICrewHandoverSnapshot;
  readonly museumNightActive?: boolean;
  readonly stationDuty?: IStationDutyState;
  readonly passengerView: IPassengerViewState;
  readonly passengerFreeRoam?: IPassengerFreeRoamState;
  readonly trainspotting: ITrainspottingState;
  readonly walkAround?: IWalkAroundState;
  readonly railfanCamera?: IRailfanCameraState;
  readonly stpPullout?: IStpKabatyPulloutState;
}

/**
 * Complete simulation snapshot composed of segregated domain slices (ISP).
 */
export interface ISimulationSnapshot
  extends ITrainAndCabTelemetrySnapshot,
    IRouteAndSignalingSnapshot,
    ITrafficAndEnvironmentSnapshot,
    ICabSafetyAndCommsSnapshot,
    IScoringAndTelemetrySnapshot,
    IGameModeAndCameraSnapshot {}
