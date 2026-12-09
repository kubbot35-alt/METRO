import { SETTINGS_STORAGE_KEY } from './settingsPresets';

export interface IStorageLike {
  readonly length: number;
  key(index: number): string | null;
  removeItem(key: string): void;
}

export interface IErrorRecoveryService {
  clearCorruptedSaveData(storage?: IStorageLike | null): number;
  clearGraphicsSettings(storage?: IStorageLike | null): boolean;
  buildSafeMenuUrl(currentHref: string): string;
}

const SAVE_KEY_PREFIXES: readonly string[] = [
  'warsaw_metro_',
  'metro_m1_',
  'metro_warszawa_',
];

function isManagedSaveKey(key: string): boolean {
  if (key === SETTINGS_STORAGE_KEY) return true;
  return SAVE_KEY_PREFIXES.some((prefix) => key.startsWith(prefix));
}

function resolveDefaultStorage(): IStorageLike | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export class ErrorRecoveryService implements IErrorRecoveryService {
  public clearCorruptedSaveData(storage: IStorageLike | null = resolveDefaultStorage()): number {
    if (!storage) return 0;
    const keysToDelete: string[] = [];
    try {
      for (let i = 0; i < storage.length; i += 1) {
        const key = storage.key(i);
        if (key && isManagedSaveKey(key)) keysToDelete.push(key);
      }
      for (const key of keysToDelete) storage.removeItem(key);
    } catch {
      return keysToDelete.length;
    }
    return keysToDelete.length;
  }

  public clearGraphicsSettings(storage: IStorageLike | null = resolveDefaultStorage()): boolean {
    if (!storage) return false;
    try {
      storage.removeItem(SETTINGS_STORAGE_KEY);
      return true;
    } catch {
      return false;
    }
  }

  public buildSafeMenuUrl(currentHref: string): string {
    try {
      const url = new URL(currentHref);
      url.searchParams.delete('autostart');
      url.searchParams.delete('mode');
      url.searchParams.delete('line');
      url.searchParams.delete('train');
      url.hash = '';
      return url.toString();
    } catch {
      return '/';
    }
  }
}

export const defaultErrorRecoveryService: IErrorRecoveryService = new ErrorRecoveryService();
