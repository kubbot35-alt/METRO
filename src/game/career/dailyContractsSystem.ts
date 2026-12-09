import { getDailyContractSpec, type DailyContractMetricId } from './dailyContractsCatalog';
import {
  buildDailyContractViewItems,
  buildFreshDailyContractsForDate,
  DAILY_CONTRACTS_STORAGE_KEY,
  getWarsawDateKey,
  parseDateKeyUtcDay,
  pickDailyContractSpecsForDate,
  sanitizeDailyContractsState,
  type IDailyContractProgressEntry,
  type IDailyContractsState,
  type IDailyContractUpdateResult,
  type IDailyContractViewItem,
} from './dailyContractsTypes';
import {
  JsonStorageRepository,
  type IJsonRepository,
  type IKeyValueStorage,
} from '../persistence/jsonStorageRepository';

export {
  buildDailyContractViewItems,
  buildFreshDailyContractsForDate,
  DAILY_CONTRACTS_STORAGE_KEY,
  getWarsawDateKey,
  pickDailyContractSpecsForDate,
  sanitizeDailyContractsState,
  type IDailyContractProgressEntry,
  type IDailyContractsState,
  type IDailyContractUpdateResult,
  type IDailyContractViewItem,
};

export class DailyContractsService {
  private readonly repo: IJsonRepository<unknown>;

  public constructor(storage?: IKeyValueStorage | null) {
    this.repo = new JsonStorageRepository<unknown>(
      DAILY_CONTRACTS_STORAGE_KEY,
      () => null,
      (raw) => raw,
      storage,
    );
  }

  public load(now: Date = new Date()): IDailyContractsState {
    return sanitizeDailyContractsState(this.repo.load(), now);
  }

  public recordProgress(
    deltas: Partial<Record<DailyContractMetricId, number>>,
    mode: 'add' | 'max' = 'add',
    now: Date = new Date(),
  ): IDailyContractUpdateResult {
    const current = this.load(now);
    const todayKey = getWarsawDateKey(now);
    const newlyCompletedIds: DailyContractMetricId[] = [];
    let xpAwardedNow = 0;

    const updatedContracts = current.contracts.map((entry) => {
      const delta = deltas[entry.id];
      if (typeof delta !== 'number' || !Number.isFinite(delta) || delta <= 0) return entry;
      const nextValRaw = mode === 'max' ? Math.max(entry.currentValue, delta) : entry.currentValue + delta;
      const nextVal = Math.min(entry.targetValue, Number(nextValRaw.toFixed(1)));
      const nowDone = nextVal >= entry.targetValue;
      let xpAwarded = entry.xpAwarded;
      if (nowDone && !entry.completed && !entry.xpAwarded) {
        newlyCompletedIds.push(entry.id);
        xpAwardedNow += getDailyContractSpec(entry.id).rewardXp;
        xpAwarded = true;
      }
      return { ...entry, currentValue: nowDone ? entry.targetValue : nextVal, completed: entry.completed || nowDone, xpAwarded };
    });

    const { streakDays, lastStreakDate } = this.resolveStreak(current, todayKey, newlyCompletedIds.length > 0);
    const nextState: IDailyContractsState = {
      dateKeyWarsaw: todayKey,
      contracts: updatedContracts,
      streakDays,
      lastStreakDateWarsaw: lastStreakDate,
      totalCompletedAllTime: current.totalCompletedAllTime + newlyCompletedIds.length,
    };
    this.repo.save(nextState);
    return { state: nextState, newlyCompletedIds, xpAwardedNow };
  }

  private resolveStreak(
    current: IDailyContractsState,
    todayKey: string,
    hasNewCompletion: boolean,
  ): { readonly streakDays: number; readonly lastStreakDate: string | null } {
    if (!hasNewCompletion || current.lastStreakDateWarsaw === todayKey) {
      return { streakDays: current.streakDays, lastStreakDate: current.lastStreakDateWarsaw };
    }
    const gap = current.lastStreakDateWarsaw
      ? parseDateKeyUtcDay(todayKey) - parseDateKeyUtcDay(current.lastStreakDateWarsaw)
      : 99;
    return { streakDays: gap === 1 ? current.streakDays + 1 : 1, lastStreakDate: todayKey };
  }

  public reset(now: Date = new Date()): IDailyContractsState {
    const fresh = buildFreshDailyContractsForDate(getWarsawDateKey(now));
    this.repo.save(fresh);
    return fresh;
  }
}
