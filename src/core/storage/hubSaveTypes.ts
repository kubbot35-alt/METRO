import type { ICareerBackupPayload } from '../../domain/careerBackupService';
import type { DriverRankId, IDriverProfileStats, IGameSettings } from '../../domain/types';
import type { IDailyMultimodalState, MultimodalBadgeId } from '../career/multimodalCareer';
import type {
  ISurfaceVehicleLiveryConfig,
  SurfaceVehicleId,
} from '../livery/surfaceFleetLivery';

export const HUB_SAVE_VERSION = '2.0.0-hub' as const;
export const HUB_PROFILE_STORAGE_KEY = 'wtp_warszawa_hub_profile_v2';

export type HubSaveVersion = typeof HUB_SAVE_VERSION;

export type SurfaceLicenseId =
  | 'mza_curb_kneel'
  | 'mza_articulated_reverse'
  | 'mza_wet_abs_brake'
  | 'mza_night_n37_exam'
  | 'tw_konstal_no_track_brake'
  | 'tw_dead_zone_manual_switch'
  | 'tw_hyundai_bidirectional';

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
  readonly bestEndlessHalfTrips?: number;
  readonly bestEndlessMultiplier?: number;
}

export interface IBusesSaveSection {
  readonly xp: number;
  readonly totalDistanceKm: number;
  readonly completedCourses: number;
  readonly unlockedBuses: readonly string[];
  readonly bestEndlessHalfTrips?: number;
  readonly bestEndlessMultiplier?: number;
}

export interface IHubCourseCompletionMeta {
  readonly vehicleId?: string;
  readonly coldDarkDepotId?: 'stp_metro' | 'r3_mokotow' | 'r1_woronicza';
  readonly flawless95?: boolean;
  readonly endlessHalfTrips?: number;
  readonly endlessMultiplier?: number;
}

export interface IHubSaveProfile {
  readonly saveVersion: HubSaveVersion;
  readonly migratedFromVersion: string | null;
  readonly updatedAtIso: string;
  readonly driverName: string;
  readonly totalXp: number;
  readonly globalRankId: DriverRankId;
  readonly isMasterDispatcherUnlocked: boolean;
  readonly multimodalBadges: readonly MultimodalBadgeId[];
  readonly dailyContractsState: IDailyMultimodalState;
  readonly surfaceLiveries: Readonly<Record<SurfaceVehicleId, ISurfaceVehicleLiveryConfig>>;
  readonly drivenVehicles: readonly string[];
  readonly coldDarkDepotsCompleted: readonly string[];
  readonly flawlessRunsCount: number;
  readonly surfaceLicenses: readonly SurfaceLicenseId[];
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
  unlockedTrams: ['pesa_120na_swing', 'konstal_105na', 'hyundai_140n_warsolino'],
  bestEndlessHalfTrips: 0,
  bestEndlessMultiplier: 1.0,
};

export const EMPTY_BUSES_SECTION: IBusesSaveSection = {
  xp: 0,
  totalDistanceKm: 0,
  completedCourses: 0,
  unlockedBuses: ['solaris_urbino_12_electric', 'solaris_urbino_18_diesel', 'ikarus_280'],
  bestEndlessHalfTrips: 0,
  bestEndlessMultiplier: 1.0,
};
