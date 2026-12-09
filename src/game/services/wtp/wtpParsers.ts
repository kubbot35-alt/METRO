import {
  parseWtpAlertsFeed,
  resolveActiveWtpGameplayEffect,
  stripHtmlAndDecode,
  validateWtpProxyUrl,
} from './wtpAlertParsers';
import type { IWtpSurfaceDeparture, WtpTransitMode } from './wtpTypes';

export {
  parseWtpAlertsFeed,
  resolveActiveWtpGameplayEffect,
  stripHtmlAndDecode,
  validateWtpProxyUrl,
};

export function parseTimetableClockToMinutes(raw: string): number | null {
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(raw.trim());
  if (!match) return null;
  const hh = Number.parseInt(match[1], 10);
  const mm = Number.parseInt(match[2], 10);
  if (!Number.isFinite(hh) || !Number.isFinite(mm) || hh > 28 || mm > 59) return null;
  return (hh % 24) * 60 + mm;
}

function extractTimetableMinutes(result: readonly unknown[]): number[] {
  const minutes: number[] = [];
  for (const row of result) {
    if (!row || typeof row !== 'object') continue;
    const values = (row as { readonly values?: unknown }).values;
    if (!Array.isArray(values)) continue;
    for (const pair of values) {
      if (!pair || typeof pair !== 'object') continue;
      const rec = pair as { readonly key?: unknown; readonly value?: unknown };
      if (rec.key === 'czas' && typeof rec.value === 'string') {
        const min = parseTimetableClockToMinutes(rec.value);
        if (min !== null) minutes.push(min);
      }
    }
  }
  return minutes;
}

export function parseWtpTimetableHeadway(json: unknown, currentMinuteOfDay: number): number | null {
  if (!json || typeof json !== 'object') return null;
  const result = (json as { readonly result?: unknown }).result;
  if (!Array.isArray(result) || result.length < 2) return null;
  const minutes = extractTimetableMinutes(result);
  if (minutes.length < 2) return null;
  const uniqueSorted = Array.from(new Set(minutes)).sort((a, b) => a - b);
  const windowDiffs: number[] = [];
  for (let i = 1; i < uniqueSorted.length; i += 1) {
    const diff = uniqueSorted[i] - uniqueSorted[i - 1];
    if (Math.abs(uniqueSorted[i] - currentMinuteOfDay) <= 45 && diff >= 1 && diff <= 25) windowDiffs.push(diff);
  }
  const sourceDiffs = windowDiffs.length > 0
    ? windowDiffs
    : uniqueSorted.slice(1).map((v, i) => v - uniqueSorted[i]).filter((d) => d >= 1 && d <= 25);
  if (sourceDiffs.length === 0) return null;
  sourceDiffs.sort((a, b) => a - b);
  return Math.max(120, Math.min(900, Math.round(sourceDiffs[Math.floor(sourceDiffs.length / 2)] * 60)));
}

function extractSurfaceRow(
  row: unknown,
  line: string,
  mode: WtpTransitMode,
  fallbackDestination: string,
  currentMinuteOfDay: number,
): IWtpSurfaceDeparture | null {
  if (!row || typeof row !== 'object') return null;
  const values = (row as { readonly values?: unknown }).values;
  if (!Array.isArray(values)) return null;
  let timeStr = '';
  let dest = fallbackDestination;
  for (const pair of values) {
    if (!pair || typeof pair !== 'object') continue;
    const rec = pair as { readonly key?: unknown; readonly value?: unknown };
    if (rec.key === 'czas' && typeof rec.value === 'string') timeStr = rec.value;
    if (rec.key === 'kierunek' && typeof rec.value === 'string' && rec.value.trim()) dest = stripHtmlAndDecode(rec.value, 36);
  }
  const min = parseTimetableClockToMinutes(timeStr);
  if (min === null) return null;
  let delta = min - currentMinuteOfDay;
  if (delta < -720) delta += 1440;
  if (delta < 0 || delta > 45) return null;
  return {
    line, mode, destination: dest, etaMin: Math.max(1, delta),
    clockLabel: `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`,
    source: 'live_api',
  };
}

export function parseWtpSurfaceDepartures(
  json: unknown,
  line: string,
  mode: WtpTransitMode,
  fallbackDestination: string,
  currentMinuteOfDay: number,
): readonly IWtpSurfaceDeparture[] {
  if (!json || typeof json !== 'object') return [];
  const result = (json as { readonly result?: unknown }).result;
  if (!Array.isArray(result)) return [];
  const upcoming: IWtpSurfaceDeparture[] = [];
  for (const row of result) {
    const dep = extractSurfaceRow(row, line, mode, fallbackDestination, currentMinuteOfDay);
    if (dep) upcoming.push(dep);
  }
  upcoming.sort((a, b) => a.etaMin - b.etaMin);
  return upcoming.slice(0, 2);
}
