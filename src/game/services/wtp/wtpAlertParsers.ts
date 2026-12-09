import type { GameModeId, IStationSpec } from '../../../engine/types';
import { WARSAW_METRO_STATION_KEYWORDS, normalizeStationKey } from './wtpStationCatalog';
import {
  INACTIVE_WTP_GAMEPLAY_EFFECT,
  type IWtpAlert,
  type IWtpGameplayEffect,
  type WtpAlertSeverity,
} from './wtpTypes';

const HTML_ENTITY_MAP: Readonly<Record<string, string>> = {
  '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'", '&apos;': "'", '&nbsp;': ' ',
};

export function stripHtmlAndDecode(raw: string, maxLen = 220): string {
  const withoutCdata = raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/gi, '$1');
  const withoutTags = withoutCdata.replace(/<[^>]*>/g, ' ');
  const decoded = withoutTags.replace(/&(amp|lt|gt|quot|#39|apos|nbsp);/gi, (m) => HTML_ENTITY_MAP[m.toLowerCase()] ?? ' ');
  return decoded.replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

export function validateWtpProxyUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 260) return null;
  if (trimmed.startsWith('/api/')) {
    return trimmed.includes('..') || /[\s<>'"`]/.test(trimmed) ? null : trimmed.replace(/\/+$/, '');
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.username || parsed.password) return null;
    const isHttps = parsed.protocol === 'https:';
    const isLocalHttp = parsed.protocol === 'http:' && (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
    return isHttps || isLocalHttp ? parsed.toString().replace(/\/+$/, '') : null;
  } catch {
    return null;
  }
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
  const matchedStation = WARSAW_METRO_STATION_KEYWORDS.find((st) => norm.includes(normalizeStationKey(st))) ?? null;
  const isMetroRelated = /\bmetro\b|\bmetra\b|\bmetrze\b/i.test(norm) || lines.size > 0 || matchedStation !== null;
  if (isMetroRelated && lines.size === 0) {
    lines.add('M1');
    lines.add('M2');
  }
  return { isMetroRelated, lineIds: Array.from(lines), stationName: matchedStation };
}

function classifyAlertSeverity(text: string): WtpAlertSeverity {
  const norm = normalizeStationKey(text);
  if (/wstrzyman|awaria|zamkniet|ewakuac|nie kursuj|zatrzyman|disrupt|suspend|closed/i.test(norm)) return 'disruption';
  if (/utrudnien|opoznien|zwiekszon|wzmozon|wydluzon|zmian|delay|crowd|warning/i.test(norm)) return 'warning';
  return 'info';
}

function extractPublishedClock(rawDate: string | undefined, fallbackClock: string): string {
  if (!rawDate) return fallbackClock;
  const m = /(\d{1,2}):(\d{2})/.exec(rawDate);
  return m ? `${m[1].padStart(2, '0')}:${m[2]}` : fallbackClock;
}

interface IRawAlertItem { readonly title: string; readonly body: string; readonly pubDate?: string }

function extractRawXmlAlertItems(xmlText: string): IRawAlertItem[] {
  const rawItems: IRawAlertItem[] = [];
  const itemRegex = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
  let match: RegExpExecArray | null;
  while ((match = itemRegex.exec(xmlText)) !== null && rawItems.length < 25) {
    const block = match[1];
    const title = stripHtmlAndDecode((/<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(block)?.[1]) ?? '', 140);
    const body = stripHtmlAndDecode((/<description\b[^>]*>([\s\S]*?)<\/description>/i.exec(block)?.[1]) ?? '', 240);
    const pubDate = (/<pubDate\b[^>]*>([\s\S]*?)<\/pubDate>/i.exec(block)?.[1]) ?? undefined;
    if (title) rawItems.push({ title, body, pubDate });
  }
  return rawItems;
}

function extractRawJsonAlertItems(payload: object): IRawAlertItem[] {
  const obj = payload as { readonly alerts?: unknown; readonly items?: unknown };
  const list = Array.isArray(payload) ? payload : Array.isArray(obj.alerts) ? obj.alerts : Array.isArray(obj.items) ? obj.items : [];
  const out: IRawAlertItem[] = [];
  for (const item of list.slice(0, 25)) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const title = stripHtmlAndDecode(String(rec.title ?? rec.titlePl ?? ''), 140);
    const body = stripHtmlAndDecode(String(rec.body ?? rec.description ?? rec.bodyPl ?? ''), 240);
    const pubDate = typeof rec.publishedAt === 'string' ? rec.publishedAt : typeof rec.pubDate === 'string' ? rec.pubDate : undefined;
    if (title) out.push({ title, body, pubDate });
  }
  return out;
}

export function parseWtpAlertsFeed(payload: string | unknown, fallbackClock = '12:00'): readonly IWtpAlert[] {
  let rawItems: IRawAlertItem[] = [];
  if (typeof payload === 'string') {
    const trimmed = payload.trim();
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try { return parseWtpAlertsFeed(JSON.parse(trimmed), fallbackClock); } catch { return []; }
    }
    rawItems = extractRawXmlAlertItems(trimmed);
  } else if (payload && typeof payload === 'object') {
    rawItems = extractRawJsonAlertItems(payload);
  }
  const alerts: IWtpAlert[] = [];
  rawItems.forEach((item, idx) => {
    const combined = `${item.title} ${item.body}`;
    const rel = detectMetroRelevance(combined);
    if (!rel.isMetroRelated) return;
    alerts.push({
      id: `wtp_live_${idx}_${normalizeStationKey(item.title).slice(0, 20)}`,
      lineIds: rel.lineIds, stationName: rel.stationName, severity: classifyAlertSeverity(combined),
      publishedAtLabel: extractPublishedClock(item.pubDate, fallbackClock),
      titlePl: item.title, titleEn: `WTP Alert: ${item.title}`, bodyPl: item.body || item.title, bodyEn: item.body || item.title, source: 'live_api',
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
  if (!params.applyAlertsToGameplay || params.gameMode === 'exam' || params.gameMode === 'academy' || params.storyScenarioActive) {
    return INACTIVE_WTP_GAMEPLAY_EFFECT;
  }
  const lineKey = params.lineId === 'M1' || params.lineId === 'M1_M2' ? 'M1' : params.lineId === 'M2' ? 'M2' : params.lineId === 'M3' ? 'M3' : null;
  const matching = params.alerts.find((a) => a.severity !== 'info' && (!lineKey || a.lineIds.includes(lineKey)));
  if (!matching) return INACTIVE_WTP_GAMEPLAY_EFFECT;
  const targetNorm = matching.stationName ? normalizeStationKey(matching.stationName) : null;
  const matchedStation = targetNorm
    ? params.stations.find((s) => normalizeStationKey(s.name) === targetNorm || normalizeStationKey(s.name).includes(targetNorm))?.name ?? null
    : null;
  const isDisruption = matching.severity === 'disruption';
  return {
    active: true, alertId: matching.id, affectedStationName: matchedStation,
    waitingPassengerMultiplier: matchedStation ? (isDisruption ? 1.55 : 1.32) : 1.15,
    aiHeadwayMultiplier: isDisruption ? 1.25 : 1.14,
    advisorySpeedLimitKmh: matchedStation && isDisruption ? 50 : null,
    noticePl: matching.titlePl, noticeEn: matching.titleEn,
  };
}
