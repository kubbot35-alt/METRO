import type { ISoundpackStoredEntry } from './soundpackTypes';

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
