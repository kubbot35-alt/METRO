import {
  DAILY_CONTRACTS_POOL,
  getDailyContractSpec,
  type DailyContractMetricId,
  type IDailyContractSpec,
} from './dailyContractsCatalog';
import {
  JsonStorageRepository,
  type IJsonRepository,
  type IKeyValueStorage,
} from './persistence/jsonStorageRepository';

export const DAILY_CONTRACTS_STORAGE_KEY = 'warsaw_metro_daily_contracts_v1';

export interface IDailyContractProgressEntry {
  readonly id: DailyContractMetricId;
  readonly currentValue: number;
  readonly targetValue: number;
  readonly completed: boolean;
  readonly xpAwarded: boolean;
}

export interface IDailyContractsState {
  readonly dateKeyWarsaw: string;
  readonly contracts: readonly IDailyContractProgressEntry[];
  readonly streakDays: number;
  readonly lastStreakDateWarsaw: string | null;
  readonly totalCompletedAllTime: number;
}

export interface IDailyContractViewItem {
  readonly spec: IDailyContractSpec;
  readonly entry: IDailyContractProgressEntry;
  readonly progressPercent: number;
}

export interface IDailyContractUpdateResult {
  readonly state: IDailyContractsState;
  readonly newlyCompletedIds: readonly DailyContractMetricId[];
  readonly xpAwardedNow: number;
}

export function getWarsawDateKey(now: Date = new Date()): string {
  try {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Warsaw',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(now);
    const y = parts.find((p) => p.type === 'year')?.value ?? '2026';
    const m = parts.find((p) => p.type === 'month')?.value ?? '01';
    const d = parts.find((p) => p.type === 'day')?.value ?? '01';
    return `${y}-${m}-${d}`;
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

function parseDateKeyUtcDay(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map((n) => Number(n));
  if (!Number.isFinite(y) || !Number.isFinite(m) || !Number.isFinite(d)) return 0;
  return Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
}

function hashWarsawDateSeed(dateKey: string): number {
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i += 1) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function pickDailyContractSpecsForDate(dateKeyWarsaw: string): readonly IDailyContractSpec[] {
  const pool = [...DAILY_CONTRACTS_POOL];
  let seed = hashWarsawDateSeed(dateKeyWarsaw);
  const picked: IDailyContractSpec[] = [];
  while (picked.length < 3 && pool.length > 0) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const idx = seed % pool.length;
    picked.push(pool.splice(idx, 1)[0]);
  }
  return picked;
}

export function buildFreshDailyContractsForDate(
  dateKeyWarsaw: string,
  prevStreakDays = 0,
  lastStreakDateWarsaw: string | null = null,
  totalCompletedAllTime = 0,
): IDailyContractsState {
  const specs = pickDailyContractSpecsForDate(dateKeyWarsaw);
  let effectiveStreak = prevStreakDays;
  if (lastStreakDateWarsaw) {
    const gap = parseDateKeyUtcDay(dateKeyWarsaw) - parseDateKeyUtcDay(lastStreakDateWarsaw);
    if (gap > 1) effectiveStreak = 0;
  }
  return {
    dateKeyWarsaw,
    contracts: specs.map((spec) => ({
      id: spec.id,
      currentValue: 0,
      targetValue: spec.targetValue,
      completed: false,
      xpAwarded: false,
    })),
    streakDays: Math.max(0, Math.round(effectiveStreak)),
    lastStreakDateWarsaw,
    totalCompletedAllTime: Math.max(0, Math.round(totalCompletedAllTime)),
  };
}

export function sanitizeDailyContractsState(raw: unknown, now: Date = new Date()): IDailyContractsState {
  const todayKey = getWarsawDateKey(now);
  if (!raw || typeof raw !== 'object') {
    return buildFreshDailyContractsForDate(todayKey);
  }
  const obj = raw as Record<string, unknown>;
  const savedDate = typeof obj.dateKeyWarsaw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.dateKeyWarsaw)
    ? obj.dateKeyWarsaw
    : todayKey;
  const streakDays = typeof obj.streakDays === 'number' && Number.isFinite(obj.streakDays) && obj.streakDays >= 0
    ? Math.round(obj.streakDays)
    : 0;
  const lastStreakDate = typeof obj.lastStreakDateWarsaw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(obj.lastStreakDateWarsaw)
    ? obj.lastStreakDateWarsaw
    : null;
  const totalAllTime = typeof obj.totalCompletedAllTime === 'number' && Number.isFinite(obj.totalCompletedAllTime) && obj.totalCompletedAllTime >= 0
    ? Math.round(obj.totalCompletedAllTime)
    : 0;

  if (savedDate !== todayKey) {
    return buildFreshDailyContractsForDate(todayKey, streakDays, lastStreakDate, totalAllTime);
  }
  const expectedSpecs = pickDailyContractSpecsForDate(todayKey);
  const rawList = Array.isArray(obj.contracts) ? obj.contracts : [];
  const contracts: IDailyContractProgressEntry[] = expectedSpecs.map((spec) => {
    const found = rawList.find((item) => item && typeof item === 'object' && (item as Record<string, unknown>).id === spec.id) as Record<string, unknown> | undefined;
    const val = found && typeof found.currentValue === 'number' && Number.isFinite(found.currentValue) && found.currentValue >= 0
      ? Math.min(spec.targetValue, Number(found.currentValue.toFixed(1)))
      : 0;
    const completed = Boolean(found?.completed) || val >= spec.targetValue;
    return {
      id: spec.id,
      currentValue: completed ? spec.targetValue : val,
      targetValue: spec.targetValue,
      completed,
      xpAwarded: Boolean(found?.xpAwarded),
    };
  });
  return {
    dateKeyWarsaw: todayKey,
    contracts,
    streakDays,
    lastStreakDateWarsaw: lastStreakDate,
    totalCompletedAllTime: totalAllTime,
  };
}

export function buildDailyContractViewItems(state: IDailyContractsState): readonly IDailyContractViewItem[] {
  return state.contracts.map((entry) => {
    const spec = getDailyContractSpec(entry.id);
    const progressPercent = entry.targetValue > 0
      ? Math.min(100, Math.round((entry.currentValue / entry.targetValue) * 100))
      : 0;
    return { spec, entry, progressPercent };
  });
}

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
      return {
        ...entry,
        currentValue: nowDone ? entry.targetValue : nextVal,
        completed: entry.completed || nowDone,
        xpAwarded,
      };
    });

    let streakDays = current.streakDays;
    let lastStreakDate = current.lastStreakDateWarsaw;
    if (newlyCompletedIds.length > 0 && lastStreakDate !== todayKey) {
      const gap = lastStreakDate ? parseDateKeyUtcDay(todayKey) - parseDateKeyUtcDay(lastStreakDate) : 99;
      streakDays = gap === 1 ? streakDays + 1 : 1;
      lastStreakDate = todayKey;
    }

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

  public reset(now: Date = new Date()): IDailyContractsState {
    const fresh = buildFreshDailyContractsForDate(getWarsawDateKey(now));
    this.repo.save(fresh);
    return fresh;
  }
}
