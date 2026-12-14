import type { ICabHoverTooltip } from '../../domain/cabControlsCatalog';
import type { ICareerBackupImportResult, IDailyShiftStreakState } from '../../domain/careerBackupService';
import type { IDailyShiftAssignment } from '../../domain/dailyShiftSystem';
import type { IFreeCamDroneState } from '../../domain/freeCamDroneController';
import type { ISavedTachographRecord } from '../../domain/lastTachographStorage';
import type { PassengerSeatId } from '../../domain/passengerViewModel';
import type { IReplayPlaybackState, ReplayCameraPreset, ReplaySpeedMultiplier } from '../../domain/replayBufferSystem';
import type { CabRadioActionId, CabRadioChannelId } from '../../domain/cabRadioCatalog';
import type { SpecialModeCardId } from '../../domain/specialModesCatalog';
import type { StpPulloutActionId } from '../../domain/stpKabatyPulloutScenario';
import type { DispatcherTimeScale, DispatcherTrackDirection } from '../../domain/trafficDispatcherTypes';
import type { WalkInteractableId } from '../../domain/walkAroundTypes';
import type {
  CctvPreviewChannel, ChallengeId, ColdDarkStepId, ExamId, GameModeId, GamepadBrand, HudVisibilityMode,
  IAchievementRecord, IAchievementSpec, IAchievementToast, ICourseXpReward, ICustomLineDraft, IDriverProfileStats,
  IGamepadStatus, IGameSettings, IGhostDeltaSnapshot, ILeaderboardEntry, IMetroLineSpec, IPhotoCameraState,
  ISimulationSnapshot, LanguageId, MetroLineId, PaAnnouncementId, PhotoFilterId, RouteDirection,
  StoryScenarioId, TimeOfDayId, TrainLiveryId, TrainModelId, WeatherModeId,
} from '../../domain/types';

export type { IGameRuntimeRefs, IGameServiceBag } from './runtimeRefsTypes';
import type { ILiveryAndMaintenanceController } from './useLiveryAndMaintenanceController';
import type { IRosterAndDecorController } from './useRosterAndDecorController';
import type { IWtpLiveController } from './useWtpLiveController';
import type { IDailyContractsAndMuseumController } from './useDailyContractsAndMuseumController';
import type { IDepotEvacCompanionController } from './useDepotEvacCompanionController';
import type { ISwietokrzyskaTransferController } from './useSwietokrzyskaTransferController';

export interface IGamepadToastState {
  readonly name: string;
  readonly brand: GamepadBrand;
}

export interface IMetroGameState {
  readonly snapshot: ISimulationSnapshot;
  readonly settings: IGameSettings;
  readonly fps: number;
  readonly muted: boolean;
  readonly helpOpen: boolean;
  readonly settingsOpen: boolean;
  readonly soundpackStudioOpen: boolean;
  readonly achievementsOpen: boolean;
  readonly profileOpen: boolean;
  readonly customLines: readonly ICustomLineDraft[];
  readonly baseLineSpec: IMetroLineSpec;
  readonly routeDirection: RouteDirection;
  readonly startStationIndex: number;
  readonly lineBuilderDraft: ICustomLineDraft | null;
  readonly lineBuilderEditing: boolean;
  readonly driverProfile: IDriverProfileStats;
  readonly lastCourseXpReward: ICourseXpReward | null;
  readonly achievementCatalog: readonly IAchievementSpec[];
  readonly unlockedAchievements: readonly IAchievementRecord[];
  readonly achievementToast: IAchievementToast | null;
  readonly leaderboard: readonly ILeaderboardEntry[];
  readonly isNewRecord: boolean;
  readonly photoModeActive: boolean;
  readonly photoState: IPhotoCameraState;
  readonly photoCapturing: boolean;
  readonly photoSavedNotice: boolean;
  readonly gamepadStatus: IGamepadStatus;
  readonly gamepadToast: IGamepadToastState | null;
  readonly touchControlsActive: boolean;
  readonly showPortraitHint: boolean;
  readonly ghostDelta: IGhostDeltaSnapshot | null;
  readonly cctvPreviewOpen: boolean;
  readonly cctvChannel: CctvPreviewChannel;
  readonly paPanelOpen: boolean;
  readonly cabRadioOpen: boolean;
  readonly dispatchMapOpen: boolean;
  readonly tcmsPanelOpen: boolean;
  readonly selectedLiveryId: TrainLiveryId;
  readonly cabHoverTooltip: ICabHoverTooltip | null;
  readonly hudMode: HudVisibilityMode;
  readonly hudToastText: string | null;
  readonly dailyShiftAssignment: IDailyShiftAssignment;
  readonly dailyShiftState: IDailyShiftStreakState;
  readonly dailyShiftActive: boolean;
  readonly lastTachographRecord: ISavedTachographRecord | null;
  readonly replayState: IReplayPlaybackState;
  readonly freeCamState: IFreeCamDroneState;
  readonly preloaderStage: number;
  readonly preloaderVisible: boolean;
}

export interface IMetroGameActions {
  togglePaPanel: () => void; closePaPanel: () => void; triggerPaAnnouncement: (id: PaAnnouncementId) => void;
  toggleCabRadio: () => void; closeCabRadio: () => void; selectCabRadioChannel: (channel: CabRadioChannelId) => void;
  transmitCabRadio: (actionId: CabRadioActionId) => void;
  toggleWalkAround: () => void; exitWalkAround: () => void; interactWalkAround: (target?: WalkInteractableId) => void;
  readonly ticketMachineOpen: boolean;
  readonly activeMetroTicket: import('../../domain/ticketMachineCatalog').IPurchasedMetroTicket | null;
  openTicketMachine: () => void;
  closeTicketMachine: () => void;
  purchaseMetroTicket: (
    offerId: import('../../domain/ticketMachineCatalog').TicketOfferId,
    payment: import('../../domain/ticketMachineCatalog').TicketPaymentMethod,
  ) => import('../../domain/ticketMachineCatalog').IPurchasedMetroTicket;
  toggleDispatchMap: () => void; closeDispatchMap: () => void;
  toggleTcmsPanel: () => void; closeTcmsPanel: () => void;
  resolveTcmsFault: (action: 'reset' | 'isolate') => void; resetPassengerEmergencyBrake: () => void;
  simulateTcmsFault: () => void; coupleRescueTrain: () => void;
  dispatchTrafficTrain: (direction: DispatcherTrackDirection) => void;
  dispatchReserveFromStp: (modelId?: TrainModelId) => void;
  toggleDispatcherSignal: (signalId: number) => void;
  authorizeDispatcherSignalSz: (signalId: number) => void;
  toggleDispatcherSwitch: (switchId: string) => void;
  toggleDispatcherTrainHold: (trainId: string) => void;
  divertDispatcherTrainToSiding: (trainId: string) => void;
  routeDispatcherTrainViaConnector: (trainId: string) => void;
  jumpInDispatcherTrain: (trainId: string) => void;
  returnToOccDispatcher: () => void;
  resolveDispatcherIncident: () => void; setDispatcherTimeScale: (scale: DispatcherTimeScale) => void;
  finishDispatcherShift: () => void;
  enterTurnaroundSiding: () => void; enterDirectTerminusTurnaround: () => void; enterTechnicalSidingFinish: () => void;
  performTurnaroundStepAction: (action: import('../../domain/types').TurnaroundProcedureActionId) => void;
  advanceTurnaroundProcedure: () => void; triggerCabSwitch: () => void;
  confirmLiveDispatchOrder: () => void; enterShortTurnSiding: () => void;
  toggleNightGrinder: () => void; closeWsBreaker: () => void; toggleLeanOutMirrorView: () => void;
  toggleMcbBreaker: (id: import('../../domain/equipmentCabinetSystem').McbCircuitId) => void;
  toggleCabinetView: () => void;
  toggleTcmsCarIsolation: (carNumber: number, kind: import('../../domain/tcmsSystem').TcmsCarIsolationKind) => void;
  toggleCouplerCamera: () => void;
  boardHandoverCab: () => void;
  signHandoverLogbook: () => void;
  triggerHermeticGateTest: () => void;
  toggleCctvPreview: () => void; closeCctvPreview: () => void;
  selectCctvChannel: (channel: CctvPreviewChannel) => void; registerCctvCanvas: (canvas: HTMLCanvasElement | null) => void;
  dismissPortraitHint: () => void;
  selectMetroLine: (lineId: MetroLineId) => void; selectRouteDirection: (direction: RouteDirection) => void;
  selectStartStation: (startIndex: number) => void; selectGameMode: (mode: GameModeId) => void;
  selectChallenge: (challengeId: ChallengeId) => void; selectWeatherMode: (mode: WeatherModeId) => void;
  selectTrainModel: (modelId: TrainModelId) => void; selectTrainLivery: (liveryId: TrainLiveryId) => void;
  selectTimeOfDay: (timeOfDayId: TimeOfDayId) => void; setDepotHallStart: (enabled: boolean) => void;
  setColdDarkStart: (enabled: boolean) => void;
  setStartupMode: (mode: import('../../domain/crewHandoverSystem').StartupModeId) => void;
  setLiveWarsawClock: (enabled: boolean) => void;
  triggerColdDarkStep: (step: ColdDarkStepId) => void;
  setPassengerSeat: (seatId: PassengerSeatId) => void; setPassengerCarIndex: (carIndex: number) => void;
  selectTrainspottingSpot: (spotIndex: number) => void; stepTrainspottingWalk: (deltaM: number) => void;
  triggerSandboxOncomingTrain: () => void; cycleSandboxNextSignal: () => void;
  openAchievements: () => void; closeAchievements: () => void; openProfile: () => void; closeProfile: () => void;
  resetDriverProfile: () => void; exportCareerSave: () => string;
  importCareerSave: (rawJson: string) => ICareerBackupImportResult;
  openLineBuilder: (editDraft?: ICustomLineDraft) => void; closeLineBuilder: () => void;
  saveCustomLine: (draft: ICustomLineDraft) => void; deleteCustomLine: (id: string) => void;
  openSettings: () => void; closeSettings: () => void; updateSettings: (partial: Partial<IGameSettings>) => void;
  openSoundpackStudio: () => void; closeSoundpackStudio: () => void;
  refreshSoundpackAudio: () => Promise<void>; previewSoundpackSlot: (slotKey: string) => Promise<boolean>;
  setLanguage: (language: LanguageId) => void; resetSettings: () => void;
  startGame: () => void; startAcademy: () => void; startPassengerAto: () => void;
  startQuickDriveVarsoviaM1: () => void;
  setHudMode: (mode: HudVisibilityMode) => void; cycleHudMode: () => void;
  selectDailyShiftMode: () => void; startDailyShift: () => void;
  startLicenseExam: (examId: ExamId) => void; startStoryScenario: (scenarioId: StoryScenarioId) => void;
  startStpKabatyPullout: () => void; stopStpKabatyPullout: () => void;
  triggerStpPulloutAction: (action: StpPulloutActionId) => void;
  startCustomScenario: (spec: import('../../domain/scenarioStudioTypes').ICustomScenarioSpec) => void;
  launchSpecialMode: (id: SpecialModeCardId) => void;
  pauseGame: () => void; resumeGame: () => void; restartGame: () => void; returnToTitle: () => void;
  toggleMute: () => void; toggleHelp: () => void; closeHelp: () => void;
  toggleDoors: () => void; toggleDoorsLeft: () => void; toggleDoorsRight: () => void;
  toggleHeadlights: () => void; toggleCabLight: () => void; toggleWipers: () => void; toggleAto: () => void;
  adjustCruiseTargetKmh: (deltaKmh: number) => void; setCruiseTargetKmh: (targetKmh: number) => void;
  acknowledgeCzuwak: () => void; acknowledgeRadio: () => void; cycleCamera: () => void;
  triggerEmergencyBrake: () => void; setHornActive: (active: boolean) => void;
  setSanderActive: (active: boolean) => void; setManualLeverAxis: (axis: number | null) => void;
  enterPhotoMode: () => void; exitPhotoMode: () => void; togglePhotoMode: () => void;
  setPhotoFov: (fovDeg: number) => void; setPhotoFocalLength: (focalLengthMm: number) => void;
  setPhotoTilt: (rollDeg: number) => void; setPhotoExposureEv: (exposureEv: number) => void;
  setPhotoShowWatermark: (show: boolean) => void; setPhotoFilter: (filter: PhotoFilterId) => void;
  resetPhotoCamera: () => void; capturePhotoPng: () => void;
  toggleReplay: () => void; exitReplay: () => void; toggleReplayPlay: () => void;
  setReplaySpeed: (speed: ReplaySpeedMultiplier) => void; seekReplayProgress: (progress01: number) => void;
  setReplayCameraPreset: (preset: ReplayCameraPreset) => void; toggleFreeCam: () => void; exitFreeCam: () => void;
}

export type IMetroGameController =
  & IMetroGameState
  & IMetroGameActions
  & ILiveryAndMaintenanceController
  & IRosterAndDecorController
  & IWtpLiveController
  & IDailyContractsAndMuseumController
  & IDepotEvacCompanionController
  & ISwietokrzyskaTransferController;
