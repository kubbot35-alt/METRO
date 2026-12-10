import {
  buildCareerBackupPayload,
  importCareerBackupJson,
  type ICareerBackupPayload,
} from '../../domain/careerBackupService';
import { getRankForXp } from '../../domain/driverProfile';
import type { IKeyValueStorage } from '../../game/persistence/jsonStorageRepository';
import { SettingsStorageService } from '../../domain/settingsService';
import {
  resolveWarsawDateKey,
  type IDailyMultimodalState,
  type MultimodalBadgeId,
} from '../career/multimodalCareer';
import type { TransportModuleId } from '../contracts/transportModule';
import {
  DEFAULT_SURFACE_LIVERIES,
  resolveLiveryPresetColors,
  sanitizeSurfaceFleetNumber,
  sanitizeSurfaceLiveriesMap,
  type ISurfaceVehicleLiveryConfig,
  type SurfaceLiveryPresetId,
  type SurfaceVehicleId,
} from '../livery/surfaceFleetLivery';
import {
  EMPTY_BUSES_SECTION,
  EMPTY_TRAMS_SECTION,
  HUB_PROFILE_STORAGE_KEY,
  HUB_SAVE_VERSION,
  type IBusesSaveSection,
  type IHubBackupImportResult,
  type IHubBackupPayload,
  type IHubCourseCompletionMeta,
  type IHubSaveProfile,
  type IMetroSaveSection,
  type ITramsSaveSection,
  type SurfaceLicenseId,
} from './hubSaveTypes';

export interface ISaveManager {
  loadHubProfile(): IHubSaveProfile;
  syncFromActiveStorage(now?: Date): IHubSaveProfile;
  setDriverName(name: string): IHubSaveProfile;
  recordModuleXp(
    moduleId: 'trams' | 'buses',
    xpDelta: number,
    distanceKmDelta?: number,
    meta?: IHubCourseCompletionMeta,
  ): IHubSaveProfile;
  recordSurfaceLicense(
    moduleId: 'trams' | 'buses',
    licenseId: SurfaceLicenseId,
    xpBonus?: number,
  ): IHubSaveProfile;
  updateSurfaceVehicleLivery(
    vehicleId: SurfaceVehicleId,
    patch: {
      readonly fleetNumber?: string;
      readonly presetId?: SurfaceLiveryPresetId;
      readonly primaryHex?: string;
      readonly secondaryHex?: string;
    },
  ): IHubSaveProfile;
  completeDailyContractModule(moduleId: TransportModuleId, now?: Date): IHubSaveProfile;
  mergeCloudProfileSnapshot(cloud: {
    readonly driverName: string;
    readonly tramsXp: number;
    readonly busesXp: number;
    readonly surfaceLicenses: readonly string[];
    readonly multimodalBadges: readonly string[];
    readonly dailyContractDate: string;
    readonly dailyCompletedModules: readonly TransportModuleId[];
    readonly dailyBonusClaimed: boolean;
    readonly multimodalStreakDays: number;
  }): IHubSaveProfile;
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
  return Array.from(
    new Set(raw.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)),
  );
}

const VALID_SURFACE_LICENSES = new Set<string>([
  'mza_curb_kneel',
  'mza_articulated_reverse',
  'mza_wet_abs_brake',
  'mza_night_n37_exam',
  'tw_konstal_no_track_brake',
  'tw_dead_zone_manual_switch',
  'tw_hyundai_bidirectional',
]);

function sanitizeSurfaceLicenses(raw: unknown): readonly SurfaceLicenseId[] {
  return sanitizeStringArray(raw).filter((x): x is SurfaceLicenseId => VALID_SURFACE_LICENSES.has(x));
}

function sanitizeTramsSection(raw: unknown): ITramsSaveSection {
  if (!raw || typeof raw !== 'object') return { ...EMPTY_TRAMS_SECTION };
  const obj = raw as Record<string, unknown>;
  const trams = Array.from(new Set([...EMPTY_TRAMS_SECTION.unlockedTrams, ...sanitizeStringArray(obj.unlockedTrams)]));
  return {
    xp: Math.round(safeNonNeg(obj.xp)),
    totalDistanceKm: Number(safeNonNeg(obj.totalDistanceKm).toFixed(2)),
    completedCourses: Math.round(safeNonNeg(obj.completedCourses)),
    unlockedTrams: trams,
    bestEndlessHalfTrips: Math.round(safeNonNeg(obj.bestEndlessHalfTrips)),
    bestEndlessMultiplier: Math.max(1.0, Number(safeNonNeg(obj.bestEndlessMultiplier || 1.0).toFixed(2))),
  };
}

function sanitizeBusesSection(raw: unknown): IBusesSaveSection {
  if (!raw || typeof raw !== 'object') return { ...EMPTY_BUSES_SECTION };
  const obj = raw as Record<string, unknown>;
  const buses = Array.from(new Set([...EMPTY_BUSES_SECTION.unlockedBuses, ...sanitizeStringArray(obj.unlockedBuses)]));
  return {
    xp: Math.round(safeNonNeg(obj.xp)),
    totalDistanceKm: Number(safeNonNeg(obj.totalDistanceKm).toFixed(2)),
    completedCourses: Math.round(safeNonNeg(obj.completedCourses)),
    unlockedBuses: buses,
    bestEndlessHalfTrips: Math.round(safeNonNeg(obj.bestEndlessHalfTrips)),
    bestEndlessMultiplier: Math.max(1.0, Number(safeNonNeg(obj.bestEndlessMultiplier || 1.0).toFixed(2))),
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

function sanitizeDailyContractsState(raw: unknown, now: Date): IDailyMultimodalState {
  const dateKey = resolveWarsawDateKey(now);
  if (!raw || typeof raw !== 'object') {
    return { dateKeyWarsaw: dateKey, completedModules: [], bonusClaimed: false, multimodalStreakDays: 0 };
  }
  const obj = raw as Record<string, unknown>;
  const prevDate = typeof obj.dateKeyWarsaw === 'string' ? obj.dateKeyWarsaw : dateKey;
  const streak = Math.round(safeNonNeg(obj.multimodalStreakDays));
  if (prevDate !== dateKey) {
    return { dateKeyWarsaw: dateKey, completedModules: [], bonusClaimed: false, multimodalStreakDays: streak };
  }
  const mods = sanitizeStringArray(obj.completedModules).filter(
    (m): m is TransportModuleId => m === 'metro' || m === 'trams' || m === 'buses',
  );
  return {
    dateKeyWarsaw: dateKey,
    completedModules: mods,
    bonusClaimed: Boolean(obj.bonusClaimed),
    multimodalStreakDays: streak,
  };
}

function evaluateUnlockedBadges(
  metro: IMetroSaveSection,
  trams: ITramsSaveSection,
  buses: IBusesSaveSection,
  drivenVehicles: readonly string[],
  coldDarkDepots: readonly string[],
  flawlessRunsCount: number,
  storedBadges: readonly string[],
): readonly MultimodalBadgeId[] {
  const set = new Set<MultimodalBadgeId>();
  for (const b of storedBadges) {
    if (
      b === 'master_rails_and_asphalt' ||
      b === 'prl_classic_and_modern' ||
      b === 'flawless_service' ||
      b === 'king_of_depots'
    ) {
      set.add(b);
    }
  }
  if (metro.completedCourses > 0 && trams.completedCourses > 0 && buses.completedCourses > 0) {
    set.add('master_rails_and_asphalt');
  }
  const has81 =
    drivenVehicles.includes('seria81') ||
    drivenVehicles.includes('series81') ||
    (metro.driverProfile.licensedTrains ?? []).includes('seria81');
  if (has81 && drivenVehicles.includes('konstal_105na') && drivenVehicles.includes('solaris_urbino_18_diesel')) {
    set.add('prl_classic_and_modern');
  }
  if (flawlessRunsCount > 0 || metro.achievementsCount >= 3) {
    set.add('flawless_service');
  }
  if (
    coldDarkDepots.includes('stp_metro') &&
    coldDarkDepots.includes('r3_mokotow') &&
    coldDarkDepots.includes('r1_woronicza')
  ) {
    set.add('king_of_depots');
  }
  return Array.from(set);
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

interface IComposeHubArgs {
  readonly metro: IMetroSaveSection;
  readonly trams: ITramsSaveSection;
  readonly buses: IBusesSaveSection;
  readonly driverName: string;
  readonly migratedFromVersion: string | null;
  readonly dailyContractsState: IDailyMultimodalState;
  readonly surfaceLiveries: Readonly<Record<SurfaceVehicleId, ISurfaceVehicleLiveryConfig>>;
  readonly drivenVehicles: readonly string[];
  readonly coldDarkDepotsCompleted: readonly string[];
  readonly flawlessRunsCount: number;
  readonly surfaceLicenses: readonly SurfaceLicenseId[];
  readonly storedBadges: readonly string[];
  readonly now: Date;
}

function composeHubProfile(args: IComposeHubArgs): IHubSaveProfile {
  const {
    metro,
    trams,
    buses,
    driverName,
    migratedFromVersion,
    dailyContractsState,
    surfaceLiveries,
    drivenVehicles,
    coldDarkDepotsCompleted,
    flawlessRunsCount,
    surfaceLicenses,
    storedBadges,
    now,
  } = args;
  const totalXp = metro.xp + trams.xp + buses.xp;
  const rank = getRankForXp(totalXp);
  const isMasterDispatcherUnlocked = metro.xp > 0 && trams.xp > 0 && buses.xp > 0;
  const multimodalBadges = evaluateUnlockedBadges(
    metro,
    trams,
    buses,
    drivenVehicles,
    coldDarkDepotsCompleted,
    flawlessRunsCount,
    storedBadges,
  );
  return {
    saveVersion: HUB_SAVE_VERSION,
    migratedFromVersion,
    updatedAtIso: now.toISOString(),
    driverName: driverName.trim().slice(0, 32) || 'Kierowca WTP',
    totalXp,
    globalRankId: rank.id,
    isMasterDispatcherUnlocked,
    multimodalBadges,
    dailyContractsState,
    surfaceLiveries,
    drivenVehicles,
    coldDarkDepotsCompleted,
    flawlessRunsCount,
    surfaceLicenses,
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
    const hasLegacyMetro =
      metroSection.xp > 0 || metroSection.completedCourses > 0 || metroSection.achievementsCount > 0;
    const migratedFrom = existing
      ? typeof existing.migratedFromVersion === 'string'
        ? existing.migratedFromVersion
        : null
      : hasLegacyMetro
        ? metroBackup.saveVersion
        : null;
    const dailyState = sanitizeDailyContractsState(existing?.dailyContractsState, now);
    const syncedDaily =
      metroSection.completedCourses > 0 && !dailyState.completedModules.includes('metro')
        ? { ...dailyState, completedModules: [...dailyState.completedModules, 'metro' as const] }
        : dailyState;
    const surfaceLiveries = sanitizeSurfaceLiveriesMap(existing?.surfaceLiveries);
    const drivenVehicles = sanitizeStringArray(existing?.drivenVehicles);
    const coldDarkDepots = sanitizeStringArray(existing?.coldDarkDepotsCompleted);
    const mergedDepots =
      metroSection.completedCourses > 0 && !coldDarkDepots.includes('stp_metro')
        ? [...coldDarkDepots, 'stp_metro']
        : coldDarkDepots;
    const flawlessRunsCount = Math.round(safeNonNeg(existing?.flawlessRunsCount));
    const surfaceLicenses = sanitizeSurfaceLicenses(existing?.surfaceLicenses);
    const storedBadges = sanitizeStringArray(existing?.multimodalBadges);

    const profile = composeHubProfile({
      metro: metroSection,
      trams: tramsSection,
      buses: busesSection,
      driverName: prevName,
      migratedFromVersion: migratedFrom,
      dailyContractsState: syncedDaily,
      surfaceLiveries,
      drivenVehicles,
      coldDarkDepotsCompleted: mergedDepots,
      flawlessRunsCount,
      surfaceLicenses,
      storedBadges,
      now,
    });
    writeStoredHub(this.storage, profile);
    return profile;
  }

  public setDriverName(name: string): IHubSaveProfile {
    const cur = this.syncFromActiveStorage();
    const updated = composeHubProfile({
      ...cur,
      driverName: name,
      storedBadges: cur.multimodalBadges,
      now: new Date(),
    });
    writeStoredHub(this.storage, updated);
    return updated;
  }

  public recordModuleXp(
    moduleId: 'trams' | 'buses',
    xpDelta: number,
    distanceKmDelta = 0,
    meta?: IHubCourseCompletionMeta,
  ): IHubSaveProfile {
    const cur = this.syncFromActiveStorage();
    const safeXp = Math.max(0, Math.round(xpDelta));
    const safeKm = Math.max(0, distanceKmDelta);
    const driven = meta?.vehicleId
      ? Array.from(new Set([...cur.drivenVehicles, meta.vehicleId]))
      : cur.drivenVehicles;
    const depots = meta?.coldDarkDepotId
      ? Array.from(new Set([...cur.coldDarkDepotsCompleted, meta.coldDarkDepotId]))
      : cur.coldDarkDepotsCompleted;
    const flawless = cur.flawlessRunsCount + (meta?.flawless95 ? 1 : 0);

    const nextMods = cur.dailyContractsState.completedModules.includes(moduleId)
      ? cur.dailyContractsState.completedModules
      : [...cur.dailyContractsState.completedModules, moduleId];
    const all3Done =
      nextMods.includes('metro') && nextMods.includes('trams') && nextMods.includes('buses');
    const claimDoubleBonus = all3Done && !cur.dailyContractsState.bonusClaimed;
    const bonusXp = claimDoubleBonus ? 500 : 0;
    const nextDaily: IDailyMultimodalState = {
      ...cur.dailyContractsState,
      completedModules: nextMods,
      bonusClaimed: cur.dailyContractsState.bonusClaimed || claimDoubleBonus,
      multimodalStreakDays: claimDoubleBonus
        ? cur.dailyContractsState.multimodalStreakDays + 1
        : cur.dailyContractsState.multimodalStreakDays,
    };

    const nextTrams =
      moduleId === 'trams'
        ? {
            ...cur.trams,
            xp: cur.trams.xp + safeXp + bonusXp,
            totalDistanceKm: Number((cur.trams.totalDistanceKm + safeKm).toFixed(2)),
            completedCourses: cur.trams.completedCourses + 1,
            bestEndlessHalfTrips: Math.max(
              cur.trams.bestEndlessHalfTrips ?? 0,
              meta?.endlessHalfTrips ?? 0,
            ),
            bestEndlessMultiplier: Math.max(
              cur.trams.bestEndlessMultiplier ?? 1.0,
              meta?.endlessMultiplier ?? 1.0,
            ),
          }
        : cur.trams;
    const nextBuses =
      moduleId === 'buses'
        ? {
            ...cur.buses,
            xp: cur.buses.xp + safeXp + bonusXp,
            totalDistanceKm: Number((cur.buses.totalDistanceKm + safeKm).toFixed(2)),
            completedCourses: cur.buses.completedCourses + 1,
            bestEndlessHalfTrips: Math.max(
              cur.buses.bestEndlessHalfTrips ?? 0,
              meta?.endlessHalfTrips ?? 0,
            ),
            bestEndlessMultiplier: Math.max(
              cur.buses.bestEndlessMultiplier ?? 1.0,
              meta?.endlessMultiplier ?? 1.0,
            ),
          }
        : cur.buses;

    const updated = composeHubProfile({
      ...cur,
      trams: nextTrams,
      buses: nextBuses,
      dailyContractsState: nextDaily,
      drivenVehicles: driven,
      coldDarkDepotsCompleted: depots,
      flawlessRunsCount: flawless,
      surfaceLicenses: cur.surfaceLicenses,
      storedBadges: cur.multimodalBadges,
      now: new Date(),
    });
    writeStoredHub(this.storage, updated);
    return updated;
  }

  public recordSurfaceLicense(
    moduleId: 'trams' | 'buses',
    licenseId: SurfaceLicenseId,
    xpBonus = 450,
  ): IHubSaveProfile {
    const cur = this.syncFromActiveStorage();
    const alreadyHas = cur.surfaceLicenses.includes(licenseId);
    const nextLicenses = alreadyHas ? cur.surfaceLicenses : [...cur.surfaceLicenses, licenseId];
    const safeBonus = alreadyHas ? Math.round(Math.max(0, xpBonus) * 0.25) : Math.round(Math.max(0, xpBonus));
    const nextTrams =
      moduleId === 'trams' ? { ...cur.trams, xp: cur.trams.xp + safeBonus } : cur.trams;
    const nextBuses =
      moduleId === 'buses' ? { ...cur.buses, xp: cur.buses.xp + safeBonus } : cur.buses;
    const updated = composeHubProfile({
      ...cur,
      trams: nextTrams,
      buses: nextBuses,
      surfaceLicenses: nextLicenses,
      storedBadges: cur.multimodalBadges,
      now: new Date(),
    });
    writeStoredHub(this.storage, updated);
    return updated;
  }

  public updateSurfaceVehicleLivery(
    vehicleId: SurfaceVehicleId,
    patch: {
      readonly fleetNumber?: string;
      readonly presetId?: SurfaceLiveryPresetId;
      readonly primaryHex?: string;
      readonly secondaryHex?: string;
    },
  ): IHubSaveProfile {
    const cur = this.syncFromActiveStorage();
    const prevCfg = cur.surfaceLiveries[vehicleId] ?? DEFAULT_SURFACE_LIVERIES[vehicleId];
    const nextPreset = patch.presetId ?? prevCfg.presetId;
    const colors = resolveLiveryPresetColors(
      nextPreset,
      patch.primaryHex ?? prevCfg.primaryHex,
      patch.secondaryHex ?? prevCfg.secondaryHex,
    );
    const nextCfg: ISurfaceVehicleLiveryConfig = {
      vehicleId,
      fleetNumber:
        patch.fleetNumber !== undefined
          ? sanitizeSurfaceFleetNumber(patch.fleetNumber, prevCfg.fleetNumber)
          : prevCfg.fleetNumber,
      presetId: nextPreset,
      primaryHex: colors.primaryHex,
      secondaryHex: colors.secondaryHex,
    };
    const updated = composeHubProfile({
      ...cur,
      surfaceLiveries: { ...cur.surfaceLiveries, [vehicleId]: nextCfg },
      storedBadges: cur.multimodalBadges,
      now: new Date(),
    });
    writeStoredHub(this.storage, updated);
    return updated;
  }

  public completeDailyContractModule(moduleId: TransportModuleId, now: Date = new Date()): IHubSaveProfile {
    const cur = this.syncFromActiveStorage(now);
    if (cur.dailyContractsState.completedModules.includes(moduleId)) return cur;
    const nextMods = [...cur.dailyContractsState.completedModules, moduleId];
    const all3Done =
      nextMods.includes('metro') && nextMods.includes('trams') && nextMods.includes('buses');
    const claimBonus = all3Done && !cur.dailyContractsState.bonusClaimed;
    const nextDaily: IDailyMultimodalState = {
      ...cur.dailyContractsState,
      completedModules: nextMods,
      bonusClaimed: cur.dailyContractsState.bonusClaimed || claimBonus,
      multimodalStreakDays: claimBonus
        ? cur.dailyContractsState.multimodalStreakDays + 1
        : cur.dailyContractsState.multimodalStreakDays,
    };
    const nextTrams =
      claimBonus ? { ...cur.trams, xp: cur.trams.xp + 500 } : cur.trams;
    const updated = composeHubProfile({
      ...cur,
      trams: nextTrams,
      dailyContractsState: nextDaily,
      storedBadges: cur.multimodalBadges,
      now,
    });
    writeStoredHub(this.storage, updated);
    return updated;
  }

  public mergeCloudProfileSnapshot(cloud: {
    readonly driverName: string;
    readonly tramsXp: number;
    readonly busesXp: number;
    readonly surfaceLicenses: readonly string[];
    readonly multimodalBadges: readonly string[];
    readonly dailyContractDate: string;
    readonly dailyCompletedModules: readonly TransportModuleId[];
    readonly dailyBonusClaimed: boolean;
    readonly multimodalStreakDays: number;
  }): IHubSaveProfile {
    const now = new Date();
    const cur = this.syncFromActiveStorage(now);
    const mergedLicenses = sanitizeSurfaceLicenses([
      ...cur.surfaceLicenses,
      ...cloud.surfaceLicenses,
    ]);
    const mergedBadges = Array.from(
      new Set([...cur.multimodalBadges, ...cloud.multimodalBadges]),
    );
    const nextTrams: ITramsSaveSection = {
      ...cur.trams,
      xp: Math.max(cur.trams.xp, Math.round(safeNonNeg(cloud.tramsXp))),
    };
    const nextBuses: IBusesSaveSection = {
      ...cur.buses,
      xp: Math.max(cur.buses.xp, Math.round(safeNonNeg(cloud.busesXp))),
    };
    const sameDailyDate = cur.dailyContractsState.dateKeyWarsaw === cloud.dailyContractDate;
    const mergedDailyModules = sameDailyDate
      ? Array.from(
          new Set<TransportModuleId>([
            ...cur.dailyContractsState.completedModules,
            ...cloud.dailyCompletedModules,
          ]),
        )
      : cur.dailyContractsState.completedModules;
    const nextDaily: IDailyMultimodalState = {
      dateKeyWarsaw: cur.dailyContractsState.dateKeyWarsaw,
      completedModules: mergedDailyModules,
      bonusClaimed:
        cur.dailyContractsState.bonusClaimed || (sameDailyDate && Boolean(cloud.dailyBonusClaimed)),
      multimodalStreakDays: Math.max(
        cur.dailyContractsState.multimodalStreakDays,
        Math.round(safeNonNeg(cloud.multimodalStreakDays)),
      ),
    };
    const preferredName =
      cur.driverName !== 'Kierowca WTP'
        ? cur.driverName
        : cloud.driverName.trim().slice(0, 32) || cur.driverName;

    const updated = composeHubProfile({
      ...cur,
      driverName: preferredName,
      trams: nextTrams,
      buses: nextBuses,
      dailyContractsState: nextDaily,
      surfaceLicenses: mergedLicenses,
      storedBadges: mergedBadges,
      now,
    });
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
    const now = new Date();
    const metroBackup = buildCareerBackupPayload(this.storage, now);
    const profile = composeHubProfile({
      metro: buildMetroSectionFromBackup(metroBackup),
      trams: sanitizeTramsSection(hp.trams),
      buses: sanitizeBusesSection(hp.buses),
      driverName: typeof hp.driverName === 'string' ? hp.driverName : 'Kierowca WTP',
      migratedFromVersion: typeof hp.migratedFromVersion === 'string' ? hp.migratedFromVersion : null,
      dailyContractsState: sanitizeDailyContractsState(hp.dailyContractsState, now),
      surfaceLiveries: sanitizeSurfaceLiveriesMap(hp.surfaceLiveries),
      drivenVehicles: sanitizeStringArray(hp.drivenVehicles),
      coldDarkDepotsCompleted: sanitizeStringArray(hp.coldDarkDepotsCompleted),
      flawlessRunsCount: Math.round(safeNonNeg(hp.flawlessRunsCount)),
      surfaceLicenses: sanitizeSurfaceLicenses(hp.surfaceLicenses),
      storedBadges: sanitizeStringArray(hp.multimodalBadges),
      now,
    });
    writeStoredHub(this.storage, profile);
    return { ok: true, profile, importedFormat: 'hub-v2' };
  }
}

export const defaultHubSaveManager: ISaveManager = new HubSaveManager();
