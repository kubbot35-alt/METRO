import type { IWtpHeadwaySpec, WtpDataSource, WtpDayType } from './wtpTypes';

export interface IWarsawDateTimeParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly weekday: number; // 0 = Sun, 1 = Mon, ..., 6 = Sat
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
  readonly minuteOfDay: number;
  readonly clockLabel: string;
}

const FIXED_PL_HOLIDAYS = new Set<string>([
  '01-01', '01-06', '05-01', '05-03', '08-15', '11-01', '11-11', '12-25', '12-26',
]);

export function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

function buildFallbackDateParts(now: Date): IWarsawDateTimeParts {
  const hour = now.getHours();
  const minute = now.getMinutes();
  return {
    year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate(),
    weekday: now.getDay(), hour, minute, second: now.getSeconds(),
    minuteOfDay: hour * 60 + minute, clockLabel: `${pad2(hour)}:${pad2(minute)}`,
  };
}

export function getWarsawDateTimeParts(now: Date = new Date()): IWarsawDateTimeParts {
  try {
    const fmt = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Warsaw', year: 'numeric', month: '2-digit', day: '2-digit',
      weekday: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23',
    });
    const parts = fmt.formatToParts(now);
    const get = (type: string): string => parts.find((p) => p.type === type)?.value ?? '';
    const hourRaw = Number.parseInt(get('hour'), 10);
    const hour = Number.isFinite(hourRaw) ? hourRaw % 24 : now.getHours();
    const minute = Number.parseInt(get('minute'), 10) || 0;
    const wdMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    return {
      year: Number.parseInt(get('year'), 10) || now.getUTCFullYear(),
      month: Number.parseInt(get('month'), 10) || (now.getUTCMonth() + 1),
      day: Number.parseInt(get('day'), 10) || now.getUTCDate(),
      weekday: wdMap[get('weekday')] ?? now.getDay(),
      hour, minute, second: Number.parseInt(get('second'), 10) || 0,
      minuteOfDay: hour * 60 + minute, clockLabel: `${pad2(hour)}:${pad2(minute)}`,
    };
  } catch {
    return buildFallbackDateParts(now);
  }
}

export function resolveWtpDayType(parts: IWarsawDateTimeParts): WtpDayType {
  const mmdd = `${pad2(parts.month)}-${pad2(parts.day)}`;
  if (parts.weekday === 0 || FIXED_PL_HOLIDAYS.has(mmdd)) return 'sunday_holiday';
  if (parts.weekday === 6) return 'saturday';
  return 'weekday';
}

export function isWeekendNightMetroRunning(parts: IWarsawDateTimeParts): boolean {
  const isSatOrSunEarly = (parts.weekday === 6 || parts.weekday === 0) && parts.hour >= 0 && parts.hour < 3;
  const isFriOrSatLate = (parts.weekday === 5 || parts.weekday === 6) && parts.hour === 23 && parts.minute >= 45;
  return isSatOrSunEarly || isFriOrSatLate;
}

export function formatHeadwayLabel(headwaySec: number): string {
  const clamped = Math.max(60, Math.round(headwaySec));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return secs >= 10 ? `${mins} min ${secs} s` : `${mins} min`;
}

function resolveWeekdayHeadwaySec(lineId: 'M1' | 'M2' | 'M3', h: number): number {
  if ((h >= 6.5 && h < 9.5) || (h >= 15.0 && h < 19.0)) {
    return lineId === 'M1' ? 140 : lineId === 'M2' ? 170 : 200;
  }
  if (h >= 9.5 && h < 15.0) return lineId === 'M1' ? 240 : lineId === 'M2' ? 270 : 280;
  if (h >= 19.0 && h < 22.0) return lineId === 'M1' ? 330 : lineId === 'M2' ? 360 : 300;
  return lineId === 'M1' ? 480 : 540;
}

function resolveModelHeadwaySec(
  lineId: 'M1' | 'M2' | 'M3',
  parts: IWarsawDateTimeParts,
  dayType: WtpDayType,
): { readonly sec: number; readonly isNight: boolean } {
  const h = parts.hour + parts.minute / 60;
  if (h >= 0.25 && h < 4.9) return { sec: 900, isNight: true };
  if (dayType === 'weekday') return { sec: resolveWeekdayHeadwaySec(lineId, h), isNight: false };
  if (h >= 8.0 && h < 20.5) {
    const sec = dayType === 'saturday'
      ? (lineId === 'M2' ? 330 : 300)
      : (lineId === 'M2' ? 390 : 360);
    return { sec, isNight: false };
  }
  return { sec: 540, isNight: false };
}

export function calibrateAiTrafficFromHeadway(
  lineId: 'M1' | 'M2' | 'M3',
  headwaySec: number,
  dayType: WtpDayType,
  isNightService: boolean,
  source: WtpDataSource,
): IWtpHeadwaySpec {
  const safeSec = Math.max(110, Math.min(960, Math.round(headwaySec)));
  const ratio = Math.max(0, Math.min(1, (safeSec - 140) / (900 - 140)));
  return {
    lineId,
    headwaySec: safeSec,
    headwayLabel: formatHeadwayLabel(safeSec),
    dayType,
    isNightService,
    source,
    activeAiCount: Math.max(2, Math.min(9, Math.round(9 - ratio * 7))),
    trafficSpawnMinSec: Math.round(16 + ratio * 52),
    trafficSpawnMaxSec: Math.round(28 + ratio * 76),
    depotReleaseIntervalSec: Math.round(35 + ratio * 115),
    peakFactor: Math.round((1.5 - ratio * 0.95) * 100) / 100,
  };
}

export function buildWtpHeadwaysForTime(
  parts: IWarsawDateTimeParts,
  liveOverrides?: Partial<Record<'M1' | 'M2' | 'M3', { readonly headwaySec: number; readonly source: WtpDataSource }>>,
): Readonly<Record<'M1' | 'M2' | 'M3', IWtpHeadwaySpec>> {
  const dayType = resolveWtpDayType(parts);
  const lines: readonly ('M1' | 'M2' | 'M3')[] = ['M1', 'M2', 'M3'];
  const result = {} as Record<'M1' | 'M2' | 'M3', IWtpHeadwaySpec>;
  for (const lineId of lines) {
    const model = resolveModelHeadwaySec(lineId, parts, dayType);
    const live = liveOverrides?.[lineId];
    const sec = live && Number.isFinite(live.headwaySec) ? live.headwaySec : model.sec;
    const source: WtpDataSource = live ? live.source : 'offline_model';
    result[lineId] = calibrateAiTrafficFromHeadway(lineId, sec, dayType, model.isNight, source);
  }
  return result;
}
