import type { IKeyValueStorage } from '../../persistence/jsonStorageRepository';
import { parseWtpAlertsFeed, parseWtpTimetableHeadway } from './wtpParsers';
import {
  buildAllHubTransfersMap,
  buildOfflineSimulatedWtpAlerts,
  buildWtpHeadwaysForTime,
  buildWtpLineStatuses,
  getWarsawDateTimeParts,
  isWeekendNightMetroRunning,
  resolveWtpDayType,
} from './wtpScheduleModel';
import { WTP_METRO_API_STOPS } from './wtpStationCatalog';
import {
  DEFAULT_WTP_CONFIG,
  INACTIVE_WTP_GAMEPLAY_EFFECT,
  type IWtpAlert,
  type IWtpConfig,
  type IWtpLiveSnapshot,
  type WtpConnectionStatus,
  type WtpDataSource,
} from './wtpTypes';

export const WTP_CONFIG_STORAGE_KEY = 'warsaw_metro_wtp_sync_v1';
export const WTP_FETCH_TIMEOUT_MS = 4500;
export const WTP_TIMETABLE_CACHE_MS = 60_000;
export const WTP_ALERTS_CACHE_MS = 120_000;
export const WTP_FAILURE_BACKOFF_MS = 5 * 60_000;
export const WTP_HYBRID_CACHE_TTL_MS = 15 * 60_000;

const UM_WARSZAWA_TIMETABLE_ENDPOINT = 'https://api.um.warszawa.pl/api/action/dbtimetable_get/';
const UM_WARSZAWA_TIMETABLE_RESOURCE_ID = 'e923fa0e-d96c-43f9-ae6e-60518c9f3238';

export type WtpFetchFn = (input: string, init?: RequestInit) => Promise<Response>;

export interface IWtpLiveServiceOptions {
  readonly fetchFn?: WtpFetchFn;
  readonly storage?: IKeyValueStorage | null;
  readonly nowProvider?: () => Date;
  readonly autoPolling?: boolean;
}

export interface IWtpLiveService {
  getConfig(): IWtpConfig;
  updateConfig(patch: Partial<IWtpConfig>): IWtpConfig;
  getSnapshot(): IWtpLiveSnapshot;
  subscribe(listener: (snapshot: IWtpLiveSnapshot) => void): () => void;
  syncNow(force?: boolean): Promise<IWtpLiveSnapshot>;
  testConnection(): Promise<IWtpLiveSnapshot>;
  cancelActiveRequests(): void;
  dispose(): void;
}

export function sanitizeWtpConfig(raw: unknown): IWtpConfig {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_WTP_CONFIG };
  const obj = raw as Record<string, unknown>;
  return {
    enabled: typeof obj.enabled === 'boolean' ? obj.enabled : DEFAULT_WTP_CONFIG.enabled,
    apiKey: typeof obj.apiKey === 'string' ? obj.apiKey.trim().slice(0, 128) : '',
    proxyUrl: typeof obj.proxyUrl === 'string' ? obj.proxyUrl.trim().slice(0, 260) : '',
    applyAlertsToGameplay: typeof obj.applyAlertsToGameplay === 'boolean' ? obj.applyAlertsToGameplay : DEFAULT_WTP_CONFIG.applyAlertsToGameplay,
    offlineSimulatedAlerts: typeof obj.offlineSimulatedAlerts === 'boolean' ? obj.offlineSimulatedAlerts : DEFAULT_WTP_CONFIG.offlineSimulatedAlerts,
  };
}

export function formatSyncTimeLabel(tsMs: number | null): string {
  if (tsMs === null) return '--:--';
  const parts = getWarsawDateTimeParts(new Date(tsMs));
  return `${parts.clockLabel}:${String(parts.second).padStart(2, '0')}`;
}

export function composeWtpSnapshot(params: {
  readonly now: Date;
  readonly status: WtpConnectionStatus;
  readonly config: IWtpConfig;
  readonly lastSuccessLiveMs: number | null;
  readonly lastErrorCode: string | null;
  readonly cachedLiveHeadways: Partial<Record<'M1' | 'M2' | 'M3', { readonly headwaySec: number; readonly source: WtpDataSource }>>;
  readonly cachedLiveAlerts: readonly IWtpAlert[];
}): IWtpLiveSnapshot {
  const parts = getWarsawDateTimeParts(params.now);
  const useLive = params.status === 'online' || params.status === 'hybrid_cache';
  const overrides: Partial<Record<'M1' | 'M2' | 'M3', { readonly headwaySec: number; readonly source: WtpDataSource }>> = {};
  if (useLive) {
    for (const k of ['M1', 'M2', 'M3'] as const) {
      const item = params.cachedLiveHeadways[k];
      if (item) overrides[k] = { headwaySec: item.headwaySec, source: params.status === 'hybrid_cache' ? 'cache' : 'live_api' };
    }
  }
  const headwaysByLine = buildWtpHeadwaysForTime(parts, overrides);
  const alerts = params.cachedLiveAlerts.length > 0 && useLive
    ? params.cachedLiveAlerts
    : buildOfflineSimulatedWtpAlerts(parts, params.config.offlineSimulatedAlerts);
  const syncMs = params.status === 'online' ? params.lastSuccessLiveMs : (params.config.enabled ? params.now.getTime() : null);
  return {
    status: params.status, enabled: params.config.enabled, applyAlertsToGameplay: params.config.applyAlertsToGameplay,
    lastSyncMs: syncMs, lastSyncLabel: formatSyncTimeLabel(syncMs), lastErrorCode: params.status === 'online' ? null : params.lastErrorCode,
    warsawClockLabel: parts.clockLabel, warsawMinuteOfDay: parts.minuteOfDay, dayType: resolveWtpDayType(parts),
    isNightMetroWindow: isWeekendNightMetroRunning(parts), headwaysByLine, lineStatuses: buildWtpLineStatuses(headwaysByLine, alerts),
    alerts, transfersByStation: buildAllHubTransfersMap(parts), activeGameplayEffect: INACTIVE_WTP_GAMEPLAY_EFFECT,
  };
}

export async function fetchWithWtpTimeout(
  fetchFn: WtpFetchFn | null,
  activeControllers: Set<AbortController>,
  url: string,
): Promise<{ readonly ok: boolean; readonly response?: Response; readonly errorCode: string | null }> {
  if (!fetchFn) return { ok: false, errorCode: 'NO_FETCH' };
  const ctrl = new AbortController();
  activeControllers.add(ctrl);
  const timer = setTimeout(() => ctrl.abort(), WTP_FETCH_TIMEOUT_MS);
  try {
    const res = await fetchFn(url, {
      method: 'GET',
      signal: ctrl.signal,
      headers: { Accept: 'application/json, application/rss+xml, text/xml, text/plain' },
    });
    if (res.status === 429) return { ok: false, errorCode: 'HTTP_429' };
    if (!res.ok) return { ok: false, errorCode: `HTTP_${res.status}` };
    return { ok: true, response: res, errorCode: null };
  } catch (err) {
    return { ok: false, errorCode: err instanceof Error && err.name === 'AbortError' ? 'TIMEOUT' : 'CORS_OR_OFFLINE' };
  } finally {
    clearTimeout(timer);
    activeControllers.delete(ctrl);
  }
}

export async function fetchWtpTimetableHeadways(
  fetchFn: WtpFetchFn | null,
  activeControllers: Set<AbortController>,
  now: Date,
  apiKey: string,
  validProxy: string | null,
): Promise<{
  readonly success: boolean;
  readonly errorCode: string | null;
  readonly updates: Partial<Record<'M1' | 'M2' | 'M3', { readonly headwaySec: number; readonly source: WtpDataSource }>>;
}> {
  const parts = getWarsawDateTimeParts(now);
  const refs = [WTP_METRO_API_STOPS[0], WTP_METRO_API_STOPS[2]];
  const updates: Partial<Record<'M1' | 'M2' | 'M3', { readonly headwaySec: number; readonly source: WtpDataSource }>> = {};
  let gotAny = false;
  let lastErr: string | null = null;
  for (const ref of refs) {
    const baseQuery = `busstopId=${encodeURIComponent(ref.busstopId)}&busstopNr=${encodeURIComponent(ref.busstopNr)}&line=${encodeURIComponent(ref.apiLine)}`;
    const url = validProxy
      ? `${validProxy}?action=timetable&${baseQuery}${apiKey ? `&apikey=${encodeURIComponent(apiKey)}` : ''}`
      : `${UM_WARSZAWA_TIMETABLE_ENDPOINT}?id=${UM_WARSZAWA_TIMETABLE_RESOURCE_ID}&${baseQuery}&apikey=${encodeURIComponent(apiKey)}`;
    const res = await fetchWithWtpTimeout(fetchFn, activeControllers, url);
    if (!res.ok || !res.response) { lastErr = res.errorCode; continue; }
    try {
      const headwaySec = parseWtpTimetableHeadway(await res.response.json(), parts.minuteOfDay);
      if (headwaySec !== null) {
        updates[ref.lineId] = { headwaySec, source: 'live_api' };
        gotAny = true;
      }
    } catch { lastErr = 'INVALID_JSON'; }
  }
  return { success: gotAny, errorCode: gotAny ? null : lastErr, updates };
}

export async function fetchWtpLiveAlerts(
  fetchFn: WtpFetchFn | null,
  activeControllers: Set<AbortController>,
  now: Date,
  validProxy: string,
): Promise<{ readonly success: boolean; readonly errorCode: string | null; readonly alerts?: readonly IWtpAlert[] }> {
  const parts = getWarsawDateTimeParts(now);
  const res = await fetchWithWtpTimeout(fetchFn, activeControllers, `${validProxy}?action=alerts`);
  if (!res.ok || !res.response) return { success: false, errorCode: res.errorCode };
  try {
    return { success: true, errorCode: null, alerts: parseWtpAlertsFeed(await res.response.text(), parts.clockLabel) };
  } catch {
    return { success: false, errorCode: 'INVALID_ALERTS' };
  }
}
