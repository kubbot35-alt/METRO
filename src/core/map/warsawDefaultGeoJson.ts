import type {
  IOsmCorridorStats,
  IOsmGeoJsonCollection,
  IOsmGeoJsonFeature,
  IOsmGeoJsonProperties,
  IOsmMapRouteOverlay,
  WtpCorridorId,
} from './osmMapTypes';
import { corridorLocalToWarsawGps, resolveOsmStreetNameForCorridor } from './WarsawGeoProjection';

export const MAX_CORRIDOR_BUILDINGS = 2500;

const CORRIDOR_STOP_COUNTS: Record<WtpCorridorId, number> = {
  line_9: 9,
  line_17: 9,
  line_175: 11,
  line_179: 8,
  line_n37: 9,
  warsaw_hub: 46,
};

function makeBoxPolygonGps(
  corridorId: WtpCorridorId,
  centerX: number,
  centerZ: number,
  widthM: number,
  depthM: number,
): readonly (readonly (readonly [number, number])[])[] {
  const hw = widthM * 0.5;
  const hd = depthM * 0.5;
  const p1 = corridorLocalToWarsawGps(corridorId, centerX - hw, centerZ - hd);
  const p2 = corridorLocalToWarsawGps(corridorId, centerX + hw, centerZ - hd);
  const p3 = corridorLocalToWarsawGps(corridorId, centerX + hw, centerZ + hd);
  const p4 = corridorLocalToWarsawGps(corridorId, centerX - hw, centerZ + hd);
  return [
    [
      [p1.lon, p1.lat],
      [p2.lon, p2.lat],
      [p3.lon, p3.lat],
      [p4.lon, p4.lat],
      [p1.lon, p1.lat],
    ],
  ];
}

function buildCorridorRoadAndTrackFeatures(
  corridorId: WtpCorridorId,
  lengthM: number,
  hasTramTracks: boolean,
  hasBuspas: boolean,
): IOsmGeoJsonFeature[] {
  const features: IOsmGeoJsonFeature[] = [];
  const stepM = 120;
  const mainCoords: (readonly [number, number])[] = [];
  for (let s = 0; s <= lengthM; s += stepM) {
    const gps = corridorLocalToWarsawGps(corridorId, 0, -s);
    mainCoords.push([gps.lon, gps.lat]);
  }
  features.push({
    type: 'Feature',
    properties: {
      id: `${corridorId}-arterial-road`,
      name: resolveOsmStreetNameForCorridor(corridorId, lengthM * 0.4),
      highway: 'primary',
      busway: hasBuspas ? 'lane' : undefined,
      corridorId,
    },
    geometry: { type: 'LineString', coordinates: mainCoords },
  });
  if (hasTramTracks) {
    features.push({
      type: 'Feature',
      properties: {
        id: `${corridorId}-tram-rails`,
        name: `Torowisko TW (${corridorId.toUpperCase()})`,
        railway: 'tram',
        corridorId,
      },
      geometry: { type: 'LineString', coordinates: mainCoords },
    });
  }
  for (let s = 260; s < lengthM - 200; s += 320) {
    const pLeft = corridorLocalToWarsawGps(corridorId, -68, -s);
    const pCenter = corridorLocalToWarsawGps(corridorId, 0, -s);
    const pRight = corridorLocalToWarsawGps(corridorId, 68, -s);
    features.push({
      type: 'Feature',
      properties: {
        id: `${corridorId}-cross-${s}`,
        name: resolveOsmStreetNameForCorridor(corridorId, s),
        highway: s % 640 === 0 ? 'secondary' : 'residential',
        corridorId,
      },
      geometry: {
        type: 'LineString',
        coordinates: [
          [pLeft.lon, pLeft.lat],
          [pCenter.lon, pCenter.lat],
          [pRight.lon, pRight.lat],
        ],
      },
    });
  }
  return features;
}

function buildCorridorBuildingsAndWaterFeatures(
  corridorId: WtpCorridorId,
  lengthM: number,
): IOsmGeoJsonFeature[] {
  const features: IOsmGeoJsonFeature[] = [];
  for (let s = 90; s < lengthM - 80; s += 85) {
    if (corridorId === 'line_9' && s >= 1610 && s <= 2210) continue;
    for (const side of [-1, 1] as const) {
      const isOffice = (s + (side > 0 ? 17 : 0)) % 255 < 110;
      const levels = isOffice ? 9 + ((s * 3) % 14) : 4 + ((s * 7) % 6);
      const offsetX = side * (26 + ((s * 5) % 16));
      const widthM = 16 + (s % 12);
      const depthM = 22 + ((s * 3) % 18);
      features.push({
        type: 'Feature',
        properties: {
          id: `${corridorId}-bldg-${s}-${side > 0 ? 'R' : 'L'}`,
          building: isOffice ? 'office' : 'apartments',
          'building:levels': levels,
          height: Number((levels * 3.2).toFixed(1)),
          corridorId,
        },
        geometry: {
          type: 'Polygon',
          coordinates: makeBoxPolygonGps(corridorId, offsetX, -s, widthM, depthM),
        },
      });
    }
  }
  if (corridorId === 'line_9') {
    features.push({
      type: 'Feature',
      properties: { id: 'vistula-river-poly', name: 'Wisła', natural: 'water', corridorId },
      geometry: {
        type: 'Polygon',
        coordinates: makeBoxPolygonGps(corridorId, 0, -1910, 260, 420),
      },
    });
  }
  features.push({
    type: 'Feature',
    properties: { id: `${corridorId}-green-park`, name: 'Zieleń Miejska Warszawy', leisure: 'park', corridorId },
    geometry: {
      type: 'Polygon',
      coordinates: makeBoxPolygonGps(corridorId, -54, -(lengthM * 0.48), 44, 240),
    },
  });
  return features;
}

const CACHED_DEFAULT_COLLECTIONS = new Map<WtpCorridorId, IOsmGeoJsonCollection>();

export function getDefaultWarsawCorridorGeoJson(corridorId: WtpCorridorId): IOsmGeoJsonCollection {
  const cached = CACHED_DEFAULT_COLLECTIONS.get(corridorId);
  if (cached) return cached;
  const spec =
    corridorId === 'line_9'
      ? { len: 3120, tram: true, buspas: false }
      : corridorId === 'line_17'
        ? { len: 3100, tram: true, buspas: false }
        : corridorId === 'line_175'
          ? { len: 3420, tram: false, buspas: true }
          : corridorId === 'line_n37'
            ? { len: 3550, tram: false, buspas: false }
            : { len: 3340, tram: false, buspas: true };
  const features = [
    ...buildCorridorRoadAndTrackFeatures(corridorId, spec.len, spec.tram, spec.buspas),
    ...buildCorridorBuildingsAndWaterFeatures(corridorId, spec.len),
  ];
  const col: IOsmGeoJsonCollection = { type: 'FeatureCollection', features };
  CACHED_DEFAULT_COLLECTIONS.set(corridorId, col);
  return col;
}

export function computeOsmCorridorStats(
  corridorId: WtpCorridorId,
  collection: IOsmGeoJsonCollection,
  sourceLabel: string,
  isCustomFromIndexedDb: boolean,
  truncatedBuildingsCount = 0,
): IOsmCorridorStats {
  let streetCount = 0;
  let tramTrackCount = 0;
  let buildingCount = 0;
  let waterParkCount = 0;
  for (const f of collection.features) {
    const p: IOsmGeoJsonProperties = f.properties ?? {};
    if (p.highway) streetCount += 1;
    if (p.railway === 'tram') tramTrackCount += 1;
    if (p.building) buildingCount += 1;
    if (p.natural === 'water' || p.leisure === 'park' || p.landuse === 'grass') waterParkCount += 1;
  }
  return {
    corridorId,
    streetCount,
    tramTrackCount,
    buildingCount,
    stopCount: CORRIDOR_STOP_COUNTS[corridorId],
    waterParkCount,
    sourceLabel,
    isCustomFromIndexedDb,
    truncatedBuildingsCount,
  };
}

export const WARSAW_HUB_OSM_OVERLAYS: readonly IOsmMapRouteOverlay[] = [
  { id: 'route-m1', code: 'M1', colorHex: '#2563eb', kind: 'route', labelLat: 52.2305, labelLon: 21.0105, points: [{ lat: 52.2905, lon: 20.9295 }, { lat: 52.2445, lon: 21.0012 }, { lat: 52.2305, lon: 21.0105 }, { lat: 52.1495, lon: 21.0522 }, { lat: 52.1315, lon: 21.0655 }] },
  { id: 'route-m2', code: 'M2', colorHex: '#dc2626', kind: 'route', labelLat: 52.2335, labelLon: 20.9985, points: [{ lat: 52.2225, lon: 20.8965 }, { lat: 52.2301, lon: 20.9841 }, { lat: 52.2355, lon: 21.0115 }, { lat: 52.2465, lon: 21.0445 }, { lat: 52.2925, lon: 21.0495 }] },
  { id: 'route-m3', code: 'M3', colorHex: '#10b981', kind: 'route', labelLat: 52.2412, labelLon: 21.0685, points: [{ lat: 52.2465, lon: 21.0445 }, { lat: 52.2535, lon: 21.0532 }, { lat: 52.2435, lon: 21.0852 }, { lat: 52.2255, lon: 21.0925 }] },
  { id: 'route-tram-9', code: '9', colorHex: '#f59e0b', kind: 'route', labelLat: 52.2325, labelLon: 21.0285, points: [{ lat: 52.2202, lon: 20.9842 }, { lat: 52.2285, lon: 21.0035 }, { lat: 52.2352, lon: 21.0385 }, { lat: 52.2435, lon: 21.0852 }] },
  { id: 'route-tram-17', code: '17', colorHex: '#ea580c', kind: 'route', labelLat: 52.2045, labelLon: 21.0045, points: [{ lat: 52.1825, lon: 21.0018 }, { lat: 52.1985, lon: 21.0028 }, { lat: 52.2165, lon: 21.0055 }, { lat: 52.2335, lon: 20.9985 }] },
  { id: 'route-bus-175', code: '175', colorHex: '#a855f7', kind: 'route', labelLat: 52.1965, labelLon: 20.9865, points: [{ lat: 52.1695, lon: 20.9715 }, { lat: 52.2065, lon: 20.9852 }, { lat: 52.2285, lon: 21.0035 }, { lat: 52.2412, lon: 21.0135 }] },
  { id: 'route-bus-179', code: '179', colorHex: '#06b6d4', kind: 'route', labelLat: 52.1485, labelLon: 21.0485, points: [{ lat: 52.1615, lon: 21.0285 }, { lat: 52.1495, lon: 21.0465 }, { lat: 52.1315, lon: 21.0655 }] },
  { id: 'route-bus-n37', code: 'N37', colorHex: '#1e293b', kind: 'route', labelLat: 52.1920, labelLon: 21.0245, points: [{ lat: 52.1315, lon: 21.0655 }, { lat: 52.1818, lon: 21.0225 }, { lat: 52.2125, lon: 21.0218 }, { lat: 52.2288, lon: 21.0033 }] },
  { id: 'depot-stp-kabaty', code: 'STP KABATY', colorHex: '#1d4ed8', kind: 'depot', labelLat: 52.1235, labelLon: 21.0715, points: [{ lat: 52.1235, lon: 21.0715 }] },
  { id: 'depot-stp-karolin', code: 'STP KAROLIN', colorHex: '#b91c1c', kind: 'depot', labelLat: 52.2195, labelLon: 20.8815, points: [{ lat: 52.2195, lon: 20.8815 }] },
  { id: 'depot-r3-mokotow', code: 'R-3 MOKOTÓW', colorHex: '#d97706', kind: 'depot', labelLat: 52.1865, labelLon: 21.0045, points: [{ lat: 52.1865, lon: 21.0045 }] },
  { id: 'depot-r1-woronicza', code: 'R-1 WORONICZA', colorHex: '#7e22ce', kind: 'depot', labelLat: 52.1885, labelLon: 21.0145, points: [{ lat: 52.1885, lon: 21.0145 }] },
];
