import type { IGeoPoint, IWorldPoint2D, WtpCorridorId } from './osmMapTypes';

export const WARSAW_ORIGIN_LAT = 52.2318;
export const WARSAW_ORIGIN_LON = 21.0060;

const DEG_TO_RAD = Math.PI / 180;
const METERS_PER_DEG_LAT = 111132.92;
const METERS_PER_DEG_LON_AT_WARSAW = 111412.84 * Math.cos(WARSAW_ORIGIN_LAT * DEG_TO_RAD);

export interface IWarsawGeoProjection {
  latLonToWorld(lat: number, lon: number): IWorldPoint2D;
  worldToLatLon(x: number, z: number): IGeoPoint;
}

export function latLonToWorld(
  lat: number,
  lon: number,
  originLat: number = WARSAW_ORIGIN_LAT,
  originLon: number = WARSAW_ORIGIN_LON,
): IWorldPoint2D {
  const metersPerLon =
    originLat === WARSAW_ORIGIN_LAT
      ? METERS_PER_DEG_LON_AT_WARSAW
      : 111412.84 * Math.cos(originLat * DEG_TO_RAD);
  const x = (lon - originLon) * metersPerLon;
  const z = -(lat - originLat) * METERS_PER_DEG_LAT;
  return { x: Number(x.toFixed(2)), z: Number(z.toFixed(2)) };
}

export function worldToLatLon(
  x: number,
  z: number,
  originLat: number = WARSAW_ORIGIN_LAT,
  originLon: number = WARSAW_ORIGIN_LON,
): IGeoPoint {
  const metersPerLon =
    originLat === WARSAW_ORIGIN_LAT
      ? METERS_PER_DEG_LON_AT_WARSAW
      : 111412.84 * Math.cos(originLat * DEG_TO_RAD);
  const lat = originLat - z / METERS_PER_DEG_LAT;
  const lon = originLon + x / metersPerLon;
  return { lat: Number(lat.toFixed(6)), lon: Number(lon.toFixed(6)) };
}

export function latLonToWebMercatorTile(
  lat: number,
  lon: number,
  zoom: number,
): {
  readonly tileX: number;
  readonly tileY: number;
  readonly globalPxX: number;
  readonly globalPxY: number;
} {
  const clampedLat = Math.max(-85.0511, Math.min(85.0511, lat));
  const n = Math.pow(2, zoom);
  const latRad = clampedLat * DEG_TO_RAD;
  const xFloat = ((lon + 180) / 360) * n;
  const yFloat = ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n;
  return {
    tileX: Math.floor(xFloat),
    tileY: Math.floor(yFloat),
    globalPxX: xFloat * 256,
    globalPxY: yFloat * 256,
  };
}

interface ICorridorAnchorSpec {
  readonly startLat: number;
  readonly startLon: number;
  readonly bearingRad: number;
}

const CORRIDOR_ANCHORS: Record<WtpCorridorId, ICorridorAnchorSpec> = {
  line_9: { startLat: 52.2202, startLon: 20.9842, bearingRad: 1.18 },
  line_17: { startLat: 52.1825, startLon: 21.0018, bearingRad: 0.04 },
  line_175: { startLat: 52.1695, startLon: 20.9715, bearingRad: 0.34 },
  line_179: { startLat: 52.1615, startLon: 21.0285, bearingRad: 2.38 },
  line_n37: { startLat: 52.1315, startLon: 21.0655, bearingRad: -0.34 },
  warsaw_hub: { startLat: WARSAW_ORIGIN_LAT, startLon: WARSAW_ORIGIN_LON, bearingRad: 0 },
};

export function corridorLocalToWarsawGps(
  corridorId: WtpCorridorId,
  localX: number,
  localZ: number,
): IGeoPoint {
  const spec = CORRIDOR_ANCHORS[corridorId];
  const anchorWorld = latLonToWorld(spec.startLat, spec.startLon);
  const sForward = -localZ;
  const cosB = Math.cos(spec.bearingRad);
  const sinB = Math.sin(spec.bearingRad);
  const worldX = anchorWorld.x + sinB * sForward + cosB * localX;
  const worldZ = anchorWorld.z - cosB * sForward + sinB * localX;
  return worldToLatLon(worldX, worldZ);
}

export function warsawGpsToCorridorLocal(
  corridorId: WtpCorridorId,
  lat: number,
  lon: number,
): IWorldPoint2D {
  const spec = CORRIDOR_ANCHORS[corridorId];
  const anchorWorld = latLonToWorld(spec.startLat, spec.startLon);
  const ptWorld = latLonToWorld(lat, lon);
  const dx = ptWorld.x - anchorWorld.x;
  const dz = ptWorld.z - anchorWorld.z;
  const cosB = Math.cos(spec.bearingRad);
  const sinB = Math.sin(spec.bearingRad);
  const sForward = dx * sinB - dz * cosB;
  const localX = dx * cosB + dz * sinB;
  return { x: Number(localX.toFixed(2)), z: Number((-sForward).toFixed(2)) };
}

export function resolveOsmStreetNameForCorridor(corridorId: WtpCorridorId, sM: number): string {
  if (corridorId === 'line_9') {
    if (sM < 220) return 'Pl. Narutowicza (Pętla TW)';
    if (sM < 1580) return 'Aleje Jerozolimskie';
    if (sM < 2260) return 'Most Poniatowskiego';
    if (sM < 2920) return 'Aleja Waszyngtona';
    return 'Rondo Wiatraczna (Pętla TW)';
  }
  if (corridorId === 'line_17') {
    if (sM < 280) return 'ul. Woronicza / Zajezdnia R-3 Mokotów';
    if (sM < 1420) return 'ul. Wołoska';
    if (sM < 2380) return 'Aleja Niepodległości';
    return 'Al. Jana Pawła II / Rondo ONZ';
  }
  if (corridorId === 'line_175') {
    if (sM < 320) return 'ul. Komitetu Obrony Robotników (Lotnisko)';
    if (sM < 1580) return 'Al. Żwirki i Wigury (BUSPAS)';
    if (sM < 2350) return 'Aleje Jerozolimskie';
    if (sM < 3120) return 'ul. Nowy Świat / Krakowskie Przedmieście';
    return 'Plac Marszałka Józefa Piłsudskiego';
  }
  if (corridorId === 'line_179') {
    if (sM < 220) return 'ul. Jastrzębowskiego (Ursynów Płn.)';
    if (sM < 2850) return 'Al. Komisji Edukacji Narodowej (KEN)';
    return 'ul. Wąwozowa / Os. Kabaty';
  }
  if (corridorId === 'line_n37') {
    if (sM < 680) return 'Al. KEN / Os. Kabaty (Nocna N37)';
    if (sM < 1550) return 'Al. Wilanowska / Metro Wilanowska';
    if (sM < 2450) return 'ul. Puławska / Pl. Unii Lubelskiej';
    if (sM < 3180) return 'ul. Marszałkowska / Centrum';
    return 'Dworzec Centralny — Pętla Zlotowa (N37)';
  }
  return 'Warszawa – Śródmieście (WTP)';
}
