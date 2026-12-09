import { DAILY_SHIFT_STORAGE_KEY, type IDailyShiftStreakState } from './careerBackupTypes';
import { JsonStorageRepository, type IJsonRepository, type IKeyValueStorage } from '../persistence/jsonStorageRepository';
import type { MetroLineId, TimeOfDayId, TrainModelId, WeatherModeId } from '../../engine/types';

export interface IDailyShiftAssignment {
  readonly dateIso: string;
  readonly lineId: MetroLineId;
  readonly trainModelId: TrainModelId;
  readonly timeOfDayId: TimeOfDayId;
  readonly weatherMode: WeatherModeId;
  readonly xpBonusMultiplier: number;
  readonly titlePl: string;
  readonly titleEn: string;
}

export interface IDailyShiftService {
  loadStreak(): IDailyShiftStreakState;
  recordCompletion(date?: Date): IDailyShiftStreakState;
}

const DAILY_LINES: readonly MetroLineId[] = ['M1', 'M2', 'M3', 'M1_M2'];
const DAILY_TRAINS: readonly TrainModelId[] = ['varsovia', 'alstom', 'inspiro', 'seria81'];
const DAILY_TIMES: readonly TimeOfDayId[] = ['rush', 'midday', 'sunset', 'evening', 'night_service'];
const DAILY_WEATHERS: readonly WeatherModeId[] = ['clear', 'rain', 'snow', 'dynamic'];

export function formatUtcDateIso(date: Date = new Date()): string {
  return date.toISOString().slice(0, 10);
}

function hashDateSeed(dateIso: string): number {
  let acc = 0;
  for (let i = 0; i < dateIso.length; i += 1) {
    acc = (acc * 31 + dateIso.charCodeAt(i)) >>> 0;
  }
  return acc;
}

export function getDailyShiftAssignment(date: Date = new Date()): IDailyShiftAssignment {
  const dateIso = formatUtcDateIso(date);
  const seed = hashDateSeed(dateIso);
  const lineId = DAILY_LINES[seed % DAILY_LINES.length];
  const trainModelId = DAILY_TRAINS[Math.floor(seed / 3) % DAILY_TRAINS.length];
  const timeOfDayId = DAILY_TIMES[Math.floor(seed / 7) % DAILY_TIMES.length];
  const weatherMode = DAILY_WEATHERS[Math.floor(seed / 13) % DAILY_WEATHERS.length];
  return {
    dateIso,
    lineId,
    trainModelId,
    timeOfDayId,
    weatherMode,
    xpBonusMultiplier: 2.0,
    titlePl: `Zmiana Dnia · ${dateIso}`,
    titleEn: `Daily Shift · ${dateIso}`,
  };
}

function sanitizeDailyStreak(raw: unknown): IDailyShiftStreakState {
  if (!raw || typeof raw !== 'object') {
    return { streakDays: 0, lastCompletedDateIso: null };
  }
  const obj = raw as Record<string, unknown>;
  const streak = typeof obj.streakDays === 'number' && Number.isFinite(obj.streakDays) && obj.streakDays >= 0
    ? Math.round(obj.streakDays)
    : 0;
  return {
    streakDays: streak,
    lastCompletedDateIso: typeof obj.lastCompletedDateIso === 'string' ? obj.lastCompletedDateIso : null,
  };
}

function dayDiffUtc(prevIso: string, currIso: string): number {
  const prevMs = Date.parse(`${prevIso}T00:00:00Z`);
  const currMs = Date.parse(`${currIso}T00:00:00Z`);
  if (!Number.isFinite(prevMs) || !Number.isFinite(currMs)) return 99;
  return Math.round((currMs - prevMs) / 86_400_000);
}

export function computeNextDailyStreak(prev: IDailyShiftStreakState, todayIso: string): IDailyShiftStreakState {
  if (prev.lastCompletedDateIso === todayIso) {
    return prev;
  }
  const diff = prev.lastCompletedDateIso ? dayDiffUtc(prev.lastCompletedDateIso, todayIso) : 99;
  return {
    streakDays: diff === 1 ? prev.streakDays + 1 : 1,
    lastCompletedDateIso: todayIso,
  };
}

export class DailyShiftService implements IDailyShiftService {
  private readonly repo: IJsonRepository<IDailyShiftStreakState>;

  public constructor(storage?: IKeyValueStorage | null) {
    this.repo = new JsonStorageRepository<IDailyShiftStreakState>(
      DAILY_SHIFT_STORAGE_KEY,
      () => ({ streakDays: 0, lastCompletedDateIso: null }),
      sanitizeDailyStreak,
      storage,
    );
  }

  public loadStreak(): IDailyShiftStreakState {
    return this.repo.load();
  }

  public recordCompletion(date: Date = new Date()): IDailyShiftStreakState {
    const next = computeNextDailyStreak(this.loadStreak(), formatUtcDateIso(date));
    return this.repo.save(next);
  }
}
