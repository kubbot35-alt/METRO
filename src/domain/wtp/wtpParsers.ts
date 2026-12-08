import type { GameModeId, IStationSpec } from '../types';
import {
  WARSAW_METRO_STATION_KEYWORDS,
  normalizeStationKey,
} from './wtpStationCatalog';
import {
  INACTIVE_WTP_GAMEPLAY_EFFECT,
  type IWtpAlert,
  type IWtpGameplayEffect,
  type IWtpSurfaceDeparture,
  type WtpAlertSeverity,
  type WtpTransitMode,
} from './wtpTypes';

const HTML_ENTITY_MAP: Readonly<Record<string, string>> = {
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
  '&apos;': "'",
  '&nbsp;': ' ',
};

export function stripHtmlAndDecode(raw: string, maxLen = 220): string {
  const withoutCdata = raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, '$1');
  const withoutTags = withoutCdata.replace(/<[^>]*>/g, ' ');
  const decoded = withoutTags.replace(/&(amp|lt|gt|quot|#39|apos|nbsp);/gi, (m) => HTML_ENTITY_MAP[m.toLowerCase()] ?? ' ');
  return decoded.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

export function validateWtpProxyUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.length > 260) return null;
  if (trimmed.startsWith('/api/')) {
    if (trimmed.includes('..') || /[\s<>'"`]/.test(trimmed)) return null;
    return trimmed.replace(/\/+$/, '');
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.username || parsed.password) return null;
    const isHttps = parsed.protocol === 'https:';
    const isLocalHttp = parsed.protocol === 'http:'
      && (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
    if (!isHttps && !isLocalHttp) return null;
    return parsed.toString().replace(/\/+$/, '');
  } catch {
    return null;
  }
}

export function parseTimetableClockToMinutes(raw: string): number | null {
  const match = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(raw.trim());
  if (!match) return null;
  const hh = Number.parseInt(match[1], 10);
  const mm = Number.parseInt(match[2], 10);
  if (!Number.isFinite(hh) || !Number.isFinite(mm) || hh > 28 || mm > 59) return null;
  return (hh % 24) * 60 + mm;
}

export function parseWtpTimetableHeadway(json: unknown, currentMinuteOfDay: number): number | null {
  if (!json || typeof json !== 'object') return null;
  const result = (json as { readonly result?: unknown }).result;
  if (!Array.isArray(result) || result.length < 2) return null;
  const minutes: number[] = [];
  for (const row of result) {
    if (!row || typeof row !== 'object') continue;
    const values = (row as { readonly values?: unknown }).values;
    if (!Array.isArray(values)) continue;
    for (const pair of values) {
      if (!pair || typeof pair !== 'object') continue;
      const key = (pair as { readonly key?: unknown }).key;
      const val = (pair as { readonly value?: unknown }).value;
      if (key === 'czas' && typeof val === 'string') {
        const min = parseTimetableClockToMinutes(val);
        if (min !== null) minutes.push(min);
      }
    }
  }
  if (minutes.length < 2) return null;
  const uniqueSorted = Array.from(new Set(minutes)).sort((a, b) => a - b);
  const windowDiffs: number[] = [];
  for (let i = 1; i < uniqueSorted.length; i += 1) {
    const prev = uniqueSorted[i - 1];
    const curr = uniqueSorted[i];
    if (Math.abs(curr - currentMinuteOfDay) <= 45) {
      const diff = curr - prev;
      if (diff >= 1 && diff <= 25) windowDiffs.push(diff);
    }
  }
  const sourceDiffs = windowDiffs.length > 0 ? windowDiffs : uniqueSorted.slice(1).map((v, i) => v - uniqueSorted[i]).filter((d) => d >= 1 && d <= 25);
  if (sourceDiffs.length === 0) return null;
  sourceDiffs.sort((a, b) => a - b);
  const medianMin = sourceDiffs[Math.floor(sourceDiffs.length / 2)];
  return Math.max(120, Math.min(900, Math.round(medianMin * 60)));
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
    if (!row || typeof row !== 'object') continue;
    const values = (row as { readonly values?: unknown }).values;
    if (!Array.isArray(values)) continue;
    let timeStr = '';
    let dest = fallbackDestination;
    for (const pair of values) {
      if (!pair || typeof pair !== 'object') continue;
      const k = (pair as { readonly key?: unknown }).key;
      const v = (pair as { readonly value?: unknown }).value;
      if (k === 'czas' && typeof v === 'string') timeStr = v;
      if (k === 'kierunek' && typeof v === 'string' && v.trim()) dest = stripHtmlAndDecode(v, 36);
    }
    const min = parseTimetableClockToMinutes(timeStr);
    if (min === null) continue;
    let delta = min - currentMinuteOfDay;
    if (delta < -720) delta += 1440;
    if (delta >= 0 && delta <= 45) {
      upcoming.push({
        line,
        mode,
        destination: dest,
        etaMin: Math.max(1, delta),
        clockLabel: `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`,
        source: 'live_api',
      });
    }
  }
  upcoming.sort((a, b) => a.etaMin - b.etaMin);
  return upcoming.slice(0, 2);
}

function detectMetroRelevance(text: string): {
  readonly isMetroRelated: boolean;
  readonly lineIds: readonly ('M1' | 'M2' | 'M3')[];
  readonly stationName: string | null;
} {
  const norm = normalizeStationKey(text);
  const lines = new Set<'M1' | 'M2' | 'M3'>();
  if (/\bm1\b|linii m1|linia m1|kabaty|mlociny/i.test(norm)) lines.add('M1');
  if (/\bm2\b|linii m2|linia m2|bemowo|brodno|karolin/i.test(norm)) lines.add('M2');
  if (/\bm3\b|linii m3|linia m3|goclaw/i.test(norm)) lines.add('M3');
  let matchedStation: string | null = null;
  for (const st of WARSAW_METRO_STATION_KEYWORDS) {
    if (norm.includes(normalizeStationKey(st))) {
      matchedStation = st;
      break;
    }
  }
  const hasMetroWord = /\bmetro\b|\bmetra\b|\bmetrze\b/i.test(norm);
  const isMetroRelated = hasMetroWord || lines.size > 0 || matchedStation !== null;
  if (isMetroRelated && lines.size === 0) {
    lines.add('M1');
    lines.add('M2');
  }
  return { isMetroRelated, lineIds: Array.from(lines), stationName: matchedStation };
}

function classifyAlertSeverity(text: string): WtpAlertSeverity {
  const norm = normalizeStationKey(text);
  if (/wstrzyman|awaria|zamkniet|ewakuac|nie kursuj|zatrzyman|disrupt|suspend|closed/i.test(norm)) {
    return 'disruption';
  }
  if (/utrudnien|opoznien|zwiekszon|wzmozon|wydluzon|zmian|delay|crowd|warning/i.test(norm)) {
    return 'warning';
  }
  return 'info';
}

function extractPublishedClock(rawDate: string | undefined, fallbackClock: string): string {
  if (!rawDate) return fallbackClock;
  const m = /(\d{1,2}):(\d{2})/.exec(rawDate);
  if (m) return `${m[1].padStart(2, '0')}:${m[2]}`;
  return fallbackClock;
}

export function parseWtpAlertsFeed(payload: string | unknown, fallbackClock = '12:00'): readonly IWtpAlert[] {
  const rawItems: Array<{ title: string; body: string; pubDate?: string }> = [];
  if (typeof payload === 'string') {
    const trimmed = payload.trim();
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try {
        return parseWtpAlertsFeed(JSON.parse(trimmed), fallbackClock);
      } catch {
        return [];
      }
    }
    const itemRegex = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
    let match: RegExpExecArray | null;
    while ((match = itemRegex.exec(trimmed)) !== null && rawItems.length < 25) {
      const block = match[1];
      const title = stripHtmlAndDecode((/<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(block)?.[1]) ?? '', 140);
      const body = stripHtmlAndDecode((/<description\b[^>]*>([\s\S]*?)<\/description>/i.exec(block)?.[1]) ?? '', 240);
      const pubDate = (/<pubDate\b[^>]*>([\s\S]*?)<\/pubDate>/i.exec(block)?.[1]) ?? undefined;
      if (title) rawItems.push({ title, body, pubDate });
    }
  } else if (payload && typeof payload === 'object') {
    const list = Array.isArray(payload)
      ? payload
      : Array.isArray((payload as { readonly alerts?: unknown }).alerts)
        ? (payload as { readonly alerts: unknown[] }).alerts
        : Array.isArray((payload as { readonly items?: unknown }).items)
          ? (payload as { readonly items: unknown[] }).items
          : [];
    for (const item of list.slice(0, 25)) {
      if (!item || typeof item !== 'object') continue;
      const rec = item as Record<string, unknown>;
      const title = stripHtmlAndDecode(String(rec.title ?? rec.titlePl ?? ''), 140);
      const body = stripHtmlAndDecode(String(rec.body ?? rec.description ?? rec.bodyPl ?? ''), 240);
      const pubDate = typeof rec.publishedAt === 'string'
        ? rec.publishedAt
        : typeof rec.pubDate === 'string'
          ? rec.pubDate
          : undefined;
      if (title) rawItems.push({ title, body, pubDate });
    }
  }
  const alerts: IWtpAlert[] = [];
  rawItems.forEach((item, idx) => {
    const combined = `${item.title} ${item.body}`;
    const rel = detectMetroRelevance(combined);
    if (!rel.isMetroRelated) return;
    alerts.push({
      id: `wtp_live_${idx}_${normalizeStationKey(item.title).slice(0, 20)}`,
      lineIds: rel.lineIds,
      stationName: rel.stationName,
      severity: classifyAlertSeverity(combined),
      publishedAtLabel: extractPublishedClock(item.pubDate, fallbackClock),
      titlePl: item.title,
      titleEn: `WTP Alert: ${item.title}`,
      bodyPl: item.body || item.title,
      bodyEn: item.body || item.title,
      source: 'live_api',
    });
  });
  return alerts.slice(0, 6);
}

export function resolveActiveWtpGameplayEffect(params: {
  readonly alerts: readonly IWtpAlert[];
  readonly lineId: string;
  readonly stations: readonly IStationSpec[];
  readonly gameMode: GameModeId;
  readonly storyScenarioActive: boolean;
  readonly applyAlertsToGameplay: boolean;
}): IWtpGameplayEffect {
  if (!params.applyAlertsToGameplay) return INACTIVE_WTP_GAMEPLAY_EFFECT;
  // Strictly disabled in Exams, Academy, and Story Scenarios
  if (params.gameMode === 'exam' || params.gameMode === 'academy' || params.storyScenarioActive) {
    return INACTIVE_WTP_GAMEPLAY_EFFECT;
  }
  const lineKey: 'M1' | 'M2' | 'M3' | null =
    params.lineId === 'M1' || params.lineId === 'M1_M2'
      ? 'M1'
      : params.lineId === 'M2'
        ? 'M2'
        : params.lineId === 'M3'
          ? 'M3'
          : null;
  const matching = params.alerts.find((a) => {
    if (a.severity === 'info') return false;
    if (lineKey && !a.lineIds.includes(lineKey)) return false;
    return true;
  });
  if (!matching) return INACTIVE_WTP_GAMEPLAY_EFFECT;
  let matchedStation: string | null = null;
  if (matching.stationName) {
    const targetNorm = normalizeStationKey(matching.stationName);
    const found = params.stations.find((s) => normalizeStationKey(s.name) === targetNorm || normalizeStationKey(s.name).includes(targetNorm));
    matchedStation = found?.name ?? null;
  }
  const isDisruption = matching.severity === 'disruption';
  return {
    active: true,
    alertId: matching.id,
    affectedStationName: matchedStation,
    waitingPassengerMultiplier: matchedStation ? (isDisruption ? 1.55 : 1.32) : 1.15,
    aiHeadwayMultiplier: isDisruption ? 1.25 : 1.14,
    advisorySpeedLimitKmh: matchedStation && isDisruption ? 50 : null,
    noticePl: matching.titlePl,
    noticeEn: matching.titleEn,
  };
}
