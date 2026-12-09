import type { ITransportModuleLaunchOptions, TransportModuleId } from '../core';

export type HubActiveView = 'hub' | TransportModuleId;

export interface IHubLaunchRequest {
  readonly moduleId: TransportModuleId;
  readonly options?: ITransportModuleLaunchOptions;
}
