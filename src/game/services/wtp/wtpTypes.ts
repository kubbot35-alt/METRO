export type WtpConnectionStatus = 'disabled' | 'online' | 'hybrid_cache' | 'offline_fallback';

export type WtpDayType = 'weekday' | 'saturday' | 'sunday_holiday';

export type WtpAlertSeverity = 'info' | 'warning' | 'disruption';

export type WtpTransitMode = 'tram' | 'bus' | 'skm';

export type WtpDataSource = 'live_api' | 'cache' | 'offline_model';

export interface IWtpConfig {
  readonly enabled: boolean;
  readonly apiKey: string;
  readonly proxyUrl: string;
  readonly applyAlertsToGameplay: boolean;
  readonly offlineSimulatedAlerts: boolean;
}

export interface IWtpHeadwaySpec {
  readonly lineId: 'M1' | 'M2' | 'M3';
  readonly headwaySec: number;
  readonly headwayLabel: string;
  readonly dayType: WtpDayType;
  readonly isNightService: boolean;
  readonly source: WtpDataSource;
  readonly activeAiCount: number;
  readonly trafficSpawnMinSec: number;
  readonly trafficSpawnMaxSec: number;
  readonly depotReleaseIntervalSec: number;
  readonly peakFactor: number;
}

export interface IWtpSurfaceDeparture {
  readonly line: string;
  readonly mode: WtpTransitMode;
  readonly destination: string;
  readonly etaMin: number;
  readonly clockLabel: string;
  readonly source: WtpDataSource;
}

export interface IWtpAlert {
  readonly id: string;
  readonly lineIds: readonly ('M1' | 'M2' | 'M3')[];
  readonly stationName: string | null;
  readonly severity: WtpAlertSeverity;
  readonly publishedAtLabel: string;
  readonly titlePl: string;
  readonly titleEn: string;
  readonly bodyPl: string;
  readonly bodyEn: string;
  readonly source: WtpDataSource;
}

export interface IWtpLineStatus {
  readonly lineId: 'M1' | 'M2' | 'M3';
  readonly state: 'normal' | 'minor' | 'disrupted';
  readonly headwaySec: number;
  readonly headwayLabel: string;
  readonly labelPl: string;
  readonly labelEn: string;
}

export interface IWtpGameplayEffect {
  readonly active: boolean;
  readonly alertId: string | null;
  readonly affectedStationName: string | null;
  readonly waitingPassengerMultiplier: number;
  readonly aiHeadwayMultiplier: number;
  readonly advisorySpeedLimitKmh: number | null;
  readonly noticePl: string | null;
  readonly noticeEn: string | null;
}

export interface IWtpLiveSnapshot {
  readonly status: WtpConnectionStatus;
  readonly enabled: boolean;
  readonly applyAlertsToGameplay: boolean;
  readonly lastSyncMs: number | null;
  readonly lastSyncLabel: string;
  readonly lastErrorCode: string | null;
  readonly warsawClockLabel: string;
  readonly warsawMinuteOfDay: number;
  readonly dayType: WtpDayType;
  readonly isNightMetroWindow: boolean;
  readonly headwaysByLine: Readonly<Record<'M1' | 'M2' | 'M3', IWtpHeadwaySpec>>;
  readonly lineStatuses: readonly IWtpLineStatus[];
  readonly alerts: readonly IWtpAlert[];
  readonly transfersByStation: Readonly<Record<string, readonly IWtpSurfaceDeparture[]>>;
  readonly activeGameplayEffect: IWtpGameplayEffect;
}

export const DEFAULT_WTP_CONFIG: IWtpConfig = {
  enabled: false,
  apiKey: '',
  proxyUrl: '',
  applyAlertsToGameplay: true,
  offlineSimulatedAlerts: true,
};

export const INACTIVE_WTP_GAMEPLAY_EFFECT: IWtpGameplayEffect = {
  active: false,
  alertId: null,
  affectedStationName: null,
  waitingPassengerMultiplier: 1.0,
  aiHeadwayMultiplier: 1.0,
  advisorySpeedLimitKmh: null,
  noticePl: null,
  noticeEn: null,
};
