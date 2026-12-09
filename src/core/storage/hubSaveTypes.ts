import type { ICareerBackupPayload } from '../../domain/careerBackupService';
import type { DriverRankId, IDriverProfileStats, IGameSettings } from '../../domain/types';

export const HUB_SAVE_VERSION = '2.0.0-hub' as const;
export const HUB_PROFILE_STORAGE_KEY = 'wtp_warszawa_hub_profile_v2';

export type HubSaveVersion = typeof HUB_SAVE_VERSION;

export interface IMetroSaveSection {
  readonly xp: number;
  readonly totalDistanceKm: number;
  readonly completedCourses: number;
  readonly licensesCount: number;
  readonly achievementsCount: number;
  readonly dailyStreakDays: number;
  readonly driverProfile: IDriverProfileStats;
}

export interface ITramsSaveSection {
  readonly xp: number;
  readonly totalDistanceKm: number;
  readonly completedCourses: number;
  readonly unlockedTrams: readonly string[];
}

export interface IBusesSaveSection {
  readonly xp: number;
  readonly totalDistanceKm: number;
  readonly completedCourses: number;
  readonly unlockedBuses: readonly string[];
}

export interface IHubSaveProfile {
  readonly saveVersion: HubSaveVersion;
  readonly migratedFromVersion: string | null;
  readonly updatedAtIso: string;
  readonly driverName: string;
  readonly totalXp: number;
  readonly globalRankId: DriverRankId;
  readonly metro: IMetroSaveSection;
  readonly trams: ITramsSaveSection;
  readonly buses: IBusesSaveSection;
}

export interface IHubBackupPayload {
  readonly saveVersion: HubSaveVersion;
  readonly exportedAtIso: string;
  readonly hubProfile: IHubSaveProfile;
  readonly metroBackup: ICareerBackupPayload;
  readonly settings: IGameSettings;
}

export type IHubBackupImportResult =
  | {
      readonly ok: true;
      readonly profile: IHubSaveProfile;
      readonly importedFormat: 'hub-v2' | 'metro-v1';
    }
  | {
      readonly ok: false;
      readonly errorPl: string;
      readonly errorEn: string;
    };

export const EMPTY_TRAMS_SECTION: ITramsSaveSection = {
  xp: 0,
  totalDistanceKm: 0,
  completedCourses: 0,
  unlockedTrams: ['pesa_120na_swing', 'konstal_105na'],
};

export const EMPTY_BUSES_SECTION: IBusesSaveSection = {
  xp: 0,
  totalDistanceKm: 0,
  completedCourses: 0,
  unlockedBuses: ['solaris_urbino_12_electric', 'solaris_urbino_18_diesel'],
};
