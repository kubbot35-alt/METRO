/**
 * Progression ranks unlocked as total career XP grows.
 */
export type CareerRank =
  | 'Praktykant'
  | 'Maszynista / Kierowca'
  | 'Starszy Maszynista'
  | 'Instruktor ZTM';

/**
 * Storage contract abstracting browser `localStorage` for deterministic testing and DI.
 */
export interface ICareerStorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/**
 * Persistent career summary saved under {@link CAREER_STORAGE_KEY}.
 */
export interface ICareerPersistentProfile {
  readonly totalDistanceKm: number;
  readonly completedCourses: number;
  readonly totalXp: number;
  readonly rank: CareerRank;
  readonly bestScorePct: number;
}

/**
 * Live telemetry counters collected while a single course is in progress.
 */
export interface ICourseLiveStats {
  readonly overspeedCount: number;
  readonly emergencyBrakeCount: number;
  readonly stopErrorsM: readonly number[];
  readonly arrivalDeviationsSec: readonly number[];
  readonly distanceKm: number;
  readonly maxSpeedKmh: number;
  readonly incidentBonusXp?: number;
  readonly resolvedIncidentsCount?: number;
}

/**
 * Final evaluation breakdown produced when completing a course.
 */
export interface ICourseEvaluationResult {
  readonly overallPct: number;
  readonly punctualityPct: number;
  readonly safetyPct: number;
  readonly comfortPct: number;
  readonly xpEarned: number;
  readonly incidentBonusXp?: number;
  readonly rank: CareerRank;
  readonly overspeedCount: number;
  readonly emergencyBrakeCount: number;
  readonly avgStopPrecisionM: number;
  readonly avgArrivalDeviationSec: number;
  readonly distanceKm: number;
}

/**
 * Per-frame vehicle telemetry sample consumed by {@link CareerManager.recordFrame}.
 */
export interface ICareerTelemetryFrame {
  readonly speedKmh: number;
  readonly speedLimitKmh: number;
  readonly emergencyBraking: boolean;
  readonly distanceKmDelta: number;
}

/**
 * Combined result returned when a completed course is scored and persisted.
 */
export interface ICourseFinalizationResult {
  readonly evaluation: ICourseEvaluationResult;
  readonly profile: ICareerPersistentProfile;
}

/**
 * Key under which serialized {@link ICareerPersistentProfile} records are stored.
 */
export const CAREER_STORAGE_KEY = 'wtp_career_manager_v1';

const RANK_THRESHOLDS: ReadonlyArray<{ readonly minXp: number; readonly rank: CareerRank }> = [
  { minXp: 5000, rank: 'Instruktor ZTM' },
  { minXp: 2000, rank: 'Starszy Maszynista' },
  { minXp: 500, rank: 'Maszynista / Kierowca' },
  { minXp: 0, rank: 'Praktykant' },
];

function clampPct(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

/**
 * Resolves the Polish career rank strictly from accumulated XP.
 *
 * @param totalXp Accumulated career XP points.
 * @returns Matched {@link CareerRank} tier.
 */
export function resolveCareerRank(totalXp: number): CareerRank {
  const safeXp = Number.isFinite(totalXp) ? Math.max(0, totalXp) : 0;
  for (const tier of RANK_THRESHOLDS) {
    if (safeXp >= tier.minXp) {
      return tier.rank;
    }
  }
  return 'Praktykant';
}

/**
 * Creates a clean baseline persistent career profile at rank `Praktykant`.
 *
 * @returns Zeroed {@link ICareerPersistentProfile}.
 */
export function createEmptyCareerProfile(): ICareerPersistentProfile {
  return {
    totalDistanceKm: 0,
    completedCourses: 0,
    totalXp: 0,
    rank: 'Praktykant',
    bestScorePct: 0,
  };
}

/**
 * Creates an empty live course statistics accumulator.
 *
 * @returns Initialized {@link ICourseLiveStats}.
 */
export function createEmptyCourseStats(): ICourseLiveStats {
  return {
    overspeedCount: 0,
    emergencyBrakeCount: 0,
    stopErrorsM: [],
    arrivalDeviationsSec: [],
    distanceKm: 0,
    maxSpeedKmh: 0,
    incidentBonusXp: 0,
    resolvedIncidentsCount: 0,
  };
}

/**
 * Evaluates completed course telemetry into overall score (0-100%),
 * 3 category breakdowns (Punctuality, Safety, Comfort), earned XP, and updated rank.
 *
 * @param stats Collected course telemetry metrics.
 * @param existingTotalXp Existing accumulated XP prior to this course.
 * @param fallbackPunctualityPct Optional engine punctuality % when no stop deviations were sampled.
 * @param fallbackAvgStopErrorM Optional average stop precision error (meters) fallback.
 * @returns Evaluated course score and career reward details.
 */
export function computeCourseEvaluation(
  stats: ICourseLiveStats,
  existingTotalXp: number,
  fallbackPunctualityPct?: number,
  fallbackAvgStopErrorM?: number,
): ICourseEvaluationResult {
  const avgDeviationSec =
    stats.arrivalDeviationsSec.length > 0
      ? stats.arrivalDeviationsSec.reduce((acc, v) => acc + Math.abs(v), 0) /
        stats.arrivalDeviationsSec.length
      : 0;

  const avgStopErrorM =
    stats.stopErrorsM.length > 0
      ? stats.stopErrorsM.reduce((acc, v) => acc + Math.abs(v), 0) / stats.stopErrorsM.length
      : (fallbackAvgStopErrorM ?? 0.45);

  const rawPunctuality =
    stats.arrivalDeviationsSec.length > 0
      ? 100 - Math.max(0, avgDeviationSec - 15) * 1.4
      : (fallbackPunctualityPct ?? 96);
  const punctualityPct = clampPct(rawPunctuality);

  const safetyPct = clampPct(
    100 - stats.overspeedCount * 14 - stats.emergencyBrakeCount * 10,
  );

  const stopPrecisionPenalty = Math.max(0, avgStopErrorM - 0.6) * 9;
  const comfortPct = clampPct(
    100 - stats.emergencyBrakeCount * 18 - stopPrecisionPenalty,
  );

  const overallPct = clampPct(
    punctualityPct * 0.35 + safetyPct * 0.35 + comfortPct * 0.3,
  );

  const distanceBonusXp = Math.round(Math.max(0, stats.distanceKm) * 18);
  const incidentBonusXp = Math.max(0, Math.round(stats.incidentBonusXp ?? 0));
  const xpEarned = Math.max(30, Math.round(overallPct * 2.4 + distanceBonusXp)) + incidentBonusXp;
  const rank = resolveCareerRank(Math.max(0, existingTotalXp) + xpEarned);

  return {
    overallPct,
    punctualityPct,
    safetyPct,
    comfortPct,
    xpEarned,
    incidentBonusXp,
    rank,
    overspeedCount: stats.overspeedCount,
    emergencyBrakeCount: stats.emergencyBrakeCount,
    avgStopPrecisionM: Number(avgStopErrorM.toFixed(2)),
    avgArrivalDeviationSec: Math.round(avgDeviationSec),
    distanceKm: Number(Math.max(0, stats.distanceKm).toFixed(2)),
  };
}

function createBrowserStorageAdapter(): ICareerStorageAdapter | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

function sanitizeCareerProfile(raw: unknown): ICareerPersistentProfile {
  if (!raw || typeof raw !== 'object') {
    return createEmptyCareerProfile();
  }
  const obj = raw as Record<string, unknown>;
  const totalDistanceKm =
    typeof obj.totalDistanceKm === 'number' && Number.isFinite(obj.totalDistanceKm)
      ? Math.max(0, Number(obj.totalDistanceKm.toFixed(2)))
      : 0;
  const completedCourses =
    typeof obj.completedCourses === 'number' && Number.isFinite(obj.completedCourses)
      ? Math.max(0, Math.floor(obj.completedCourses))
      : 0;
  const totalXp =
    typeof obj.totalXp === 'number' && Number.isFinite(obj.totalXp)
      ? Math.max(0, Math.floor(obj.totalXp))
      : 0;
  const bestScorePct =
    typeof obj.bestScorePct === 'number' && Number.isFinite(obj.bestScorePct)
      ? clampPct(obj.bestScorePct)
      : 0;
  return {
    totalDistanceKm,
    completedCourses,
    totalXp,
    rank: resolveCareerRank(totalXp),
    bestScorePct,
  };
}

/**
 * Isolated Career & Course Evaluation Manager backed by `localStorage`.
 */
export class CareerManager {
  private readonly storage: ICareerStorageAdapter | null;
  private liveStats: ICourseLiveStats = createEmptyCourseStats();
  private inOverspeed = false;
  private inEmergencyBrake = false;
  private recordedStopKeys = new Set<string>();
  private lastEvaluation: ICourseEvaluationResult | null = null;
  private readonly listeners = new Set<(profile: ICareerPersistentProfile) => void>();

  /**
   * @param storage Optional custom storage adapter; defaults to `window.localStorage` when available.
   */
  public constructor(storage?: ICareerStorageAdapter | null) {
    this.storage = storage !== undefined ? storage : createBrowserStorageAdapter();
  }

  /**
   * Reads and sanitizes the persisted career profile from storage.
   *
   * @returns Current {@link ICareerPersistentProfile}.
   */
  public getProfile(): ICareerPersistentProfile {
    if (!this.storage) return createEmptyCareerProfile();
    try {
      const raw = this.storage.getItem(CAREER_STORAGE_KEY);
      if (!raw) return createEmptyCareerProfile();
      return sanitizeCareerProfile(JSON.parse(raw));
    } catch {
      return createEmptyCareerProfile();
    }
  }

  /**
   * Returns a readonly snapshot of the active course statistics.
   *
   * @returns Active {@link ICourseLiveStats}.
   */
  public getLiveStats(): ICourseLiveStats {
    return this.liveStats;
  }

  /**
   * Returns the most recently computed course evaluation in this session, if any.
   *
   * @returns Last {@link ICourseEvaluationResult} or `null`.
   */
  public getLastEvaluation(): ICourseEvaluationResult | null {
    return this.lastEvaluation;
  }

  /**
   * Subscribes a listener to profile mutations (course finalization or career reset).
   *
   * @param listener Callback invoked whenever the persisted profile changes.
   * @returns Unsubscribe function.
   */
  public subscribeProfile(listener: (profile: ICareerPersistentProfile) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emitProfile(profile: ICareerPersistentProfile): void {
    for (const listener of this.listeners) {
      listener(profile);
    }
  }

  private saveProfile(profile: ICareerPersistentProfile): void {
    if (this.storage) {
      try {
        this.storage.setItem(CAREER_STORAGE_KEY, JSON.stringify(profile));
      } catch {
        // Ignore storage quota errors
      }
    }
    this.emitProfile(profile);
  }

  /**
   * Resets per-course live telemetry before starting a new route run.
   */
  public beginCourse(): void {
    this.liveStats = createEmptyCourseStats();
    this.inOverspeed = false;
    this.inEmergencyBrake = false;
    this.recordedStopKeys.clear();
    this.lastEvaluation = null;
  }

  /**
   * Samples speed, speed limit, emergency braking, and distance delta with rising-edge debouncing.
   *
   * @param frame Current simulation telemetry sample.
   */
  public recordFrame(frame: ICareerTelemetryFrame): void {
    const absSpeed = Math.abs(frame.speedKmh);
    const isOverspeed = absSpeed > frame.speedLimitKmh + 2.5;
    let overspeedCount = this.liveStats.overspeedCount;
    if (isOverspeed && !this.inOverspeed) {
      overspeedCount += 1;
    }
    this.inOverspeed = isOverspeed;

    let emergencyBrakeCount = this.liveStats.emergencyBrakeCount;
    if (frame.emergencyBraking && !this.inEmergencyBrake && absSpeed > 1.5) {
      emergencyBrakeCount += 1;
    }
    this.inEmergencyBrake = frame.emergencyBraking;

    const safeDelta =
      Number.isFinite(frame.distanceKmDelta) && frame.distanceKmDelta > 0
        ? frame.distanceKmDelta
        : 0;

    this.liveStats = {
      ...this.liveStats,
      overspeedCount,
      emergencyBrakeCount,
      distanceKm: this.liveStats.distanceKm + safeDelta,
      maxSpeedKmh: Math.max(this.liveStats.maxSpeedKmh, absSpeed),
    };
  }

  /**
   * Records stopping precision and schedule deviation once per unique station/stop key.
   *
   * @param stopKey Unique identifier for the stop visit within the current course.
   * @param precisionErrorM Distance error from target stopping mark or curb in meters.
   * @param arrivalDeviationSec Timetable deviation in seconds (`0` = on time).
   * @returns `true` if newly recorded, `false` if already deduplicated.
   */
  public recordStopArrival(
    stopKey: string,
    precisionErrorM: number,
    arrivalDeviationSec: number,
  ): boolean {
    if (this.recordedStopKeys.has(stopKey)) {
      return false;
    }
    this.recordedStopKeys.add(stopKey);
    const safeError = Number.isFinite(precisionErrorM) ? Math.abs(precisionErrorM) : 0;
    const safeDev = Number.isFinite(arrivalDeviationSec) ? arrivalDeviationSec : 0;
    this.liveStats = {
      ...this.liveStats,
      stopErrorsM: [...this.liveStats.stopErrorsM, safeError],
      arrivalDeviationsSec: [...this.liveStats.arrivalDeviationsSec, safeDev],
    };
    return true;
  }

  /**
   * Awards bonus XP during an active course when an operational incident is handled properly.
   *
   * @param bonusXp Positive XP reward for resolving the incident safely.
   * @returns Updated accumulated incident bonus XP for the current course.
   */
  public recordIncidentResolved(bonusXp: number): number {
    const safeBonus = Number.isFinite(bonusXp) ? Math.max(0, Math.round(bonusXp)) : 0;
    const nextBonus = (this.liveStats.incidentBonusXp ?? 0) + safeBonus;
    this.liveStats = {
      ...this.liveStats,
      incidentBonusXp: nextBonus,
      resolvedIncidentsCount: (this.liveStats.resolvedIncidentsCount ?? 0) + (safeBonus > 0 ? 1 : 0),
    };
    return nextBonus;
  }

  /**
   * Computes final course evaluation, updates totals in storage, and notifies subscribers.
   *
   * @param options Optional overrides/fallbacks reported by the simulation engine summary.
   * @returns Newly computed evaluation alongside the updated persistent profile.
   */
  public finalizeCourse(options?: {
    readonly distanceKmOverride?: number;
    readonly fallbackPunctualityPct?: number;
    readonly fallbackAvgStopErrorM?: number;
    readonly extraOverspeedCount?: number;
  }): ICourseFinalizationResult {
    const prev = this.getProfile();
    const effectiveStats: ICourseLiveStats = {
      ...this.liveStats,
      distanceKm:
        options?.distanceKmOverride !== undefined && options.distanceKmOverride > this.liveStats.distanceKm
          ? options.distanceKmOverride
          : this.liveStats.distanceKm,
      overspeedCount: Math.max(
        this.liveStats.overspeedCount,
        options?.extraOverspeedCount ?? 0,
      ),
    };
    const evaluation = computeCourseEvaluation(
      effectiveStats,
      prev.totalXp,
      options?.fallbackPunctualityPct,
      options?.fallbackAvgStopErrorM,
    );
    const totalXp = prev.totalXp + evaluation.xpEarned;
    const nextProfile: ICareerPersistentProfile = {
      totalDistanceKm: Number((prev.totalDistanceKm + evaluation.distanceKm).toFixed(2)),
      completedCourses: prev.completedCourses + 1,
      totalXp,
      rank: resolveCareerRank(totalXp),
      bestScorePct: Math.max(prev.bestScorePct, evaluation.overallPct),
    };
    this.lastEvaluation = evaluation;
    this.saveProfile(nextProfile);
    return { evaluation, profile: nextProfile };
  }

  /**
   * Clears stored career progress and resets live course counters back to defaults.
   *
   * @returns Clean baseline {@link ICareerPersistentProfile}.
   */
  public resetCareer(): ICareerPersistentProfile {
    this.beginCourse();
    const empty = createEmptyCareerProfile();
    if (this.storage) {
      try {
        this.storage.removeItem(CAREER_STORAGE_KEY);
      } catch {
        // Ignore storage removal errors
      }
    }
    this.emitProfile(empty);
    return empty;
  }
}

/**
 * Shared application singleton backed by browser `localStorage`.
 */
export const sharedCareerManager = new CareerManager();
