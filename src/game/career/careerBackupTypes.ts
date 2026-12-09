import {
  isCustomLiveryId,
  TRAIN_LIVERIES,
  type CustomLiveryStore,
  type FleetMaintenanceStore,
  type ICabDecorConfig,
  type SelectedLiveryMap,
} from '../../engine/trains';
import { CURRENT_SAVE_VERSION, type SaveSchemaVersion } from '../../domain/saveSchemaMigration';
import type { IKeyValueStorage } from '../persistence/jsonStorageRepository';
import type { IDailyContractsState } from './dailyContractsTypes';
import type { IWeeklyRosterState } from './weeklyRosterTypes';
import type {
  DriverRankId,
  IAchievementRecord,
  ICustomLineDraft,
  IDriverProfileStats,
  IGameSettings,
  ILeaderboardEntry,
  ILineGhostRecord,
  TrainLiveryId,
} from '../../engine/types';

export const SELECTED_LIVERIES_STORAGE_KEY = 'warsaw_metro_selected_liveries_v1';
export const ACHIEVEMENTS_STORAGE_KEY = 'metro_m1_achievements_v1';
export const LEADERBOARD_STORAGE_KEY = 'metro_m1_leaderboard_v1';
export const DAILY_SHIFT_STORAGE_KEY = 'warsaw_metro_daily_shift_v1';

export interface IDailyShiftStreakState {
  readonly streakDays: number;
  readonly lastCompletedDateIso: string | null;
}

export interface ICareerBackupPayload {
  readonly saveVersion: SaveSchemaVersion;
  readonly schemaVersion: 1;
  readonly exportedAtIso: string;
  readonly driverProfile: IDriverProfileStats;
  readonly rankId: DriverRankId;
  readonly unlockedLiveries: readonly TrainLiveryId[];
  readonly selectedLiveries: SelectedLiveryMap;
  readonly achievements: readonly IAchievementRecord[];
  readonly leaderboard: readonly ILeaderboardEntry[];
  readonly ghostRecords: Readonly<Record<string, ILineGhostRecord>>;
  readonly customLines: readonly ICustomLineDraft[];
  readonly dailyShift: IDailyShiftStreakState;
  readonly settings?: IGameSettings;
  readonly customLiveries?: CustomLiveryStore;
  readonly fleetMaintenance?: FleetMaintenanceStore;
  readonly weeklyRoster?: IWeeklyRosterState;
  readonly cabDecor?: ICabDecorConfig;
  readonly dailyContracts?: IDailyContractsState;
}

export interface ICareerImportSummary {
  readonly xp: number;
  readonly rankId: DriverRankId;
  readonly unlockedLiveriesCount: number;
  readonly achievementsCount: number;
  readonly leaderboardCount: number;
  readonly customLinesCount: number;
  readonly dailyShiftStreakDays: number;
}

export type ICareerBackupImportResult =
  | { readonly ok: true; readonly summary: ICareerImportSummary; readonly payload: ICareerBackupPayload }
  | { readonly ok: false; readonly errorPl: string; readonly errorEn: string };

export function resolveStorage(explicit?: IKeyValueStorage | null): IKeyValueStorage | null {
  if (explicit !== undefined) return explicit;
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function readJsonKey<T>(storage: IKeyValueStorage | null, key: string, fallback: T): T {
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function writeJsonKey(storage: IKeyValueStorage | null, key: string, value: unknown): void {
  if (!storage) return;
  try {
    const payload =
      value && typeof value === 'object' && !Array.isArray(value)
        ? { saveVersion: CURRENT_SAVE_VERSION, ...(value as Record<string, unknown>) }
        : value;
    storage.setItem(key, JSON.stringify(payload));
  } catch {
    // ignore quota error
  }
}

export function sanitizeDailyShift(raw: unknown): IDailyShiftStreakState {
  if (!raw || typeof raw !== 'object') return { streakDays: 0, lastCompletedDateIso: null };
  const obj = raw as Record<string, unknown>;
  const streak = typeof obj.streakDays === 'number' && Number.isFinite(obj.streakDays) && obj.streakDays >= 0 ? Math.round(obj.streakDays) : 0;
  return { streakDays: streak, lastCompletedDateIso: typeof obj.lastCompletedDateIso === 'string' ? obj.lastCompletedDateIso : null };
}

export function sanitizeSelectedLiveries(raw: unknown): SelectedLiveryMap {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const valid = new Set<string>(TRAIN_LIVERIES.map((l) => l.id));
  const pick = (val: unknown): TrainLiveryId =>
    typeof val === 'string' && (valid.has(val) || isCustomLiveryId(val)) ? (val as TrainLiveryId) : 'default';
  return { seria81: pick(obj.seria81), alstom: pick(obj.alstom), inspiro: pick(obj.inspiro), varsovia: pick(obj.varsovia) };
}
