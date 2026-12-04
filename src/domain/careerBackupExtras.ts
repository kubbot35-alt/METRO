import { CAB_DECOR_STORAGE_KEY } from './cabDecorStorage';
import { sanitizeCabDecorConfig, type ICabDecorConfig } from './cabDecorTypes';
import type { IKeyValueStorage } from './persistence/jsonStorageRepository';
import { sanitizeWeeklyRosterState, WEEKLY_ROSTER_STORAGE_KEY } from './weeklyRosterSystem';
import type { IWeeklyRosterState } from './weeklyRosterTypes';

export interface ICareerBackupExtras {
  readonly weeklyRoster: IWeeklyRosterState;
  readonly cabDecor: ICabDecorConfig;
}

function readJson<T>(storage: IKeyValueStorage | null, key: string, fallback: T): T {
  if (!storage) return fallback;
  try {
    const raw = storage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(storage: IKeyValueStorage | null, key: string, value: unknown): void {
  if (!storage) return;
  try {
    storage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore quota error
  }
}

export function loadCareerBackupExtras(storage: IKeyValueStorage | null): ICareerBackupExtras {
  return {
    weeklyRoster: sanitizeWeeklyRosterState(readJson(storage, WEEKLY_ROSTER_STORAGE_KEY, null)),
    cabDecor: sanitizeCabDecorConfig(readJson(storage, CAB_DECOR_STORAGE_KEY, null)),
  };
}

export function importCareerBackupExtras(
  storage: IKeyValueStorage | null,
  rawObj: Record<string, unknown>,
): void {
  if (rawObj.weeklyRoster && typeof rawObj.weeklyRoster === 'object') {
    writeJson(storage, WEEKLY_ROSTER_STORAGE_KEY, sanitizeWeeklyRosterState(rawObj.weeklyRoster));
  }
  if (rawObj.cabDecor && typeof rawObj.cabDecor === 'object') {
    writeJson(storage, CAB_DECOR_STORAGE_KEY, sanitizeCabDecorConfig(rawObj.cabDecor));
  }
}
