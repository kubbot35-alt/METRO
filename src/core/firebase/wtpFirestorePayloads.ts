import type { MultimodalBadgeId } from '../career/multimodalCareer';
import type { TransportModuleId } from '../contracts/transportModule';
import type { IHubSaveProfile, SurfaceLicenseId } from '../storage/hubSaveTypes';

export const ALLOWED_SURFACE_LICENSES: readonly SurfaceLicenseId[] = [
  'mza_curb_kneel',
  'mza_articulated_reverse',
  'mza_wet_abs_brake',
  'mza_night_n37_exam',
  'tw_konstal_no_track_brake',
  'tw_dead_zone_manual_switch',
  'tw_hyundai_bidirectional',
] as const;

export const ALLOWED_MULTIMODAL_BADGES: readonly MultimodalBadgeId[] = [
  'master_rails_and_asphalt',
  'prl_classic_and_modern',
  'flawless_service',
  'king_of_depots',
] as const;

export const ALLOWED_MODULES: readonly TransportModuleId[] = [
  'metro',
  'trams',
  'buses',
] as const;

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{1,128}$/;
const VALID_RANK_REGEX = /^[a-z0-9_]{1,40}$/;
const VALID_DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const VALID_CODE_REGEX = /^[A-Za-z0-9_-]+$/;

export interface ICloudDriverProfileData {
  readonly ownerId: string;
  readonly driverName: string;
  readonly totalXp: number;
  readonly globalRankId: string;
  readonly isMasterDispatcherUnlocked: boolean;
  readonly metroXp: number;
  readonly tramsXp: number;
  readonly busesXp: number;
  readonly totalDistanceKm: number;
  readonly completedCourses: number;
  readonly surfaceLicenses: readonly SurfaceLicenseId[];
  readonly multimodalBadges: readonly MultimodalBadgeId[];
  readonly dailyContractDate: string;
  readonly dailyCompletedModules: readonly TransportModuleId[];
  readonly dailyBonusClaimed: boolean;
  readonly multimodalStreakDays: number;
  readonly saveVersion: string;
}

export interface ICloudLeaderboardEntryData {
  readonly ownerId: string;
  readonly driverName: string;
  readonly totalXp: number;
  readonly globalRankId: string;
  readonly isMasterDispatcherUnlocked: boolean;
  readonly licensesCount: number;
  readonly totalDistanceKm: number;
  readonly completedCourses: number;
}

export interface ICloudLeaderboardRow extends ICloudLeaderboardEntryData {
  readonly updatedAtMs: number | null;
}

export interface IShiftRunInput {
  readonly moduleId: TransportModuleId;
  readonly lineId: string;
  readonly vehicleId: string;
  readonly distanceKm: number;
  readonly xpEarned: number;
  readonly flawless: boolean;
}

export interface ICloudShiftRunData extends IShiftRunInput {
  readonly ownerId: string;
}

export function isValidFirestoreId(id: string): boolean {
  return typeof id === 'string' && VALID_ID_REGEX.test(id);
}

function clampInt(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, Math.round(value)));
}

function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Number(Math.min(max, Math.max(min, value)).toFixed(2));
}

function sanitizeDriverName(raw: string): string {
  const trimmed = (typeof raw === 'string' ? raw : '').trim().slice(0, 32);
  return trimmed.length >= 1 ? trimmed : 'Kierowca WTP';
}

function sanitizeRankId(raw: string): string {
  const normalized = (typeof raw === 'string' ? raw : '').toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 40);
  return VALID_RANK_REGEX.test(normalized) ? normalized : 'trainee';
}

function sanitizeDateKey(raw: string): string {
  if (typeof raw === 'string' && VALID_DATE_REGEX.test(raw)) return raw;
  return new Date().toISOString().slice(0, 10);
}

function sanitizeCodeToken(raw: string, maxLen: number, fallback: string): string {
  const cleaned = (typeof raw === 'string' ? raw : '').replace(/[^A-Za-z0-9_-]/g, '').slice(0, maxLen);
  return cleaned.length >= 1 && VALID_CODE_REGEX.test(cleaned) ? cleaned : fallback;
}

export function buildCloudDriverProfilePayload(
  uid: string,
  profile: IHubSaveProfile,
): ICloudDriverProfileData {
  if (!isValidFirestoreId(uid)) {
    throw new Error('Invalid Firebase UID format.');
  }

  const metroXp = clampInt(profile.metro.xp, 0, 5_000_000);
  const tramsXp = clampInt(profile.trams.xp, 0, 5_000_000);
  const busesXp = clampInt(profile.buses.xp, 0, 5_000_000);
  const totalXp = Math.min(10_000_000, metroXp + tramsXp + busesXp);

  const totalDistanceKm = clampNumber(
    profile.metro.totalDistanceKm + profile.trams.totalDistanceKm + profile.buses.totalDistanceKm,
    0,
    1_000_000,
  );
  const completedCourses = clampInt(
    profile.metro.completedCourses + profile.trams.completedCourses + profile.buses.completedCourses,
    0,
    100_000,
  );

  const allowedLicensesSet = new Set<string>(ALLOWED_SURFACE_LICENSES);
  const surfaceLicenses = Array.from(
    new Set(profile.surfaceLicenses.filter((id) => allowedLicensesSet.has(id))),
  ).slice(0, 7);

  const allowedBadgesSet = new Set<string>(ALLOWED_MULTIMODAL_BADGES);
  const multimodalBadges = Array.from(
    new Set(profile.multimodalBadges.filter((id) => allowedBadgesSet.has(id))),
  ).slice(0, 10);

  const allowedModulesSet = new Set<string>(ALLOWED_MODULES);
  const dailyCompletedModules = Array.from(
    new Set(profile.dailyContractsState.completedModules.filter((id) => allowedModulesSet.has(id))),
  ).slice(0, 3);

  const saveVersion = (typeof profile.saveVersion === 'string' ? profile.saveVersion.trim() : 'wtp-hub-v2.0').slice(
    0,
    24,
  ) || 'wtp-hub-v2.0';

  return {
    ownerId: uid,
    driverName: sanitizeDriverName(profile.driverName),
    totalXp,
    globalRankId: sanitizeRankId(profile.globalRankId),
    isMasterDispatcherUnlocked: Boolean(profile.isMasterDispatcherUnlocked),
    metroXp,
    tramsXp,
    busesXp,
    totalDistanceKm,
    completedCourses,
    surfaceLicenses,
    multimodalBadges,
    dailyContractDate: sanitizeDateKey(profile.dailyContractsState.dateKeyWarsaw),
    dailyCompletedModules,
    dailyBonusClaimed: Boolean(profile.dailyContractsState.bonusClaimed),
    multimodalStreakDays: clampInt(profile.dailyContractsState.multimodalStreakDays, 0, 36_500),
    saveVersion,
  };
}

export function buildCloudLeaderboardPayload(
  uid: string,
  profile: IHubSaveProfile,
): ICloudLeaderboardEntryData {
  const driverPayload = buildCloudDriverProfilePayload(uid, profile);
  return {
    ownerId: driverPayload.ownerId,
    driverName: driverPayload.driverName,
    totalXp: driverPayload.totalXp,
    globalRankId: driverPayload.globalRankId,
    isMasterDispatcherUnlocked: driverPayload.isMasterDispatcherUnlocked,
    licensesCount: driverPayload.surfaceLicenses.length,
    totalDistanceKm: driverPayload.totalDistanceKm,
    completedCourses: driverPayload.completedCourses,
  };
}

export function buildCloudShiftRunPayload(
  uid: string,
  input: IShiftRunInput,
): ICloudShiftRunData {
  if (!isValidFirestoreId(uid)) {
    throw new Error('Invalid Firebase UID format.');
  }
  const moduleId: TransportModuleId = ALLOWED_MODULES.includes(input.moduleId)
    ? input.moduleId
    : 'buses';

  return {
    ownerId: uid,
    moduleId,
    lineId: sanitizeCodeToken(input.lineId, 16, 'N37'),
    vehicleId: sanitizeCodeToken(input.vehicleId, 48, 'solaris_urbino_12e'),
    distanceKm: clampNumber(input.distanceKm, 0, 5000),
    xpEarned: clampInt(input.xpEarned, 0, 50_000),
    flawless: Boolean(input.flawless),
  };
}

export function computeProfileSyncFingerprint(profile: IHubSaveProfile): string {
  return JSON.stringify([
    profile.driverName.trim(),
    profile.metro.xp,
    profile.trams.xp,
    profile.buses.xp,
    Number(profile.metro.totalDistanceKm.toFixed(2)),
    Number(profile.trams.totalDistanceKm.toFixed(2)),
    Number(profile.buses.totalDistanceKm.toFixed(2)),
    profile.metro.completedCourses,
    profile.trams.completedCourses,
    profile.buses.completedCourses,
    [...profile.surfaceLicenses].sort(),
    [...profile.multimodalBadges].sort(),
    profile.dailyContractsState.dateKeyWarsaw,
    [...profile.dailyContractsState.completedModules].sort(),
    profile.dailyContractsState.bonusClaimed,
    profile.dailyContractsState.multimodalStreakDays,
  ]);
}
