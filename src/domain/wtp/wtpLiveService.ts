import { parseWtpAlertsFeed, parseWtpTimetableHeadway, validateWtpProxyUrl } from './wtpParsers';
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
  readonly storage?: Pick<Storage, 'getItem' | 'setItem'> | null;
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

function resolveDefaultStorage(): Pick<Storage, 'getItem' | 'setItem'> | null {
  try {
    return typeof window !== 'undefined' && window.localStorage ? window.localStorage : null;
  } catch {
    return null;
  }
}

function sanitizeWtpConfig(raw: unknown): IWtpConfig {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_WTP_CONFIG };
  const obj = raw as Record<string, unknown>;
  return {
    enabled: typeof obj.enabled === 'boolean' ? obj.enabled : DEFAULT_WTP_CONFIG.enabled,
    apiKey: typeof obj.apiKey === 'string' ? obj.apiKey.trim().slice(0, 128) : '',
    proxyUrl: typeof obj.proxyUrl === 'string' ? obj.proxyUrl.trim().slice(0, 260) : '',
    applyAlertsToGameplay: typeof obj.applyAlertsToGameplay === 'boolean'
      ? obj.applyAlertsToGameplay
      : DEFAULT_WTP_CONFIG.applyAlertsToGameplay,
    offlineSimulatedAlerts: typeof obj.offlineSimulatedAlerts === 'boolean'
      ? obj.offlineSimulatedAlerts
      : DEFAULT_WTP_CONFIG.offlineSimulatedAlerts,
  };
}

function formatSyncTimeLabel(tsMs: number | null): string {
  if (tsMs === null) return '--:--';
  const parts = getWarsawDateTimeParts(new Date(tsMs));
  return `${parts.clockLabel}:${String(parts.second).padStart(2, '0')}`;
}

export class WtpLiveService implements IWtpLiveService {
  private readonly fetchFn: WtpFetchFn | null;
  private readonly storage: Pick<Storage, 'getItem' | 'setItem'> | null;
  private readonly nowProvider: () => Date;
  private readonly autoPolling: boolean;
  private readonly listeners = new Set<(snapshot: IWtpLiveSnapshot) => void>();
  private readonly activeControllers = new Set<AbortController>();
  private config: IWtpConfig;
  private snapshot: IWtpLiveSnapshot;
  private pollTimerId: ReturnType<typeof setInterval> | null = null;
  private lastTimetableFetchMs = 0;
  private lastAlertsFetchMs = 0;
  private lastSuccessLiveMs: number | null = null;
  private nextRetryAllowedMs = 0;
  private cachedLiveHeadways: Partial<Record<'M1' | 'M2' | 'M3', { readonly headwaySec: number; readonly source: WtpDataSource }>> = {};
  private cachedLiveAlerts: readonly IWtpAlert[] = [];
  private lastErrorCode: string | null = null;
  private disposed = false;

  public constructor(options: IWtpLiveServiceOptions = {}) {
    this.fetchFn = options.fetchFn ?? (typeof fetch === 'function' ? fetch.bind(globalThis) : null);
    this.storage = options.storage !== undefined ? options.storage : resolveDefaultStorage();
    this.nowProvider = options.nowProvider ?? (() => new Date());
    this.autoPolling = options.autoPolling ?? true;
    this.config = this.loadConfig();
    this.snapshot = this.composeSnapshot(this.config.enabled ? 'offline_fallback' : 'disabled');
    if (this.config.enabled && this.autoPolling) {
      this.startPolling();
    }
  }

  public getConfig(): IWtpConfig {
    return this.config;
  }

  public updateConfig(patch: Partial<IWtpConfig>): IWtpConfig {
    const prevEnabled = this.config.enabled;
    const prevKey = this.config.apiKey;
    const prevProxy = this.config.proxyUrl;
    this.config = sanitizeWtpConfig({ ...this.config, ...patch });
    this.saveConfig(this.config);
    const credsChanged = prevKey !== this.config.apiKey || prevProxy !== this.config.proxyUrl;
    if (credsChanged) {
      this.nextRetryAllowedMs = 0;
      this.lastTimetableFetchMs = 0;
      this.lastAlertsFetchMs = 0;
    }
    if (!this.config.enabled) {
      this.cancelActiveRequests();
      this.stopPolling();
      this.snapshot = this.composeSnapshot('disabled');
      this.emit();
      return this.config;
    }
    this.snapshot = this.composeSnapshot(this.resolveCurrentFallbackStatus());
    this.emit();
    if (!prevEnabled || credsChanged) {
      if (this.autoPolling) this.startPolling();
      void this.syncNow(credsChanged);
    }
    return this.config;
  }

  public getSnapshot(): IWtpLiveSnapshot {
    return this.snapshot;
  }

  public subscribe(listener: (snapshot: IWtpLiveSnapshot) => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  public cancelActiveRequests(): void {
    for (const ctrl of this.activeControllers) {
      try {
        ctrl.abort();
      } catch {
        // Ignore abort errors on already completed controllers
      }
    }
    this.activeControllers.clear();
  }

  public async testConnection(): Promise<IWtpLiveSnapshot> {
    this.nextRetryAllowedMs = 0;
    this.lastTimetableFetchMs = 0;
    this.lastAlertsFetchMs = 0;
    return this.syncNow(true);
  }

  public async syncNow(force = false): Promise<IWtpLiveSnapshot> {
    if (this.disposed) return this.snapshot;
    if (!this.config.enabled) {
      this.snapshot = this.composeSnapshot('disabled');
      this.emit();
      return this.snapshot;
    }
    const nowMs = this.nowProvider().getTime();
    const validProxy = validateWtpProxyUrl(this.config.proxyUrl);
    const hasApiKey = this.config.apiKey.trim().length > 0;
    if (!this.fetchFn || (!hasApiKey && !validProxy)) {
      this.lastErrorCode = hasApiKey || validProxy ? 'NO_FETCH' : 'NO_API_KEY';
      this.snapshot = this.composeSnapshot('offline_fallback');
      this.emit();
      return this.snapshot;
    }
    if (!force && nowMs < this.nextRetryAllowedMs) {
      this.snapshot = this.composeSnapshot(this.resolveCurrentFallbackStatus());
      this.emit();
      return this.snapshot;
    }

    const needTimetable = force || nowMs - this.lastTimetableFetchMs >= WTP_TIMETABLE_CACHE_MS;
    const needAlerts = Boolean(validProxy) && (force || nowMs - this.lastAlertsFetchMs >= WTP_ALERTS_CACHE_MS);
    if (!needTimetable && !needAlerts) {
      this.snapshot = this.composeSnapshot(this.lastSuccessLiveMs !== null ? 'online' : this.resolveCurrentFallbackStatus());
      this.emit();
      return this.snapshot;
    }

    let anyLiveSuccess = false;
    let errorReason: string | null = null;

    if (needTimetable) {
      const timetableOutcome = await this.fetchTimetableHeadways(validProxy);
      if (timetableOutcome.success) {
        anyLiveSuccess = true;
        this.lastTimetableFetchMs = nowMs;
      } else {
        errorReason = timetableOutcome.errorCode;
      }
    }

    if (needAlerts && validProxy) {
      const alertsOutcome = await this.fetchLiveAlerts(validProxy);
      if (alertsOutcome.success) {
        anyLiveSuccess = true;
        this.lastAlertsFetchMs = nowMs;
      } else if (!errorReason) {
        errorReason = alertsOutcome.errorCode;
      }
    }

    if (anyLiveSuccess) {
      this.lastSuccessLiveMs = nowMs;
      this.lastErrorCode = null;
      this.nextRetryAllowedMs = 0;
      this.snapshot = this.composeSnapshot('online');
    } else {
      this.lastErrorCode = errorReason ?? 'NETWORK_OR_CORS';
      this.nextRetryAllowedMs = nowMs + WTP_FAILURE_BACKOFF_MS;
      this.snapshot = this.composeSnapshot(this.resolveCurrentFallbackStatus());
    }
    this.emit();
    return this.snapshot;
  }

  public dispose(): void {
    this.disposed = true;
    this.cancelActiveRequests();
    this.stopPolling();
    this.listeners.clear();
  }

  private startPolling(): void {
    this.stopPolling();
    if (typeof setInterval !== 'function') return;
    this.pollTimerId = setInterval(() => {
      if (!this.config.enabled || this.disposed) return;
      void this.syncNow(false);
    }, 60_000);
  }

  private stopPolling(): void {
    if (this.pollTimerId !== null) {
      clearInterval(this.pollTimerId);
      this.pollTimerId = null;
    }
  }

  private resolveCurrentFallbackStatus(): WtpConnectionStatus {
    if (!this.config.enabled) return 'disabled';
    const nowMs = this.nowProvider().getTime();
    if (this.lastSuccessLiveMs !== null && nowMs - this.lastSuccessLiveMs <= WTP_HYBRID_CACHE_TTL_MS) {
      return 'hybrid_cache';
    }
    return 'offline_fallback';
  }

  private async fetchWithTimeout(url: string): Promise<{ readonly ok: boolean; readonly response?: Response; readonly errorCode: string | null }> {
    if (!this.fetchFn) return { ok: false, errorCode: 'NO_FETCH' };
    const ctrl = new AbortController();
    this.activeControllers.add(ctrl);
    const timer = setTimeout(() => ctrl.abort(), WTP_FETCH_TIMEOUT_MS);
    try {
      const res = await this.fetchFn(url, {
        method: 'GET',
        signal: ctrl.signal,
        headers: { Accept: 'application/json, application/rss+xml, text/xml, text/plain' },
      });
      if (res.status === 429) return { ok: false, errorCode: 'HTTP_429' };
      if (!res.ok) return { ok: false, errorCode: `HTTP_${res.status}` };
      return { ok: true, response: res, errorCode: null };
    } catch (err) {
      const isAbort = err instanceof Error && err.name === 'AbortError';
      return { ok: false, errorCode: isAbort ? 'TIMEOUT' : 'CORS_OR_OFFLINE' };
    } finally {
      clearTimeout(timer);
      this.activeControllers.delete(ctrl);
    }
  }

  private async fetchTimetableHeadways(validProxy: string | null): Promise<{ readonly success: boolean; readonly errorCode: string | null }> {
    const parts = getWarsawDateTimeParts(this.nowProvider());
    const refs = [WTP_METRO_API_STOPS[0], WTP_METRO_API_STOPS[2]]; // M1 Centrum + M2 Świętokrzyska
    let gotAny = false;
    let lastErr: string | null = null;

    for (const ref of refs) {
      const url = validProxy
        ? `${validProxy}?action=timetable&busstopId=${encodeURIComponent(ref.busstopId)}&busstopNr=${encodeURIComponent(ref.busstopNr)}&line=${encodeURIComponent(ref.apiLine)}${this.config.apiKey ? `&apikey=${encodeURIComponent(this.config.apiKey)}` : ''}`
        : `${UM_WARSZAWA_TIMETABLE_ENDPOINT}?id=${UM_WARSZAWA_TIMETABLE_RESOURCE_ID}&busstopId=${encodeURIComponent(ref.busstopId)}&busstopNr=${encodeURIComponent(ref.busstopNr)}&line=${encodeURIComponent(ref.apiLine)}&apikey=${encodeURIComponent(this.config.apiKey)}`;
      const res = await this.fetchWithTimeout(url);
      if (!res.ok || !res.response) {
        lastErr = res.errorCode;
        continue;
      }
      try {
        const json: unknown = await res.response.json();
        const headwaySec = parseWtpTimetableHeadway(json, parts.minuteOfDay);
        if (headwaySec !== null) {
          this.cachedLiveHeadways = {
            ...this.cachedLiveHeadways,
            [ref.lineId]: { headwaySec, source: 'live_api' },
          };
          gotAny = true;
        }
      } catch {
        lastErr = 'INVALID_JSON';
      }
    }
    return { success: gotAny, errorCode: gotAny ? null : lastErr };
  }

  private async fetchLiveAlerts(validProxy: string): Promise<{ readonly success: boolean; readonly errorCode: string | null }> {
    const parts = getWarsawDateTimeParts(this.nowProvider());
    const url = `${validProxy}?action=alerts`;
    const res = await this.fetchWithTimeout(url);
    if (!res.ok || !res.response) return { success: false, errorCode: res.errorCode };
    try {
      const text = await res.response.text();
      this.cachedLiveAlerts = parseWtpAlertsFeed(text, parts.clockLabel);
      return { success: true, errorCode: null };
    } catch {
      return { success: false, errorCode: 'INVALID_ALERTS' };
    }
  }

  private composeSnapshot(status: WtpConnectionStatus): IWtpLiveSnapshot {
    const now = this.nowProvider();
    const parts = getWarsawDateTimeParts(now);
    const dayType = resolveWtpDayType(parts);
    const isNightMetroWindow = isWeekendNightMetroRunning(parts);
    const useCacheSource = status === 'hybrid_cache';
    const overrides: Partial<Record<'M1' | 'M2' | 'M3', { readonly headwaySec: number; readonly source: WtpDataSource }>> = {};
    if (status === 'online' || useCacheSource) {
      for (const k of ['M1', 'M2', 'M3'] as const) {
        const item = this.cachedLiveHeadways[k];
        if (item) {
          overrides[k] = { headwaySec: item.headwaySec, source: useCacheSource ? 'cache' : 'live_api' };
        }
      }
    }
    const headwaysByLine = buildWtpHeadwaysForTime(parts, overrides);
    const rawAlerts = this.cachedLiveAlerts.length > 0 && (status === 'online' || useCacheSource)
      ? this.cachedLiveAlerts
      : buildOfflineSimulatedWtpAlerts(parts, this.config.offlineSimulatedAlerts);
    const lineStatuses = buildWtpLineStatuses(headwaysByLine, rawAlerts);
    const transfersByStation = buildAllHubTransfersMap(parts);
    const syncMs = status === 'online' ? this.lastSuccessLiveMs : (this.config.enabled ? now.getTime() : null);

    return {
      status,
      enabled: this.config.enabled,
      applyAlertsToGameplay: this.config.applyAlertsToGameplay,
      lastSyncMs: syncMs,
      lastSyncLabel: formatSyncTimeLabel(syncMs),
      lastErrorCode: status === 'online' ? null : this.lastErrorCode,
      warsawClockLabel: parts.clockLabel,
      warsawMinuteOfDay: parts.minuteOfDay,
      dayType,
      isNightMetroWindow,
      headwaysByLine,
      lineStatuses,
      alerts: rawAlerts,
      transfersByStation,
      activeGameplayEffect: INACTIVE_WTP_GAMEPLAY_EFFECT,
    };
  }

  private emit(): void {
    for (const listener of this.listeners) {
      try {
        listener(this.snapshot);
      } catch {
        // Never allow subscriber exception to break sync service
      }
    }
  }

  private loadConfig(): IWtpConfig {
    if (!this.storage) return { ...DEFAULT_WTP_CONFIG };
    try {
      const raw = this.storage.getItem(WTP_CONFIG_STORAGE_KEY);
      if (!raw) return { ...DEFAULT_WTP_CONFIG };
      return sanitizeWtpConfig(JSON.parse(raw));
    } catch {
      return { ...DEFAULT_WTP_CONFIG };
    }
  }

  private saveConfig(cfg: IWtpConfig): void {
    if (!this.storage) return;
    try {
      this.storage.setItem(WTP_CONFIG_STORAGE_KEY, JSON.stringify(cfg));
    } catch {
      // Ignore private-mode storage quota errors
    }
  }
}
