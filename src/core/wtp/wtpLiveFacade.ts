import {
  WtpLiveService,
  type IWtpLiveService,
  type IWtpLiveServiceOptions,
} from '../../domain/wtp/wtpLiveService';
import type { IWtpConfig, IWtpLiveSnapshot } from '../../domain/wtp/wtpTypes';

export { WtpLiveService, type IWtpConfig, type IWtpLiveService, type IWtpLiveServiceOptions, type IWtpLiveSnapshot };

const activeServices = new Set<IWtpLiveService>();

export function createManagedWtpLiveService(options?: IWtpLiveServiceOptions): IWtpLiveService {
  const svc = new WtpLiveService(options);
  activeServices.add(svc);
  return svc;
}

export function releaseManagedWtpLiveService(svc: IWtpLiveService): void {
  try {
    svc.cancelActiveRequests();
    svc.dispose();
  } finally {
    activeServices.delete(svc);
  }
}

export function abortAllManagedWtpRequests(): void {
  for (const svc of activeServices) {
    try {
      svc.cancelActiveRequests();
    } catch {
      // Ignore abort errors
    }
  }
}
