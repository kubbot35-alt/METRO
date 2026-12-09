import {
  arrayBufferToBase64,
  base64ToArrayBuffer,
  IndexedDbSoundpackBlobStore,
  MemorySoundpackBlobStore,
  SOUNDPACK_DB_NAME,
  SOUNDPACK_STORE_NAME,
  type ISoundpackBlobStore,
} from './soundpackBlobStore';
import {
  ISoundpackEntryMeta,
  ISoundpackExportBundle,
  ISoundpackSerializedEntry,
  ISoundpackStoredEntry,
} from './soundpackTypes';

export {
  arrayBufferToBase64,
  base64ToArrayBuffer,
  IndexedDbSoundpackBlobStore,
  MemorySoundpackBlobStore,
  SOUNDPACK_DB_NAME,
  SOUNDPACK_STORE_NAME,
  type ISoundpackBlobStore,
};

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
