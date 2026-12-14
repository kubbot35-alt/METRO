import React, { useState } from 'react';
import {
  getAcademyTrialsForModule,
  OsmGeoJsonImporterWidget,
  SurfaceGlbModStudioWidget,
  SurfaceLiveryStudioWidget,
  type ISurfaceVehicleLiveryConfig,
  type LanguageId,
  type SurfaceEventFrequency,
  type SurfaceLicenseId,
} from '../../../core';
import type {
  ITramSimulationSnapshot,
  TramTimeOfDay,
  TramWeatherMode,
} from '../physics/tramPhysicsTypes';
import type { TramLineId, TramStartMode, TramVehicleId } from '../routes/tramRouteTypes';

export interface ITramTitleOverlayProps {
  readonly snapshot: ITramSimulationSnapshot;
  readonly locale: LanguageId;
  readonly liveryConfig: ISurfaceVehicleLiveryConfig;
  readonly unlockedLicenses: readonly SurfaceLicenseId[];
  readonly onLiveryConfigUpdated: (next: ISurfaceVehicleLiveryConfig) => void;
  readonly onStartService: () => void;
  readonly onStartAcademyTrial: (trialId: SurfaceLicenseId) => void;
  readonly onStartPassengerMode: () => void;
  readonly onSelectVehicle: (vehicleId: TramVehicleId) => void;
  readonly onSelectLine: (lineId: TramLineId) => void;
  readonly onSelectStartMode: (startMode: TramStartMode) => void;
  readonly onSelectWeather: (weather: TramWeatherMode) => void;
  readonly onSelectTimeOfDay: (timeOfDay: TramTimeOfDay) => void;
  readonly onSelectEventFrequency: (freq: SurfaceEventFrequency) => void;
  readonly onReturnToHub: () => void;
}

export const TramTitleOverlay: React.FC<ITramTitleOverlayProps> = ({
  snapshot,
  locale,
  liveryConfig,
  unlockedLicenses,
  onLiveryConfigUpdated,
  onStartService,
  onStartAcademyTrial,
  onStartPassengerMode,
  onSelectVehicle,
  onSelectLine,
  onSelectStartMode,
  onSelectWeather,
  onSelectTimeOfDay,
  onSelectEventFrequency,
  onReturnToHub,
}) => {
  const isEn = locale === 'en';
  const [studioTab, setStudioTab] = useState<'livery_osm' | 'academy' | 'glb_mods'>('livery_osm');
  const tramTrials = getAcademyTrialsForModule('trams');
  const is105Na = snapshot.selectedVehicle === 'konstal_105na';
  const isWarsolino = snapshot.selectedVehicle === 'hyundai_140n_warsolino';
  const isLine17 = snapshot.selectedLine === '17';

  return (
    <div
      className="absolute inset-0 z-20 flex flex-col justify-between p-5 pointer-events-none select-none"
      style={{
        background:
          'radial-gradient(circle at 50% 42%, rgba(10,14,23,0.06) 0%, rgba(7,10,17,0.46) 100%)',
      }}
    >
      {/* Top Bar: WTP Emblem & Return to Hub */}
      <div className="flex items-center justify-between pointer-events-auto">
        <div className="flex items-center gap-3 bg-slate-950/90 border border-amber-400/40 rounded-xl px-4 py-2.5 shadow-xl">
          <svg width="38" height="38" viewBox="0 0 40 40" aria-hidden="true">
            <rect x="2" y="4" width="36" height="32" rx="7" fill="#f5c71a" stroke="#d61f2c" strokeWidth="2.5" />
            <rect x="2" y="27" width="36" height="9" rx="3" fill="#d61f2c" />
            <text x="20" y="23" textAnchor="middle" fill="#0b0f17" fontWeight="900" fontSize="17" fontFamily="JetBrains Mono, monospace">
              {snapshot.selectedLine}
            </text>
          </svg>
          <div>
            <div className="text-[11px] font-mono uppercase tracking-widest text-amber-400">
              WTP WARSZAWA · TRAMWAJE WARSZAWSKIE · 3 SKŁADY · 2 LINIE + R-3 MOKOTÓW
            </div>
            <div className="text-sm font-bold text-slate-100">
              {isLine17
                ? isEn
                  ? 'Line 17: R-3 Mokotów Depot (Woronicza) ↔ Wołoska ↔ Pole Mokotowskie ↔ Central Station ↔ PKP Służewiec (Loop)'
                  : 'Linia 17: Zajezdnia R-3 Mokotów (ul. Woronicza) ↔ Wołoska ↔ Pole Mokotowskie ↔ Dw. Centralny ↔ PKP Służewiec (Pętla)'
                : isEn
                  ? 'Line 9: Narutowicz Sq. (Loop) ↔ Poniatowski Bridge ↔ Wiatraczna (Loop)'
                  : 'Linia 9: Pl. Narutowicza (Pętla) ↔ Most Poniatowskiego ↔ Wiatraczna (Pętla)'}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onReturnToHub}
          className="px-4 py-2.5 rounded-xl bg-slate-900/95 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-mono uppercase tracking-wider transition cursor-pointer"
        >
          {isEn ? '← Return to WTP Hub' : '← Wróć do Hubu WTP'}
        </button>
      </div>

      {/* Center Hero Title & Configurator Card */}
      <div className="max-w-3xl mx-auto w-full max-h-[76vh] overflow-y-auto metro-scroll bg-slate-950/90 border border-amber-400/35 rounded-2xl p-4 sm:p-5 shadow-2xl pointer-events-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
          <span
            className="px-2.5 py-1 rounded text-slate-950 font-mono font-bold text-xs uppercase tracking-wider"
            style={{ backgroundColor: liveryConfig.primaryHex }}
          >
            {is105Na
              ? `KONSTAL 105Na „STOPIĄTKA” ${liveryConfig.fleetNumber}`
              : isWarsolino
                ? `HYUNDAI 140N „WARSOLINO” ${liveryConfig.fleetNumber}`
                : `PESA 120Na „SWING” ${liveryConfig.fleetNumber}`}
          </span>
          <span className="text-xs font-mono text-slate-400">
            {is105Na
              ? '600V DC ROZRUSZNIK OPOROWO-STYCZNIKOWY · 2 WAGONY · PRZETWORNICA WIROWA'
              : isWarsolino
                ? '600V DC SiC · 5 CZŁONÓW DWUKIERUNKOWY · DRZWI L+P · RADAR FCA'
                : '600V DC IGBT · 5 CZŁONÓW · 100% NISKOPODŁOGOWY'}
          </span>
        </div>

        <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white mb-1.5">
          {isLine17
            ? isEn
              ? 'LINE 17 & DEPOT R-3 MOKOTÓW (WORONICZA – WOŁOSKA – PKP SŁUŻEWIEC)'
              : 'LINIA 17 & ZAJEZDNIA R-3 MOKOTÓW (WORONICZA – WOŁOSKA – PKP SŁUŻEWIEC)'
            : isEn
              ? 'LINE 9 CORRIDOR (AL. JEROZOLIMSKIE & PONIATOWSKI BRIDGE)'
              : 'LINIA 9: ALEJE JEROZOLIMSKIE & MOST PONIATOWSKIEGO'}
        </h1>
        <p className="text-xs text-slate-300 leading-relaxed mb-3">
          {isEn
            ? 'Configure your tram fleet, route, and start mode: drive the modern Pesa 120Na Swing, the legendary 2-car Konstal 105Na, or the bidirectional Hyundai Rotem 140N "Warsolino" with independent Left/Right doors, Cab A↔B terminus turnback, and FCA collision assist.'
            : 'Skonfiguruj skład, linię i tryb startu: poprowadź nowoczesną Pesę 120Na Swing, kultowy skład Konstal 105Na lub dwukierunkowy Hyundai Rotem 140N „Warsolino” z niezależnymi drzwiami L+P, zmianą kabiny A↔B i asystentem radarowym FCA.'}
        </p>

        {/* Fleet, Route & Start Mode Configurator */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-2.5">
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-2.5">
            <div className="text-[10px] font-mono uppercase text-amber-400 mb-1.5">
              {isEn ? '1. Select Tram Consist' : '1. Wybierz Skład Tramwajowy'}
            </div>
            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                data-testid="select-tram-swing"
                onClick={() => onSelectVehicle('pesa_120na_swing')}
                className={`py-1.5 px-2.5 rounded-lg text-left text-xs font-mono transition cursor-pointer ${
                  snapshot.selectedVehicle === 'pesa_120na_swing'
                    ? 'bg-amber-400 text-slate-950 font-bold'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                Pesa 120Na Swing (#3148)
              </button>
              <button
                type="button"
                data-testid="select-tram-105na"
                onClick={() => onSelectVehicle('konstal_105na')}
                className={`py-1.5 px-2.5 rounded-lg text-left text-xs font-mono transition cursor-pointer ${
                  snapshot.selectedVehicle === 'konstal_105na'
                    ? 'bg-amber-400 text-slate-950 font-bold'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                Konstal 105Na (#1252+1251)
              </button>
              <button
                type="button"
                data-testid="select-tram-warsolino"
                onClick={() => onSelectVehicle('hyundai_140n_warsolino')}
                className={`py-1.5 px-2.5 rounded-lg text-left text-xs font-mono transition cursor-pointer ${
                  snapshot.selectedVehicle === 'hyundai_140n_warsolino'
                    ? 'bg-amber-400 text-slate-950 font-bold'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {isEn ? 'Hyundai 140N Warsolino (#4205 · Bidir.)' : 'Hyundai 140N „Warsolino” (#4205 · 2-kier.)'}
              </button>
            </div>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-2.5">
            <div className="text-[10px] font-mono uppercase text-amber-400 mb-1.5">
              {isEn ? '2. Select WTP Line' : '2. Wybierz Linię WTP'}
            </div>
            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                data-testid="select-line-9"
                onClick={() => onSelectLine('9')}
                className={`py-1.5 px-2.5 rounded-lg text-left text-xs font-mono transition cursor-pointer ${
                  snapshot.selectedLine === '9'
                    ? 'bg-amber-400 text-slate-950 font-bold'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {isEn ? 'Line 9: Narutowicza ↔ Wiatraczna' : 'Linia 9: Pl. Narutowicza ↔ Wiatraczna'}
              </button>
              <button
                type="button"
                data-testid="select-line-17"
                onClick={() => onSelectLine('17')}
                className={`py-1.5 px-2.5 rounded-lg text-left text-xs font-mono transition cursor-pointer ${
                  snapshot.selectedLine === '17'
                    ? 'bg-amber-400 text-slate-950 font-bold'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {isEn ? 'Line 17: R-3 Depot ↔ PKP Służewiec (Loop)' : 'Linia 17: Zajezdnia R-3 ↔ PKP Służewiec (Pętla)'}
              </button>
            </div>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-2.5">
            <div className="text-[10px] font-mono uppercase text-amber-400 mb-1.5">
              {isEn ? '3. Start Mode & Depot' : '3. Tryb Startu i Zajezdnia'}
            </div>
            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                data-testid="select-start-loop"
                onClick={() => onSelectStartMode('loop_quick')}
                className={`py-1.5 px-2.5 rounded-lg text-left text-xs font-mono transition cursor-pointer ${
                  snapshot.startMode === 'loop_quick'
                    ? 'bg-amber-400 text-slate-950 font-bold'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {isEn ? 'Quick Start on Loop (Ready)' : 'Szybki Start na Pętli (Gotowy)'}
              </button>
              <button
                type="button"
                data-testid="select-start-depot-r3"
                onClick={() => onSelectStartMode('depot_r3_cold_dark')}
                className={`py-1.5 px-2.5 rounded-lg text-left text-xs font-mono transition cursor-pointer ${
                  snapshot.startMode === 'depot_r3_cold_dark'
                    ? 'bg-amber-400 text-slate-950 font-bold'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {isEn ? 'R-3 Mokotów Pull-Out (Cold & Dark)' : 'Wyjazd z Zajezdni R-3 (Cold & Dark)'}
              </button>
              <button
                type="button"
                data-testid="select-start-24h"
                onClick={() => onSelectStartMode('continuous_24h')}
                className={`py-1.5 px-2.5 rounded-lg text-left text-xs font-mono transition cursor-pointer ${
                  snapshot.startMode === 'continuous_24h'
                    ? 'bg-amber-400 text-slate-950 font-bold'
                    : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                }`}
              >
                {isEn ? 'Endless 24h Shift (There & Back)' : 'Ciągła Służba 24h (Tam i z powrotem)'}
              </button>
            </div>
          </div>
        </div>

        {/* Weather, Time of Day & Dynamic City Events Selectors */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-2.5">
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-2.5">
            <div className="text-[10px] font-mono uppercase text-slate-400 mb-1.5">
              {isEn ? 'Weather & Adhesion' : 'Pogoda i przyczepność'}
            </div>
            <div className="grid grid-cols-2 gap-1">
              {(
                [
                  ['clear', isEn ? 'Clear' : 'Pogodnie'],
                  ['rain', isEn ? 'Rain' : 'Deszcz'],
                  ['autumn_leaves', isEn ? 'Leaves' : 'Liście'],
                  ['winter_ice', isEn ? 'Winter Ice' : 'Zima / Gołoledź'],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  data-testid={`tram-weather-${mode}`}
                  onClick={() => onSelectWeather(mode)}
                  className={`py-1 px-1.5 rounded-lg text-[11px] font-mono transition cursor-pointer ${
                    snapshot.weather === mode
                      ? 'bg-amber-400 text-slate-950 font-bold'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-2.5">
            <div className="text-[10px] font-mono uppercase text-slate-400 mb-1.5">
              {isEn ? 'Time of Day (24h Sky)' : 'Pora dnia (Niebo 24h)'}
            </div>
            <div className="grid grid-cols-2 gap-1">
              {(
                [
                  ['morning', isEn ? 'Morning' : 'Poranek'],
                  ['noon', isEn ? 'Noon' : 'Południe'],
                  ['sunset', isEn ? 'Sunset' : 'Zachód'],
                  ['night', isEn ? 'Night' : 'Noc'],
                ] as const
              ).map(([tod, label]) => (
                <button
                  key={tod}
                  type="button"
                  onClick={() => onSelectTimeOfDay(tod)}
                  className={`py-1 px-1.5 rounded-lg text-[11px] font-mono transition cursor-pointer ${
                    snapshot.timeOfDay === tod
                      ? 'bg-amber-400 text-slate-950 font-bold'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-2.5">
            <div className="text-[10px] font-mono uppercase text-slate-400 mb-1.5">
              {isEn ? 'Dynamic City Events' : 'Zdarzenia Miejskie'}
            </div>
            <div className="flex flex-col gap-1">
              {(
                [
                  ['off', isEn ? 'Off (Calm)' : 'Wyłączone'],
                  ['realistic', isEn ? 'Realistic (ZTM)' : 'Realistyczne'],
                  ['frequent', isEn ? 'Frequent (Action)' : 'Częste (Akcja)'],
                ] as const
              ).map(([freq, label]) => (
                <button
                  key={freq}
                  type="button"
                  data-testid={`tram-events-${freq}`}
                  onClick={() => onSelectEventFrequency(freq)}
                  className={`py-1 px-2 rounded-lg text-[11px] font-mono text-left transition cursor-pointer ${
                    snapshot.eventFrequency === freq
                      ? 'bg-amber-400 text-slate-950 font-bold'
                      : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="space-y-2 mb-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              data-testid="tram-studio-tab-livery"
              onClick={() => setStudioTab('livery_osm')}
              className={`cursor-pointer rounded-lg px-2.5 py-1 font-mono text-[10px] font-bold uppercase ${
                studioTab === 'livery_osm'
                  ? 'bg-amber-400 text-slate-950'
                  : 'border border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
              }`}
            >
              {isEn ? 'Liveries & OSM Map' : 'Malowania & Mapa OSM'}
            </button>
            <button
              type="button"
              data-testid="tram-studio-tab-academy"
              onClick={() => setStudioTab('academy')}
              className={`cursor-pointer rounded-lg px-2.5 py-1 font-mono text-[10px] font-bold uppercase ${
                studioTab === 'academy'
                  ? 'bg-emerald-400 text-slate-950'
                  : 'border border-emerald-700/70 bg-slate-900 text-emerald-300 hover:border-emerald-400'
              }`}
            >
              {isEn ? 'TW Academy · R-3 Yard (3 Trials)' : 'Akademia TW · Plac R-3 (3 próby)'}
            </button>
            <button
              type="button"
              data-testid="tram-studio-tab-glb"
              onClick={() => setStudioTab('glb_mods')}
              className={`cursor-pointer rounded-lg px-2.5 py-1 font-mono text-[10px] font-bold uppercase ${
                studioTab === 'glb_mods'
                  ? 'bg-amber-400 text-slate-950'
                  : 'border border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
              }`}
            >
              {isEn ? '3D Mods / .GLB' : 'Mody 3D / .GLB'}
            </button>
          </div>
          {studioTab === 'livery_osm' ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
              <SurfaceLiveryStudioWidget
                locale={locale}
                vehicleId={snapshot.selectedVehicle}
                config={liveryConfig}
                onConfigUpdated={onLiveryConfigUpdated}
              />
              <OsmGeoJsonImporterWidget
                corridorId={snapshot.selectedLine === '17' ? 'line_17' : 'line_9'}
              />
            </div>
          ) : studioTab === 'academy' ? (
            <div
              data-testid="tram-academy-trials-grid"
              className="grid grid-cols-1 sm:grid-cols-3 gap-2 rounded-xl border border-emerald-700/50 bg-slate-900/90 p-2.5"
            >
              {tramTrials.map((trial) => {
                const earned = unlockedLicenses.includes(trial.id);
                return (
                  <button
                    key={trial.id}
                    type="button"
                    data-testid={`start-academy-${trial.id}`}
                    onClick={() => onStartAcademyTrial(trial.id)}
                    className="cursor-pointer rounded-lg border border-slate-700 bg-slate-950 p-2.5 text-left hover:border-emerald-400 transition"
                  >
                    <div className="flex items-center justify-between gap-1.5">
                      <span className="text-xs font-bold text-slate-100">
                        {isEn ? trial.titleEn : trial.titlePl}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-extrabold uppercase shrink-0 ${
                          earned ? 'bg-emerald-500 text-slate-950' : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {earned ? (isEn ? 'LICENSED ✓' : 'LICENCJA ✓') : `+${trial.xpReward} XP`}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-400 leading-snug">
                      {isEn ? trial.objectiveEn : trial.objectivePl}
                    </p>
                  </button>
                );
              })}
            </div>
          ) : (
            <SurfaceGlbModStudioWidget locale={locale} vehicleId={snapshot.selectedVehicle} />
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button
            type="button"
            data-start="true"
            onClick={onStartService}
            className="sm:col-span-2 w-full py-3 px-5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm sm:text-base tracking-wide uppercase shadow-lg transition cursor-pointer"
          >
            {isEn
              ? `▶ START TRAM DUTY – LINE ${snapshot.selectedLine} (${is105Na ? 'KONSTAL 105Na' : isWarsolino ? 'HYUNDAI 140N WARSOLINO' : 'PESA 120Na SWING'} ${liveryConfig.fleetNumber})`
              : `▶ ROZPOCZNIJ SŁUŻBĘ – LINIA ${snapshot.selectedLine} (${is105Na ? 'KONSTAL 105Na' : isWarsolino ? 'HYUNDAI 140N WARSOLINO' : 'PESA 120Na SWING'} ${liveryConfig.fleetNumber})`}
          </button>
          <button
            type="button"
            data-testid="tram-passenger-mode-btn"
            onClick={onStartPassengerMode}
            className="w-full py-3 px-4 rounded-xl border border-sky-400/80 bg-sky-500/15 hover:bg-sky-500/25 text-sky-200 font-extrabold text-xs sm:text-sm tracking-wide uppercase transition cursor-pointer"
          >
            {isEn ? '🎫 RIDE AS PASSENGER' : '🎫 JEDŹ JAKO PASAŻER'}
          </button>
        </div>
      </div>

      {/* Flat Bottom Control Reference Bar */}
      <div className="max-w-4xl mx-auto w-full bg-slate-950/90 border border-slate-800 rounded-xl px-4 py-2 text-center text-xs font-mono text-slate-300 pointer-events-auto">
        {isEn
          ? '[W/S / ↑↓] Controller · [Space/T] Brake · [B] Bell · [H] Hide/Show HUD · [D] Doors · [Z] Turnout · [X] Sand · [1-6] Cameras'
          : '[W/S / ↑↓] Zadajnik · [Spacja/T] Hamulec · [B] Dzwonek · [H] Ukryj/Pokaż HUD · [D] Drzwi · [Z] Zwrotnica · [X] Piasek · [1-6] Kamery'}
      </div>
    </div>
  );
};
