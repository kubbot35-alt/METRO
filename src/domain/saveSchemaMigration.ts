export const CURRENT_SAVE_VERSION = '1.0.0' as const;

export type SaveSchemaVersion = typeof CURRENT_SAVE_VERSION;

export interface ISaveSchemaMigrator {
  mergeWithDefaults<T extends object>(raw: unknown, defaults: T): T;
  readVersion(raw: unknown): string | null;
  stamp<T extends object>(value: T): T & { readonly saveVersion: SaveSchemaVersion };
}

function isPlainRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function mergeFieldValue(defaultVal: unknown, incomingVal: unknown): unknown {
  if (incomingVal === undefined) {
    return Array.isArray(defaultVal) ? [...defaultVal] : isPlainRecord(defaultVal) ? { ...defaultVal } : defaultVal;
  }
  if (defaultVal === undefined) {
    return incomingVal;
  }
  if (incomingVal === null) {
    return defaultVal === null ? null : defaultVal;
  }
  if (Array.isArray(defaultVal)) {
    return Array.isArray(incomingVal) ? [...incomingVal] : [...defaultVal];
  }
  if (isPlainRecord(defaultVal) && isPlainRecord(incomingVal)) {
    return mergeWithDefaults(incomingVal, defaultVal);
  }
  if (defaultVal !== null && typeof defaultVal !== typeof incomingVal) {
    return defaultVal;
  }
  return incomingVal;
}

export function mergeWithDefaults<T extends object>(raw: unknown, defaults: T): T {
  const base = defaults as unknown as Record<string, unknown>;
  const result: Record<string, unknown> = {};
  const incoming = isPlainRecord(raw) ? raw : {};

  for (const key of Object.keys(base)) {
    result[key] = mergeFieldValue(base[key], incoming[key]);
  }
  for (const key of Object.keys(incoming)) {
    if (key === 'saveVersion' || key in base) continue;
    if (incoming[key] !== undefined) {
      result[key] = incoming[key];
    }
  }
  return result as unknown as T;
}

export function readSaveVersion(raw: unknown): string | null {
  if (!isPlainRecord(raw)) return null;
  if (typeof raw.saveVersion === 'string' && raw.saveVersion.trim().length > 0) {
    return raw.saveVersion.trim();
  }
  if (raw.schemaVersion === 1) {
    return '0.9.0';
  }
  return null;
}

export function stampVersionedSave<T extends object>(value: T): T & { readonly saveVersion: SaveSchemaVersion } {
  return {
    ...value,
    saveVersion: CURRENT_SAVE_VERSION,
  };
}

export function migrateVersionedSave<T extends object>(
  raw: unknown,
  defaults: T,
  sanitize: (merged: unknown) => T,
): T {
  return sanitize(mergeWithDefaults(raw, defaults));
}

export class DefaultSaveSchemaMigrator implements ISaveSchemaMigrator {
  public mergeWithDefaults<T extends object>(raw: unknown, defaults: T): T {
    return mergeWithDefaults(raw, defaults);
  }

  public readVersion(raw: unknown): string | null {
    return readSaveVersion(raw);
  }

  public stamp<T extends object>(value: T): T & { readonly saveVersion: SaveSchemaVersion } {
    return stampVersionedSave(value);
  }
}

export const defaultSaveSchemaMigrator: ISaveSchemaMigrator = new DefaultSaveSchemaMigrator();
