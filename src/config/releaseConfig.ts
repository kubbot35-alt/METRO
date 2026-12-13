/**
 * Release Configuration & Feature Flags for WTP Warszawa Simulator v2.1.
 * Metro Warszawskie and Tramwaje Warszawskie are unlocked; Autobusy MZA remain WIP-locked.
 */

export const LOCK_WIP_MODULES = true;

export type ReleaseTransportModuleId = 'metro' | 'trams' | 'buses';

const DEV_MODE_STORAGE_KEY = 'wtp_dev_mode_active';

export function isDevModeActive(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    if (params.get('dev') === '1' || params.get('dev') === 'true') {
      return true;
    }
    return sessionStorage.getItem(DEV_MODE_STORAGE_KEY) === 'true';
  } catch {
    return false;
  }
}

export function isModuleLocked(moduleId: ReleaseTransportModuleId): boolean {
  if (!LOCK_WIP_MODULES || isDevModeActive()) return false;
  return moduleId === 'buses';
}

export function setDevModeActive(active: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    sessionStorage.setItem(DEV_MODE_STORAGE_KEY, active ? 'true' : 'false');
    window.dispatchEvent(new CustomEvent('wtp-dev-mode-change', { detail: active }));
  } catch {
    // Ignore session storage errors
  }
}

export function toggleDevMode(): boolean {
  const next = !isDevModeActive();
  setDevModeActive(next);
  return next;
}
