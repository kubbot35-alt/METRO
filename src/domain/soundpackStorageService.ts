import {
  ISoundpackEntryMeta,
  ISoundpackExportBundle,
  ISoundpackSerializedEntry,
  ISoundpackStoredEntry,
} from './soundpackTypes';

export const SOUNDPACK_DB_NAME = 'metro_warszawa_soundpacks';
export const SOUNDPACK_STORE_NAME = 'slots';
const SOUNDPACK_DB_VERSION = 1;

export interface ISoundpackBlobStore {
  getAll(): Promise<readonly ISoundpackStoredEntry[]>;
  get(key: string): Promise<ISoundpackStoredEntry | null>;
  put(entry: ISoundpackStoredEntry): Promise<void>;
  delete(key: string): Promise<void>;
  clear(): Promise<void>;
}

export interface ISoundpackRepository {
  listMeta(): Promise<readonly ISoundpackEntryMeta[]>;
  getEntry(key: string): Promise<ISoundpackStoredEntry | null>;
  getAllEntries(): Promise<readonly ISoundpackStoredEntry[]>;
  saveSlot(key: string, fileName: string, mimeType: string, data: ArrayBuffer, volume?: number): Promise<ISoundpackEntryMeta>;
  setVolume(key: string, volume: number): Promise<ISoundpackEntryMeta | null>;
  deleteSlot(key: string): Promise<void>;
  clearAll(): Promise<void>;
  exportBundleJson(): Promise<string>;
  importBundleJson(jsonText: string): Promise<number>;
}

function clampVolume(volume: number): number {
  return Math.max(0, Math.min(2, Number.isFinite(volume) ? volume : 1));
}

function toMeta(entry: ISoundpackStoredEntry): ISoundpackEntryMeta {
  return {
    key: entry.key,
    fileName: entry.fileName,
    mimeType: entry.mimeType,
    volume: clampVolume(entry.volume),
    byteLength: entry.data.byteLength,
    updatedAt: entry.updatedAt,
  };
}

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return typeof btoa === 'function' ? btoa(binary) : Buffer.from(bytes).toString('base64');
}

export function base64ToArrayBuffer(base64: string): ArrayBuffer {
  if (typeof atob === 'function') {
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes.buffer;
  }
  const buf = Buffer.from(base64, 'base64');
  return buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
}

export class MemorySoundpackBlobStore implements ISoundpackBlobStore {
  private readonly items = new Map<string, ISoundpackStoredEntry>();

  public async getAll(): Promise<readonly ISoundpackStoredEntry[]> {
    return Array.from(this.items.values());
  }

  public async get(key: string): Promise<ISoundpackStoredEntry | null> {
    return this.items.get(key) ?? null;
  }

  public async put(entry: ISoundpackStoredEntry): Promise<void> {
    this.items.set(entry.key, entry);
  }

  public async delete(key: string): Promise<void> {
    this.items.delete(key);
  }

  public async clear(): Promise<void> {
    this.items.clear();
  }
}

export class IndexedDbSoundpackBlobStore implements ISoundpackBlobStore {
  private dbPromise: Promise<IDBDatabase> | null = null;

  private openDb(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;
    this.dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open(SOUNDPACK_DB_NAME, SOUNDPACK_DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(SOUNDPACK_STORE_NAME)) {
          db.createObjectStore(SOUNDPACK_STORE_NAME, { keyPath: 'key' });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error('IndexedDB open failed'));
    });
    return this.dbPromise;
  }

  public async getAll(): Promise<readonly ISoundpackStoredEntry[]> {
    const db = await this.openDb();
    return new Promise((resolve, reject) => {
      const req = db.transaction(SOUNDPACK_STORE_NAME, 'readonly').objectStore(SOUNDPACK_STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as ISoundpackStoredEntry[]) ?? []);
      req.onerror = () => reject(req.error);
    });
  }

  public async get(key: string): Promise<ISoundpackStoredEntry | null> {
    const db = await this.openDb();
    return new Promise((resolve, reject) => {
      const req = db.transaction(SOUNDPACK_STORE_NAME, 'readonly').objectStore(SOUNDPACK_STORE_NAME).get(key);
      req.onsuccess = () => resolve((req.result as ISoundpackStoredEntry | undefined) ?? null);
      req.onerror = () => reject(req.error);
    });
  }

  public async put(entry: ISoundpackStoredEntry): Promise<void> {
    const db = await this.openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(SOUNDPACK_STORE_NAME, 'readwrite');
      tx.objectStore(SOUNDPACK_STORE_NAME).put(entry);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  public async delete(key: string): Promise<void> {
    const db = await this.openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(SOUNDPACK_STORE_NAME, 'readwrite');
      tx.objectStore(SOUNDPACK_STORE_NAME).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  public async clear(): Promise<void> {
    const db = await this.openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(SOUNDPACK_STORE_NAME, 'readwrite');
      tx.objectStore(SOUNDPACK_STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }
}

export class SoundpackStorageService implements ISoundpackRepository {
  private readonly store: ISoundpackBlobStore;

  constructor(store?: ISoundpackBlobStore) {
    this.store = store ?? (typeof indexedDB !== 'undefined' ? new IndexedDbSoundpackBlobStore() : new MemorySoundpackBlobStore());
  }

  public async listMeta(): Promise<readonly ISoundpackEntryMeta[]> {
    const entries = await this.store.getAll();
    return entries.map(toMeta);
  }

  public async getEntry(key: string): Promise<ISoundpackStoredEntry | null> {
    return this.store.get(key);
  }

  public async getAllEntries(): Promise<readonly ISoundpackStoredEntry[]> {
    return this.store.getAll();
  }

  public async saveSlot(
    key: string,
    fileName: string,
    mimeType: string,
    data: ArrayBuffer,
    volume = 1,
  ): Promise<ISoundpackEntryMeta> {
    const entry: ISoundpackStoredEntry = {
      key,
      fileName,
      mimeType: mimeType || 'audio/mpeg',
      volume: clampVolume(volume),
      updatedAt: Date.now(),
      data,
    };
    await this.store.put(entry);
    return toMeta(entry);
  }

  public async setVolume(key: string, volume: number): Promise<ISoundpackEntryMeta | null> {
    const existing = await this.store.get(key);
    if (!existing) return null;
    const updated: ISoundpackStoredEntry = { ...existing, volume: clampVolume(volume), updatedAt: Date.now() };
    await this.store.put(updated);
    return toMeta(updated);
  }

  public async deleteSlot(key: string): Promise<void> {
    await this.store.delete(key);
  }

  public async clearAll(): Promise<void> {
    await this.store.clear();
  }

  public async exportBundleJson(): Promise<string> {
    const entries = await this.store.getAll();
    const serialized: ISoundpackSerializedEntry[] = entries.map((e) => ({
      key: e.key,
      fileName: e.fileName,
      mimeType: e.mimeType,
      volume: clampVolume(e.volume),
      updatedAt: e.updatedAt,
      base64Data: arrayBufferToBase64(e.data),
    }));
    const bundle: ISoundpackExportBundle = { version: 1, exportedAt: new Date().toISOString(), entries: serialized };
    return JSON.stringify(bundle);
  }

  public async importBundleJson(jsonText: string): Promise<number> {
    const parsed = JSON.parse(jsonText) as Partial<ISoundpackExportBundle>;
    if (!parsed || !Array.isArray(parsed.entries)) return 0;
    let imported = 0;
    for (const item of parsed.entries) {
      if (!item || typeof item.key !== 'string' || typeof item.base64Data !== 'string') continue;
      const buffer = base64ToArrayBuffer(item.base64Data);
      await this.saveSlot(item.key, item.fileName || 'custom.mp3', item.mimeType || 'audio/mpeg', buffer, item.volume ?? 1);
      imported += 1;
    }
    return imported;
  }
}

export const defaultSoundpackStorage = new SoundpackStorageService();
