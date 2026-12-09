import { JsonStorageRepository, type IJsonRepository } from '../../persistence/jsonStorageRepository';
import { validateWtpProxyUrl } from './wtpParsers';
import {
  WTP_ALERTS_CACHE_MS,
  WTP_CONFIG_STORAGE_KEY,
  WTP_FAILURE_BACKOFF_MS,
  WTP_FETCH_TIMEOUT_MS,
  WTP_HYBRID_CACHE_TTL_MS,
  WTP_TIMETABLE_CACHE_MS,
  composeWtpSnapshot,
  fetchWtpLiveAlerts,
  fetchWtpTimetableHeadways,
  sanitizeWtpConfig,
  type IWtpLiveService,
  type IWtpLiveServiceOptions,
  type WtpFetchFn,
} from './wtpPollingClient';
import {
  DEFAULT_WTP_CONFIG,
  type IWtpAlert,
  type IWtpConfig,
  type IWtpLiveSnapshot,
  type WtpConnectionStatus,
  type WtpDataSource,
} from './wtpTypes';

export {
  WTP_ALERTS_CACHE_MS,
  WTP_CONFIG_STORAGE_KEY,
  WTP_FAILURE_BACKOFF_MS,
  WTP_FETCH_TIMEOUT_MS,
  WTP_HYBRID_CACHE_TTL_MS,
  WTP_TIMETABLE_CACHE_MS,
  type IWtpLiveService,
  type IWtpLiveServiceOptions,
  type WtpFetchFn,
};

export class WtpLiveService implements IWtpLiveService {
  private readonly fetchFn: WtpFetchFn | null;
  private readonly configRepo: IJsonRepository<IWtpConfig>;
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
    this.configRepo = new JsonStorageRepository<IWtpConfig>(WTP_CONFIG_STORAGE_KEY, () => ({ ...DEFAULT_WTP_CONFIG }), sanitizeWtpConfig, options.storage);
    this.nowProvider = options.nowProvider ?? (() => new Date());
    this.autoPolling = options.autoPolling ?? true;
    this.config = this.configRepo.load();
    this.snapshot = this.buildSnapshot(this.config.enabled ? 'offline_fallback' : 'disabled');
    if (this.config.enabled && this.autoPolling) this.startPolling();
  }

  public getConfig(): IWtpConfig { return this.config; }

  public updateConfig(patch: Partial<IWtpConfig>): IWtpConfig {
    const prevEnabled = this.config.enabled;
    const credsChanged = this.config.apiKey !== (patch.apiKey ?? this.config.apiKey) || this.config.proxyUrl !== (patch.proxyUrl ?? this.config.proxyUrl);
    this.config = this.configRepo.save({ ...this.config, ...patch });
    if (credsChanged) { this.nextRetryAllowedMs = 0; this.lastTimetableFetchMs = 0; this.lastAlertsFetchMs = 0; }
    if (!this.config.enabled) {
      this.cancelActiveRequests();
      this.stopPolling();
      return this.publishSnapshot('disabled'), this.config;
    }
    this.publishSnapshot(this.resolveCurrentFallbackStatus());
    if (!prevEnabled || credsChanged) {
      if (this.autoPolling) this.startPolling();
      void this.syncNow(credsChanged);
    }
    return this.config;
  }

  public getSnapshot(): IWtpLiveSnapshot { return this.snapshot; }

  public subscribe(listener: (snapshot: IWtpLiveSnapshot) => void): () => void {
    this.listeners.add(listener);
    return () => { this.listeners.delete(listener); };
  }

  public cancelActiveRequests(): void {
    for (const ctrl of this.activeControllers) { try { ctrl.abort(); } catch { /* ignore */ } }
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
    if (!this.config.enabled) return this.publishSnapshot('disabled');
    const nowMs = this.nowProvider().getTime();
    const validProxy = validateWtpProxyUrl(this.config.proxyUrl);
    const hasApiKey = this.config.apiKey.trim().length > 0;
    if (!this.fetchFn || (!hasApiKey && !validProxy)) {
      this.lastErrorCode = hasApiKey || validProxy ? 'NO_FETCH' : 'NO_API_KEY';
      return this.publishSnapshot('offline_fallback');
    }
    if (!force && nowMs < this.nextRetryAllowedMs) return this.publishSnapshot(this.resolveCurrentFallbackStatus());
    const needTimetable = force || nowMs - this.lastTimetableFetchMs >= WTP_TIMETABLE_CACHE_MS;
    const needAlerts = Boolean(validProxy) && (force || nowMs - this.lastAlertsFetchMs >= WTP_ALERTS_CACHE_MS);
    if (!needTimetable && !needAlerts) {
      return this.publishSnapshot(this.lastSuccessLiveMs !== null ? 'online' : this.resolveCurrentFallbackStatus());
    }
    return this.executeSyncRequests(nowMs, validProxy, needTimetable, needAlerts);
  }

  public dispose(): void {
    this.disposed = true;
    this.cancelActiveRequests();
    this.stopPolling();
    this.listeners.clear();
  }

  private async executeSyncRequests(nowMs: number, validProxy: string | null, needTimetable: boolean, needAlerts: boolean): Promise<IWtpLiveSnapshot> {
    let anyLiveSuccess = false;
    let errorReason: string | null = null;
    if (needTimetable) {
      const outcome = await fetchWtpTimetableHeadways(this.fetchFn, this.activeControllers, this.nowProvider(), this.config.apiKey, validProxy);
      if (outcome.success) { anyLiveSuccess = true; this.lastTimetableFetchMs = nowMs; this.cachedLiveHeadways = { ...this.cachedLiveHeadways, ...outcome.updates }; }
      else errorReason = outcome.errorCode;
    }
    if (needAlerts && validProxy) {
      const outcome = await fetchWtpLiveAlerts(this.fetchFn, this.activeControllers, this.nowProvider(), validProxy);
      if (outcome.success && outcome.alerts) { anyLiveSuccess = true; this.lastAlertsFetchMs = nowMs; this.cachedLiveAlerts = outcome.alerts; }
      else if (!errorReason) errorReason = outcome.errorCode;
    }
    if (anyLiveSuccess) { this.lastSuccessLiveMs = nowMs; this.lastErrorCode = null; this.nextRetryAllowedMs = 0; return this.publishSnapshot('online'); }
    this.lastErrorCode = errorReason ?? 'NETWORK_OR_CORS';
    this.nextRetryAllowedMs = nowMs + WTP_FAILURE_BACKOFF_MS;
    return this.publishSnapshot(this.resolveCurrentFallbackStatus());
  }

  private buildSnapshot(status: WtpConnectionStatus): IWtpLiveSnapshot {
    return composeWtpSnapshot({
      now: this.nowProvider(),
      status,
      config: this.config,
      lastSuccessLiveMs: this.lastSuccessLiveMs,
      lastErrorCode: this.lastErrorCode,
      cachedLiveHeadways: this.cachedLiveHeadways,
      cachedLiveAlerts: this.cachedLiveAlerts,
    });
  }

  private publishSnapshot(status: WtpConnectionStatus): IWtpLiveSnapshot {
    this.snapshot = this.buildSnapshot(status);
    for (const listener of this.listeners) { try { listener(this.snapshot); } catch { /* ignore subscriber error */ } }
    return this.snapshot;
  }

  private startPolling(): void {
    this.stopPolling();
    if (typeof setInterval !== 'function') return;
    this.pollTimerId = setInterval(() => { if (this.config.enabled && !this.disposed) void this.syncNow(false); }, 60_000);
  }

  private stopPolling(): void {
    if (this.pollTimerId !== null) { clearInterval(this.pollTimerId); this.pollTimerId = null; }
  }

  private resolveCurrentFallbackStatus(): WtpConnectionStatus {
    if (!this.config.enabled) return 'disabled';
    const nowMs = this.nowProvider().getTime();
    return this.lastSuccessLiveMs !== null && nowMs - this.lastSuccessLiveMs <= WTP_HYBRID_CACHE_TTL_MS ? 'hybrid_cache' : 'offline_fallback';
  }
}
