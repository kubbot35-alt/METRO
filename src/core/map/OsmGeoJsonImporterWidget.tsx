import React, { useCallback, useEffect, useState } from 'react';
import { useI18n } from '../../ui/i18n';
import {
  clearCustomCorridorGeoJson,
  loadCorridorGeoJson,
  saveCustomCorridorGeoJson,
  subscribeOsmCorridorUpdates,
} from './osmIndexedDbStore';
import type { IOsmCorridorStats, WtpCorridorId } from './osmMapTypes';
import { MAX_CORRIDOR_BUILDINGS } from './warsawDefaultGeoJson';

export interface IOsmGeoJsonImporterWidgetProps {
  readonly corridorId: WtpCorridorId;
  readonly onCorridorUpdated?: (stats: IOsmCorridorStats) => void;
}

export const OsmGeoJsonImporterWidget: React.FC<IOsmGeoJsonImporterWidgetProps> = ({
  corridorId,
  onCorridorUpdated,
}) => {
  const { tr } = useI18n();
  const [stats, setStats] = useState<IOsmCorridorStats | null>(null);
  const [isDragOver, setIsDragOver] = useState<boolean>(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [isError, setIsError] = useState<boolean>(false);

  const refreshStats = useCallback((): void => {
    void loadCorridorGeoJson(corridorId).then((res) => {
      setStats(res.stats);
      onCorridorUpdated?.(res.stats);
    });
  }, [corridorId, onCorridorUpdated]);

  useEffect(() => {
    refreshStats();
    const unsub = subscribeOsmCorridorUpdates((updatedId) => {
      if (updatedId === corridorId) refreshStats();
    });
    return () => unsub();
  }, [corridorId, refreshStats]);

  const handleImportText = useCallback(
    async (rawText: string, fileName: string): Promise<void> => {
      try {
        const nextStats = await saveCustomCorridorGeoJson(corridorId, rawText, fileName);
        setStats(nextStats);
        setIsError(false);
        const capInfo =
          nextStats.truncatedBuildingsCount > 0
            ? tr(
                ` (przycięto +${nextStats.truncatedBuildingsCount} odległych budynków do limitu ${MAX_CORRIDOR_BUILDINGS} dla 60 FPS)`,
                ` (trimmed +${nextStats.truncatedBuildingsCount} distant buildings to ${MAX_CORRIDOR_BUILDINGS} cap for 60 FPS)`,
              )
            : '';
        setStatusMessage(
          tr(
            `Wgrano mapę OSM "${fileName}" do IndexedDB!${capInfo}`,
            `Imported OSM map "${fileName}" to IndexedDB!${capInfo}`,
          ),
        );
        onCorridorUpdated?.(nextStats);
      } catch (err) {
        setIsError(true);
        setStatusMessage(
          tr(
            `Błąd walidacji GeoJSON: ${(err as Error).message}`,
            `GeoJSON validation error: ${(err as Error).message}`,
          ),
        );
      }
    },
    [corridorId, onCorridorUpdated, tr],
  );

  const handleFileSelected = (file: File | undefined): void => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        void handleImportText(reader.result, file.name);
      }
    };
    reader.readAsText(file);
  };

  const handleResetToDefault = async (): Promise<void> => {
    const defStats = await clearCustomCorridorGeoJson(corridorId);
    setStats(defStats);
    setIsError(false);
    setStatusMessage(
      tr(
        'Przywrócono wbudowany korytarz OSM Warszawy (Offline v2.0).',
        'Restored built-in Warsaw OSM corridor (Offline v2.0).',
      ),
    );
    onCorridorUpdated?.(defStats);
  };

  return (
    <div
      data-testid="osm-geojson-importer-widget"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragOver(true);
      }}
      onDragLeave={() => setIsDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragOver(false);
        handleFileSelected(e.dataTransfer.files?.[0]);
      }}
      className={`rounded-xl border p-2.5 text-xs font-mono-tabular transition ${
        isDragOver
          ? 'border-[#f5c71a] bg-amber-950/30'
          : 'border-slate-800 bg-slate-900/90'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
        <div className="flex items-center gap-2">
          <span className="rounded bg-emerald-500/20 border border-emerald-500/40 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
            MAPA OSM / .GEOJSON (3D + GPS)
          </span>
          <span className="text-[11px] font-bold text-slate-200">
            {stats?.sourceLabel ?? 'Warszawa OSM Built-in v2.0'}
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          <label
            data-testid="osm-upload-geojson-label"
            className="cursor-pointer rounded-lg border border-sky-500/40 bg-sky-950/50 hover:bg-sky-900/60 px-2.5 py-1 text-[10px] font-bold text-sky-200 transition"
          >
            {tr('Wgraj .geojson (Overpass Turbo)', 'Upload .geojson (Overpass Turbo)')}
            <input
              type="file"
              accept=".geojson,.json,application/geo+json,application/json"
              onChange={(e) => handleFileSelected(e.target.files?.[0])}
              className="hidden"
            />
          </label>
          {stats?.isCustomFromIndexedDb && (
            <button
              type="button"
              data-testid="osm-reset-default-btn"
              onClick={() => void handleResetToDefault()}
              className="cursor-pointer rounded-lg border border-amber-500/40 bg-amber-950/40 hover:bg-amber-900/50 px-2.5 py-1 text-[10px] font-bold text-amber-200 transition"
            >
              {tr('Wyczyść / Wróć do domyślnej mapy Warszawy', 'Clear / Restore Default Warsaw Map')}
            </button>
          )}
        </div>
      </div>

      {stats && (
        <div
          data-testid="osm-corridor-stats-bar"
          className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 text-[10px] text-slate-300"
        >
          <div className="rounded bg-slate-950/80 px-2 py-1 border border-slate-800/80">
            {tr('Ulice OSM:', 'OSM Streets:')} <strong className="text-white">{stats.streetCount}</strong>
          </div>
          <div className="rounded bg-slate-950/80 px-2 py-1 border border-slate-800/80">
            {tr('Tory TW:', 'Tram Tracks:')} <strong className="text-amber-300">{stats.tramTrackCount}</strong>
          </div>
          <div className="rounded bg-slate-950/80 px-2 py-1 border border-slate-800/80">
            {tr('Budynki 3D:', '3D Buildings:')}{' '}
            <strong className="text-sky-300">
              {stats.buildingCount} / {MAX_CORRIDOR_BUILDINGS}
            </strong>
          </div>
          <div className="rounded bg-slate-950/80 px-2 py-1 border border-slate-800/80">
            {tr('Przystanki WTP:', 'WTP Stops:')} <strong className="text-emerald-300">{stats.stopCount}</strong>
          </div>
        </div>
      )}

      {statusMessage && (
        <div
          data-testid="osm-importer-status-msg"
          className={`mt-1.5 text-[10px] font-bold ${isError ? 'text-rose-400' : 'text-emerald-300'}`}
        >
          {statusMessage}
        </div>
      )}
    </div>
  );
};
