import {
  OsmGeoJsonImporterWidget,
  SurfaceLiveryStudioWidget,
  useI18n,
  type ISurfaceVehicleLiveryConfig,
  type SurfaceEventFrequency,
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
  readonly onLiveryConfigUpdated: (next: ISurfaceVehicleLiveryConfig) => void;
  readonly onSelectVehicle: (vehicleId: BusVehicleId) => void;
  readonly onSelectLine: (lineId: BusLineId) => void;
  readonly onSelectStartMode: (startMode: BusStartMode) => void;
  readonly onSelectWeather: (weather: BusWeatherMode) => void;
  readonly onSelectTimeOfDay: (tod: BusTimeOfDay) => void;
  readonly onSelectEventFrequency: (freq: SurfaceEventFrequency) => void;
  readonly onStartShift: () => void;
  readonly onReturnToHub: () => void;
}

export function BusTitleOverlay({
  snapshot,
  liveryConfig,
  onLiveryConfigUpdated,
  onSelectVehicle,
  onSelectLine,
  onSelectStartMode,
  onSelectWeather,
  onSelectTimeOfDay,
  onSelectEventFrequency,
  onStartShift,
  onReturnToHub,
}: IBusTitleOverlayProps) {
  const { lang, tr } = useI18n();
  const isUrbino18 = snapshot.selectedVehicle === 'solaris_urbino_18_diesel';
  const isIkarus = snapshot.selectedVehicle === 'ikarus_280';
  const isLine179 = snapshot.selectedLine === '179';
  const stops = getBusRouteCatalog(snapshot.selectedLine).stops;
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
              {isLine179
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

      <section className="pointer-events-auto mx-auto w-full max-w-3xl space-y-2.5 rounded-xl border border-slate-700/90 bg-[#080c15]/95 p-4 sm:p-5">
        <div className="space-y-1">
          <p className="font-mono-tabular text-[11px] font-bold uppercase tracking-[0.18em] text-sky-400">
            {tr(
              'MZA WARSZAWA · 3 POJAZDY (URBINO 12E + URBINO 18 + IKARUS 280) · 2 LINIE + R-1 WORONICZA',
              'MZA WARSAW · 3 BUSES (URBINO 12E + URBINO 18 + IKARUS 280) · 2 LINES + R-1 WORONICZA',
            )}
          </p>
          <h1 className="font-display text-xl sm:text-3xl font-extrabold tracking-tight text-slate-50">
            {isLine179
              ? tr('AUTOBUSY MZA — LINIA 179 (URSYNÓW – KABATY) & R-1 WORONICZA', 'MZA BUSES — LINE 179 (URSYNÓW – KABATY) & R-1 WORONICZA')
              : tr('AUTOBUSY MZA — LINIA 175 (LOTNISKO CHOPINA – TRAKT KRÓLEWSKI)', 'MZA BUSES — LINE 175 (CHOPIN AIRPORT – ROYAL ROUTE)')}
          </h1>
          <p className="text-xs text-slate-300 leading-relaxed">
            {tr(
              'Skonfiguruj autobus, linię i tryb startu: Solaris Urbino 12 Electric (#5842), przegubowy Urbino 18 Diesel (#8832) lub legendarny wysokopodłogowy Ikarus 280 (#5740) z manualną 5-biegową skrzynią, harmonijkowymi drzwiami i wyjącym mostem Rába.',
              'Configure your bus, route, and start mode: Solaris Urbino 12 Electric (#5842), articulated Urbino 18 Diesel (#8832), or the legendary high-floor Ikarus 280 (#5740) with 5-speed manual gearbox, folding doors & howling Rába rear axle.',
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

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
          <SurfaceLiveryStudioWidget
            locale={lang}
            vehicleId={snapshot.selectedVehicle}
            config={liveryConfig}
            onConfigUpdated={onLiveryConfigUpdated}
          />
          <OsmGeoJsonImporterWidget
            corridorId={snapshot.selectedLine === '179' ? 'line_179' : 'line_175'}
          />
        </div>

        <button
          type="button"
          data-start="true"
          data-testid="bus-start-btn"
          onClick={onStartShift}
          className="w-full cursor-pointer rounded-lg bg-[#f5c71a] px-5 py-3 font-display text-sm sm:text-base font-extrabold uppercase tracking-wide text-slate-950 hover:bg-amber-300 transition-colors"
        >
          {tr(
            `▶ ROZPOCZNIJ SŁUŻBĘ – LINIA ${snapshot.selectedLine} (${activeBusName} ${liveryConfig.fleetNumber})`,
            `▶ START SHIFT – LINE ${snapshot.selectedLine} (${activeBusName} ${liveryConfig.fleetNumber})`,
          )}
        </button>
      </section>

      <footer className="pointer-events-auto flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#080c15]/95 px-4 py-2 text-[11px] font-mono-tabular text-slate-300">
        <span>
          {tr('Trasa:', 'Route:')} {stops[0].namePl} → {stops[stops.length - 1].namePl} ({stops.length} {tr('przystanków, 2 NŻ', 'stops, 2 On-Demand')})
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
