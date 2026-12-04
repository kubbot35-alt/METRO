import {
  DRIVER_RANKS,
  calculateCourseXp,
  getPunctualityPercent,
  getRankForXp,
  getRankProgress,
  pickBetterGrade,
  type IRankProgressInfo,
} from './driverRankCatalog';
import {
  JsonStorageRepository,
  type IJsonRepository,
  type IKeyValueStorage,
} from './persistence/jsonStorageRepository';
import type { DriverGrade, ICourseXpReward, IDriverProfileStats, ISimulationSnapshot } from './types';

export type IDriverProfileStorage = IKeyValueStorage;

export interface IDriverProfileService {
  load(): IDriverProfileStats;
  recordCompletedCourse(snapshot: ISimulationSnapshot, extraMultiplier?: number): {
    readonly profile: IDriverProfileStats;
    readonly reward: ICourseXpReward;
  };
  spendXp(amount: number): IDriverProfileStats | null;
  addBonusXp(amount: number): IDriverProfileStats;
  reset(): IDriverProfileStats;
}

export const DRIVER_PROFILE_STORAGE_KEY = 'warsaw_metro_driver_profile_v1';
export const EMPTY_DRIVER_PROFILE: IDriverProfileStats = {
  totalDistanceKm: 0,
  totalPassengers: 0,
  completedCourses: 0,
  totalDriveTimeSec: 0,
  highestGrade: null,
  punctualArrivals: 0,
  totalArrivals: 0,
  xp: 0,
};

export {
  DRIVER_RANKS,
  calculateCourseXp,
  getPunctualityPercent,
  getRankForXp,
  getRankProgress,
  pickBetterGrade,
  type IRankProgressInfo,
};

function sanitizeGrade(value: unknown): DriverGrade | null {
  if (value === 'S' || value === 'A' || value === 'B' || value === 'C' || value === 'D') {
    return value;
  }
  return null;
}

function sanitizeNonNeg(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : 0;
}

function sanitizeLicensedTrains(raw: unknown): readonly ('seria81' | 'inspiro' | 'varsovia')[] {
  if (!Array.isArray(raw)) return [];
  const out: ('seria81' | 'inspiro' | 'varsovia')[] = [];
  for (const item of raw) {
    if ((item === 'seria81' || item === 'inspiro' || item === 'varsovia') && !out.includes(item)) out.push(item);
  }
  return out;
}

function sanitizeExamBestScores(raw: unknown): Partial<Record<'exam_seria81' | 'exam_inspiro' | 'exam_varsovia', number>> {
  if (!raw || typeof raw !== 'object') return {};
  const obj = raw as Record<string, unknown>;
  const out: Partial<Record<'exam_seria81' | 'exam_inspiro' | 'exam_varsovia', number>> = {};
  for (const key of ['exam_seria81', 'exam_inspiro', 'exam_varsovia'] as const) {
    const val = obj[key];
    if (typeof val === 'number' && Number.isFinite(val) && val >= 0) out[key] = Math.min(100, Math.round(val));
  }
  return out;
}

export function sanitizeDriverProfile(raw: unknown): IDriverProfileStats {
  if (!raw || typeof raw !== 'object') {
    return { ...EMPTY_DRIVER_PROFILE };
  }
  const obj = raw as Record<string, unknown>;
  const totalArrivals = Math.round(sanitizeNonNeg(obj.totalArrivals));
  const punctualArrivals = Math.min(totalArrivals, Math.round(sanitizeNonNeg(obj.punctualArrivals)));
  return {
    totalDistanceKm: Number(sanitizeNonNeg(obj.totalDistanceKm).toFixed(2)),
    totalPassengers: Math.round(sanitizeNonNeg(obj.totalPassengers)),
    completedCourses: Math.round(sanitizeNonNeg(obj.completedCourses)),
    totalDriveTimeSec: Math.round(sanitizeNonNeg(obj.totalDriveTimeSec)),
    highestGrade: sanitizeGrade(obj.highestGrade),
    punctualArrivals,
    totalArrivals,
    xp: Math.round(sanitizeNonNeg(obj.xp)),
    licensedTrains: sanitizeLicensedTrains(obj.licensedTrains),
    examBestScores: sanitizeExamBestScores(obj.examBestScores),
  };
}

export class DriverProfileService implements IDriverProfileService {
  private readonly repo: IJsonRepository<IDriverProfileStats>;

  public constructor(storage?: IDriverProfileStorage | null) {
    this.repo = new JsonStorageRepository<IDriverProfileStats>(
      DRIVER_PROFILE_STORAGE_KEY,
      () => ({ ...EMPTY_DRIVER_PROFILE }),
      sanitizeDriverProfile,
      storage,
    );
  }

  public load(): IDriverProfileStats {
    return this.repo.load();
  }

  public recordCompletedCourse(snapshot: ISimulationSnapshot, extraMultiplier = 1): {
    readonly profile: IDriverProfileStats;
    readonly reward: ICourseXpReward;
  } {
    const prev = this.load();
    const reward = calculateCourseXp(snapshot, prev.xp, extraMultiplier);
    if (snapshot.gameMode === 'passenger' || snapshot.gameMode === 'trainspotting' || snapshot.atoEnabled) {
      return { profile: prev, reward };
    }
    const totalDistM =
      (snapshot.turnaround?.cumulativeDistanceM ?? 0) +
      Math.max(0, snapshot.kinematics.positionM) +
      (snapshot.depotZone?.depotHallStartEnabled ? 132 : 0);
    const routeKm = Math.max(0, totalDistM / 1000);
    const prevLicenses = prev.licensedTrains ?? [];
    const examReport = snapshot.exam?.report ?? null;
    const licensedTrains = examReport?.passed && !prevLicenses.includes(examReport.trainModelId)
      ? [...prevLicenses, examReport.trainModelId]
      : prevLicenses;
    const examBestScores = { ...(prev.examBestScores ?? {}) };
    if (examReport) {
      examBestScores[examReport.examId] = Math.max(examBestScores[examReport.examId] ?? 0, examReport.totalScore);
    }
    const next: IDriverProfileStats = {
      totalDistanceKm: Number((prev.totalDistanceKm + routeKm).toFixed(2)),
      totalPassengers: prev.totalPassengers + Math.max(0, snapshot.passengersCarried),
      completedCourses: prev.completedCourses + 1,
      totalDriveTimeSec: prev.totalDriveTimeSec + Math.max(0, Math.round(snapshot.elapsedTimeSec)),
      highestGrade:
        snapshot.gameMode === 'sandbox' ? prev.highestGrade : pickBetterGrade(prev.highestGrade, snapshot.driverGrade),
      punctualArrivals: prev.punctualArrivals + (snapshot.schedule.punctualArrivalsCount ?? 0),
      totalArrivals: prev.totalArrivals + snapshot.schedule.punctualitySamples,
      xp: reward.totalXpAfter,
      licensedTrains,
      examBestScores,
    };
    this.repo.save(next);
    return { profile: next, reward };
  }

  public spendXp(amount: number): IDriverProfileStats | null {
    const cost = Math.max(0, Math.round(amount));
    const prev = this.load();
    if (prev.xp < cost) return null;
    return this.repo.save({ ...prev, xp: prev.xp - cost });
  }

  public addBonusXp(amount: number): IDriverProfileStats {
    const bonus = Math.max(0, Math.round(amount));
    const prev = this.load();
    return this.repo.save({ ...prev, xp: prev.xp + bonus });
  }

  public reset(): IDriverProfileStats {
    return this.repo.save({ ...EMPTY_DRIVER_PROFILE });
  }
}
