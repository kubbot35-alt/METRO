import type {
  IGeoPoint,
  IOsmGeoJsonCollection,
  IOsmMapRouteOverlay,
  OsmTileStyleId,
} from './osmMapTypes';
import { latLonToWebMercatorTile } from './WarsawGeoProjection';

const tileImageCache = new Map<string, HTMLImageElement | 'loading' | 'failed'>();

const VISTULA_GPS_RIBBON: readonly IGeoPoint[] = [
  { lat: 52.142, lon: 21.115 },
  { lat: 52.185, lon: 21.078 },
  { lat: 52.222, lon: 21.045 },
  { lat: 52.237, lon: 21.038 },
  { lat: 52.256, lon: 21.019 },
  { lat: 52.288, lon: 20.978 },
];

const WARSAW_VECTOR_ARTERIALS: readonly {
  readonly name: string;
  readonly major?: boolean;
  readonly points: readonly IGeoPoint[];
}[] = [
  {
    name: 'Al. Jerozolimskie / Most Poniatowskiego',
    major: true,
    points: [
      { lat: 52.2155, lon: 20.955 },
      { lat: 52.2225, lon: 20.988 },
      { lat: 52.2295, lon: 21.0108 },
      { lat: 52.2355, lon: 21.038 },
      { lat: 52.2412, lon: 21.062 },
      { lat: 52.2442, lon: 21.088 },
    ],
  },
  {
    name: 'Marszałkowska / Al. KEN / Puławska',
    major: true,
    points: [
      { lat: 52.256, lon: 20.996 },
      { lat: 52.239, lon: 21.0065 },
      { lat: 52.2295, lon: 21.0108 },
      { lat: 52.211, lon: 21.0215 },
      { lat: 52.178, lon: 21.024 },
      { lat: 52.148, lon: 21.045 },
      { lat: 52.129, lon: 21.066 },
    ],
  },
  {
    name: 'Al. Niepodległości / Wołoska',
    major: true,
    points: [
      { lat: 52.238, lon: 20.998 },
      { lat: 52.215, lon: 21.0055 },
      { lat: 52.194, lon: 21.003 },
      { lat: 52.176, lon: 21.001 },
    ],
  },
  {
    name: 'Al. Żwirki i Wigury / Trakt Królewski',
    major: true,
    points: [
      { lat: 52.167, lon: 20.970 },
      { lat: 52.198, lon: 20.981 },
      { lat: 52.221, lon: 20.994 },
      { lat: 52.233, lon: 21.016 },
      { lat: 52.247, lon: 21.014 },
    ],
  },
  {
    name: 'Al. Solidarności / Most Śląsko-Dąbrowski',
    points: [
      { lat: 52.238, lon: 20.938 },
      { lat: 52.245, lon: 20.998 },
      { lat: 52.248, lon: 21.024 },
      { lat: 52.254, lon: 21.049 },
    ],
  },
  {
    name: 'Wisłostrada',
    points: [
      { lat: 52.162, lon: 21.084 },
      { lat: 52.205, lon: 21.052 },
      { lat: 52.236, lon: 21.031 },
      { lat: 52.264, lon: 21.004 },
    ],
  },
  {
    name: 'Obwodnica S8 / Prymasa Tysiąclecia',
    points: [
      { lat: 52.202, lon: 20.955 },
      { lat: 52.236, lon: 20.958 },
      { lat: 52.268, lon: 20.968 },
    ],
  },
];

const WARSAW_DISTRICT_LABELS: readonly { readonly name: string; readonly lat: number; readonly lon: number }[] = [
  { name: 'ŚRÓDMIEŚCIE', lat: 52.2318, lon: 21.009 },
  { name: 'OCHOTA', lat: 52.216, lon: 20.978 },
  { name: 'WOLA', lat: 52.239, lon: 20.962 },
  { name: 'MOKOTÓW', lat: 52.194, lon: 21.024 },
  { name: 'URSYNÓW', lat: 52.148, lon: 21.046 },
  { name: 'PRAGA PŁD.', lat: 52.242, lon: 21.078 },
  { name: 'WISŁA', lat: 52.226, lon: 21.046 },
];

export interface IOsmCanvasPaintArgs {
  readonly ctx: CanvasRenderingContext2D;
  readonly width: number;
  readonly height: number;
  readonly centerLat: number;
  readonly centerLon: number;
  readonly zoom: number;
  readonly styleId: OsmTileStyleId;
  readonly forceOffline: boolean;
  readonly headingUpRad: number;
  readonly geoJson?: IOsmGeoJsonCollection;
  readonly routeOverlays?: readonly IOsmMapRouteOverlay[];
  readonly selectedOverlayId?: string;
  readonly vehiclePos?: IGeoPoint;
  readonly onTileLoaded?: () => void;
}

function projectToScreen(
  lat: number,
  lon: number,
  centerPxX: number,
  centerPxY: number,
  halfW: number,
  halfH: number,
  zoom: number,
): { readonly x: number; readonly y: number } {
  const pt = latLonToWebMercatorTile(lat, lon, zoom);
  return {
    x: halfW + (pt.globalPxX - centerPxX),
    y: halfH + (pt.globalPxY - centerPxY),
  };
}

function resolveTileUrl(styleId: OsmTileStyleId, z: number, x: number, y: number): string | null {
  if (styleId === 'offline_vector') return null;
  // Standard OpenStreetMap XYZ tiles (OSM Dark uses canvas dark-inversion filter to avoid third-party watermarked basemaps)
  return `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
}

function drawXyzTilesIfOnline(args: IOsmCanvasPaintArgs, centerPxX: number, centerPxY: number): boolean {
  if (args.forceOffline || args.styleId === 'offline_vector') return false;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;

  const { ctx, width, height, zoom, styleId, onTileLoaded } = args;
  const halfW = width * 0.5;
  const halfH = height * 0.5;
  const minTileX = Math.floor((centerPxX - halfW - 128) / 256);
  const maxTileX = Math.floor((centerPxX + halfW + 128) / 256);
  const minTileY = Math.floor((centerPxY - halfH - 128) / 256);
  const maxTileY = Math.floor((centerPxY + halfH + 128) / 256);
  const maxIndex = Math.pow(2, zoom);

  let anyTileDrawn = false;
  ctx.save();
  if (styleId === 'carto_dark') {
    ctx.filter = 'invert(92%) hue-rotate(180deg) brightness(94%) contrast(92%) saturate(80%)';
  }
  for (let tx = minTileX; tx <= maxTileX; tx += 1) {
    for (let ty = minTileY; ty <= maxTileY; ty += 1) {
      if (ty < 0 || ty >= maxIndex) continue;
      const wrappedX = ((tx % maxIndex) + maxIndex) % maxIndex;
      const url = resolveTileUrl(styleId, zoom, wrappedX, ty);
      if (!url) continue;
      const cached = tileImageCache.get(url);
      if (cached instanceof HTMLImageElement && cached.complete && cached.naturalWidth > 0) {
        const dx = halfW + (tx * 256 - centerPxX);
        const dy = halfH + (ty * 256 - centerPxY);
        ctx.drawImage(cached, dx, dy, 256, 256);
        anyTileDrawn = true;
      } else if (!cached && typeof Image !== 'undefined') {
        tileImageCache.set(url, 'loading');
        const img = new Image();
        img.crossOrigin = 'anonymous';
        img.onload = () => {
          tileImageCache.set(url, img);
          onTileLoaded?.();
        };
        img.onerror = () => {
          tileImageCache.set(url, 'failed');
        };
        img.src = url;
      }
    }
  }
  ctx.restore();
  return anyTileDrawn;
}

function drawVectorWarsawBaseAndGeoJson(
  args: IOsmCanvasPaintArgs,
  centerPxX: number,
  centerPxY: number,
  tilesDrawn: boolean,
): void {
  const { ctx, width, height, zoom, geoJson, styleId } = args;
  const halfW = width * 0.5;
  const halfH = height * 0.5;
  const isClassic = styleId === 'osm_classic';

  if (!tilesDrawn) {
    ctx.strokeStyle = isClassic ? 'rgba(51, 65, 85, 0.35)' : 'rgba(30, 41, 59, 0.55)';
    ctx.lineWidth = 1;
    const step = 48;
    for (let gx = 0; gx < width; gx += step) {
      ctx.beginPath();
      ctx.moveTo(gx, 0);
      ctx.lineTo(gx, height);
      ctx.stroke();
    }
    for (let gy = 0; gy < height; gy += step) {
      ctx.beginPath();
      ctx.moveTo(0, gy);
      ctx.lineTo(width, gy);
      ctx.stroke();
    }

    ctx.save();
    for (const art of WARSAW_VECTOR_ARTERIALS) {
      ctx.beginPath();
      art.points.forEach((pt, idx) => {
        const p = projectToScreen(pt.lat, pt.lon, centerPxX, centerPxY, halfW, halfH, zoom);
        if (idx === 0) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      });
      ctx.strokeStyle = art.major
        ? 'rgba(148, 163, 184, 0.42)'
        : 'rgba(100, 116, 139, 0.34)';
      ctx.lineWidth = art.major ? Math.max(2.5, (zoom - 10) * 1.4) : Math.max(1.5, (zoom - 10) * 0.9);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.stroke();
    }
    ctx.restore();
  }

  ctx.save();
  ctx.beginPath();
  VISTULA_GPS_RIBBON.forEach((pt, idx) => {
    const p = projectToScreen(pt.lat, pt.lon, centerPxX, centerPxY, halfW, halfH, zoom);
    if (idx === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  });
  ctx.strokeStyle = tilesDrawn ? 'rgba(14, 165, 233, 0.22)' : 'rgba(14, 116, 144, 0.65)';
  ctx.lineWidth = Math.max(12, (zoom - 10) * 7);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
  ctx.restore();

  if (!tilesDrawn) {
    ctx.save();
    ctx.font = '700 10px "JetBrains Mono", monospace';
    ctx.fillStyle = 'rgba(148, 163, 184, 0.55)';
    ctx.textAlign = 'center';
    for (const lbl of WARSAW_DISTRICT_LABELS) {
      const p = projectToScreen(lbl.lat, lbl.lon, centerPxX, centerPxY, halfW, halfH, zoom);
      if (p.x >= 20 && p.x <= width - 20 && p.y >= 16 && p.y <= height - 16) {
        ctx.fillText(lbl.name, p.x, p.y);
      }
    }
    ctx.restore();
  }

  if (!geoJson) return;
  for (const f of geoJson.features) {
    if (f.geometry.type === 'Polygon' && f.properties.building) {
      const ring = f.geometry.coordinates[0];
      if (!ring || ring.length < 3) continue;
      ctx.beginPath();
      ring.forEach((c, idx) => {
        const s = projectToScreen(c[1], c[0], centerPxX, centerPxY, halfW, halfH, zoom);
        if (idx === 0) ctx.moveTo(s.x, s.y);
        else ctx.lineTo(s.x, s.y);
      });
      ctx.closePath();
      ctx.fillStyle = f.properties.building === 'office' ? 'rgba(56, 189, 248, 0.22)' : 'rgba(148, 163, 184, 0.22)';
      ctx.fill();
    } else if (f.geometry.type === 'LineString') {
      ctx.beginPath();
      f.geometry.coordinates.forEach((c, idx) => {
        const s = projectToScreen(c[1], c[0], centerPxX, centerPxY, halfW, halfH, zoom);
        if (idx === 0) ctx.moveTo(s.x, s.y);
        else ctx.lineTo(s.x, s.y);
      });
      ctx.strokeStyle =
        f.properties.railway === 'tram'
          ? '#f59e0b'
          : f.properties.busway
            ? '#ef4444'
            : 'rgba(148, 163, 184, 0.65)';
      ctx.lineWidth = f.properties.railway === 'tram' ? 3 : f.properties.highway === 'primary' ? 4.5 : 2;
      ctx.stroke();
    }
  }
}

export function paintOsmCanvasMap(args: IOsmCanvasPaintArgs): void {
  const { ctx, width, height, centerLat, centerLon, zoom, headingUpRad, routeOverlays, selectedOverlayId, vehiclePos } = args;
  const centerMerc = latLonToWebMercatorTile(centerLat, centerLon, zoom);
  const halfW = width * 0.5;
  const halfH = height * 0.5;

  ctx.save();
  ctx.fillStyle = args.styleId === 'osm_classic' ? '#0f172a' : '#060a12';
  ctx.fillRect(0, 0, width, height);

  if (Math.abs(headingUpRad) > 0.001) {
    ctx.translate(halfW, halfH);
    ctx.rotate(headingUpRad);
    ctx.translate(-halfW, -halfH);
  }

  const tilesDrawn = drawXyzTilesIfOnline(args, centerMerc.globalPxX, centerMerc.globalPxY);
  drawVectorWarsawBaseAndGeoJson(args, centerMerc.globalPxX, centerMerc.globalPxY, tilesDrawn);

  if (routeOverlays) {
    for (const ov of routeOverlays) {
      if (ov.points.length > 1) {
        ctx.beginPath();
        ov.points.forEach((pt, idx) => {
          const p = projectToScreen(pt.lat, pt.lon, centerMerc.globalPxX, centerMerc.globalPxY, halfW, halfH, zoom);
          if (idx === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        });
        ctx.strokeStyle = ov.colorHex;
        ctx.lineWidth = ov.id === selectedOverlayId ? 6 : 3.5;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
    }
  }
  ctx.restore();

  if (vehiclePos) {
    const vp = projectToScreen(vehiclePos.lat, vehiclePos.lon, centerMerc.globalPxX, centerMerc.globalPxY, halfW, halfH, zoom);
    ctx.save();
    ctx.translate(vp.x, vp.y);
    ctx.fillStyle = '#f5c71a';
    ctx.strokeStyle = '#090d16';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, -10);
    ctx.lineTo(7, 8);
    ctx.lineTo(0, 4);
    ctx.lineTo(-7, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
}
