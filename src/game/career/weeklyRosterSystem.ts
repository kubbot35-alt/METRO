import { WEEKLY_ROSTER_SCHEDULE } from './weeklyRosterCatalog';
import type {
  IWeeklyRosterCompletionOutcome,
  IWeeklyRosterDayResult,
  IWeeklyRosterDaySpec,
  IWeeklyRosterService,
  IWeeklyRosterState,
  RosterDayIndex,
} from './weeklyRosterTypes';

export { WEEKLY_ROSTER_SCHEDULE };

export const WEEKLY_ROSTER_STORAGE_KEY = 'warsaw_metro_weekly_roster_v1';
export const WEEKLY_ROSTER_BONUS_XP = 1500;
export const WEEKLY_ROSTER_MIN_AVG_PCT = 85;

export function getIsoWeekKey(now: Date = new Date()): string {
  const d = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function createEmptyRosterState(weekKey: string = getIsoWeekKey(), completedWeeksCount = 0): IWeeklyRosterState {
  const days: IWeeklyRosterDayResult[] = ([0, 1, 2, 3, 4] as const).map((dayIndex) => ({
    dayIndex,
    completed: false,
    bestRatingPct: 0,
    completedAtIso: null,
  }));
  return { weekKey, days, weeklyBonusClaimed: false, completedWeeksCount };
}

export function computeRosterSummary(state: IWeeklyRosterState): {
  readonly completedDaysCount: number;
  readonly averageRatingPct: number;
  readonly qualifiesForWeeklyReward: boolean;
} {
  const done = state.days.filter((d) => d.completed);
  const avg = done.length > 0 ? Math.round(done.reduce((s, d) => s + d.bestRatingPct, 0) / done.length) : 0;
  return {
    completedDaysCount: done.length,
    averageRatingPct: avg,
    qualifiesForWeeklyReward: done.length === 5 && avg >= WEEKLY_ROSTER_MIN_AVG_PCT,
  };
}

export function sanitizeWeeklyRosterState(raw: unknown): IWeeklyRosterState {
  if (!raw || typeof raw !== 'object') return createEmptyRosterState();
  const obj = raw as Record<string, unknown>;
  const weekKey = typeof obj.weekKey === 'string' && obj.weekKey.length >= 6 ? obj.weekKey : getIsoWeekKey();
  const rawDays = Array.isArray(obj.days) ? obj.days : [];
  const days: IWeeklyRosterDayResult[] = ([0, 1, 2, 3, 4] as const).map((idx) => {
    const entry = rawDays[idx] as Record<string, unknown> | undefined;
    const pct = typeof entry?.bestRatingPct === 'number' ? Math.max(0, Math.min(100, Math.round(entry.bestRatingPct))) : 0;
    return {
      dayIndex: idx,
      completed: Boolean(entry?.completed),
      bestRatingPct: pct,
      completedAtIso: typeof entry?.completedAtIso === 'string' ? entry.completedAtIso : null,
    };
  });
  return {
    weekKey,
    days,
    weeklyBonusClaimed: Boolean(obj.weeklyBonusClaimed),
    completedWeeksCount: typeof obj.completedWeeksCount === 'number' ? Math.max(0, Math.floor(obj.completedWeeksCount)) : 0,
  };
}

export function computeCourseRatingPercent(grade: string, score: number, violations: number): number {
  const base = grade === 'S' ? 98 : grade === 'A' ? 91 : grade === 'B' ? 83 : grade === 'C' ? 72 : 55;
  const bonus = Math.min(4, Math.max(-8, Math.round((score - 250) / 140)));
  return Math.max(25, Math.min(100, base + bonus - violations * 6));
}

export class WeeklyRosterService implements IWeeklyRosterService {
  private readonly storage: Storage | null;

  public constructor(storage?: Storage | null) {
    this.storage = storage !== undefined ? storage : typeof window !== 'undefined' ? window.localStorage : null;
  }

  public getSchedule(): readonly IWeeklyRosterDaySpec[] {
    return WEEKLY_ROSTER_SCHEDULE;
  }

  public loadState(): IWeeklyRosterState {
    if (!this.storage) return createEmptyRosterState();
    try {
      const raw = this.storage.getItem(WEEKLY_ROSTER_STORAGE_KEY);
      if (!raw) return createEmptyRosterState();
      return sanitizeWeeklyRosterState(JSON.parse(raw) as unknown);
    } catch {
      return createEmptyRosterState();
    }
  }

  public saveState(state: IWeeklyRosterState): IWeeklyRosterState {
    const clean = sanitizeWeeklyRosterState(state);
    if (this.storage) {
      try {
        this.storage.setItem(WEEKLY_ROSTER_STORAGE_KEY, JSON.stringify(clean));
      } catch {
        // Ignore storage quota errors
      }
    }
    return clean;
  }

  public recordDayCompletion(dayIndex: RosterDayIndex, ratingPct: number): IWeeklyRosterCompletionOutcome {
    const current = this.loadState();
    const clampedPct = Math.max(0, Math.min(100, Math.round(ratingPct)));
    const nextDays = current.days.map((d) =>
      d.dayIndex === dayIndex
        ? { ...d, completed: true, bestRatingPct: Math.max(d.bestRatingPct, clampedPct), completedAtIso: new Date().toISOString() }
        : d,
    );
    const provisional: IWeeklyRosterState = { ...current, days: nextDays };
    const summary = computeRosterSummary(provisional);
    const awardNow = summary.qualifiesForWeeklyReward && !current.weeklyBonusClaimed;
    const saved = this.saveState({
      ...provisional,
      weeklyBonusClaimed: current.weeklyBonusClaimed || awardNow,
      completedWeeksCount: current.completedWeeksCount + (awardNow ? 1 : 0),
    });
    return {
      state: saved,
      averageRatingPct: summary.averageRatingPct,
      completedDaysCount: summary.completedDaysCount,
      weeklyBonusAwardedNow: awardNow,
      bonusXp: awardNow ? WEEKLY_ROSTER_BONUS_XP : 0,
      unlockedCabDecorNow: awardNow,
    };
  }

  public resetWeek(): IWeeklyRosterState {
    const prev = this.loadState();
    return this.saveState(createEmptyRosterState(getIsoWeekKey(), prev.completedWeeksCount));
  }
}
