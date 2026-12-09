import { AchievementService } from './achievements';
import { CUSTOM_LINES_STORAGE_KEY, sanitizeCustomLineDraft } from '../../engine/stations';
import {
  CUSTOM_LIVERY_STORAGE_KEY,
  FLEET_MAINTENANCE_STORAGE_KEY,
  isLiveryUnlockedByRank,
  sanitizeCustomLiveryStore,
  sanitizeFleetMaintenanceStore,
  TRAIN_LIVERIES,
} from '../../engine/trains';
import { DRIVER_PROFILE_STORAGE_KEY, EMPTY_DRIVER_PROFILE, getRankForXp, sanitizeDriverProfile } from './driverProfile';
import { GHOST_RECORDS_STORAGE_KEY } from '../evaluation/ghostDelta';
import type { IKeyValueStorage } from '../persistence/jsonStorageRepository';
import { SETTINGS_STORAGE_KEY } from '../persistence/settingsPresets';
import { sanitizeGameSettings } from '../persistence/settingsService';
import { CURRENT_SAVE_VERSION } from '../../domain/saveSchemaMigration';
import { importCareerBackupExtras, loadCareerBackupExtras } from './careerBackupExtras';
import {
  ACHIEVEMENTS_STORAGE_KEY,
  DAILY_SHIFT_STORAGE_KEY,
  LEADERBOARD_STORAGE_KEY,
  readJsonKey,
  resolveStorage,
  sanitizeDailyShift,
  sanitizeSelectedLiveries,
  SELECTED_LIVERIES_STORAGE_KEY,
  writeJsonKey,
  type ICareerBackupImportResult,
  type ICareerBackupPayload,
  type ICareerImportSummary,
  type IDailyShiftStreakState,
} from './careerBackupTypes';
import type {
  ICustomLineDraft,
  ILeaderboardEntry,
  ILineGhostRecord,
} from '../../engine/types';

export {
  ACHIEVEMENTS_STORAGE_KEY,
  DAILY_SHIFT_STORAGE_KEY,
  LEADERBOARD_STORAGE_KEY,
  SELECTED_LIVERIES_STORAGE_KEY,
  type ICareerBackupImportResult,
  type ICareerBackupPayload,
  type ICareerImportSummary,
  type IDailyShiftStreakState,
};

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
    saveVersion: CURRENT_SAVE_VERSION, schemaVersion: 1, exportedAtIso: now.toISOString(), driverProfile, rankId: rank.id, unlockedLiveries,
    selectedLiveries, achievements, leaderboard, ghostRecords: ghostRecords && typeof ghostRecords === 'object' ? ghostRecords : {},
    customLines, dailyShift, settings, customLiveries, fleetMaintenance, ...extras,
  };
}

export function exportCareerBackupJson(storage?: IKeyValueStorage | null, now: Date = new Date()): string {
  return JSON.stringify(buildCareerBackupPayload(storage, now), null, 2);
}

function applyImportedBackupData(store: IKeyValueStorage | null, obj: Record<string, unknown>): void {
  const customLines = Array.isArray(obj.customLines)
    ? obj.customLines.map((c) => sanitizeCustomLineDraft(c)).filter((c): c is ICustomLineDraft => c !== null)
    : [];
  writeJsonKey(store, DRIVER_PROFILE_STORAGE_KEY, sanitizeDriverProfile(obj.driverProfile));
  writeJsonKey(store, SELECTED_LIVERIES_STORAGE_KEY, sanitizeSelectedLiveries(obj.selectedLiveries));
  if (Array.isArray(obj.achievements)) writeJsonKey(store, ACHIEVEMENTS_STORAGE_KEY, obj.achievements);
  if (Array.isArray(obj.leaderboard)) writeJsonKey(store, LEADERBOARD_STORAGE_KEY, obj.leaderboard);
  if (obj.ghostRecords && typeof obj.ghostRecords === 'object') writeJsonKey(store, GHOST_RECORDS_STORAGE_KEY, obj.ghostRecords);
  writeJsonKey(store, CUSTOM_LINES_STORAGE_KEY, customLines);
  writeJsonKey(store, DAILY_SHIFT_STORAGE_KEY, sanitizeDailyShift(obj.dailyShift));
  if (obj.settings && typeof obj.settings === 'object') writeJsonKey(store, SETTINGS_STORAGE_KEY, sanitizeGameSettings(obj.settings));
  if (obj.customLiveries && typeof obj.customLiveries === 'object') writeJsonKey(store, CUSTOM_LIVERY_STORAGE_KEY, sanitizeCustomLiveryStore(obj.customLiveries));
  if (obj.fleetMaintenance && typeof obj.fleetMaintenance === 'object') writeJsonKey(store, FLEET_MAINTENANCE_STORAGE_KEY, sanitizeFleetMaintenanceStore(obj.fleetMaintenance));
  importCareerBackupExtras(store, obj);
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
    return { ok: false, errorPl: 'Nieprawidłowy format zapisu kariery.', errorEn: 'Invalid career save format.' };
  }
  const obj = parsed as Record<string, unknown>;
  if (
    !('driverProfile' in obj) &&
    !('achievements' in obj) &&
    !('customLines' in obj) &&
    obj.schemaVersion !== 1 &&
    typeof obj.saveVersion !== 'string'
  ) {
    return {
      ok: false,
      errorPl: 'Plik nie zawiera danych kariery Maszynisty Metra.',
      errorEn: 'File does not contain Metro Driver career data.',
    };
  }
  const store = resolveStorage(storage);
  applyImportedBackupData(store, obj);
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
