import { useState } from 'react';
import {
  getAcademyTrialsForModule,
  OsmGeoJsonImporterWidget,
  SurfaceGlbModStudioWidget,
  SurfaceLiveryStudioWidget,
  useI18n,
  type ISurfaceVehicleLiveryConfig,
  type SurfaceEventFrequency,
  type SurfaceLicenseId,
} from '../../../core';
import type { BusTimeOfDay, BusWeatherMode, IBusSimulationSnapshot } from '../physics/busPhysicsTypes';
import {
  getBusRouteCatalog,
  type BusLineId,
  type BusStartMode,
  type BusVehicleId,
} from '../routes';

export interface IBusTitleOverlayProps {
  readonly snapshot: IBusSimulationSnapshot;
  readonly liveryConfig: ISurfaceVehicleLiveryConfig;
  readonly unlockedLicenses: readonly SurfaceLicenseId[];
  readonly onLiveryConfigUpdated: (next: ISurfaceVehicleLiveryConfig) => void;
  readonly onSelectVehicle: (vehicleId: BusVehicleId) => void;
  readonly onSelectLine: (lineId: BusLineId) => void;
  readonly onSelectStartMode: (startMode: BusStartMode) => void;
  readonly onSelectWeather: (weather: BusWeatherMode) => void;
  readonly onSelectTimeOfDay: (tod: BusTimeOfDay) => void;
  readonly onSelectEventFrequency: (freq: SurfaceEventFrequency) => void;
  readonly onStartShift: () => void;
  readonly onStartAcademyTrial: (trialId: SurfaceLicenseId) => void;
  readonly onStartPassengerMode: () => void;
  readonly onReturnToHub: () => void;
}

export function BusTitleOverlay({
  snapshot,
  liveryConfig,
  unlockedLicenses,
  onLiveryConfigUpdated,
  onSelectVehicle,
  onSelectLine,
  onSelectStartMode,
  onSelectWeather,
  onSelectTimeOfDay,
  onSelectEventFrequency,
  onStartShift,
  onStartAcademyTrial,
  onStartPassengerMode,
  onReturnToHub,
}: IBusTitleOverlayProps) {
  const { lang, tr } = useI18n();
  const [studioTab, setStudioTab] = useState<'livery_osm' | 'academy' | 'glb_mods'>('livery_osm');
  const busTrials = getAcademyTrialsForModule('buses');
  const isUrbino18 = snapshot.selectedVehicle === 'solaris_urbino_18_diesel';
  const isIkarus = snapshot.selectedVehicle === 'ikarus_280';
  const isLine179 = snapshot.selectedLine === '179';
  const isLineN37 = snapshot.selectedLine === 'N37';
  const stops = getBusRouteCatalog(snapshot.selectedLine).stops;
  const onDemandCount = stops.filter((s) => s.isOnDemand).length;
  const activeBusTag = isIkarus ? '#5740 (16.5m IKARUS)' : isUrbino18 ? '#8832 (18m DIESEL)' : '#5842 (12m ELECTRIC)';
  const activeBusName = isIkarus
    ? 'IKARUS 280'
    : isUrbino18
      ? 'SOLARIS URBINO 18 DIESEL'
      : 'SOLARIS URBINO 12 ELECTRIC';

  return (
    <div
      data-testid="bus-title-overlay"
      className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-4 sm:p-6"
      style={{
        background:
          'radial-gradient(circle at 60% 45%, rgba(6,9,17,0.06) 0%, rgba(6,9,17,0.44) 100%)',
      }}
    >
      <header className="pointer-events-auto flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 rounded-lg border border-slate-700/80 bg-[#090d16]/95 px-3.5 py-2">
          <svg width="34" height="34" viewBox="0 0 36 36" fill="none" aria-hidden="true">
            <rect x="2" y="2" width="32" height="32" rx="6" fill="#f5c71a" />
            <rect x="2" y="20" width="32" height="14" rx="4" fill="#d91e2a" />
            <text x="18" y="16" textAnchor="middle" fill="#090d16" fontSize="11" fontWeight="900" fontFamily="monospace">
              {snapshot.selectedLine}
            </text>
            <text x="18" y="30" textAnchor="middle" fill="#ffffff" fontSize="7.5" fontWeight="800" fontFamily="monospace">
              {isIkarus ? 'MZA·280' : isUrbino18 ? 'MZA·18' : 'MZA·EV'}
            </text>
          </svg>
          <div>
            <p className="font-mono-tabular text-[10px] font-bold uppercase tracking-[0.2em] text-[#f5c71a]">
              MZA WARSZAWA · ZAJEZDNIA R-1 WORONICZA · {activeBusTag}
            </p>
            <p className="font-display text-xs font-semibold text-slate-200">
              {isLineN37
                ? tr(
                    'Linia Nocna N37: Os. Kabaty ↔ Al. KEN ↔ Metro Wilanowska ↔ Puławska ↔ Marszałkowska ↔ Dw. Centralny (ZLOT :15/:45)',
                    'Night Line N37: Os. Kabaty ↔ KEN Ave. ↔ Metro Wilanowska ↔ Puławska ↔ Marszałkowska ↔ Central Station (ZLOT :15/:45)',
                  )
                : isLine179
                  ? tr(
                      'Linia 179: Ursynów Płn. ↔ Metro Ursynów ↔ Metro Imielin ↔ Metro Natolin ↔ Os. Kabaty',
                      'Line 179: Ursynów North ↔ Metro Ursynów ↔ Metro Imielin ↔ Metro Natolin ↔ Os. Kabaty',
                    )
                  : tr(
                      'Linia 175: Lotnisko Chopina ↔ Al. Żwirki i Wigury (BUSPAS) ↔ Centrum ↔ Pl. Piłsudskiego',
                      'Line 175: Chopin Airport ↔ Żwirki i Wigury (BUSPAS) ↔ Centrum ↔ Piłsudski Sq.',
                    )}
            </p>
          </div>
        </div>

        <button
          type="button"
          data-testid="bus-title-return-hub-btn"
          onClick={onReturnToHub}
          className="cursor-pointer rounded-lg border border-slate-700 bg-[#090d16]/95 px-4 py-2 font-display text-xs font-bold uppercase tracking-wider text-slate-100 hover:border-[#f5c71a] hover:text-[#f5c71a]"
        >
          {tr('← WRÓĆ DO HUBU WTP', '← RETURN TO WTP HUB')}
        </button>
      </header>

      <section className="pointer-events-auto mx-auto w-full max-w-3xl max-h-[76vh] overflow-y-auto metro-scroll space-y-2.5 rounded-xl border border-slate-700/90 bg-[#080c15]/95 p-4 sm:p-5">
        <div className="space-y-1">
          <p className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.18em] text-sky-400">
            {tr(
              'MZA WARSZAWA · 3 POJAZDY · 3 LINIE (175, 179, NOCNA N37) · PLAC MANEWROWY R-1 & TRYB PASAŻERA',
              'MZA WARSAW · 3 BUSES · 3 LINES (175, 179, NIGHT N37) · R-1 ACADEMY YARD & PASSENGER MODE',
            )}
          </p>
          <h1 className="font-display text-xl sm:text-3xl font-extrabold tracking-tight text-slate-50">
            {isLineN37
              ? tr('NOCNA WARSZAWA — LINIA N37 (OS. KABATY – ZLOT DW. CENTRALNY)', 'NIGHT WARSAW — LINE N37 (OS. KABATY – CENTRAL STATION GATHERING)')
              : isLine179
                ? tr('AUTOBUSY MZA — LINIA 179 (URSYNÓW – KABATY) & R-1 WORONICZA', 'MZA BUSES — LINE 179 (URSYNÓW – KABATY) & R-1 WORONICZA')
                : tr('AUTOBUSY MZA — LINIA 175 (LOTNISKO CHOPINA – TRAKT KRÓLEWSKI)', 'MZA BUSES — LINE 175 (CHOPIN AIRPORT – ROYAL ROUTE)')}
          </h1>
          <p className="text-xs text-slate-300 leading-relaxed">
            {tr(
              'Skonfiguruj autobus, linię dzienną lub nocną N37 ze zlotem na Dworcu Centralnym (:15/:45), przystąp do egzaminu na Placu Manewrowym R-1 albo wybierz Tryb Pasażera z kasownikiem ZTM.',
              'Configure your bus, daytime or Night N37 route with Central Station gathering (:15/:45), take an MZA R-1 Maneuvering Yard license exam, or ride in Passenger Mode with ZTM ticket validation.',
            )}
          </p>
        </div>

        {/* Fleet, Line & Start Mode Configurator */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
          <div className="rounded-lg border border-slate-800 bg-slate-900/90 p-2.5">
            <span className="block font-mono-tabular text-[10px] font-bold uppercase text-[#f5c71a] mb-1.5">
              {tr('1. Wybierz Autobus MZA', '1. Select MZA Bus')}
            </span>
            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                data-testid="select-bus-urbino12"
                onClick={() => onSelectVehicle('solaris_urbino_12_electric')}
                className={`cursor-pointer rounded px-2.5 py-1.5 text-left font-mono-tabular text-[11px] font-bold ${
                  snapshot.selectedVehicle === 'solaris_urbino_12_electric'
                    ? 'bg-[#f5c71a] text-slate-950'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                Solaris Urbino 12 Electric (#5842)
              </button>
              <button
                type="button"
                data-testid="select-bus-urbino18"
                onClick={() => onSelectVehicle('solaris_urbino_18_diesel')}
                className={`cursor-pointer rounded px-2.5 py-1.5 text-left font-mono-tabular text-[11px] font-bold ${
                  snapshot.selectedVehicle === 'solaris_urbino_18_diesel'
                    ? 'bg-[#f5c71a] text-slate-950'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                Solaris Urbino 18 Diesel (#8832 · 18m)
              </button>
              <button
                type="button"
                data-testid="select-bus-ikarus280"
                onClick={() => onSelectVehicle('ikarus_280')}
                className={`cursor-pointer rounded px-2.5 py-1.5 text-left font-mono-tabular text-[11px] font-bold ${
                  snapshot.selectedVehicle === 'ikarus_280'
                    ? 'bg-[#f5c71a] text-slate-950'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                Ikarus 280.26 (#5740 · Manual 5B)
              </button>
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-900/90 p-2.5">
            <span className="block font-mono-tabular text-[10px] font-bold uppercase text-[#f5c71a] mb-1.5">
              {tr('2. Wybierz Linię WTP', '2. Select WTP Line')}
            </span>
            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                data-testid="select-bus-line-175"
                onClick={() => onSelectLine('175')}
                className={`cursor-pointer rounded px-2.5 py-1.5 text-left font-mono-tabular text-[11px] font-bold ${
                  snapshot.selectedLine === '175'
                    ? 'bg-[#f5c71a] text-slate-950'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {tr('Linia 175: Lotnisko ↔ Pl. Piłsudskiego', 'Line 175: Airport ↔ Piłsudski Sq.')}
              </button>
              <button
                type="button"
                data-testid="select-bus-line-179"
                onClick={() => onSelectLine('179')}
                className={`cursor-pointer rounded px-2.5 py-1.5 text-left font-mono-tabular text-[11px] font-bold ${
                  snapshot.selectedLine === '179'
                    ? 'bg-[#f5c71a] text-slate-950'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {tr('Linia 179: Ursynów Płn. ↔ Os. Kabaty', 'Line 179: Ursynów N. ↔ Os. Kabaty')}
              </button>
              <button
                type="button"
                data-testid="select-bus-line-n37"
                onClick={() => onSelectLine('N37')}
                className={`cursor-pointer rounded px-2.5 py-1.5 text-left font-mono-tabular text-[11px] font-bold ${
                  snapshot.selectedLine === 'N37'
                    ? 'bg-indigo-400 text-slate-950 ring-1 ring-amber-300'
                    : 'bg-slate-950 border border-indigo-500/60 text-indigo-200 hover:bg-indigo-950'
                }`}
              >
                {tr('Linia N37 (NOCNA): Kabaty ↔ Dw. Centralny', 'Line N37 (NIGHT): Kabaty ↔ Central St.')}
              </button>
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-slate-900/90 p-2.5">
            <span className="block font-mono-tabular text-[10px] font-bold uppercase text-[#f5c71a] mb-1.5">
              {tr('3. Tryb Startu i Zajezdnia', '3. Start Mode & Depot')}
            </span>
            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                data-testid="select-bus-start-loop"
                onClick={() => onSelectStartMode('loop_quick')}
                className={`cursor-pointer rounded px-2.5 py-1.5 text-left font-mono-tabular text-[11px] font-bold ${
                  snapshot.startMode === 'loop_quick'
                    ? 'bg-[#f5c71a] text-slate-950'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {tr('Szybki Start na Pętli (Gotowy)', 'Quick Start on Loop (Ready)')}
              </button>
              <button
                type="button"
                data-testid="select-bus-start-depot-r1"
                onClick={() => onSelectStartMode('depot_r1_cold_dark')}
                className={`cursor-pointer rounded px-2.5 py-1.5 text-left font-mono-tabular text-[11px] font-bold ${
                  snapshot.startMode === 'depot_r1_cold_dark'
                    ? 'bg-[#f5c71a] text-slate-950'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {tr('Zajezdnia R-1 Woronicza (Cold & Dark)', 'R-1 Woronicza Pull-Out (Cold & Dark)')}
              </button>
              <button
                type="button"
                data-testid="select-bus-start-24h"
                onClick={() => onSelectStartMode('continuous_24h')}
                className={`cursor-pointer rounded px-2.5 py-1.5 text-left font-mono-tabular text-[11px] font-bold ${
                  snapshot.startMode === 'continuous_24h'
                    ? 'bg-[#f5c71a] text-slate-950'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {tr('Ciągła Służba 24h (Tam i z powrotem)', 'Endless 24h Shift (There & Back)')}
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 border-y border-slate-800 py-2 text-xs">
          <div>
            <span className="block font-mono-tabular text-[10px] uppercase text-slate-400">
              {tr('Warunki pogodowe', 'Weather Conditions')}
            </span>
            <div className="mt-1 flex flex-wrap gap-1.5">
              {(['clear', 'rain', 'winter_ice'] as const).map((w) => (
                <button
                  key={w}
                  type="button"
                  data-testid={`bus-weather-${w}`}
                  onClick={() => onSelectWeather(w)}
                  className={`cursor-pointer rounded px-2.5 py-1 font-mono-tabular text-[11px] font-bold uppercase ${
                    snapshot.weather === w
                      ? 'bg-[#f5c71a] text-slate-950'
                      : 'border border-slate-700 bg-slate-900 text-slate-300'
                  }`}
                >
                  {w === 'clear'
                    ? tr('Pogodnie', 'Clear')
                    : w === 'rain'
                      ? tr('Deszcz', 'Rain')
                      : tr('Zima / Gołoledź', 'Winter Ice')}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block font-mono-tabular text-[10px] uppercase text-slate-400">
              {tr('Pora dnia', 'Time of Day')}
            </span>
            <div className="mt-1 flex flex-wrap gap-1">
              {(['morning', 'noon', 'sunset', 'night'] as const).map((tod) => (
                <button
                  key={tod}
                  type="button"
                  onClick={() => onSelectTimeOfDay(tod)}
                  className={`cursor-pointer rounded px-2 py-1 font-mono-tabular text-[10px] font-bold uppercase ${
                    snapshot.timeOfDay === tod
                      ? 'bg-sky-400 text-slate-950'
                      : 'border border-slate-700 bg-slate-900 text-slate-300'
                  }`}
                >
                  {tod === 'morning'
                    ? tr('Rano', 'Morn')
                    : tod === 'noon'
                      ? tr('Południe', 'Noon')
                      : tod === 'sunset'
                        ? tr('Zmierzch', 'Dusk')
                        : tr('Noc', 'Night')}
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="block font-mono-tabular text-[10px] uppercase text-slate-400">
              {tr('Zdarzenia Miejskie ZTM', 'ZTM City Events')}
            </span>
            <div className="mt-1 flex flex-wrap gap-1">
              {(
                [
                  ['off', tr('Wył.', 'Off')],
                  ['realistic', tr('Realistyczne', 'Realistic')],
                  ['frequent', tr('Częste', 'Frequent')],
                ] as const
              ).map(([freq, label]) => (
                <button
                  key={freq}
                  type="button"
                  data-testid={`bus-events-${freq}`}
                  onClick={() => onSelectEventFrequency(freq)}
                  className={`cursor-pointer rounded px-2 py-1 font-mono-tabular text-[10px] font-bold uppercase ${
                    snapshot.eventFrequency === freq
                      ? 'bg-amber-400 text-slate-950'
                      : 'border border-slate-700 bg-slate-900 text-slate-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              data-testid="bus-studio-tab-livery"
              onClick={() => setStudioTab('livery_osm')}
              className={`cursor-pointer rounded px-2.5 py-1 font-mono-tabular text-[10px] font-bold uppercase ${
                studioTab === 'livery_osm'
                  ? 'bg-[#f5c71a] text-slate-950'
                  : 'border border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
              }`}
            >
              {tr('Malowania & Mapa OSM', 'Liveries & OSM Map')}
            </button>
            <button
              type="button"
              data-testid="bus-studio-tab-academy"
              onClick={() => setStudioTab('academy')}
              className={`cursor-pointer rounded px-2.5 py-1 font-mono-tabular text-[10px] font-bold uppercase ${
                studioTab === 'academy'
                  ? 'bg-emerald-400 text-slate-950'
                  : 'border border-emerald-700/70 bg-slate-900 text-emerald-300 hover:border-emerald-400'
              }`}
            >
              {tr('Akademia MZA · Plac R-1 (4 próby)', 'MZA Academy · R-1 Yard (4 Trials)')}
            </button>
            <button
              type="button"
              data-testid="bus-studio-tab-glb"
              onClick={() => setStudioTab('glb_mods')}
              className={`cursor-pointer rounded px-2.5 py-1 font-mono-tabular text-[10px] font-bold uppercase ${
                studioTab === 'glb_mods'
                  ? 'bg-[#f5c71a] text-slate-950'
                  : 'border border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
              }`}
            >
              {tr('Mody 3D / .GLB', '3D Mods / .GLB')}
            </button>
          </div>
          {studioTab === 'livery_osm' ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
              <SurfaceLiveryStudioWidget
                locale={lang}
                vehicleId={snapshot.selectedVehicle}
                config={liveryConfig}
                onConfigUpdated={onLiveryConfigUpdated}
              />
              <OsmGeoJsonImporterWidget
                corridorId={
                  snapshot.selectedLine === 'N37'
                    ? 'line_n37'
                    : snapshot.selectedLine === '179'
                      ? 'line_179'
                      : 'line_175'
                }
              />
            </div>
          ) : studioTab === 'academy' ? (
            <div
              data-testid="bus-academy-trials-grid"
              className="grid grid-cols-1 sm:grid-cols-2 gap-2 rounded-lg border border-emerald-700/50 bg-slate-900/90 p-2.5"
            >
              {busTrials.map((trial) => {
                const earned = unlockedLicenses.includes(trial.id);
                return (
                  <button
                    key={trial.id}
                    type="button"
                    data-testid={`start-academy-${trial.id}`}
                    onClick={() => onStartAcademyTrial(trial.id)}
                    className="cursor-pointer rounded-lg border border-slate-700 bg-[#0b1120] p-2.5 text-left hover:border-emerald-400 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-display text-xs font-bold text-slate-100">
                        {tr(trial.titlePl, trial.titleEn)}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono-tabular text-[9px] font-extrabold uppercase ${
                          earned ? 'bg-emerald-500 text-slate-950' : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {earned ? tr('LICENCJA ✓', 'LICENSED ✓') : `+${trial.xpReward} XP`}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400 leading-snug">
                      {tr(trial.objectivePl, trial.objectiveEn)}
                    </p>
                  </button>
                );
              })}
            </div>
          ) : (
            <SurfaceGlbModStudioWidget locale={lang} vehicleId={snapshot.selectedVehicle} />
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button
            type="button"
            data-start="true"
            data-testid="bus-start-btn"
            onClick={onStartShift}
            className="sm:col-span-2 w-full cursor-pointer rounded-lg bg-[#f5c71a] px-4 py-3 font-display text-sm sm:text-base font-extrabold uppercase tracking-wide text-slate-950 hover:bg-amber-300 transition-colors"
          >
            {tr(
              `▶ ROZPOCZNIJ SŁUŻBĘ – LINIA ${snapshot.selectedLine} (${activeBusName} ${liveryConfig.fleetNumber})`,
              `▶ START SHIFT – LINE ${snapshot.selectedLine} (${activeBusName} ${liveryConfig.fleetNumber})`,
            )}
          </button>
          <button
            type="button"
            data-testid="bus-passenger-mode-btn"
            onClick={onStartPassengerMode}
            className="w-full cursor-pointer rounded-lg border border-sky-400/80 bg-sky-500/15 px-4 py-3 font-display text-xs sm:text-sm font-extrabold uppercase tracking-wide text-sky-200 hover:bg-sky-500/25 transition-colors"
          >
            {tr('🎫 JEDŹ JAKO PASAŻER', '🎫 RIDE AS PASSENGER')}
          </button>
        </div>
      </section>

      <footer className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#080c15]/95 px-4 py-2 text-[11px] font-mono-tabular text-slate-300">
        <span>
          {tr('Trasa:', 'Route:')} {stops[0].namePl} → {stops[stops.length - 1].namePl} ({stops.length}{' '}
          {tr(`przystanków, ${onDemandCount} NŻ`, `stops, ${onDemandCount} On-Demand`)})
        </span>
        <span>
          {tr(
            'W/S: Gaz/Hamulec · A/D: Kierownica · G: Rozrusznik · Shift/Ctrl: Biegi (Ikarus) · D: Drzwi · K: Przyklęk',
            'W/S: Drive/Brake · A/D: Steer · G: Starter · Shift/Ctrl: Gears (Ikarus) · D: Doors · K: Kneel',
          )}
        </span>
      </footer>
    </div>
  );
}
