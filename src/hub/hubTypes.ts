import type { ITransportModuleLaunchOptions, TransportModuleId } from '../core';

export type HubActiveView = 'hub' | TransportModuleId;

export type HubMainSectionId = 'modules' | 'network_map' | 'occ' | 'career_contracts';

export interface IHubModuleLaunchPreset {
  readonly moduleId: TransportModuleId;
  readonly lineId?: string;
  readonly vehicleId?: string;
  readonly startMode?: 'loop_quick' | 'depot_r3_cold_dark' | 'depot_r1_cold_dark';
  readonly quickDrive?: boolean;
  readonly jumpInS?: number;
  readonly jumpInSpeedKmh?: number;
  readonly jumpInWeather?: 'clear' | 'rain' | 'winter_ice';
  readonly jumpInTimeOfDay?: 'morning' | 'noon' | 'sunset' | 'night';
  readonly academyTrialId?: string;
  readonly passengerMode?: boolean;
}

export interface IHubLaunchRequest {
  readonly moduleId: TransportModuleId;
  readonly options?: ITransportModuleLaunchOptions;
}
