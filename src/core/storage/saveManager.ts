import {
  buildCareerBackupPayload,
  importCareerBackupJson,
  type ICareerBackupPayload,
} from '../../domain/careerBackupService';
import { getRankForXp } from '../../domain/driverProfile';
import type { IKeyValueStorage } from '../../game/persistence/jsonStorageRepository';
import { SettingsStorageService } from '../../domain/settingsService';
import {
  EMPTY_BUSES_SECTION,
  EMPTY_TRAMS_SECTION,
  HUB_PROFILE_STORAGE_KEY,
  HUB_SAVE_VERSION,
  type IBusesSaveSection,
  type IHubBackupImportResult,
  type IHubBackupPayload,
  type IHubSaveProfile,
  type IMetroSaveSection,
  type ITramsSaveSection,
} from './hubSaveTypes';

export interface ISaveManager {
  loadHubProfile(): IHubSaveProfile;
  syncFromActiveStorage(): IHubSaveProfile;
  setDriverName(name: string): IHubSaveProfile;
  recordModuleXp(moduleId: 'trams' | 'buses', xpDelta: number, distanceKmDelta?: number): IHubSaveProfile;
  exportHubProfileJson(now?: Date): string;
  importHubProfileJson(rawJson: string): IHubBackupImportResult;
}

function resolveBrowserStorage(explicit?: IKeyValueStorage | null): IKeyValueStorage | null {
  if (explicit !== undefined) return explicit;
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

function safeNonNeg(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0;
}

function sanitizeStringArray(raw: unknown): readonly string[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
}

function sanitizeTramsSection(raw: unknown): ITramsSaveSection {
  if (!raw || typeof raw !== 'object') return { ...EMPTY_TRAMS_SECTION };
  const obj = raw as Record<string, unknown>;
  const trams = sanitizeStringArray(obj.unlockedTrams);
  return {
    xp: Math.round(safeNonNeg(obj.xp)),
    totalDistanceKm: Number(safeNonNeg(obj.totalDistanceKm).toFixed(2)),
    completedCourses: Math.round(safeNonNeg(obj.completedCourses)),
    unlockedTrams: trams.length >= 2 ? trams : EMPTY_TRAMS_SECTION.unlockedTrams,
  };
}

function sanitizeBusesSection(raw: unknown): IBusesSaveSection {
  if (!raw || typeof raw !== 'object') return { ...EMPTY_BUSES_SECTION };
  const obj = raw as Record<string, unknown>;
  const buses = sanitizeStringArray(obj.unlockedBuses);
  return {
    xp: Math.round(safeNonNeg(obj.xp)),
    totalDistanceKm: Number(safeNonNeg(obj.totalDistanceKm).toFixed(2)),
    completedCourses: Math.round(safeNonNeg(obj.completedCourses)),
    unlockedBuses: buses.length >= 2 ? buses : EMPTY_BUSES_SECTION.unlockedBuses,
  };
}

function buildMetroSectionFromBackup(backup: ICareerBackupPayload): IMetroSaveSection {
  const dp = backup.driverProfile;
  return {
    xp: dp.xp,
    totalDistanceKm: dp.totalDistanceKm,
    completedCourses: dp.completedCourses,
    licensesCount: dp.licensedTrains?.length ?? 0,
    achievementsCount: backup.achievements.length,
    dailyStreakDays: backup.dailyShift.streakDays,
    driverProfile: dp,
  };
}

function readRawStoredHub(storage: IKeyValueStorage | null): Record<string, unknown> | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(HUB_PROFILE_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function writeStoredHub(storage: IKeyValueStorage | null, profile: IHubSaveProfile): void {
  if (!storage) return;
  try {
    storage.setItem(HUB_PROFILE_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}

function composeHubProfile(
  metro: IMetroSaveSection,
  trams: ITramsSaveSection,
  buses: IBusesSaveSection,
  driverName: string,
  migratedFromVersion: string | null,
  now: Date,
): IHubSaveProfile {
  const totalXp = metro.xp + trams.xp + buses.xp;
  const rank = getRankForXp(totalXp);
  return {
    saveVersion: HUB_SAVE_VERSION,
    migratedFromVersion,
    updatedAtIso: now.toISOString(),
    driverName: driverName.trim().slice(0, 32) || 'Kierowca WTP',
    totalXp,
    globalRankId: rank.id,
    metro,
    trams,
    buses,
  };
}

export class HubSaveManager implements ISaveManager {
  private readonly storage: IKeyValueStorage | null;

  public constructor(storage?: IKeyValueStorage | null) {
    this.storage = resolveBrowserStorage(storage);
  }

  public loadHubProfile(): IHubSaveProfile {
    return this.syncFromActiveStorage();
  }

  public syncFromActiveStorage(now: Date = new Date()): IHubSaveProfile {
    const existing = readRawStoredHub(this.storage);
    const metroBackup = buildCareerBackupPayload(this.storage, now);
    const metroSection = buildMetroSectionFromBackup(metroBackup);
    const tramsSection = sanitizeTramsSection(existing?.trams);
    const busesSection = sanitizeBusesSection(existing?.buses);
    const prevName = typeof existing?.driverName === 'string' ? existing.driverName : 'Kierowca WTP';
    const hasLegacyMetro = metroSection.xp > 0 || metroSection.completedCourses > 0 || metroSection.achievementsCount > 0;
    const migratedFrom = existing
      ? (typeof existing.migratedFromVersion === 'string' ? existing.migratedFromVersion : null)
      : (hasLegacyMetro ? metroBackup.saveVersion : null);
    const profile = composeHubProfile(metroSection, tramsSection, busesSection, prevName, migratedFrom, now);
    writeStoredHub(this.storage, profile);
    return profile;
  }

  public setDriverName(name: string): IHubSaveProfile {
    const current = this.syncFromActiveStorage();
    const updated = composeHubProfile(
      current.metro,
      current.trams,
      current.buses,
      name,
      current.migratedFromVersion,
      new Date(),
    );
    writeStoredHub(this.storage, updated);
    return updated;
  }

  public recordModuleXp(moduleId: 'trams' | 'buses', xpDelta: number, distanceKmDelta = 0): IHubSaveProfile {
    const current = this.syncFromActiveStorage();
    const safeXp = Math.max(0, Math.round(xpDelta));
    const safeKm = Math.max(0, distanceKmDelta);
    const nextTrams = moduleId === 'trams'
      ? { ...current.trams, xp: current.trams.xp + safeXp, totalDistanceKm: Number((current.trams.totalDistanceKm + safeKm).toFixed(2)), completedCourses: current.trams.completedCourses + 1 }
      : current.trams;
    const nextBuses = moduleId === 'buses'
      ? { ...current.buses, xp: current.buses.xp + safeXp, totalDistanceKm: Number((current.buses.totalDistanceKm + safeKm).toFixed(2)), completedCourses: current.buses.completedCourses + 1 }
      : current.buses;
    const updated = composeHubProfile(current.metro, nextTrams, nextBuses, current.driverName, current.migratedFromVersion, new Date());
    writeStoredHub(this.storage, updated);
    return updated;
  }

  public exportHubProfileJson(now: Date = new Date()): string {
    const hubProfile = this.syncFromActiveStorage(now);
    const metroBackup = buildCareerBackupPayload(this.storage, now);
    const settings = new SettingsStorageService(this.storage).load();
    const payload: IHubBackupPayload = {
      saveVersion: HUB_SAVE_VERSION,
      exportedAtIso: now.toISOString(),
      hubProfile,
      metroBackup,
      settings,
    };
    return JSON.stringify(payload, null, 2);
  }

  public importHubProfileJson(rawJson: string): IHubBackupImportResult {
    const parsed = this.parseJsonObject(rawJson);
    if (!parsed) {
      return {
        ok: false,
        errorPl: 'Niepoprawny plik JSON zapisu WTP.',
        errorEn: 'Invalid WTP save JSON file.',
      };
    }
    if (parsed.saveVersion === HUB_SAVE_VERSION && parsed.hubProfile && typeof parsed.hubProfile === 'object') {
      return this.importHubV2Payload(parsed);
    }
    const legacy = importCareerBackupJson(rawJson, this.storage);
    if (!legacy.ok) {
      return { ok: false, errorPl: legacy.errorPl, errorEn: legacy.errorEn };
    }
    const profile = this.syncFromActiveStorage();
    return { ok: true, profile, importedFormat: 'metro-v1' };
  }

  private parseJsonObject(rawJson: string): Record<string, unknown> | null {
    try {
      const parsed: unknown = JSON.parse(rawJson.trim());
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
        ? (parsed as Record<string, unknown>)
        : null;
    } catch {
      return null;
    }
  }

  private importHubV2Payload(parsed: Record<string, unknown>): IHubBackupImportResult {
    if (parsed.metroBackup && typeof parsed.metroBackup === 'object') {
      const metroRes = importCareerBackupJson(JSON.stringify(parsed.metroBackup), this.storage);
      if (!metroRes.ok) {
        return { ok: false, errorPl: metroRes.errorPl, errorEn: metroRes.errorEn };
      }
    }
    if (parsed.settings && typeof parsed.settings === 'object') {
      const settingsSvc = new SettingsStorageService(this.storage);
      settingsSvc.save({ ...settingsSvc.load(), ...(parsed.settings as Record<string, unknown>) });
    }
    const hp = parsed.hubProfile as Record<string, unknown>;
    const metroBackup = buildCareerBackupPayload(this.storage);
    const profile = composeHubProfile(
      buildMetroSectionFromBackup(metroBackup),
      sanitizeTramsSection(hp.trams),
      sanitizeBusesSection(hp.buses),
      typeof hp.driverName === 'string' ? hp.driverName : 'Kierowca WTP',
      typeof hp.migratedFromVersion === 'string' ? hp.migratedFromVersion : null,
      new Date(),
    );
    writeStoredHub(this.storage, profile);
    return { ok: true, profile, importedFormat: 'hub-v2' };
  }
}

export const defaultHubSaveManager: ISaveManager = new HubSaveManager();
