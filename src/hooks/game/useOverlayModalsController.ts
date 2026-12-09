import { useEffect, useMemo, useState } from 'react';
import type { ICareerBackupImportResult, IDailyShiftStreakState } from '../../domain/careerBackupService';
import type { ISavedTachographRecord } from '../../domain/lastTachographStorage';
import type { SelectedLiveryMap } from '../../domain/trainLiveryCatalog';
import type {
  IAchievementRecord,
  ICustomLineDraft,
  IDriverProfileStats,
  IGameSettings,
  ILeaderboardEntry,
  IMetroLineSpec,
  LanguageId,
  RouteDirection,
} from '../../domain/types';
import { safeExitPointerLock } from '../../input/pointerLockGuard';
import { createOverlayModalActions } from './overlayModalActions';
import type { IGameRuntimeRefs } from './types';

export interface IOverlayModalsDeps {
  readonly refs: IGameRuntimeRefs;
  readonly helpOpen: boolean;
  readonly settings: IGameSettings;
  readonly setSettings: (s: IGameSettings) => void;
  readonly customLines: readonly ICustomLineDraft[];
  readonly setCustomLines: (lines: readonly ICustomLineDraft[]) => void;
  readonly driverProfile: IDriverProfileStats;
  readonly setDriverProfile: (p: IDriverProfileStats) => void;
  readonly setLastCourseXpReward: (r: null) => void;
  readonly unlockedAchievements: readonly IAchievementRecord[];
  readonly setUnlockedAchievements: (records: readonly IAchievementRecord[]) => void;
  readonly setLeaderboard?: (entries: readonly ILeaderboardEntry[]) => void;
  readonly setSelectedLiveries?: (map: SelectedLiveryMap) => void;
  readonly setDailyShiftState?: (streak: IDailyShiftStreakState) => void;
  readonly setLastTachographRecord?: (rec: ISavedTachographRecord | null) => void;
  readonly applyRouteVariant: (line: IMetroLineSpec, dir: RouteDirection, idx: number) => void;
  readonly onReloadFleetAndLiveries?: () => void;
  readonly onReloadRosterAndDecor?: () => void;
}

export interface IOverlayModalsState {
  readonly settingsOpen: boolean;
  readonly soundpackStudioOpen: boolean;
  readonly achievementsOpen: boolean;
  readonly profileOpen: boolean;
  readonly lineBuilderDraft: ICustomLineDraft | null;
  readonly lineBuilderEditing: boolean;
  setSettingsOpen: (open: boolean) => void;
  openSoundpackStudio: () => void;
  closeSoundpackStudio: () => void;
  refreshSoundpackAudio: () => Promise<void>;
  previewSoundpackSlot: (slotKey: string) => Promise<boolean>;
  openAchievements: () => void;
  closeAchievements: () => void;
  openProfile: () => void;
  closeProfile: () => void;
  resetDriverProfile: () => void;
  exportCareerSave: () => string;
  importCareerSave: (rawJson: string) => ICareerBackupImportResult;
  openLineBuilder: (editDraft?: ICustomLineDraft) => void;
  closeLineBuilder: () => void;
  saveCustomLine: (draft: ICustomLineDraft) => void;
  deleteCustomLine: (id: string) => void;
  openSettings: () => void;
  closeSettings: () => void;
  updateSettings: (partial: Partial<IGameSettings>) => void;
  setLanguage: (language: LanguageId) => void;
  resetSettings: () => void;
}

export function useOverlayModalsController(deps: IOverlayModalsDeps): IOverlayModalsState {
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [soundpackStudioOpen, setSoundpackStudioOpen] = useState<boolean>(false);
  const [achievementsOpen, setAchievementsOpen] = useState<boolean>(false);
  const [profileOpen, setProfileOpen] = useState<boolean>(false);
  const [lineBuilderDraft, setLineBuilderDraft] = useState<ICustomLineDraft | null>(null);
  const [lineBuilderEditing, setLineBuilderEditing] = useState<boolean>(false);
  useEffect(() => {
    const open = deps.helpOpen || achievementsOpen || settingsOpen || soundpackStudioOpen || profileOpen || lineBuilderDraft !== null;
    document.body.dataset.modalOpen = open ? '1' : '0';
    if (open) safeExitPointerLock();
  }, [deps.helpOpen, achievementsOpen, settingsOpen, soundpackStudioOpen, profileOpen, lineBuilderDraft]);
  const actions = useMemo(() => createOverlayModalActions({
    ...deps, setSettingsOpen, setAchievementsOpen, setProfileOpen, setLineBuilderDraft, setLineBuilderEditing,
  }), [deps]);
  const soundpackActions = useMemo(() => ({
    openSoundpackStudio: (): void => setSoundpackStudioOpen(true),
    closeSoundpackStudio: (): void => setSoundpackStudioOpen(false),
    refreshSoundpackAudio: async (): Promise<void> => {
      await deps.refs.audio.current?.refreshSoundpack?.();
    },
    previewSoundpackSlot: async (slotKey: string): Promise<boolean> => {
      deps.refs.audio.current?.unlock();
      return (await deps.refs.audio.current?.previewSoundpackSlot?.(slotKey)) ?? false;
    },
  }), [deps.refs]);
  return {
    settingsOpen, soundpackStudioOpen, achievementsOpen, profileOpen, lineBuilderDraft, lineBuilderEditing,
    setSettingsOpen, ...soundpackActions, ...actions,
  };
}
