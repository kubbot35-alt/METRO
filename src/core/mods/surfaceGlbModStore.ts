/**
 * IndexedDB persistence & calibration store for universal `.GLB` / `.GLTF` 3D vehicle mods
 * across all 6 surface vehicles (3 MZA Buses + 3 Warsaw Trams).
 *
 * Supports two independent mod slots per vehicle:
 * - `exterior`: Replaces the built-in 3D exterior body while preserving 100% of physics, lights, cameras & HUD.
 * - `gadget`: Mounts a custom 3D prop (mug, mascot, timetable plaque) onto the vehicle's dashboard anchor.
 */

export type SurfaceVehicleModId =
  | 'solaris_urbino_12_electric'
  | 'solaris_urbino_18_diesel'
  | 'ikarus_280'
  | 'pesa_120na_swing'
  | 'konstal_105na'
  | 'hyundai_140n_warsolino';

export type SurfaceGlbModSlot = 'exterior' | 'gadget';

export type GlbRotationYDeg = 0 | 90 | 180 | 270;

export interface ISurfaceGlbModTransform {
  readonly scale: number;
  readonly rotYDeg: GlbRotationYDeg;
  readonly offsetY: number;
  readonly offsetZ: number;
}

export interface ISurfaceGlbModRecord {
  readonly key: string;
  readonly vehicleId: SurfaceVehicleModId;
  readonly slot: SurfaceGlbModSlot;
  readonly fileName: string;
  readonly bytes: ArrayBuffer;
  readonly transform: ISurfaceGlbModTransform;
  readonly updatedAtMs: number;
}

export interface ISurfaceGlbModMeta {
  readonly vehicleId: SurfaceVehicleModId;
  readonly slot: SurfaceGlbModSlot;
  readonly fileName: string;
  readonly byteLength: number;
  readonly transform: ISurfaceGlbModTransform;
  readonly updatedAtMs: number;
}

const DB_NAME = 'wtp_surface_glb_mods_v1';
const STORE_NAME = 'glb_mods';
const DB_VERSION = 1;

export const DEFAULT_EXTERIOR_MOD_TRANSFORM: ISurfaceGlbModTransform = {
  scale: 1.0,
  rotYDeg: 0,
  offsetY: 0,
  offsetZ: 0,
};

export const DEFAULT_GADGET_MOD_TRANSFORM: ISurfaceGlbModTransform = {
  scale: 0.25,
  rotYDeg: 0,
  offsetY: 0,
  offsetZ: 0,
};

export function makeGlbModKey(vehicleId: SurfaceVehicleModId, slot: SurfaceGlbModSlot): string {
  return `${vehicleId}::${slot}`;
}

export function sanitizeGlbModTransform(
  raw: Partial<ISurfaceGlbModTransform> | null | undefined,
  slot: SurfaceGlbModSlot = 'exterior',
): ISurfaceGlbModTransform {
  const def = slot === 'gadget' ? DEFAULT_GADGET_MOD_TRANSFORM : DEFAULT_EXTERIOR_MOD_TRANSFORM;
  const rawScale = typeof raw?.scale === 'number' && Number.isFinite(raw.scale) ? raw.scale : def.scale;
  const scale = Number(Math.max(0.1, Math.min(5.0, rawScale)).toFixed(2));

  const rawRot = typeof raw?.rotYDeg === 'number' && Number.isFinite(raw.rotYDeg) ? raw.rotYDeg : def.rotYDeg;
  const snapped = (((Math.round(rawRot / 90) * 90) % 360) + 360) % 360;
  const rotYDeg: GlbRotationYDeg =
    snapped === 90 || snapped === 180 || snapped === 270 ? snapped : 0;

  const rawY = typeof raw?.offsetY === 'number' && Number.isFinite(raw.offsetY) ? raw.offsetY : def.offsetY;
  const offsetY = Number(Math.max(-3.0, Math.min(3.0, rawY)).toFixed(2));

  const rawZ = typeof raw?.offsetZ === 'number' && Number.isFinite(raw.offsetZ) ? raw.offsetZ : def.offsetZ;
  const offsetZ = Number(Math.max(-3.0, Math.min(3.0, rawZ)).toFixed(2));

  return { scale, rotYDeg, offsetY, offsetZ };
}

export function validateGlbFileName(fileName: string): boolean {
  const lower = fileName.trim().toLowerCase();
  return lower.endsWith('.glb') || lower.endsWith('.gltf');
}

const memoryFallback = new Map<string, ISurfaceGlbModRecord>();
const listeners = new Set<(vehicleId: SurfaceVehicleModId, slot: SurfaceGlbModSlot) => void>();

function notifyListeners(vehicleId: SurfaceVehicleModId, slot: SurfaceGlbModSlot): void {
  listeners.forEach((cb) => {
    try {
      cb(vehicleId, slot);
    } catch {
      // Isolate subscriber errors
    }
  });
}

export function subscribeSurfaceGlbModUpdates(
  cb: (vehicleId: SurfaceVehicleModId, slot: SurfaceGlbModSlot) => void,
): () => void {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

function openModDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'key' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveSurfaceGlbMod(
  vehicleId: SurfaceVehicleModId,
  slot: SurfaceGlbModSlot,
  fileName: string,
  bytes: ArrayBuffer,
  transform?: Partial<ISurfaceGlbModTransform>,
): Promise<ISurfaceGlbModMeta> {
  const key = makeGlbModKey(vehicleId, slot);
  const cleanTransform = sanitizeGlbModTransform(transform, slot);
  const record: ISurfaceGlbModRecord = {
    key,
    vehicleId,
    slot,
    fileName,
    bytes: bytes.slice(0),
    transform: cleanTransform,
    updatedAtMs: Date.now(),
  };
  memoryFallback.set(key, record);

  const db = await openModDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(record);
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          resolve();
        };
      } catch {
        db.close();
        resolve();
      }
    });
  }

  notifyListeners(vehicleId, slot);
  return {
    vehicleId,
    slot,
    fileName: record.fileName,
    byteLength: record.bytes.byteLength,
    transform: record.transform,
    updatedAtMs: record.updatedAtMs,
  };
}

export async function loadSurfaceGlbMod(
  vehicleId: SurfaceVehicleModId,
  slot: SurfaceGlbModSlot,
): Promise<ISurfaceGlbModRecord | null> {
  const key = makeGlbModKey(vehicleId, slot);
  const db = await openModDb();
  if (!db) {
    return memoryFallback.get(key) ?? null;
  }

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(key);
      req.onsuccess = () => {
        db.close();
        const found = (req.result as ISurfaceGlbModRecord | undefined) ?? memoryFallback.get(key) ?? null;
        resolve(found);
      };
      req.onerror = () => {
        db.close();
        resolve(memoryFallback.get(key) ?? null);
      };
    } catch {
      db.close();
      resolve(memoryFallback.get(key) ?? null);
    }
  });
}

export async function updateSurfaceGlbModTransform(
  vehicleId: SurfaceVehicleModId,
  slot: SurfaceGlbModSlot,
  transform: Partial<ISurfaceGlbModTransform>,
): Promise<ISurfaceGlbModMeta | null> {
  const existing = await loadSurfaceGlbMod(vehicleId, slot);
  if (!existing) return null;
  return saveSurfaceGlbMod(vehicleId, slot, existing.fileName, existing.bytes, {
    ...existing.transform,
    ...transform,
  });
}

export async function removeSurfaceGlbMod(
  vehicleId: SurfaceVehicleModId,
  slot: SurfaceGlbModSlot,
): Promise<void> {
  const key = makeGlbModKey(vehicleId, slot);
  memoryFallback.delete(key);

  const db = await openModDb();
  if (db) {
    await new Promise<void>((resolve) => {
      try {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).delete(key);
        tx.oncomplete = () => {
          db.close();
          resolve();
        };
        tx.onerror = () => {
          db.close();
          resolve();
        };
      } catch {
        db.close();
        resolve();
      }
    });
  }

  notifyListeners(vehicleId, slot);
}
