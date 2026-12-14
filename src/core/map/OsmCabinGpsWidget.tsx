import React, { useEffect, useState } from 'react';
import { useI18n } from '../../ui/i18n';
import { loadCorridorGeoJson, subscribeOsmCorridorUpdates } from './osmIndexedDbStore';
import type { IOsmGeoJsonCollection, WtpCorridorId } from './osmMapTypes';
import { OsmTileMap } from './OsmTileMap';
import {
  corridorLocalToWarsawGps,
  resolveOsmStreetNameForCorridor,
} from './WarsawGeoProjection';

export interface IOsmCabinGpsWidgetProps {
  readonly corridorId: WtpCorridorId;
  readonly sM: number;
  readonly lateralOffsetM?: number;
  readonly headingYawRad: number;
  readonly nextStopName: string;
  readonly distanceToNextStopM: number;
  readonly lineCode: string;
  readonly defaultExpanded?: boolean;
  readonly compact?: boolean;
  readonly translucent?: boolean;
}

export const OsmCabinGpsWidget: React.FC<IOsmCabinGpsWidgetProps> = ({
  corridorId,
  sM,
  lateralOffsetM = 0,
  headingYawRad,
  nextStopName,
  distanceToNextStopM,
  lineCode,
  defaultExpanded = true,
  compact = false,
  translucent = false,
}) => {
  const { tr } = useI18n();
  const [expanded, setExpanded] = useState<boolean>(defaultExpanded);
  const [headingUp, setHeadingUp] = useState<boolean>(true);
  const [geoJson, setGeoJson] = useState<IOsmGeoJsonCollection | undefined>(undefined);

  const lastSyncMsRef = React.useRef<number>(0);

  // Throttled GPS state updated at max 10 Hz (every 100ms) outside the 3D render loop
  const [throttledState, setThrottledState] = useState(() => ({
    sM,
    lateralOffsetM,
    headingYawRad,
  }));

  useEffect(() => {
    const now = performance.now();
    const elapsed = now - lastSyncMsRef.current;
    if (elapsed >= 100) {
      lastSyncMsRef.current = now;
      setThrottledState({ sM, lateralOffsetM, headingYawRad });
      return undefined;
    }
    const timer = window.setTimeout(() => {
      lastSyncMsRef.current = performance.now();
      setThrottledState({ sM, lateralOffsetM, headingYawRad });
    }, 100 - elapsed);
    return () => window.clearTimeout(timer);
  }, [sM, lateralOffsetM, headingYawRad]);

  useEffect(() => {
    let mounted = true;
    const reload = (): void => {
      void loadCorridorGeoJson(corridorId).then((res) => {
        if (mounted) setGeoJson(res.collection);
      });
    };
    reload();
    const unsub = subscribeOsmCorridorUpdates((updatedId) => {
      if (updatedId === corridorId) reload();
    });
    return () => {
      mounted = false;
      unsub();
    };
  }, [corridorId]);

  const gpsPos = corridorLocalToWarsawGps(
    corridorId,
    throttledState.lateralOffsetM,
    -throttledState.sM,
  );
  const currentStreet = resolveOsmStreetNameForCorridor(corridorId, throttledState.sM);

  const widthClass = !expanded && compact
    ? 'w-auto max-w-[230px]'
    : compact
      ? 'w-56'
      : 'w-72 sm:w-80';
  const surfaceClass = translucent
    ? 'border-slate-700/60 bg-[#070b14]/68 hover:bg-[#070b14]/88 opacity-85 hover:opacity-100 transition-opacity'
    : 'border-slate-700/90 bg-[#070b14]/95';

  return (
    <aside
      data-testid="osm-cabin-gps-widget"
      aria-label={tr('Pokładowy terminal GPS OpenStreetMap', 'Onboard OpenStreetMap GPS Terminal')}
      className={`pointer-events-auto rounded-xl border shadow-xl font-mono-tabular text-xs ${widthClass} ${surfaceClass} ${compact ? 'p-1.5' : 'p-2.5'}`}
    >
      <div className={`flex items-center justify-between gap-2 ${expanded ? 'mb-1.5' : ''}`}>
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="rounded bg-[#f5c71a] px-1.5 py-0.5 text-[10px] font-black text-slate-950 whitespace-nowrap shrink-0">
            GPS · {lineCode}
          </span>
          <span
            data-testid="osm-gps-street-name"
            className="truncate font-bold text-slate-100 text-[10px]"
          >
            {currentStreet}
          </span>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {expanded && (
            <button
              type="button"
              onClick={() => setHeadingUp((h) => !h)}
              className="rounded border border-slate-700 bg-slate-900/90 px-1.5 py-0.5 text-[9px] text-sky-300 cursor-pointer whitespace-nowrap"
            >
              {headingUp ? 'HDG-UP' : 'N-UP'}
            </button>
          )}
          <button
            type="button"
            data-testid="osm-gps-toggle-btn"
            aria-expanded={expanded}
            aria-label={expanded ? tr('Zwiń minimapę GPS', 'Collapse GPS minimap') : tr('Rozwiń minimapę GPS', 'Expand GPS minimap')}
            onClick={() => setExpanded((e) => !e)}
            className="rounded border border-slate-700 bg-slate-900/90 px-1.5 py-0.5 text-[9px] text-slate-200 cursor-pointer"
          >
            {expanded ? '▾' : '▴'}
          </button>
        </div>
      </div>

      {expanded && (
        <>
          <OsmTileMap
            centerLat={gpsPos.lat}
            centerLon={gpsPos.lon}
            initialZoom={15}
            heightPx={compact ? 112 : 158}
            headingUpRad={headingUp ? -throttledState.headingYawRad : 0}
            geoJson={geoJson}
            vehiclePos={gpsPos}
            compactHud
          />
          <div className="mt-1 flex items-center justify-between text-[10px] text-slate-300">
            <span className="truncate max-w-[140px]">
              {tr('Cel:', 'Next:')} <strong className="text-amber-300">{nextStopName}</strong>
            </span>
            <span className="font-bold text-emerald-400">
              {Math.max(0, Math.round(distanceToNextStopM))} m
            </span>
          </div>
        </>
      )}
    </aside>
  );
};
