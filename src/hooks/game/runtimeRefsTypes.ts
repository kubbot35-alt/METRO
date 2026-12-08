import type { RefObject } from 'react';
import type { IAudioEngine } from '../../audio/types';
import type { ISpeechAnnouncer } from '../../audio/speechAnnouncer';
import type { IAchievementService } from '../../domain/achievements';
import type { ICabDecorStorageService } from '../../domain/cabDecorTypes';
import type { ICustomLineService } from '../../domain/customLines';
import type { ICustomLiveryStorageService } from '../../domain/customLiveryTypes';
import type { DailyContractsService } from '../../domain/dailyContractsSystem';
import type { IDailyShiftService } from '../../domain/dailyShiftSystem';
import type { IDriverProfileService } from '../../domain/driverProfile';
import type { DynamicTimeRate } from '../../domain/dynamicCycleSystem';
import type { IGhostRecordService } from '../../domain/ghostDelta';
import type { ILastTachographService } from '../../domain/lastTachographStorage';
import type { FreeCamDroneController } from '../../domain/freeCamDroneController';
import type { ILeaderboardService } from '../../domain/leaderboard';
import type { PhotoCameraController } from '../../domain/photoMode';
import type { ReplayBufferSystem } from '../../domain/replayBufferSystem';
import type { ISettingsService } from '../../domain/settingsService';
import type { ITrainLiveryStorageService, SelectedLiveryMap } from '../../domain/trainLiveryCatalog';
import type { IWeeklyRosterService, RosterDayIndex } from '../../domain/weeklyRosterTypes';
import type { IWtpLiveService } from '../../domain/wtp/wtpLiveService';
import type {
  CctvPreviewChannel,
  GameModeId,
  IAchievementSpec,
  IAchievementToast,
  ICustomLineDraft,
  IGameSettings,
  IMetroLineSpec,
  IMetroSimulation,
  RouteDirection,
} from '../../domain/types';
import type { IGamepadController } from '../../input/gamepadController';
import type { IInputController } from '../../input/types';
import type { IMetroSceneRenderer } from '../../scene/types';

export interface IGameServiceBag {
  readonly leaderboard: ILeaderboardService;
  readonly achievements: IAchievementService;
  readonly settings: ISettingsService;
  readonly customLines: ICustomLineService;
  readonly driverProfile: IDriverProfileService;
  readonly ghostRecords: IGhostRecordService;
  readonly liveries: ITrainLiveryStorageService;
  readonly customLiveries: ICustomLiveryStorageService;
  readonly dailyShift: IDailyShiftService;
  readonly lastTachograph: ILastTachographService;
  readonly weeklyRoster: IWeeklyRosterService;
  readonly cabDecor: ICabDecorStorageService;
  readonly wtpLive: IWtpLiveService;
  readonly dailyContracts: DailyContractsService;
}

export interface IGameRuntimeRefs {
  readonly sim: RefObject<IMetroSimulation>;
  readonly services: IGameServiceBag;
  readonly renderer: RefObject<IMetroSceneRenderer | null>;
  readonly audio: RefObject<IAudioEngine | null>;
  readonly speech: RefObject<ISpeechAnnouncer | null>;
  readonly input: RefObject<IInputController | null>;
  readonly gamepad: RefObject<IGamepadController | null>;
  readonly photoController: RefObject<PhotoCameraController>;
  readonly replaySystem: RefObject<ReplayBufferSystem>;
  readonly freeCamController: RefObject<FreeCamDroneController>;
  readonly settingsRef: RefObject<IGameSettings>;
  readonly selectedLiveriesRef: RefObject<SelectedLiveryMap>;
  readonly customLinesRef: RefObject<readonly ICustomLineDraft[]>;
  readonly baseLineRef: RefObject<IMetroLineSpec>;
  readonly routeDirectionRef: RefObject<RouteDirection>;
  readonly startStationIndexRef: RefObject<number>;
  readonly preAcademyLineRef: RefObject<IMetroLineSpec | null>;
  readonly preAcademyModeRef: RefObject<GameModeId>;
  readonly helpPausedGameRef: RefObject<boolean>;
  readonly helpOpenRef: RefObject<boolean>;
  readonly settingsOpenRef: RefObject<boolean>;
  readonly recordedGameOverRef: RefObject<boolean>;
  readonly toastQueueRef: RefObject<IAchievementSpec[]>;
  readonly activeToastRef: RefObject<IAchievementToast | null>;
  readonly photoModeActiveRef: RefObject<boolean>;
  readonly photoKeepInteriorRef: RefObject<boolean>;
  readonly photoKeysRef: RefObject<Set<string>>;
  readonly replayActiveRef: RefObject<boolean>;
  readonly replayEnteredFromPausedRef: RefObject<boolean>;
  readonly freeCamActiveRef: RefObject<boolean>;
  readonly cctvPreviewOpenRef: RefObject<boolean>;
  readonly cctvChannelRef: RefObject<CctvPreviewChannel>;
  readonly cctvCanvasRef: RefObject<HTMLCanvasElement | null>;
  readonly paPanelOpenRef: RefObject<boolean>;
  readonly cabRadioOpenRef: RefObject<boolean>;
  readonly dispatchMapOpenRef: RefObject<boolean>;
  readonly tcmsPanelOpenRef: RefObject<boolean>;
  readonly cabSwitchAppliedRef: RefObject<boolean>;
  readonly dailyShiftActiveRef: RefObject<boolean>;
  readonly activeRosterDayRef: RefObject<RosterDayIndex | null>;
  readonly dynamicTimeRateRef: RefObject<DynamicTimeRate>;
  readonly hudToastTimerRef: RefObject<number | null>;
}
