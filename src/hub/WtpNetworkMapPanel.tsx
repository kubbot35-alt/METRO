import { useState } from 'react';
import {
  getDefaultWarsawCorridorGeoJson,
  OsmTileMap,
  useI18n,
  WARSAW_HUB_OSM_OVERLAYS,
  type IHubSaveProfile,
  type IWtpLiveSnapshot,
} from '../core';
import type { IHubModuleLaunchPreset } from './hubTypes';
import {
  WTP_NETWORK_CATALOG,
  type IWtpNetworkCatalogEntry,
} from './wtpNetworkCatalog';
import { LOCK_WIP_MODULES, isDevModeActive } from '../config/releaseConfig';

export interface IWtpNetworkMapPanelProps {
  readonly profile: IHubSaveProfile;
  readonly wtpSnapshot: IWtpLiveSnapshot;
  readonly onLaunchWithPreset: (preset: IHubModuleLaunchPreset) => void;
}

export function WtpNetworkMapPanel({
  profile,
  wtpSnapshot,
  onLaunchWithPreset,
}: IWtpNetworkMapPanelProps) {
  const { tr } = useI18n();
  const [selectedId, setSelectedId] = useState<string>(WTP_NETWORK_CATALOG[0].id);
  const [mapViewMode, setMapViewMode] = useState<'schematic' | 'osm'>('schematic');

  const selectedEntry: IWtpNetworkCatalogEntry =
    WTP_NETWORK_CATALOG.find((e) => e.id === selectedId) ?? WTP_NETWORK_CATALOG[0];

  const isLocked = LOCK_WIP_MODULES && !isDevModeActive() && selectedEntry.moduleId !== 'metro';

  const handleLaunchClick = () => {
    if (isLocked) {
      alert(
        tr(
          'Ten moduł (Tramwaje / Autobusy) jest w trakcie prac i będzie dostępny w kolejnej aktualizacji WTP. W wersji publicznej gry grywalne jest wyłącznie Metro Warszawskie.',
          'This module (Trams / Buses) is under development and will be available in the next WTP update. Only Warsaw Metro is playable in this public release.',
        ),
      );
      return;
    }
    onLaunchWithPreset(selectedEntry.launchPreset);
  };

  const moduleStats =
    selectedEntry.moduleId === 'metro'
      ? profile.metro
      : selectedEntry.moduleId === 'trams'
        ? profile.trams
        : profile.buses;

  return (
    <section
      data-testid="wtp-network-map-panel"
      aria-label={tr('Interaktywna Mapa Sieci WTP Warszawa', 'Interactive WTP Warsaw Network Map')}
      className="grid grid-cols-1 lg:grid-cols-12 gap-5"
    >
      {/* Left 8 cols: Interactive SVG Schematic or 2D OpenStreetMap of Warsaw */}
      <div className="lg:col-span-8 rounded-2xl border border-slate-800 bg-[#080d18] p-4 shadow-xl flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="text-[10px] font-mono-tabular font-bold uppercase tracking-[0.2em] text-[#f5c71a]">
              {tr('CENTRALA RUCHU WTP WARSZAWA · SCHEMAT & GPS OSM v2.0', 'WTP WARSAW TRAFFIC DISPATCH · SCHEMATIC & OSM GPS v2.0')}
            </p>
            <h3 className="font-display text-base sm:text-lg font-bold text-slate-50">
              {tr('7 grywalnych tras (M1, M2, M3, 9, 17, 175, 179) + 4 zajezdnie', '7 Playable Routes (M1, M2, M3, 9, 17, 175, 179) + 4 Depots')}
            </h3>
          </div>

          <div className="flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-950 p-1 font-mono-tabular text-[11px]">
            <button
              type="button"
              data-testid="network-map-mode-schematic"
              onClick={() => setMapViewMode('schematic')}
              className={`cursor-pointer rounded-lg px-2.5 py-1 font-bold transition ${
                mapViewMode === 'schematic'
                  ? 'bg-[#f5c71a] text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {tr('SCHEMAT WTP', 'WTP SCHEMATIC')}
            </button>
            <button
              type="button"
              data-testid="network-map-mode-osm"
              onClick={() => setMapViewMode('osm')}
              className={`cursor-pointer rounded-lg px-2.5 py-1 font-bold transition ${
                mapViewMode === 'osm'
                  ? 'bg-emerald-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {tr('MAPA OPENSTREETMAP', 'OPENSTREETMAP 2D')}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap gap-1.5">
          {WTP_NETWORK_CATALOG.map((item) => {
            const active = item.id === selectedEntry.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`network-node-btn-${item.id}`}
                onClick={() => setSelectedId(item.id)}
                className={`cursor-pointer rounded-lg border px-2.5 py-1 font-mono-tabular text-[11px] font-bold transition ${
                  active
                    ? 'border-[#f5c71a] bg-[#f5c71a] text-slate-950'
                    : 'border-slate-700 bg-slate-900/90 text-slate-200 hover:border-slate-500'
                }`}
              >
                {item.code}
              </button>
            );
          })}
        </div>

        {mapViewMode === 'osm' ? (
          <OsmTileMap
            initialZoom={12}
            heightPx={430}
            geoJson={getDefaultWarsawCorridorGeoJson('line_9')}
            routeOverlays={WARSAW_HUB_OSM_OVERLAYS}
            selectedOverlayId={selectedEntry.id}
            onSelectOverlay={(id) => setSelectedId(id)}
          />
        ) : (
          <div className="relative w-full overflow-hidden rounded-xl border border-slate-800/90 bg-[#050811]">
            <svg
              viewBox="0 0 880 550"
              className="w-full h-auto max-h-[430px] block select-none"
              role="img"
              aria-label={tr('Schemat komunikacyjny Warszawy WTP', 'Warsaw WTP Transit Schematic')}
            >
              <defs>
                <pattern id="wtp-grid" width="40" height="40" patternUnits="userSpaceOnUse">
                  <path d="M 40 0 L 0 0 0 40" fill="none" stroke="#0f172a" strokeWidth="1" />
                </pattern>
              </defs>
              <rect width="880" height="550" fill="url(#wtp-grid)" />

              <path
                d="M 505 0 C 520 140, 560 220, 585 320 C 605 410, 635 480, 665 550"
                fill="none"
                stroke="#0c4a6e"
                strokeWidth="34"
                strokeLinecap="round"
                opacity="0.65"
              />
              <text x="530" y="52" fill="#38bdf8" fontSize="12" fontWeight="700" fontFamily="JetBrains Mono, monospace" opacity="0.8">
                WISŁA / VISTULA
              </text>

              {WTP_NETWORK_CATALOG.filter((e) => e.svgPathD).map((route) => {
                const isSel = route.id === selectedEntry.id;
                return (
                  <g
                    key={route.id}
                    onClick={() => setSelectedId(route.id)}
                    className="cursor-pointer"
                  >
                    <path
                      d={route.svgPathD}
                      fill="none"
                      stroke={route.colorHex}
                      strokeWidth={isSel ? 11 : 6.5}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      opacity={isSel ? 1 : 0.82}
                    />
                  </g>
                );
              })}

              {[
                { x: 430, y: 225, label: 'Świętokrzyska (M1/M2)' },
                { x: 430, y: 265, label: 'Centrum / Dw. Centralny (M1/9/17/175)' },
                { x: 350, y: 225, label: 'Rondo ONZ (M2/17)' },
                { x: 650, y: 185, label: 'Stadion Narodowy (M2/M3)' },
                { x: 430, y: 440, label: 'Ursynów / Imielin (M1/179)' },
              ].map((hub) => (
                <g key={hub.label}>
                  <circle cx={hub.x} cy={hub.y} r="7" fill="#0f172a" stroke="#ffffff" strokeWidth="3" />
                  <text
                    x={hub.x + 11}
                    y={hub.y - 8}
                    fill="#e2e8f0"
                    fontSize="10.5"
                    fontWeight="700"
                    fontFamily="Inter, sans-serif"
                  >
                    {hub.label}
                  </text>
                </g>
              ))}

              {WTP_NETWORK_CATALOG.map((node) => {
                const isSel = node.id === selectedEntry.id;
                const badgeW = node.kind === 'depot' ? 88 : 42;
                return (
                  <g
                    key={node.id}
                    onClick={() => setSelectedId(node.id)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={node.markerX - badgeW / 2}
                      y={node.markerY - 13}
                      width={badgeW}
                      height="26"
                      rx="6"
                      fill={isSel ? '#f5c71a' : node.colorHex}
                      stroke={isSel ? '#ffffff' : '#090d16'}
                      strokeWidth={isSel ? 2.5 : 1.5}
                    />
                    <text
                      x={node.markerX}
                      y={node.markerY + 4}
                      textAnchor="middle"
                      fill={isSel ? '#090d16' : '#ffffff'}
                      fontSize="11"
                      fontWeight="900"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {node.code}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        )}
      </div>

      {/* Right 4 cols: Selected Line / Depot Detail Drawer + Quick Launch */}
      <div
        data-testid="network-map-detail-card"
        className="lg:col-span-4 rounded-2xl border border-amber-400/45 bg-[#0a101d] p-5 shadow-2xl flex flex-col justify-between gap-4"
      >
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span
              className="rounded-lg px-3 py-1 font-mono-tabular text-xs font-extrabold text-white"
              style={{ backgroundColor: selectedEntry.colorHex }}
            >
              {selectedEntry.code}
            </span>
            <span className="font-mono-tabular text-[11px] uppercase text-slate-400">
              {selectedEntry.kind === 'depot'
                ? tr('ZAJEZDNIA TECHNICZNA (COLD & DARK)', 'TECHNICAL DEPOT (COLD & DARK)')
                : tr('LINIA KOMUNIKACYJNA WTP', 'WTP TRANSIT ROUTE')}
            </span>
          </div>

          <h4 className="font-display text-lg font-extrabold text-white leading-snug">
            {tr(selectedEntry.titlePl, selectedEntry.titleEn)}
          </h4>
          <p className="text-xs font-mono-tabular text-amber-300">
            {tr(selectedEntry.endpointsPl, selectedEntry.endpointsEn)}
          </p>

          <div className="grid grid-cols-2 gap-2.5 pt-1 font-mono-tabular text-xs">
            <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-2.5">
              <span className="block text-[10px] uppercase text-slate-400">
                {tr('Długość / Stacje', 'Length / Stops')}
              </span>
              <strong className="text-slate-100">
                {selectedEntry.distanceKm} km · {selectedEntry.stopsCount} {tr('pkt.', 'stops')}
              </strong>
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-2.5">
              <span className="block text-[10px] uppercase text-slate-400">
                {tr('Twój dorobek modułu', 'Your Module Record')}
              </span>
              <strong className="text-[#f5c71a]">
                {moduleStats.xp} XP · {moduleStats.completedCourses} {tr('kursów', 'runs')}
              </strong>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/80 p-3 space-y-1.5 text-xs">
            <div className="font-mono-tabular text-[10px] uppercase text-slate-400">
              {tr('Obsługujący tabor 3D:', 'Assigned 3D Fleet:')}
            </div>
            <div className="font-semibold text-slate-100">
              {tr(selectedEntry.fleetLabelPl, selectedEntry.fleetLabelEn)}
            </div>
          </div>

          <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/25 p-3 space-y-1 text-xs">
            <div className="font-mono-tabular text-[10px] font-bold uppercase text-emerald-300">
              {tr('Status Ruchu WTP Live:', 'WTP Live Traffic Status:')} ({wtpSnapshot.status.toUpperCase()})
            </div>
            <div className="text-slate-200">
              {tr(selectedEntry.statusPl, selectedEntry.statusEn)}
            </div>
          </div>
        </div>

        <button
          type="button"
          data-testid="network-map-launch-btn"
          onClick={handleLaunchClick}
          className={`w-full cursor-pointer rounded-xl px-5 py-3.5 font-display text-sm font-extrabold uppercase tracking-wide shadow-lg transition ${
            isLocked
              ? 'bg-slate-800 text-slate-400 border border-slate-700 cursor-not-allowed'
              : 'bg-[#f5c71a] text-slate-950 hover:bg-amber-300'
          }`}
        >
          {isLocked
            ? tr(`🔒 WKRÓTCE: ${selectedEntry.code}`, `🔒 COMING SOON: ${selectedEntry.code}`)
            : tr(`▶ URUCHOM KURS: ${selectedEntry.code}`, `▶ LAUNCH ROUTE: ${selectedEntry.code}`)}
        </button>
      </div>
    </section>
  );
}
