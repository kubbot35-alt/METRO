import { AchievementService } from './achievements';
import { CUSTOM_LINES_STORAGE_KEY, sanitizeCustomLineDraft } from './customLineCompiler';
import { sanitizeCustomLiveryStore } from './customLiveryStorage';
import { CUSTOM_LIVERY_STORAGE_KEY, isCustomLiveryId, type CustomLiveryStore } from './customLiveryTypes';
import { DRIVER_PROFILE_STORAGE_KEY, EMPTY_DRIVER_PROFILE, getRankForXp, sanitizeDriverProfile } from './driverProfile';
import { sanitizeFleetMaintenanceStore } from './fleetMaintenanceSystem';
import { FLEET_MAINTENANCE_STORAGE_KEY, type FleetMaintenanceStore } from './fleetMaintenanceTypes';
import { GHOST_RECORDS_STORAGE_KEY } from './ghostDelta';
import type { IKeyValueStorage } from './persistence/jsonStorageRepository';
import { SETTINGS_STORAGE_KEY } from './settingsPresets';
import { sanitizeGameSettings } from './settingsService';
import { importCareerBackupExtras, loadCareerBackupExtras } from './careerBackupExtras';
import type { ICabDecorConfig } from './cabDecorTypes';
import type { IWeeklyRosterState } from './weeklyRosterTypes';
import { isLiveryUnlockedByRank, TRAIN_LIVERIES, type SelectedLiveryMap } from './trainLiveryCatalog';
import type {
  DriverRankId,
  IAchievementRecord,
  ICustomLineDraft,
  IDriverProfileStats,
  IGameSettings,
  ILeaderboardEntry,
  ILineGhostRecord,
  TrainLiveryId,
} from './types';

export const SELECTED_LIVERIES_STORAGE_KEY = 'warsaw_metro_selected_liveries_v1';
export const ACHIEVEMENTS_STORAGE_KEY = 'metro_m1_achievements_v1';
export const LEADERBOARD_STORAGE_KEY = 'metro_m1_leaderboard_v1';
export const DAILY_SHIFT_STORAGE_KEY = 'warsaw_metro_daily_shift_v1';

export interface IDailyShiftStreakState {
  readonly streakDays: number;
  readonly lastCompletedDateIso: string | null;
}

export interface ICareerBackupPayload {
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
  readonly weeklyRoster?: IWeeklyRosterState; readonly cabDecor?: ICabDecorConfig;
  readonly dailyContracts?: import('./dailyContractsSystem').IDailyContractsState;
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

function resolveStorage(explicit?: IKeyValueStorage | null): IKeyValueStorage | null {
  if (explicit !== undefined) return explicit;
  try { return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null; } catch { return null; }
}

function readJsonKey<T>(storage: IKeyValueStorage | null, key: string, fallback: T): T {
  if (!storage) return fallback;
  try { const raw = storage.getItem(key); return raw ? (JSON.parse(raw) as T) : fallback; } catch { return fallback; }
}

function writeJsonKey(storage: IKeyValueStorage | null, key: string, value: unknown): void {
  if (!storage) return;
  try { storage.setItem(key, JSON.stringify(value)); } catch { /* ignore quota error */ }
}

function sanitizeDailyShift(raw: unknown): IDailyShiftStreakState {
  if (!raw || typeof raw !== 'object') return { streakDays: 0, lastCompletedDateIso: null };
  const obj = raw as Record<string, unknown>;
  const streak = typeof obj.streakDays === 'number' && Number.isFinite(obj.streakDays) && obj.streakDays >= 0 ? Math.round(obj.streakDays) : 0;
  return { streakDays: streak, lastCompletedDateIso: typeof obj.lastCompletedDateIso === 'string' ? obj.lastCompletedDateIso : null };
}

function sanitizeSelectedLiveries(raw: unknown): SelectedLiveryMap {
  const obj = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const valid = new Set<string>(TRAIN_LIVERIES.map((l) => l.id));
  const pick = (val: unknown): TrainLiveryId =>
    typeof val === 'string' && (valid.has(val) || isCustomLiveryId(val)) ? (val as TrainLiveryId) : 'default';
  return { seria81: pick(obj.seria81), alstom: pick(obj.alstom), inspiro: pick(obj.inspiro), varsovia: pick(obj.varsovia) };
}

export function buildCareerBackupPayload(
  storage?: IKeyValueStorage | null,
  now: Date = new Date(),
): ICareerBackupPayload {
  const store = resolveStorage(storage);
  const driverProfile = sanitizeDriverProfile(readJsonKey(store, DRIVER_PROFILE_STORAGE_KEY, EMPTY_DRIVER_PROFILE));
  const rank = getRankForXp(driverProfile.xp);
  const unlockedLiveries = TRAIN_LIVERIES
    .filter((l) => isLiveryUnlockedByRank(l.id, rank.id, driverProfile.licensedTrains ?? []))
    .map((l) => l.id);
  const selectedLiveries = sanitizeSelectedLiveries(readJsonKey(store, SELECTED_LIVERIES_STORAGE_KEY, null));
  const achievements = new AchievementService(store).getUnlockedRecords();
  const leaderboardRaw = readJsonKey<unknown[]>(store, LEADERBOARD_STORAGE_KEY, []);
  const leaderboard = Array.isArray(leaderboardRaw) ? (leaderboardRaw as ILeaderboardEntry[]).slice(0, 5) : [];
  const ghostRecords = readJsonKey<Record<string, ILineGhostRecord>>(store, GHOST_RECORDS_STORAGE_KEY, {});
  const customRaw = readJsonKey<unknown[]>(store, CUSTOM_LINES_STORAGE_KEY, []);
  const customLines = Array.isArray(customRaw)
    ? customRaw.map((c) => sanitizeCustomLineDraft(c)).filter((c): c is ICustomLineDraft => c !== null)
    : [];
  const dailyShift = sanitizeDailyShift(readJsonKey(store, DAILY_SHIFT_STORAGE_KEY, null));
  const settings = sanitizeGameSettings(readJsonKey(store, SETTINGS_STORAGE_KEY, null));
  const customLiveries = sanitizeCustomLiveryStore(readJsonKey(store, CUSTOM_LIVERY_STORAGE_KEY, null));
  const fleetMaintenance = sanitizeFleetMaintenanceStore(readJsonKey(store, FLEET_MAINTENANCE_STORAGE_KEY, null));
  const extras = loadCareerBackupExtras(store);
  return {
    schemaVersion: 1, exportedAtIso: now.toISOString(), driverProfile, rankId: rank.id, unlockedLiveries,
    selectedLiveries, achievements, leaderboard, ghostRecords: ghostRecords && typeof ghostRecords === 'object' ? ghostRecords : {},
    customLines, dailyShift, settings, customLiveries, fleetMaintenance, ...extras,
  };
}

export function exportCareerBackupJson(storage?: IKeyValueStorage | null, now: Date = new Date()): string {
  return JSON.stringify(buildCareerBackupPayload(storage, now), null, 2);
}

export function importCareerBackupJson(
  jsonText: string,
  storage?: IKeyValueStorage | null,
): ICareerBackupImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(jsonText.trim());
  } catch {
    return {
      ok: false,
      errorPl: 'Niepoprawny plik JSON — sprawdź składnię pliku zapisu.',
      errorEn: 'Invalid JSON file — please check the save file syntax.',
    };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      ok: false,
      errorPl: 'Nieprawidłowy format zapisu kariery.',
      errorEn: 'Invalid career save format.',
    };
  }
  const obj = parsed as Record<string, unknown>;
  if (!('driverProfile' in obj) && !('achievements' in obj) && !('customLines' in obj) && obj.schemaVersion !== 1) {
    return {
      ok: false,
      errorPl: 'Plik nie zawiera danych kariery Maszynisty Metra.',
      errorEn: 'File does not contain Metro Driver career data.',
    };
  }
  const store = resolveStorage(storage);
  const profile = sanitizeDriverProfile(obj.driverProfile);
  const selectedLiveries = sanitizeSelectedLiveries(obj.selectedLiveries);
  const customLines = Array.isArray(obj.customLines)
    ? obj.customLines.map((c) => sanitizeCustomLineDraft(c)).filter((c): c is ICustomLineDraft => c !== null)
    : [];
  const dailyShift = sanitizeDailyShift(obj.dailyShift);
  writeJsonKey(store, DRIVER_PROFILE_STORAGE_KEY, profile);
  writeJsonKey(store, SELECTED_LIVERIES_STORAGE_KEY, selectedLiveries);
  if (Array.isArray(obj.achievements)) writeJsonKey(store, ACHIEVEMENTS_STORAGE_KEY, obj.achievements);
  if (Array.isArray(obj.leaderboard)) writeJsonKey(store, LEADERBOARD_STORAGE_KEY, obj.leaderboard);
  if (obj.ghostRecords && typeof obj.ghostRecords === 'object') writeJsonKey(store, GHOST_RECORDS_STORAGE_KEY, obj.ghostRecords);
  writeJsonKey(store, CUSTOM_LINES_STORAGE_KEY, customLines);
  writeJsonKey(store, DAILY_SHIFT_STORAGE_KEY, dailyShift);
  if (obj.settings && typeof obj.settings === 'object') {
    writeJsonKey(store, SETTINGS_STORAGE_KEY, sanitizeGameSettings(obj.settings));
  }
  if (obj.customLiveries && typeof obj.customLiveries === 'object') {
    writeJsonKey(store, CUSTOM_LIVERY_STORAGE_KEY, sanitizeCustomLiveryStore(obj.customLiveries));
  }
  if (obj.fleetMaintenance && typeof obj.fleetMaintenance === 'object') {
    writeJsonKey(store, FLEET_MAINTENANCE_STORAGE_KEY, sanitizeFleetMaintenanceStore(obj.fleetMaintenance));
  }
  importCareerBackupExtras(store, obj);
  const restored = buildCareerBackupPayload(store);
  return {
    ok: true,
    payload: restored,
    summary: {
      xp: restored.driverProfile.xp,
      rankId: restored.rankId,
      unlockedLiveriesCount: restored.unlockedLiveries.length,
      achievementsCount: restored.achievements.length,
      leaderboardCount: restored.leaderboard.length,
      customLinesCount: restored.customLines.length,
      dailyShiftStreakDays: restored.dailyShift.streakDays,
    },
  };
}
