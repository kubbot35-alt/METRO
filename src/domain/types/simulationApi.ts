import type { CabRadioActionId, CabRadioChannelId } from '../cabRadioCatalog';
import type { ICustomLiveryConfig } from '../customLiveryTypes';
import type { FleetMaintenanceStore, ITrainMaintenanceRecord } from '../fleetMaintenanceTypes';
import type { TcmsFaultKind, TcmsResolutionAction } from '../tcmsSystem';
import type { IWalkAroundMoveInput, IWalkInteractOutcome, WalkInteractableId } from '../walkAroundTypes';
import type {
  ChallengeId,
  ColdDarkStepId,
  GameModeId,
  HeadlightMode,
  MetroLineId,
  OperationalEventsMode,
  TimeOfDayId,
  TrainModelId,
  WeatherModeId,
} from './coreTypes';
import type { PaAnnouncementId, TurnaroundProcedureActionId } from './gameplaySystemsTypes';
import type { IMetroLineSpec } from './routeAndTrackTypes';
import type { IAudioEvents, ISimulationSnapshot } from './simulationContracts';
import type { IControlInput, TrainLiveryId } from './trainAndPhysicsTypes';

export interface IMetroSimulation {
  getSnapshot(): ISimulationSnapshot;
  setMetroLine(lineId: MetroLineId): void;
  setMetroLineSpec?(spec: IMetroLineSpec): void;
  setGameMode(mode: GameModeId): void;
  setChallenge?(challengeId: ChallengeId): void;
  setWeatherMode?(mode: WeatherModeId): void;
  setTrainModel(modelId: TrainModelId): void;
  setTrainLivery?(liveryId: TrainLiveryId): void;
  setCustomLiveryConfig?(config: ICustomLiveryConfig | null): void;
  performFleetService?(trainModelId?: TrainModelId): ITrainMaintenanceRecord;
  getFleetMaintenanceStore?(): FleetMaintenanceStore;
  replaceFleetMaintenanceStore?(store: FleetMaintenanceStore): FleetMaintenanceStore;
  setTimeOfDay(timeOfDayId: TimeOfDayId): void;
  setDynamicTimeRate?(rate: import('../dynamicCycleSystem').DynamicTimeRate): void;
  triggerSandboxOncomingTrain(): void;
  cycleSandboxNextSignal(): void;
  toggleAto?(): boolean;
  adjustCruiseTargetKmh?(deltaKmh: number): number;
  setCruiseTargetKmh?(targetKmh: number): number;
  toggleCabLight?(): boolean;
  toggleSunVisor?(): boolean;
  cycleHeadlightMode?(): HeadlightMode;
  setSop2InterventionEnabled?(enabled: boolean): void;
  setCaShpEnabled?(enabled: boolean): void;
  setOperationalEventsMode?(mode: OperationalEventsMode): void;
  setExam?(examId: import('./coreTypes').ExamId): void;
  triggerPaAnnouncement?(id: PaAnnouncementId): {
    readonly accepted: boolean;
    readonly announcementId: number;
    readonly specId: PaAnnouncementId;
  };
  enterTurnaroundSiding?(): boolean;
  enterDirectTerminusTurnaround?(): boolean;
  enterTechnicalSidingFinish?(): boolean;
  performTurnaroundStepAction?(action: TurnaroundProcedureActionId): boolean;
  advanceTurnaroundProcedure?(): boolean;
  beginCabSwitch?(): boolean;
  completeCabSwitch?(reversedLine: IMetroLineSpec): boolean;
  confirmLiveDispatchOrder?(): boolean;
  enterShortTurnSiding?(): boolean;
  forceTriggerLiveDispatchOrder?(kind: import('./gameplaySystemsTypes').LiveDispatchOrderKind): boolean;
  setDepotHallStart?(enabled: boolean): void;
  setPassengerSeat?(seatId: 'window_left' | 'window_right' | 'behind_cab'): void;
  setPassengerCarIndex?(carIndex: number): void;
  setTrainspottingSpotIndex?(spotIndex: number): void;
  stepTrainspottingWalk?(deltaM: number): void;
  forceTriggerPowerOutage?(durationSec?: number): boolean;
  resolveTcmsFault?(action: TcmsResolutionAction): boolean;
  forceTriggerTcmsFault?(kind?: TcmsFaultKind): boolean;
  coupleRescueTrain?(): boolean;
  dispatchTrafficTrain?(direction: 'forward' | 'reverse', modelId?: TrainModelId): boolean;
  toggleDispatcherSignal?(signalId: number): boolean;
  authorizeDispatcherSignalSz?(signalId: number): boolean;
  toggleDispatcherSwitch?(switchId: string): boolean;
  dispatchReserveFromStp?(modelId?: TrainModelId): boolean;
  divertDispatcherTrainToSiding?(trainId: string): boolean;
  routeDispatcherTrainViaConnector?(trainId: string): boolean;
  jumpInDispatcherTrain?(trainId: string): boolean;
  returnToOccDispatcher?(): boolean;
  startStoryScenario?(scenarioId: import('./coreTypes').StoryScenarioId): void;
  clearStoryScenario?(): void;
  startCustomScenario?(spec: import('../scenarioStudioTypes').ICustomScenarioSpec): void;
  clearCustomScenario?(): void;
  toggleDispatcherTrainHold?(trainId: string): boolean;
  resolveDispatcherIncident?(): boolean;
  setDispatcherTimeScale?(scale: 1 | 3 | 10): void;
  finishDispatcherShift?(): void;
  setColdDarkStart?(enabled: boolean): void;
  triggerColdDarkStep?(step: ColdDarkStepId): boolean;
  resetPassengerEmergencyBrake?(): { readonly started: boolean; readonly needsPaCheck: boolean; readonly messagePl: string; readonly messageEn: string };
  forceTriggerClosedStation?(stationIndex?: number): string | null;
  forceTriggerPassengerBrake?(): boolean;
  toggleWalkAround?(): boolean;
  exitWalkAround?(): boolean;
  setWalkAroundMove?(move: IWalkAroundMoveInput): void;
  setWalkAroundLook?(yawRad: number, pitchRad: number): void;
  interactWalkAround?(explicitTarget?: WalkInteractableId): IWalkInteractOutcome;
  setCabRadioChannel?(channel: CabRadioChannelId): boolean;
  transmitCabRadio?(actionId: CabRadioActionId): boolean;
  toggleNightGrinder?(): boolean;
  closeWsBreaker?(): boolean;
  toggleLeanOutMirrorView?(): boolean;
  toggleMcbBreaker?(id: import('../equipmentCabinetSystem').McbCircuitId): boolean;
  toggleCabinetView?(): boolean;
  setStartupMode?(mode: import('../crewHandoverSystem').StartupModeId): void;
  setLiveWarsawClock?(enabled: boolean): void;
  boardHandoverCab?(): boolean;
  signHandoverLogbook?(): boolean;
  toggleTcmsCarIsolation?(carNumber: number, kind: import('../tcmsSystem').TcmsCarIsolationKind): boolean;
  toggleCouplerCamera?(): boolean;
  toggleRailfanCamera?(): boolean;
  triggerHermeticGateTest?(): boolean;
  forceTriggerPhotocellBlockage?(carNumber?: number): number;
  setWtpLiveSnapshot?(snapshot: import('../wtp/wtpTypes').IWtpLiveSnapshot): void;
  toggleFlashlight?(): boolean;
  forceTriggerTunnelIntervention?(kind?: import('../tunnelInterventionSystem').TunnelInterventionKind): boolean;
  setStationDutyStation?(stationIndex: number): void;
  startWheelReprofiling?(): boolean;
  requestOpenDepotGates?(): boolean;
  triggerPassengerIntercomCall?(topic?: import('../passengerIntercomAndEvacuationSystem').IntercomCallTopicId, carNumber?: number): boolean;
  selectPassengerIntercomChoice?(choiceIndex: 0 | 1 | 2): boolean;
  startTunnelEvacuationCrisis?(): boolean;
  toggleEmergencyTunnelLights?(): boolean;
  deployTunnelEvacuationRamp?(): boolean;
  togglePassengerSitByWindow?(): boolean;
  togglePassengerBoardOrAlight?(): boolean;
  completeSwietokrzyskaFootTransfer?(): boolean;
  start(): void;
  pause(): void;
  resume(): void;
  reset(): void;
  step(input: IControlInput, dtSec: number): IAudioEvents;
}
