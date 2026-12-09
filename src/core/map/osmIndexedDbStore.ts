import type {
  IOsmCorridorStats,
  IOsmGeoJsonCollection,
  IOsmGeoJsonFeature,
  WtpCorridorId,
} from './osmMapTypes';
import {
  computeOsmCorridorStats,
  getDefaultWarsawCorridorGeoJson,
  MAX_CORRIDOR_BUILDINGS,
} from './warsawDefaultGeoJson';
import { warsawGpsToCorridorLocal } from './WarsawGeoProjection';

const DB_NAME = 'wtp_warszawa_osm_maps';
const DB_VERSION = 1;
const STORE_NAME = 'corridor_geojson';

interface IStoredCorridorRecord {
  readonly corridorId: WtpCorridorId;
  readonly sourceLabel: string;
  readonly collection: IOsmGeoJsonCollection;
  readonly truncatedBuildingsCount: number;
}

const memoryFallbackStore = new Map<WtpCorridorId, IStoredCorridorRecord>();
const changeListeners = new Set<(corridorId: WtpCorridorId) => void>();

export function subscribeOsmCorridorUpdates(cb: (corridorId: WtpCorridorId) => void): () => void {
  changeListeners.add(cb);
  return () => {
    changeListeners.delete(cb);
  };
}

function notifyCorridorUpdate(corridorId: WtpCorridorId): void {
  for (const cb of changeListeners) cb(corridorId);
}

function isValidFeature(raw: unknown): raw is IOsmGeoJsonFeature {
  if (!raw || typeof raw !== 'object') return false;
  const f = raw as Record<string, unknown>;
  if (f.type !== 'Feature' || !f.geometry || typeof f.geometry !== 'object') return false;
  const g = f.geometry as Record<string, unknown>;
  return (g.type === 'LineString' || g.type === 'Polygon') && Array.isArray(g.coordinates);
}

export function sanitizeAndCapOsmGeoJson(
  corridorId: WtpCorridorId,
  rawJsonText: string,
  maxBuildings: number = MAX_CORRIDOR_BUILDINGS,
): {
  readonly collection: IOsmGeoJsonCollection;
  readonly truncatedBuildingsCount: number;
} {
  const parsed: unknown = JSON.parse(rawJsonText);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid GeoJSON format');
  }
  const obj = parsed as Record<string, unknown>;
  if (obj.type !== 'FeatureCollection' || !Array.isArray(obj.features)) {
    throw new Error('Expected GeoJSON FeatureCollection');
  }

  const nonBuildings: IOsmGeoJsonFeature[] = [];
  const buildingCandidates: { readonly feature: IOsmGeoJsonFeature; readonly distM: number }[] = [];

  for (const item of obj.features) {
    if (!isValidFeature(item)) continue;
    const props = (item.properties && typeof item.properties === 'object' ? item.properties : {}) as IOsmGeoJsonFeature['properties'];
    const cleanFeature: IOsmGeoJsonFeature = {
      type: 'Feature',
      properties: props,
      geometry: item.geometry,
    };
    if (props.building && item.geometry.type === 'Polygon') {
      const ring = item.geometry.coordinates[0];
      const pt = ring && ring[0] ? ring[0] : [21.006, 52.2318];
      const loc = warsawGpsToCorridorLocal(corridorId, Number(pt[1]), Number(pt[0]));
      buildingCandidates.push({ feature: cleanFeature, distM: Math.abs(loc.x) });
    } else {
      nonBuildings.push(cleanFeature);
    }
  }

  buildingCandidates.sort((a, b) => a.distM - b.distM);
  const keptBuildings = buildingCandidates.slice(0, maxBuildings).map((b) => b.feature);
  const truncatedBuildingsCount = Math.max(0, buildingCandidates.length - keptBuildings.length);

  return {
    collection: {
      type: 'FeatureCollection',
      features: [...nonBuildings, ...keptBuildings],
    },
    truncatedBuildingsCount,
  };
}

function openOsmIndexedDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME, { keyPath: 'corridorId' });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function saveCustomCorridorGeoJson(
  corridorId: WtpCorridorId,
  rawJsonText: string,
  sourceLabel = 'Overpass Turbo (.geojson)',
  maxBuildings: number = MAX_CORRIDOR_BUILDINGS,
): Promise<IOsmCorridorStats> {
  const { collection, truncatedBuildingsCount } = sanitizeAndCapOsmGeoJson(
    corridorId,
    rawJsonText,
    maxBuildings,
  );
  const record: IStoredCorridorRecord = {
    corridorId,
    sourceLabel,
    collection,
    truncatedBuildingsCount,
  };
  memoryFallbackStore.set(corridorId, record);

  const db = await openOsmIndexedDb();
  if (db) {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  }
  notifyCorridorUpdate(corridorId);
  return computeOsmCorridorStats(corridorId, collection, sourceLabel, true, truncatedBuildingsCount);
}

export async function loadCorridorGeoJson(
  corridorId: WtpCorridorId,
): Promise<{ readonly collection: IOsmGeoJsonCollection; readonly stats: IOsmCorridorStats }> {
  const mem = memoryFallbackStore.get(corridorId);
  if (mem) {
    return {
      collection: mem.collection,
      stats: computeOsmCorridorStats(
        corridorId,
        mem.collection,
        mem.sourceLabel,
        true,
        mem.truncatedBuildingsCount,
      ),
    };
  }
  const db = await openOsmIndexedDb();
  if (db) {
    const rec = await new Promise<IStoredCorridorRecord | null>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const getReq = tx.objectStore(STORE_NAME).get(corridorId);
      getReq.onsuccess = () => resolve((getReq.result as IStoredCorridorRecord) ?? null);
      getReq.onerror = () => resolve(null);
    });
    db.close();
    if (rec && rec.collection) {
      memoryFallbackStore.set(corridorId, rec);
      return {
        collection: rec.collection,
        stats: computeOsmCorridorStats(
          corridorId,
          rec.collection,
          rec.sourceLabel,
          true,
          rec.truncatedBuildingsCount,
        ),
      };
    }
  }
  const def = getDefaultWarsawCorridorGeoJson(corridorId);
  return {
    collection: def,
    stats: computeOsmCorridorStats(corridorId, def, 'Warszawa OSM Built-in v2.0', false, 0),
  };
}

export async function clearCustomCorridorGeoJson(corridorId: WtpCorridorId): Promise<IOsmCorridorStats> {
  memoryFallbackStore.delete(corridorId);
  const db = await openOsmIndexedDb();
  if (db) {
    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(corridorId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
    db.close();
  }
  notifyCorridorUpdate(corridorId);
  const def = getDefaultWarsawCorridorGeoJson(corridorId);
  return computeOsmCorridorStats(corridorId, def, 'Warszawa OSM Built-in v2.0', false, 0);
}
