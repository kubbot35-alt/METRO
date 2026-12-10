import React, { useEffect, useMemo, useState } from 'react';
import { OccIncidentLogStrip } from '../../components/hud/OccIncidentLogStrip';
import { useI18n } from '../../ui/i18n';
import { playOccDispatchNotification } from '../audio/liveWarsawAudioSynths';
import { OsmTileMap, type IOsmLiveMarker } from '../map/OsmTileMap';
import { WARSAW_HUB_OSM_OVERLAYS } from '../map/warsawDefaultGeoJson';
import {
  activateOccSbGreenWave,
  buildOccJumpInPreset,
  createInitialSurfaceOccState,
  dispatchOccNadzorRuchu,
  dispatchOccReserveVehicle,
  stepSurfaceOccState,
  type IOccJumpInTarget,
  type ISurfaceOccSnapshot,
} from './surfaceOccEngine';

export interface ISurfaceOccPanelProps {
  readonly onJumpIn: (target: IOccJumpInTarget) => void;
  readonly onClose?: () => void;
  readonly isModal?: boolean;
}

let occUiAudioCtx: AudioContext | null = null;
function playOccUiChime(): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!occUiAudioCtx) occUiAudioCtx = new AudioCtx();
    if (occUiAudioCtx.state === 'suspended') void occUiAudioCtx.resume();
    playOccDispatchNotification(occUiAudioCtx, occUiAudioCtx.destination);
  } catch {
    // Ignore audio gesture restrictions in headless contexts
  }
}

export const SurfaceOccPanel: React.FC<ISurfaceOccPanelProps> = ({
  onJumpIn,
  onClose,
  isModal = false,
}) => {
  const { tr } = useI18n();
  const [occ, setOcc] = useState<ISurfaceOccSnapshot>(() => createInitialSurfaceOccState());
  const [selectedVehicleId, setSelectedVehicleId] = useState<string>('occ-bn37-8840');
  const [filterMode, setFilterMode] = useState<'all' | 'trams' | 'buses'>('all');

  useEffect(() => {
    const id = window.setInterval(() => {
      setOcc((prev) => stepSurfaceOccState(prev, 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const visibleVehicles = useMemo(
    () =>
      occ.vehicles.filter((v) =>
        filterMode === 'all' ? true : v.moduleId === filterMode,
      ),
    [occ.vehicles, filterMode],
  );

  const selectedVehicle =
    occ.vehicles.find((v) => v.id === selectedVehicleId) ?? visibleVehicles[0] ?? occ.vehicles[0];

  const liveMarkers = useMemo<IOsmLiveMarker[]>(() => {
    const vehiclePins: IOsmLiveMarker[] = visibleVehicles.map((v) => ({
      id: v.id,
      lat: v.lat,
      lon: v.lon,
      label: `${v.lineId} #${v.fleetNumber}`,
      subLabel: `${v.speedKmh} km/h`,
      colorHex:
        v.lineId === 'N37'
          ? '#1e1b4b'
          : v.moduleId === 'trams'
            ? '#d61f2c'
            : '#f59e0b',
      kind: 'vehicle',
      selected: v.id === selectedVehicle?.id,
      onClick: () => setSelectedVehicleId(v.id),
    }));

    const junctionPins: IOsmLiveMarker[] = occ.junctions.map((j) => ({
      id: j.id,
      lat: j.lat,
      lon: j.lon,
      label: j.greenWaveActive ? `SB ✓ ${Math.ceil(j.greenWaveRemainingSec)}s` : 'SB ●',
      colorHex: j.greenWaveActive ? '#16a34a' : '#0284c7',
      kind: 'junction',
      pulse: j.greenWaveActive,
      onClick: () => {
        playOccUiChime();
        setOcc((prev) => activateOccSbGreenWave(prev, j.id));
      },
    }));

    const incidentPins: IOsmLiveMarker[] = occ.incidents
      .filter((i) => !i.resolved)
      .map((i) => ({
        id: i.id,
        lat: i.lat,
        lon: i.lon,
        label: i.nrDispatched ? `NR ${Math.ceil(i.clearCountdownSec)}s` : `! ${i.affectedLineId}`,
        colorHex: i.nrDispatched ? '#0ea5e9' : '#dc2626',
        kind: 'incident',
        pulse: true,
        onClick: () => {
          playOccUiChime();
          setOcc((prev) => dispatchOccNadzorRuchu(prev, i.id));
        },
      }));

    return [...junctionPins, ...incidentPins, ...vehiclePins];
  }, [visibleVehicles, selectedVehicle?.id, occ.junctions, occ.incidents]);

  const handleGreenWave = (junctionId: string): void => {
    playOccUiChime();
    setOcc((prev) => activateOccSbGreenWave(prev, junctionId));
  };

  const handleDispatchNr = (incidentId: string): void => {
    playOccUiChime();
    setOcc((prev) => dispatchOccNadzorRuchu(prev, incidentId));
  };

  const handleDispatchReserve = (depotId: 'r3_mokotow' | 'r1_woronicza'): void => {
    playOccUiChime();
    setOcc((prev) => {
      const next = dispatchOccReserveVehicle(prev, depotId);
      if (next.vehicles[0]) setSelectedVehicleId(next.vehicles[0].id);
      return next;
    });
  };

  const handleJumpIn = (): void => {
    if (!selectedVehicle) return;
    playOccUiChime();
    onJumpIn(buildOccJumpInPreset(selectedVehicle));
  };

  return (
    <section
      data-testid="surface-occ-panel"
      aria-label={tr('Centrala Ruchu ZTM (OCC 2.0)', 'ZTM Operations Control Center (OCC 2.0)')}
      className={`rounded-2xl border border-slate-800 bg-slate-950/95 p-4 text-slate-100 shadow-2xl ${
        isModal ? 'max-h-[90vh] overflow-y-auto w-full max-w-6xl' : 'w-full'
      }`}
    >
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3 mb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse" />
            <h2 className="text-lg font-extrabold tracking-tight text-white">
              {tr('CENTRALA RUCHU ZTM · OCC 2.0 (LIVE OSM)', 'ZTM OPERATIONS CONTROL CENTER · OCC 2.0')}
            </h2>
          </div>
          <p className="text-xs text-slate-400 mt-0.5 font-mono-tabular">
            {tr(occ.lastDispatchLogPl, occ.lastDispatchLogEn)}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ['all', tr('Wszystkie', 'All')],
              ['trams', tr('Tramwaje (9, 17)', 'Trams (9, 17)')],
              ['buses', tr('Autobusy (175, 179, N37)', 'Buses (175, 179, N37)')],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              data-testid={`occ-filter-${id}`}
              onClick={() => setFilterMode(id)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-bold border transition cursor-pointer ${
                filterMode === id
                  ? 'bg-[#f5c71a] text-slate-950 border-[#f5c71a]'
                  : 'bg-slate-900 text-slate-300 border-slate-700 hover:bg-slate-800'
              }`}
            >
              {label}
            </button>
          ))}
          {onClose && (
            <button
              type="button"
              data-testid="occ-close-btn"
              onClick={onClose}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-bold text-slate-200 hover:bg-slate-800 cursor-pointer"
            >
              {tr('Zamknij', 'Close')}
            </button>
          )}
        </div>
      </div>

      {/* Main Split Grid: OSM Live Radar + Right Dispatcher Console */}
      <div className="grid grid-cols-1 lg:grid-cols-[1.45fr_1fr] gap-4">
        {/* Left: Live OpenStreetMap with Vehicle/Junction/Incident Pins */}
        <div className="space-y-3">
          <OsmTileMap
            centerLat={52.212}
            centerLon={21.012}
            initialZoom={12}
            heightPx={440}
            routeOverlays={WARSAW_HUB_OSM_OVERLAYS}
            liveMarkers={liveMarkers}
          />

          {/* Dispatcher Quick Actions Row: Reserve Vehicles from R-3 & R-1 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              data-testid="occ-dispatch-reserve-r3"
              onClick={() => handleDispatchReserve('r3_mokotow')}
              className="rounded-xl border border-red-500/40 bg-red-950/35 hover:bg-red-950/60 px-3 py-2.5 text-left transition cursor-pointer"
            >
              <div className="text-[11px] font-mono-tabular font-bold uppercase text-red-300">
                {tr('Wypuść Rezerwę TW', 'Dispatch TW Reserve')}
              </div>
              <div className="text-xs text-slate-200 font-semibold mt-0.5">
                {tr('Zajezdnia R-3 Mokotów → Linia 17', 'R-3 Mokotów Depot → Line 17')}
              </div>
            </button>
            <button
              type="button"
              data-testid="occ-dispatch-reserve-r1"
              onClick={() => handleDispatchReserve('r1_woronicza')}
              className="rounded-xl border border-amber-500/40 bg-amber-950/35 hover:bg-amber-950/60 px-3 py-2.5 text-left transition cursor-pointer"
            >
              <div className="text-[11px] font-mono-tabular font-bold uppercase text-amber-300">
                {tr('Wypuść Rezerwę MZA', 'Dispatch MZA Reserve')}
              </div>
              <div className="text-xs text-slate-200 font-semibold mt-0.5">
                {tr('Zajezdnia R-1 Woronicza → Linia 175', 'R-1 Woronicza Depot → Line 175')}
              </div>
            </button>
          </div>

          <OccIncidentLogStrip maxEntries={5} />
        </div>

        {/* Right: Selected Vehicle Jump-In + Fleet List + SB Green Wave + NR Incidents */}
        <div className="space-y-3">
          {/* Selected Vehicle Inspector + JUMP-IN CTA */}
          {selectedVehicle && (
            <div
              data-testid="occ-selected-vehicle-card"
              className="rounded-xl border border-[#f5c71a]/50 bg-slate-900/95 p-3.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded px-2 py-0.5 font-mono-tabular text-xs font-black ${
                        selectedVehicle.lineId === 'N37'
                          ? 'bg-slate-950 text-amber-300 border border-amber-400/60'
                          : selectedVehicle.moduleId === 'trams'
                            ? 'bg-red-600 text-white'
                            : 'bg-amber-500 text-slate-950'
                      }`}
                    >
                      {selectedVehicle.lineId}
                    </span>
                    <span className="font-mono-tabular text-sm font-extrabold text-white">
                      #{selectedVehicle.fleetNumber}
                    </span>
                    {selectedVehicle.isReserve && (
                      <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                        {tr('REZERWA', 'RESERVE')}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-300 mt-1 font-medium">
                    {selectedVehicle.vehicleLabel} · {tr(selectedVehicle.nextStopPl, selectedVehicle.nextStopEn)}
                  </div>
                </div>
                <div className="text-right font-mono-tabular">
                  <div className="text-base font-black text-white">{selectedVehicle.speedKmh} km/h</div>
                  <div
                    className={`text-[11px] font-bold ${
                      selectedVehicle.delayMin > 0 ? 'text-rose-400' : 'text-emerald-400'
                    }`}
                  >
                    {selectedVehicle.delayMin > 0
                      ? `+${selectedVehicle.delayMin.toFixed(1)} min`
                      : tr('0 min (Planowo)', '0 min (On time)')}
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 mt-3 text-[11px] font-mono-tabular">
                <div className="rounded-lg bg-slate-950/90 px-2 py-1.5 border border-slate-800">
                  <div className="text-slate-400">{tr('Zasilanie', 'Energy')}</div>
                  <div className="font-bold text-slate-100">
                    {selectedVehicle.energyKind === 'overhead_600v'
                      ? '600V DC'
                      : `${Math.round(selectedVehicle.energyPct)}%`}
                  </div>
                </div>
                <div className="rounded-lg bg-slate-950/90 px-2 py-1.5 border border-slate-800">
                  <div className="text-slate-400">{tr('Kilometraż', 'Chainage')}</div>
                  <div className="font-bold text-slate-100">{Math.round(selectedVehicle.sM)} m</div>
                </div>
                <div className="rounded-lg bg-slate-950/90 px-2 py-1.5 border border-slate-800">
                  <div className="text-slate-400">{tr('Pora / Pogoda', 'Time / Wx')}</div>
                  <div className="font-bold text-slate-100 uppercase">
                    {selectedVehicle.timeOfDay} · {selectedVehicle.weather}
                  </div>
                </div>
              </div>

              <button
                type="button"
                data-testid="occ-jump-in-btn"
                onClick={handleJumpIn}
                className="mt-3 w-full rounded-xl bg-[#f5c71a] hover:bg-amber-300 text-slate-950 font-black text-xs uppercase tracking-wide py-2.5 transition cursor-pointer shadow-lg"
              >
                {tr(
                  `PRZEJMIJ POJAZD (JUMP-IN) → Linia ${selectedVehicle.lineId} #${selectedVehicle.fleetNumber}`,
                  `TAKE OVER VEHICLE (JUMP-IN) → Line ${selectedVehicle.lineId} #${selectedVehicle.fleetNumber}`,
                )}
              </button>
            </div>
          )}

          {/* Active Fleet Selector List */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
              {tr(`Aktywna Flota WTP (${visibleVehicles.length})`, `Active WTP Fleet (${visibleVehicles.length})`)}
            </div>
            <div className="max-h-36 overflow-y-auto space-y-1 pr-1">
              {visibleVehicles.map((v) => {
                const isSel = v.id === selectedVehicle?.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    data-testid={`occ-fleet-row-${v.id}`}
                    onClick={() => setSelectedVehicleId(v.id)}
                    className={`w-full flex items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition cursor-pointer ${
                      isSel
                        ? 'bg-[#f5c71a]/20 border border-[#f5c71a] text-white'
                        : 'bg-slate-950/80 border border-slate-800 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <span className="font-mono-tabular font-bold">
                      [{v.lineId}] #{v.fleetNumber}{' '}
                      <span className="font-normal text-slate-400">{v.vehicleLabel}</span>
                    </span>
                    <span className="font-mono-tabular text-[11px]">
                      {v.speedKmh} km/h ·{' '}
                      <span className={v.delayMin > 0 ? 'text-rose-400' : 'text-emerald-400'}>
                        {v.delayMin > 0 ? `+${v.delayMin.toFixed(0)}m` : '0m'}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* SB Green Wave Tram Junction Priority Controls */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-sky-300 mb-2">
              {tr('Priorytet SB · Zielona Fala Tramwajowa', 'SB Signal Priority · Tram Green Wave')}
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {occ.junctions.map((j) => (
                <button
                  key={j.id}
                  type="button"
                  data-testid={`occ-sb-btn-${j.id}`}
                  onClick={() => handleGreenWave(j.id)}
                  className={`rounded-lg px-2 py-1.5 text-left text-[11px] border transition cursor-pointer ${
                    j.greenWaveActive
                      ? 'border-emerald-400 bg-emerald-950/60 text-emerald-200 font-bold'
                      : 'border-slate-700 bg-slate-950/90 text-slate-300 hover:border-sky-400'
                  }`}
                >
                  <div className="truncate">{tr(j.namePl, j.nameEn)}</div>
                  <div className="font-mono-tabular text-[10px] opacity-85">
                    {j.greenWaveActive
                      ? tr(`AKTYWNA (${Math.ceil(j.greenWaveRemainingSec)}s)`, `ACTIVE (${Math.ceil(j.greenWaveRemainingSec)}s)`)
                      : tr('Włącz Zieloną Falę', 'Enable Green Wave')}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Active Traffic Incidents + Nadzór Ruchu (NR) Dispatch */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-rose-300 mb-2">
              {tr('Zdarzenia Drogowe i Nadzór Ruchu (NR)', 'Incidents & Traffic Control (NR)')}
            </div>
            <div className="space-y-1.5">
              {occ.incidents.map((inc) => (
                <div
                  key={inc.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/90 px-2.5 py-1.5 text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-slate-100 truncate">
                      {tr(inc.titlePl, inc.titleEn)}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {tr(inc.locationPl, inc.locationEn)}
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid={`occ-nr-btn-${inc.id}`}
                    disabled={inc.resolved || inc.nrDispatched}
                    onClick={() => handleDispatchNr(inc.id)}
                    className={`shrink-0 rounded-md px-2 py-1 text-[10px] font-black uppercase transition ${
                      inc.resolved
                        ? 'bg-emerald-900/60 text-emerald-300'
                        : inc.nrDispatched
                          ? 'bg-sky-900/60 text-sky-200'
                          : 'bg-rose-600 hover:bg-rose-500 text-white cursor-pointer'
                    }`}
                  >
                    {inc.resolved
                      ? tr('Usunięto ✓', 'Cleared ✓')
                      : inc.nrDispatched
                        ? `NR ${Math.ceil(inc.clearCountdownSec)}s`
                        : tr('Wyślij NR', 'Dispatch NR')}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
