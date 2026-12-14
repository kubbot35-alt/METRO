import type { CabRadioActionId, CabRadioChannelId } from '../../domain/cabRadioCatalog';
import type { StartupModeId } from '../../domain/crewHandoverSystem';
import type { ICustomLiveryConfig } from '../../domain/customLiveryTypes';
import type { McbCircuitId } from '../../domain/equipmentCabinetSystem';
import type { IntercomCallTopicId } from '../../domain/passengerIntercomAndEvacuationSystem';
import type { ICustomScenarioSpec } from '../../domain/scenarioStudioTypes';
import type { StpPulloutActionId } from '../../domain/stpKabatyPulloutScenario';
import type { TunnelInterventionKind } from '../../domain/tunnelInterventionSystem';
import type {
  ChallengeId,
  ColdDarkStepId,
  ExamId,
  GameModeId,
  HeadlightMode,
  MetroLineId,
  OperationalEventsMode,
  StoryScenarioId,
  TimeOfDayId,
  TrainModelId,
  WeatherModeId,
} from '../../domain/types/coreTypes';
import type {
  LiveDispatchOrderKind,
  PaAnnouncementId,
  TurnaroundProcedureActionId,
} from '../../domain/types/gameplaySystemsTypes';
import type { IMetroLineSpec } from '../../domain/types/routeAndTrackTypes';
import type { IControlInput, TrainLiveryId } from '../../domain/types/trainAndPhysicsTypes';
import type { IWalkAroundMoveInput, IWalkInteractOutcome, WalkInteractableId } from '../../domain/walkAroundTypes';
import type { IWtpLiveSnapshot } from '../../domain/wtp/wtpTypes';
import type { TcmsCarIsolationKind, TcmsFaultKind, TcmsResolutionAction } from '../trains/tcms/tcmsTypes';
import type {
  DynamicTimeRate,
  FleetMaintenanceStore,
  ITrainMaintenanceRecord,
} from '../systems';
import type { IAudioEvents, ISimulationSnapshot } from './snapshotSlices';

/**
 * ISP slice 1: Core simulation lifecycle and frame step execution.
 */
export interface ISimulationLifecycleController {
  start(): void;
  pause(): void;
  resume(): void;
  reset(): void;
  step(input: IControlInput, dtSec: number): IAudioEvents;
  getSnapshot(): ISimulationSnapshot;
}

/**
 * ISP slice 2: Session setup, route, rolling stock, livery, weather, and difficulty configuration.
 */
export interface ISimulationSetupController {
  setMetroLine(lineId: MetroLineId): void;
  setMetroLineSpec?(spec: IMetroLineSpec): void;
  setGameMode(mode: GameModeId): void;
  setChallenge?(challengeId: ChallengeId): void;
  setExam?(examId: ExamId): void;
  setWeatherMode?(mode: WeatherModeId): void;
  setTrainModel(modelId: TrainModelId): void;
  setTrainLivery?(liveryId: TrainLiveryId): void;
  setCustomLiveryConfig?(config: ICustomLiveryConfig | null): void;
  setTimeOfDay(timeOfDayId: TimeOfDayId): void;
  setDynamicTimeRate?(rate: DynamicTimeRate): void;
  setDepotHallStart?(enabled: boolean): void;
  setSop2InterventionEnabled?(enabled: boolean): void;
  setCaShpEnabled?(enabled: boolean): void;
  setOperationalEventsMode?(mode: OperationalEventsMode): void;
  setColdDarkStart?(enabled: boolean): void;
  setStartupMode?(mode: StartupModeId): void;
  setLiveWarsawClock?(enabled: boolean): void;
  setWtpLiveSnapshot?(snapshot: IWtpLiveSnapshot): void;
}

/**
 * ISP slice 3: In-cab controls, TCMS diagnostics, electrical cabinet (MCB/WS), cab radio & PA intercom.
 */
export interface ICabSystemsCommandController {
  toggleAto?(): boolean;
  adjustCruiseTargetKmh?(deltaKmh: number): number;
  setCruiseTargetKmh?(targetKmh: number): number;
  toggleCabLight?(): boolean;
  toggleSunVisor?(): boolean;
  cycleHeadlightMode?(): HeadlightMode;
  triggerPaAnnouncement?(id: PaAnnouncementId): {
    readonly accepted: boolean;
    readonly announcementId: number;
    readonly specId: PaAnnouncementId;
  };
  resolveTcmsFault?(action: TcmsResolutionAction): boolean;
  forceTriggerTcmsFault?(kind?: TcmsFaultKind): boolean;
  toggleTcmsCarIsolation?(carNumber: number, kind: TcmsCarIsolationKind): boolean;
  toggleMcbBreaker?(id: McbCircuitId): boolean;
  toggleCabinetView?(): boolean;
  triggerColdDarkStep?(step: ColdDarkStepId): boolean;
  closeWsBreaker?(): boolean;
  toggleLeanOutMirrorView?(): boolean;
  selectCameraPreset?(digit: 1 | 2 | 3 | 4 | 5 | 6): boolean;
  setCabRadioChannel?(channel: CabRadioChannelId): boolean;
  transmitCabRadio?(actionId: CabRadioActionId): boolean;
  resetPassengerEmergencyBrake?(): {
    readonly started: boolean;
    readonly needsPaCheck: boolean;
    readonly messagePl: string;
    readonly messageEn: string;
  };
  triggerPassengerIntercomCall?(topic?: IntercomCallTopicId, carNumber?: number): boolean;
  selectPassengerIntercomChoice?(choiceIndex: 0 | 1 | 2): boolean;
  toggleNightGrinder?(): boolean;
}

/**
 * ISP slice 4: Terminus turnaround, short-turn sidings, STP Kabaty depot maintenance & crew handover.
 */
export interface ITurnaroundAndDepotCommandController {
  enterTurnaroundSiding?(): boolean;
  enterDirectTerminusTurnaround?(): boolean;
  enterTechnicalSidingFinish?(): boolean;
  performTurnaroundStepAction?(action: TurnaroundProcedureActionId): boolean;
  advanceTurnaroundProcedure?(): boolean;
  beginCabSwitch?(): boolean;
  completeCabSwitch?(reversedLine: IMetroLineSpec): boolean;
  confirmLiveDispatchOrder?(): boolean;
  enterShortTurnSiding?(): boolean;
  forceTriggerLiveDispatchOrder?(kind: LiveDispatchOrderKind): boolean;
  performFleetService?(trainModelId?: TrainModelId): ITrainMaintenanceRecord;
  getFleetMaintenanceStore?(): FleetMaintenanceStore;
  replaceFleetMaintenanceStore?(store: FleetMaintenanceStore): FleetMaintenanceStore;
  startWheelReprofiling?(): boolean;
  requestOpenDepotGates?(): boolean;
  boardHandoverCab?(): boolean;
  signHandoverLogbook?(): boolean;
}

/**
 * ISP slice 5: Central Traffic Control (OCC / CDP) dispatcher commands and train jump-in.
 */
export interface IOccDispatcherCommandController {
  dispatchTrafficTrain?(direction: 'forward' | 'reverse', modelId?: TrainModelId): boolean;
  dispatchReserveFromStp?(modelId?: TrainModelId): boolean;
  toggleDispatcherSignal?(signalId: number): boolean;
  authorizeDispatcherSignalSz?(signalId: number): boolean;
  toggleDispatcherSwitch?(switchId: string): boolean;
  toggleDispatcherTrainHold?(trainId: string): boolean;
  divertDispatcherTrainToSiding?(trainId: string): boolean;
  routeDispatcherTrainViaConnector?(trainId: string): boolean;
  jumpInDispatcherTrain?(trainId: string): boolean;
  returnToOccDispatcher?(): boolean;
  resolveDispatcherIncident?(): boolean;
  setDispatcherTimeScale?(scale: 1 | 3 | 10): void;
  finishDispatcherShift?(): void;
}

/**
 * ISP slice 6: Walk-around, passenger free-roam, trainspotting, station duty, scenarios & sandbox triggers.
 */
export interface IGameModeAndExplorationCommandController {
  triggerSandboxOncomingTrain(): void;
  cycleSandboxNextSignal(): void;
  setPassengerSeat?(seatId: 'window_left' | 'window_right' | 'behind_cab'): void;
  setPassengerCarIndex?(carIndex: number): void;
  setTrainspottingSpotIndex?(spotIndex: number): void;
  stepTrainspottingWalk?(deltaM: number): void;
  forceTriggerPowerOutage?(durationSec?: number): boolean;
  coupleRescueTrain?(): boolean;
  startStoryScenario?(scenarioId: StoryScenarioId): void;
  clearStoryScenario?(): void;
  startCustomScenario?(spec: ICustomScenarioSpec): void;
  clearCustomScenario?(): void;
  forceTriggerClosedStation?(stationIndex?: number): string | null;
  forceTriggerPassengerBrake?(): boolean;
  toggleWalkAround?(): boolean;
  exitWalkAround?(): boolean;
  setWalkAroundMove?(move: IWalkAroundMoveInput): void;
  setWalkAroundLook?(yawRad: number, pitchRad: number): void;
  interactWalkAround?(explicitTarget?: WalkInteractableId): IWalkInteractOutcome;
  grantWalkAroundFareTicket?(ticketLabelPl?: string): void;
  toggleCouplerCamera?(): boolean;
  toggleRailfanCamera?(): boolean;
  triggerHermeticGateTest?(): boolean;
  forceTriggerPhotocellBlockage?(carNumber?: number): number;
  toggleFlashlight?(): boolean;
  forceTriggerTunnelIntervention?(kind?: TunnelInterventionKind): boolean;
  setStationDutyStation?(stationIndex: number): void;
  startTunnelEvacuationCrisis?(): boolean;
  toggleEmergencyTunnelLights?(): boolean;
  deployTunnelEvacuationRamp?(): boolean;
  togglePassengerSitByWindow?(): boolean;
  togglePassengerBoardOrAlight?(): boolean;
  completeSwietokrzyskaFootTransfer?(): boolean;
  transferAtSwietokrzyskaHub?(): boolean;
  startStpKabatyPullout?(): void;
  stopStpKabatyPullout?(): void;
  triggerStpPulloutAction?(action: StpPulloutActionId): boolean;
}

/**
 * Complete Metro Simulation API contract composed of segregated domain controller interfaces (ISP).
 */
export interface IMetroSimulation
  extends ISimulationLifecycleController,
    ISimulationSetupController,
    ICabSystemsCommandController,
    ITurnaroundAndDepotCommandController,
    IOccDispatcherCommandController,
    IGameModeAndExplorationCommandController {}
