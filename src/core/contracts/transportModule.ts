export type TransportModuleId = 'metro' | 'trams' | 'buses';

export type TransportModuleStatus = 'active' | 'planned';

export interface ITransportModuleMetadata {
  readonly id: TransportModuleId;
  readonly code: string;
  readonly titlePl: string;
  readonly titleEn: string;
  readonly subtitlePl: string;
  readonly subtitleEn: string;
  readonly statusLabelPl: string;
  readonly statusLabelEn: string;
  readonly status: TransportModuleStatus;
  readonly version: string;
  readonly plannedVehicles: readonly string[];
  readonly routeSummaryPl: string;
  readonly routeSummaryEn: string;
  readonly accentHex: string;
}

export interface ITransportModuleLaunchOptions {
  readonly quickDriveM1?: boolean;
}

export interface ITransportModuleXpSummary {
  readonly moduleId: TransportModuleId;
  readonly xp: number;
  readonly distanceKm: number;
  readonly completedRuns: number;
  readonly licensesCount: number;
}

export interface ITransportModule {
  readonly id: TransportModuleId;
  readonly metadata: ITransportModuleMetadata;
  cleanup(): void;
  readXpSummary(): ITransportModuleXpSummary;
}
