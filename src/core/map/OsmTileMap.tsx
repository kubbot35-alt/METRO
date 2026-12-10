import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useI18n } from '../../ui/i18n';
import { paintOsmCanvasMap } from './osmCanvasPainter';
import type {
  IGeoPoint,
  IOsmGeoJsonCollection,
  IOsmMapRouteOverlay,
  OsmTileStyleId,
} from './osmMapTypes';
import {
  latLonToWebMercatorTile,
  WARSAW_ORIGIN_LAT,
  WARSAW_ORIGIN_LON,
} from './WarsawGeoProjection';

export interface IOsmLiveMarker {
  readonly id: string;
  readonly lat: number;
  readonly lon: number;
  readonly label: string;
  readonly subLabel?: string;
  readonly colorHex: string;
  readonly kind?: 'vehicle' | 'junction' | 'incident' | 'depot';
  readonly selected?: boolean;
  readonly pulse?: boolean;
  readonly onClick?: () => void;
}

export interface IOsmTileMapProps {
  readonly centerLat?: number;
  readonly centerLon?: number;
  readonly initialZoom?: number;
  readonly heightPx?: number;
  readonly headingUpRad?: number;
  readonly forceOffline?: boolean;
  readonly geoJson?: IOsmGeoJsonCollection;
  readonly routeOverlays?: readonly IOsmMapRouteOverlay[];
  readonly liveMarkers?: readonly IOsmLiveMarker[];
  readonly selectedOverlayId?: string;
  readonly onSelectOverlay?: (id: string) => void;
  readonly vehiclePos?: IGeoPoint;
  readonly compactHud?: boolean;
}

export const OsmTileMap: React.FC<IOsmTileMapProps> = ({
  centerLat = WARSAW_ORIGIN_LAT,
  centerLon = WARSAW_ORIGIN_LON,
  initialZoom = 12,
  heightPx = 420,
  headingUpRad = 0,
  forceOffline = false,
  geoJson,
  routeOverlays,
  liveMarkers,
  selectedOverlayId,
  onSelectOverlay,
  vehiclePos,
  compactHud = false,
}) => {
  const { tr } = useI18n();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [styleId, setStyleId] = useState<OsmTileStyleId>('carto_dark');
  const [zoom, setZoom] = useState<number>(initialZoom);
  const [panOffsetDeg, setPanOffsetDeg] = useState<{ readonly dLat: number; readonly dLon: number }>({
    dLat: 0,
    dLon: 0,
  });
  const [tileTick, setTileTick] = useState<number>(0);
  const dragRef = useRef<{ active: boolean; lastX: number; lastY: number }>({
    active: false,
    lastX: 0,
    lastY: 0,
  });

  const effectiveLat = (vehiclePos ? vehiclePos.lat : centerLat) + panOffsetDeg.dLat;
  const effectiveLon = (vehiclePos ? vehiclePos.lon : centerLon) + panOffsetDeg.dLon;

  const requestTileRedraw = useCallback((): void => {
    setTileTick((t) => (t + 1) % 10000);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const w = canvas.clientWidth || 640;
    const h = canvas.clientHeight || heightPx;
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    paintOsmCanvasMap({
      ctx,
      width: w,
      height: h,
      centerLat: effectiveLat,
      centerLon: effectiveLon,
      zoom,
      styleId,
      forceOffline,
      headingUpRad,
      geoJson,
      routeOverlays,
      selectedOverlayId,
      vehiclePos,
      onTileLoaded: requestTileRedraw,
    });
  }, [
    effectiveLat,
    effectiveLon,
    zoom,
    styleId,
    forceOffline,
    headingUpRad,
    geoJson,
    routeOverlays,
    selectedOverlayId,
    vehiclePos,
    heightPx,
    tileTick,
    requestTileRedraw,
  ]);

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>): void => {
    dragRef.current = { active: true, lastX: e.clientX, lastY: e.clientY };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>): void => {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.lastX;
    const dy = e.clientY - dragRef.current.lastY;
    dragRef.current.lastX = e.clientX;
    dragRef.current.lastY = e.clientY;
    const degPerPx = 0.00035 * Math.pow(2, 13 - zoom);
    setPanOffsetDeg((prev) => ({
      dLat: prev.dLat + dy * degPerPx,
      dLon: prev.dLon - dx * degPerPx * 1.6,
    }));
  };

  const handlePointerUp = (): void => {
    dragRef.current.active = false;
  };

  const centerMerc = latLonToWebMercatorTile(effectiveLat, effectiveLon, zoom);

  return (
    <div
      data-testid="osm-tile-map-container"
      className="relative w-full overflow-hidden rounded-xl border border-slate-800 bg-[#050811] select-none"
      style={{ height: `${heightPx}px` }}
    >
      <canvas
        ref={canvasRef}
        data-testid="osm-tile-map-canvas"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerUp}
        className="w-full h-full block cursor-grab active:cursor-grabbing"
      />

      {/* Clickable Route & Depot Pins in Hub Mode */}
      {!compactHud && routeOverlays && !liveMarkers && (
        <div className="pointer-events-none absolute inset-0">
          {routeOverlays.map((ov) => {
            const canvas = canvasRef.current;
            const cw = canvas?.clientWidth || 720;
            const ch = canvas?.clientHeight || heightPx;
            const pt = latLonToWebMercatorTile(ov.labelLat, ov.labelLon, zoom);
            const sx = cw * 0.5 + (pt.globalPxX - centerMerc.globalPxX);
            const sy = ch * 0.5 + (pt.globalPxY - centerMerc.globalPxY);
            if (sx < 15 || sx > cw - 15 || sy < 15 || sy > ch - 15) return null;
            const isSel = ov.id === selectedOverlayId;
            return (
              <button
                key={ov.id}
                type="button"
                data-testid={`osm-pin-${ov.id}`}
                onClick={() => onSelectOverlay?.(ov.id)}
                style={{
                  left: `${sx}px`,
                  top: `${sy}px`,
                  backgroundColor: isSel ? '#f5c71a' : ov.colorHex,
                }}
                className={`pointer-events-auto -translate-x-1/2 -translate-y-1/2 absolute rounded-md px-2 py-0.5 font-mono-tabular text-[10px] font-black shadow-lg border cursor-pointer transition ${
                  isSel ? 'text-slate-950 border-white scale-110 z-10' : 'text-white border-slate-950/80'
                }`}
              >
                {ov.code}
              </button>
            );
          })}
        </div>
      )}

      {/* Live OCC Vehicle, SB Junction & Incident Markers */}
      {!compactHud && liveMarkers && liveMarkers.length > 0 && (
        <div className="pointer-events-none absolute inset-0">
          {liveMarkers.map((mk) => {
            const canvas = canvasRef.current;
            const cw = canvas?.clientWidth || 720;
            const ch = canvas?.clientHeight || heightPx;
            const pt = latLonToWebMercatorTile(mk.lat, mk.lon, zoom);
            const sx = cw * 0.5 + (pt.globalPxX - centerMerc.globalPxX);
            const sy = ch * 0.5 + (pt.globalPxY - centerMerc.globalPxY);
            if (sx < 12 || sx > cw - 12 || sy < 12 || sy > ch - 12) return null;
            return (
              <button
                key={mk.id}
                type="button"
                data-testid={`osm-live-marker-${mk.id}`}
                onClick={mk.onClick}
                style={{
                  left: `${sx}px`,
                  top: `${sy}px`,
                  backgroundColor: mk.selected ? '#f5c71a' : mk.colorHex,
                }}
                className={`pointer-events-auto -translate-x-1/2 -translate-y-1/2 absolute rounded-md px-1.5 py-0.5 font-mono-tabular text-[10px] font-black shadow-lg border cursor-pointer transition whitespace-nowrap ${
                  mk.selected
                    ? 'text-slate-950 border-white scale-110 z-20 ring-2 ring-amber-300'
                    : 'text-white border-slate-950/90 z-10 hover:scale-105'
                } ${mk.pulse ? 'animate-pulse' : ''}`}
              >
                <span>{mk.label}</span>
                {mk.subLabel && (
                  <span className="ml-1 opacity-85 font-semibold text-[9px]">{mk.subLabel}</span>
                )}
              </button>
            );
          })}
        </div>
      )}

      {/* Top-Left Style Switcher & Zoom Controls */}
      <div
        className={`absolute flex items-center gap-1 bg-slate-950/90 border border-slate-800 rounded-lg font-mono-tabular ${
          compactHud ? 'top-1.5 left-1.5 p-0.5 text-[9px]' : 'top-2.5 left-2.5 flex-wrap gap-1.5 p-1 text-[10px]'
        }`}
      >
        {(
          [
            ['carto_dark', compactHud ? 'Dark' : 'OSM Dark'],
            ['osm_classic', compactHud ? 'OSM' : 'OSM Classic'],
            ['offline_vector', compactHud ? 'Vec' : tr('Wektor Offline', 'Offline Vector')],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            data-testid={`osm-style-${id}`}
            onClick={() => setStyleId(id)}
            className={`${compactHud ? 'px-1.5 py-0.5' : 'px-2 py-0.5'} rounded cursor-pointer transition ${
              styleId === id
                ? 'bg-[#f5c71a] text-slate-950 font-bold'
                : 'text-slate-300 hover:bg-slate-800'
            }`}
          >
            {label}
          </button>
        ))}
        <span className="text-slate-600">|</span>
        <button
          type="button"
          aria-label={tr('Przybliż mapę OSM', 'Zoom in OSM map')}
          onClick={() => setZoom((z) => Math.min(16, z + 1))}
          className="px-1.5 py-0.5 rounded bg-slate-900 hover:bg-slate-800 text-slate-200 font-bold cursor-pointer"
        >
          +
        </button>
        <button
          type="button"
          aria-label={tr('Oddal mapę OSM', 'Zoom out OSM map')}
          onClick={() => setZoom((z) => Math.max(10, z - 1))}
          className="px-1.5 py-0.5 rounded bg-slate-900 hover:bg-slate-800 text-slate-200 font-bold cursor-pointer"
        >
          −
        </button>
        {(Math.abs(panOffsetDeg.dLat) > 0.0001 || Math.abs(panOffsetDeg.dLon) > 0.0001) && (
          <button
            type="button"
            onClick={() => setPanOffsetDeg({ dLat: 0, dLon: 0 })}
            className="px-1.5 py-0.5 rounded bg-slate-800 text-amber-300 cursor-pointer"
          >
            {tr('Centruj', 'Center')}
          </button>
        )}
      </div>

      {/* Required OpenStreetMap Attribution */}
      <div
        data-testid="osm-attribution-badge"
        className="absolute bottom-1 right-1.5 rounded bg-slate-950/85 px-1.5 py-0.5 font-mono-tabular text-[9px] text-slate-400 border border-slate-800/80 whitespace-nowrap"
      >
        {compactHud
          ? `© OpenStreetMap · ${effectiveLat.toFixed(4)}°N, ${effectiveLon.toFixed(4)}°E`
          : `© OpenStreetMap contributors · Warsaw GPS (${effectiveLat.toFixed(4)}°N, ${effectiveLon.toFixed(4)}°E)`}
      </div>
    </div>
  );
};
