import type { ICabDecorConfig } from '../../domain/cabDecorTypes';
import type { ICareerBackupImportResult, IDailyShiftStreakState } from '../../domain/careerBackupService';
import type { StartupModeId } from '../../domain/crewHandoverSystem';
import type { CustomLiverySlotId, CustomLiveryStore } from '../../domain/customLiveryTypes';
import type { DailyContractMetricId } from '../../domain/dailyContractsCatalog';
import type { IDailyContractsState, IDailyContractViewItem } from '../../domain/dailyContractsSystem';
import type { IDailyShiftAssignment } from '../../domain/dailyShiftSystem';
import type { DynamicTimeRate } from '../../domain/dynamicCycleSystem';
import type { FleetMaintenanceStore } from '../../domain/fleetMaintenanceTypes';
import type { ISavedTachographRecord } from '../../domain/lastTachographStorage';
import type { IMuseumShowroomState, MuseumHotspotId } from '../../domain/museumXrayCatalog';
import type { SpecialModeCardId } from '../../domain/specialModesCatalog';
import type { IWeeklyRosterState, RosterDayIndex } from '../../domain/weeklyRosterTypes';
import type { IWtpConfig, IWtpLiveSnapshot } from '../../domain/wtp/wtpTypes';
import type {
  ChallengeId,
  ExamId,
  GameModeId,
  IAchievementRecord,
  IAchievementSpec,
  ICustomLineDraft,
  IDriverProfileStats,
  IGamepadStatus,
  IGameSettings,
  ILeaderboardEntry,
  IMetroLineSpec,
  LanguageId,
  MetroLineId,
  RouteDirection,
  StoryScenarioId,
  TimeOfDayId,
  TrainLiveryId,
  TrainModelId,
  WeatherModeId,
} from '../../domain/types';

export type MainMenuTabId = 'play' | 'special' | 'depot' | 'career' | 'settings';

export interface ITitleOverlayProps {
  readonly activeLine: IMetroLineSpec;
  readonly baseLineSpec: IMetroLineSpec;
  readonly routeDirection: RouteDirection;
  readonly startStationIndex: number;
  readonly depotHallStart: boolean;
  readonly trainspottingSpotIndex: number;
  readonly customLines: readonly ICustomLineDraft[];
  readonly driverProfile: IDriverProfileStats;
  readonly gamepadStatus: IGamepadStatus;
  readonly settings: IGameSettings;
  readonly selectedModelId: TrainModelId;
  readonly selectedLiveryId: TrainLiveryId;
  readonly selectedTimeOfDayId: TimeOfDayId;
  readonly selectedWeatherMode: WeatherModeId;
  readonly selectedGameMode: GameModeId;
  readonly selectedChallengeId: ChallengeId;
  readonly coldDarkStart: boolean;
  readonly startupMode: StartupModeId;
  readonly liveWarsawClock: boolean;
  readonly liveWarsawClockLabel: string | null;
  readonly leaderboard: readonly ILeaderboardEntry[];
  readonly achievementCatalog: readonly IAchievementSpec[];
  readonly unlockedAchievements: readonly IAchievementRecord[];
  readonly dailyShiftAssignment: IDailyShiftAssignment;
  readonly dailyShiftState: IDailyShiftStreakState;
  readonly dailyShiftActive: boolean;
  readonly lastTachographRecord: ISavedTachographRecord | null;
  readonly customLiveries: CustomLiveryStore;
  readonly fleetMaintenanceStore: FleetMaintenanceStore;
  readonly liveryStudioOpen: boolean;
  readonly dynamicTimeRate: DynamicTimeRate;
  readonly weeklyRosterState: IWeeklyRosterState;
  readonly cabDecor: ICabDecorConfig;
  readonly onSelectLine: (lineId: MetroLineId) => void;
  readonly onSelectRouteDirection: (direction: RouteDirection) => void;
  readonly onSelectStartStation: (startIndex: number) => void;
  readonly onToggleDepotHallStart: (enabled: boolean) => void;
  readonly onSelectTrainspottingSpot: (spotIndex: number) => void;
  readonly onOpenLineBuilder: () => void;
  readonly onEditCustomLine: (draft: ICustomLineDraft) => void;
  readonly onDeleteCustomLine: (id: string) => void;
  readonly onSelectModel: (modelId: TrainModelId) => void;
  readonly onSelectLivery: (liveryId: TrainLiveryId) => void;
  readonly onOpenLiveryStudio: (slotId?: CustomLiverySlotId) => void;
  readonly onPerformFleetService: (modelId?: TrainModelId) => boolean;
  readonly onSelectTimeOfDay: (timeOfDayId: TimeOfDayId) => void;
  readonly onSelectWeatherMode: (mode: WeatherModeId) => void;
  readonly onSelectGameMode: (mode: GameModeId) => void;
  readonly onSelectChallenge: (challengeId: ChallengeId) => void;
  readonly onSelectDailyShift: () => void;
  readonly onStartDailyShift: () => void;
  readonly onStartLicenseExam: (examId: ExamId) => void;
  readonly onStartStoryScenario: (scenarioId: StoryScenarioId) => void;
  readonly onStartCustomScenario: (spec: import('../../domain/scenarioStudioTypes').ICustomScenarioSpec) => void;
  readonly onLaunchSpecialMode: (id: SpecialModeCardId) => void;
  readonly onToggleColdDarkStart: (enabled: boolean) => void;
  readonly onSelectStartupMode: (mode: StartupModeId) => void;
  readonly onToggleLiveWarsawClock: (enabled: boolean) => void;
  readonly onResetCareer: () => void;
  readonly onExportCareerSave: () => string;
  readonly onImportCareerSave: (rawJson: string) => ICareerBackupImportResult;
  readonly onUpdateSettings: (partial: Partial<IGameSettings>) => void;
  readonly onResetSettings: () => void;
  readonly onSetLanguage: (language: LanguageId) => void;
  readonly onSetDynamicTimeRate: (rate: DynamicTimeRate) => void;
  readonly onUpdateCabDecor: (patch: Partial<ICabDecorConfig>) => void;
  readonly onStartRosterDayShift: (dayIndex: RosterDayIndex) => void;
  readonly onResetWeeklyRoster: () => void;
  readonly wtpConfig?: IWtpConfig;
  readonly wtpSnapshot?: IWtpLiveSnapshot;
  readonly wtpTesting?: boolean;
  readonly onUpdateWtpConfig?: (patch: Partial<IWtpConfig>) => void;
  readonly onToggleWtpLive?: () => void;
  readonly onTestWtpConnection?: () => Promise<void>;
  readonly museumState: IMuseumShowroomState;
  readonly onEnterMuseumMode: () => void;
  readonly onExitMuseumMode: () => void;
  readonly onToggleMuseumXray: () => void;
  readonly onSelectMuseumHotspot: (id: MuseumHotspotId | null) => void;
  readonly onSelectMuseumTimelineEvent: (id: string) => void;
  readonly onResetMuseumCamera: () => void;
  readonly dailyContractsState: IDailyContractsState;
  readonly dailyContractItems: readonly IDailyContractViewItem[];
  readonly onApplyDailyContractQuickSetup: (contractId: DailyContractMetricId) => void;
  readonly somSelectedLineId: MetroLineId;
  readonly somSelectedStationIndex: number;
  readonly onSelectSomLine: (lineId: MetroLineId) => void;
  readonly onSelectSomStationIndex: (stationIndex: number) => void;
  readonly onStartStationDutyPatrol: (lineId?: MetroLineId, stationIndex?: number) => void;
  readonly onOpenSoundpackStudio?: () => void;
  readonly onStartQuickDriveVarsoviaM1: () => void;
  readonly onStartStpKabatyPullout?: () => void;
  readonly onStartAcademy: () => void;
  readonly onReturnToHub?: () => void;
  readonly onToggleHelp: () => void;
  readonly onStart: () => void;
}
