import { useEffect, useRef, useState } from 'react';
import {
  SurfaceCompanionBroadcaster,
  type ISurfaceBusCompanionTelemetry,
  type ISurfaceTramCompanionTelemetry,
  type TransportModuleId,
} from '../../core';
import {
  buildCompanionTelemetryPacket,
  CompanionBroadcastService,
  type CompanionRemoteCommand,
  type ICompanionCarTelemetry,
  type ICompanionTelemetryPacket,
} from '../../domain/companionBroadcastService';
import type { ISimulationSnapshot, LanguageId } from '../../domain/types';
import {
  BusCompanionPanel,
  DEFAULT_BUS_COMPANION_PACKET,
  DEFAULT_TRAM_COMPANION_PACKET,
  TramCompanionPanel,
} from './SurfaceCompanionPanels';

type CompanionTabId = 'tcms' | 'timetable' | 'tachograph' | 'radio_intercom';

export interface CompanionDashboardAppProps {
  readonly fallbackSnapshot?: ISimulationSnapshot;
  readonly initialLanguage?: LanguageId;
  readonly isModalPreview?: boolean;
  readonly onCloseModal?: () => void;
}

const DEFAULT_PACKET: ICompanionTelemetryPacket = {
  timestampMs: 0,
  phase: 'title',
  gameMode: 'duty',
  lineId: 'M1',
  lineName: 'Linia M1 (Kabaty ↔ Młociny)',
  trainModelId: 'inspiro',
  trainModelName: 'Siemens Inspiro',
  speedKmh: 0,
  speedLimitKmh: 80,
  positionM: 0,
  gradePermille: 0,
  elevationM: 0,
  elevationAhead: [],
  currentStationName: 'Kabaty',
  distanceToStationM: 1180,
  nextSignalCode: 'S2',
  nextSignalAspect: 'green',
  nextSignalDistM: 420,
  lineVoltageV: 750,
  mainPipePressureBar: 5.0,
  mainReservoirBar: 9.2,
  brakeCylinderBar: 1.8,
  compressorActive: false,
  springBrakeLocked: false,
  wsBreakerTripped: false,
  wheelConditionPct: 100,
  activeFaultTitlePl: 'Systemy w normie',
  activeFaultTitleEn: 'All systems nominal',
  activeTractionCarsCount: 6,
  cars: [1, 2, 3, 4, 5, 6].map((carNumber) => ({
    carNumber,
    isMotorCar: carNumber >= 2 && carNumber <= 5,
    doorStatus: 'closed',
    inverterTempC: 36,
    brakeDiscTempC: 42,
    brakeCylinderBar: 1.8,
    faultActive: false,
    tractionIsolated: false,
    doorsIsolated: false,
    brakeIsolated: false,
  })),
  ecoCoastActive: false,
  ecoCoastSavedWh: 0,
  scheduleDeviationSec: 0,
  scheduleEntries: [],
  tachographSamples: [],
  aiTrains: [],
  wtpStatus: 'offline_fallback',
  wtpHeadwaySec: 150,
  wtpAlerts: [],
  radioChannel: 1,
  intercomRinging: false,
  intercomCarNumber: 4,
  intercomQuotePl: '',
  intercomQuoteEn: '',
  intercomChoices: [],
  evacuationActive: false,
  evacuationStep: 'inactive',
  evacuationStatusPl: '',
  evacuationStatusEn: '',
  thirdRailDeenergized0V: false,
  evacuatedCount: 0,
  totalToEvacuate: 48,
};

export function CompanionDashboardApp({
  fallbackSnapshot,
  initialLanguage = 'pl',
  isModalPreview = false,
  onCloseModal,
}: CompanionDashboardAppProps) {
  const [tab, setTab] = useState<CompanionTabId>('tcms');
  const [lang, setLang] = useState<LanguageId>(initialLanguage);
  const [activeModule, setActiveModule] = useState<TransportModuleId>(() => {
    if (typeof window === 'undefined') return 'metro';
    const m = new URLSearchParams(window.location.search).get('companionModule');
    return m === 'trams' || m === 'buses' ? m : 'metro';
  });
  const [packet, setPacket] = useState<ICompanionTelemetryPacket>(() =>
    fallbackSnapshot ? buildCompanionTelemetryPacket(fallbackSnapshot, Date.now()) : DEFAULT_PACKET,
  );
  const [tramPacket, setTramPacket] = useState<ISurfaceTramCompanionTelemetry>(DEFAULT_TRAM_COMPANION_PACKET);
  const [busPacket, setBusPacket] = useState<ISurfaceBusCompanionTelemetry>(DEFAULT_BUS_COMPANION_PACKET);
  const [connectedLive, setConnectedLive] = useState<boolean>(Boolean(fallbackSnapshot));
  const [speedHistory, setSpeedHistory] = useState<number[]>([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  const serviceRef = useRef<CompanionBroadcastService | null>(null);

  useEffect(() => {
    if (fallbackSnapshot) {
      const next = buildCompanionTelemetryPacket(fallbackSnapshot, Date.now());
      setPacket(next);
      setConnectedLive(true);
    }
  }, [fallbackSnapshot]);

  useEffect(() => {
    const svc = new CompanionBroadcastService();
    const surfaceSvc = new SurfaceCompanionBroadcaster();
    serviceRef.current = svc;
    const unsubMetro = svc.onTelemetryPacket((incoming: ICompanionTelemetryPacket) => {
      setActiveModule('metro');
      setPacket(incoming);
      setConnectedLive(true);
      setSpeedHistory((prev) => [...prev.slice(-23), incoming.speedKmh]);
    });
    const unsubSurface = surfaceSvc.subscribe((incoming) => {
      setConnectedLive(true);
      if (incoming.activeModule === 'trams') {
        setActiveModule('trams');
        setTramPacket(incoming);
      } else {
        setActiveModule('buses');
        setBusPacket(incoming);
      }
    });
    return () => {
      unsubMetro();
      unsubSurface();
      svc.close();
      surfaceSvc.close();
      serviceRef.current = null;
    };
  }, []);

  const sendCommand = (cmd: CompanionRemoteCommand): void => {
    serviceRef.current?.sendRemoteCommand(cmd);
  };

  const tr = (pl: string, en: string): string => (lang === 'en' ? en : pl);

  return (
    <div
      data-testid="companion-second-screen-root"
      className={`${
        isModalPreview
          ? 'fixed inset-4 z-50 rounded-2xl border-2 border-cyan-400/70 shadow-2xl overflow-y-auto'
          : 'min-h-screen w-full overflow-y-auto'
      } bg-[#060a12] text-slate-100 p-4 sm:p-6 flex flex-col gap-4`}
    >
      {/* Top Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-700/80 bg-[#0b111e] px-4 py-3">
        <div className="flex items-center gap-3">
          <span className="px-2.5 py-1 rounded bg-[#f5c71a] text-slate-950 font-mono-tabular font-bold text-xs">
            COMPANION HUD 2.0
          </span>
          <div>
            <h1 className="font-display text-base sm:text-lg font-bold text-white">
              {tr('Drugi Ekran Maszynisty · Telemetria BroadcastChannel', 'Driver Second Screen · BroadcastChannel Telemetry')}
            </h1>
            <p className="text-xs font-mono-tabular text-slate-400">
              {packet.lineName} · {packet.trainModelName} · {packet.nextSignalCode} ({packet.nextSignalAspect.toUpperCase()})
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 p-1 font-mono-tabular text-xs">
            {(
              [
                ['metro', 'METRO'],
                ['trams', tr('TRAMWAJE', 'TRAMS')],
                ['buses', tr('AUTOBUSY', 'BUSES')],
              ] as const
            ).map(([modId, label]) => (
              <button
                key={modId}
                type="button"
                data-testid={`companion-mode-${modId}`}
                onClick={() => setActiveModule(modId)}
                className={`cursor-pointer rounded px-2 py-0.5 font-bold ${
                  activeModule === modId ? 'bg-[#f5c71a] text-slate-950' : 'text-slate-300 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <span
            data-testid="companion-sync-badge"
            className={`px-2.5 py-1 rounded text-xs font-mono-tabular font-bold border ${
              connectedLive
                ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200'
                : 'border-amber-400/70 bg-amber-500/20 text-amber-200'
            }`}
          >
            {connectedLive
              ? tr('● SYNC LIVE (8 Hz)', '● LIVE SYNC (8 Hz)')
              : tr('○ OCZEKIWANIE NA KARTĘ GRY', '○ WAITING FOR GAME TAB')}
          </span>
          <button
            type="button"
            data-testid="companion-lang-toggle"
            onClick={() => setLang((l) => (l === 'pl' ? 'en' : 'pl'))}
            className="px-2.5 py-1 rounded border border-slate-600 bg-slate-800 hover:bg-slate-700 text-xs font-mono-tabular font-bold cursor-pointer"
          >
            {lang.toUpperCase()}
          </button>
          {isModalPreview && onCloseModal && (
            <button
              type="button"
              data-testid="companion-close-modal-btn"
              onClick={onCloseModal}
              className="px-3 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-xs font-display font-bold cursor-pointer"
            >
              {tr('Zamknij podgląd', 'Close Preview')}
            </button>
          )}
        </div>
      </header>

      {activeModule === 'trams' && <TramCompanionPanel packet={tramPacket} lang={lang} />}
      {activeModule === 'buses' && <BusCompanionPanel packet={busPacket} lang={lang} />}

      {activeModule === 'metro' && (
        <>
          {/* Primary KPI Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 font-mono-tabular">
        <div className="rounded-lg border border-slate-700/80 bg-[#0d1526] p-3">
          <div className="text-[10px] uppercase text-slate-400">{tr('PRĘDKOŚĆ / LIMIT', 'SPEED / LIMIT')}</div>
          <div data-testid="companion-speed-value" className="text-xl font-bold text-cyan-300 mt-0.5">
            {packet.speedKmh.toFixed(1)} <span className="text-xs text-slate-400">/ {packet.speedLimitKmh} km/h</span>
          </div>
        </div>
        <div className="rounded-lg border border-slate-700/80 bg-[#0d1526] p-3">
          <div className="text-[10px] uppercase text-slate-400">{tr('3. SZYNA / WYŁĄCZNIK WS', '3RD RAIL / WS BREAKER')}</div>
          <div
            data-testid="companion-voltage-value"
            className={`text-xl font-bold mt-0.5 ${packet.lineVoltageV >= 600 ? 'text-emerald-300' : 'text-rose-400'}`}
          >
            {packet.lineVoltageV} V DC · {packet.wsBreakerTripped ? 'WS TRIP' : 'WS ON'}
          </div>
        </div>
        <div className="rounded-lg border border-slate-700/80 bg-[#0d1526] p-3">
          <div className="text-[10px] uppercase text-slate-400">{tr('BIEŻĄCA STACJA / CEL', 'CURRENT STATION / TARGET')}</div>
          <div className="text-base font-bold text-amber-300 truncate mt-0.5">
            {packet.currentStationName} ({Math.round(packet.distanceToStationM)} m)
          </div>
        </div>
        <div className="rounded-lg border border-slate-700/80 bg-[#0d1526] p-3">
          <div className="text-[10px] uppercase text-slate-400">{tr('PROFIL TRASY / NACHYLENIE', 'ELEVATION / GRADE')}</div>
          <div className="text-base font-bold text-sky-200 mt-0.5">
            {packet.gradePermille > 0 ? `+${packet.gradePermille}` : packet.gradePermille} ‰ · {packet.elevationM.toFixed(1)} m
          </div>
        </div>
        <div className="rounded-lg border border-slate-700/80 bg-[#0d1526] p-3">
          <div className="text-[10px] uppercase text-slate-400">{tr('STAN OBRĘCZY KÓŁ', 'WHEEL RIM CONDITION')}</div>
          <div
            data-testid="companion-wheel-condition"
            className={`text-xl font-bold mt-0.5 ${
              packet.wheelConditionPct < 82 ? 'text-amber-300' : 'text-emerald-300'
            }`}
          >
            {Math.round(packet.wheelConditionPct)}%
          </div>
        </div>
      </div>

      {/* 4 Switchable Tabs */}
      <nav className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {(
          [
            { id: 'tcms', pl: '1. TCMS 2.0 (6 Wagonów)', en: '1. TCMS 2.0 (6 Cars)' },
            { id: 'timetable', pl: '2. Rozkład & Profil ‰', en: '2. Timetable & Grade ‰' },
            { id: 'tachograph', pl: '3. Tachograf & WTP Live', en: '3. Tachograph & WTP Live' },
            { id: 'radio_intercom', pl: '4. Radio, Interkom & Ewakuacja', en: '4. Radio, Intercom & Evac' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            data-testid={`companion-tab-${item.id}`}
            aria-pressed={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`py-2.5 px-3 rounded-lg border font-display text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
              tab === item.id
                ? 'border-[#f5c71a] bg-[#f5c71a] text-slate-950 shadow-lg'
                : 'border-slate-700 bg-slate-900/90 text-slate-200 hover:border-slate-500'
            }`}
          >
            {tr(item.pl, item.en)}
          </button>
        ))}
      </nav>

      {/* Tab Content */}
      {tab === 'tcms' && (
        <section data-testid="companion-panel-tcms" className="rounded-xl border border-slate-700/80 bg-[#0b111e] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-bold text-cyan-200">
                {tr('Zdalny Terminal TCMS 2.0 · Schemat 6 Wagonów', 'Remote TCMS 2.0 Terminal · 6-Car Consist Diagram')}
              </h2>
              <p className="text-xs text-slate-400">
                {tr(packet.activeFaultTitlePl, packet.activeFaultTitleEn)}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                data-testid="companion-close-ws-btn"
                onClick={() => sendCommand({ kind: 'close_ws_breaker' })}
                className="px-3 py-1.5 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-mono-tabular font-bold cursor-pointer"
              >
                {tr('Załącz Wyłącznik Szybki (WS)', 'Close WS High-Speed Breaker')}
              </button>
              <button
                type="button"
                data-testid="companion-reset-fault-btn"
                onClick={() => sendCommand({ kind: 'resolve_tcms_fault', action: 'reset' })}
                className="px-3 py-1.5 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-mono-tabular font-bold cursor-pointer"
              >
                {tr('Reset usterki TCMS', 'Reset TCMS Fault')}
              </button>
            </div>
          </div>

          <div
            data-testid="companion-pneumatics-strip"
            className={`rounded-lg border p-3 font-mono-tabular ${
              packet.springBrakeLocked
                ? 'border-rose-500 bg-rose-950/60'
                : 'border-cyan-500/40 bg-[#0d1626]'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <span className="text-[10.5px] font-bold uppercase text-cyan-300">
                {tr('PNEUMATYKA 3-OBWODOWA', '3-CIRCUIT PNEUMATICS')}
              </span>
              <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${packet.compressorActive ? 'bg-amber-400 text-slate-950' : 'bg-emerald-500/20 text-emerald-300'}`}>
                {packet.compressorActive ? tr('SPRĘŻARKA: PRACA', 'COMPRESSOR: ON') : tr('SPRĘŻARKA: CZUWANIE', 'COMPRESSOR: IDLE')}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-2 text-xs">
              <div>
                <span className="block text-[9.5px] text-slate-400">{tr('ZBIORNIK GŁ.', 'MAIN RES.')}</span>
                <span data-testid="companion-reservoir-bar" className="font-bold text-emerald-300">
                  {(packet.mainReservoirBar ?? 9.2).toFixed(1)} bar
                </span>
              </div>
              <div>
                <span className="block text-[9.5px] text-slate-400">{tr('PRZEWÓD GŁ.', 'BRAKE PIPE')}</span>
                <span data-testid="companion-pipe-bar" className="font-bold text-cyan-300">
                  {packet.mainPipePressureBar.toFixed(1)} bar
                </span>
              </div>
              <div>
                <span className="block text-[9.5px] text-slate-400">{tr('CYLINDRY', 'CYLINDERS')}</span>
                <span data-testid="companion-cyl-bar" className="font-bold text-amber-200">
                  {(packet.brakeCylinderBar ?? 0).toFixed(1)} bar
                </span>
              </div>
            </div>
            {packet.springBrakeLocked && (
              <div className="mt-2 rounded bg-rose-600/35 border border-rose-400 px-2 py-1 text-[10.5px] font-bold text-rose-100">
                {tr('⚠ HAMULEC SPRĘŻYNOWY ZABLOKOWANY — Załącz MCB-3 [7]', '⚠ SPRING PARKING BRAKE LOCKED — Enable MCB-3 [7]')}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {packet.cars.map((car: ICompanionCarTelemetry) => (
              <div
                key={car.carNumber}
                data-testid={`companion-car-card-${car.carNumber}`}
                className={`rounded-lg border p-3 space-y-2 ${
                  car.faultActive ? 'border-rose-500 bg-rose-950/50' : 'border-slate-700 bg-slate-900/90'
                }`}
              >
                <div className="flex items-center justify-between font-mono-tabular">
                  <span className="text-xs font-bold text-white">
                    {tr(`WAGON #${car.carNumber}`, `CAR #${car.carNumber}`)}
                  </span>
                  <span className="text-[11px] text-cyan-300">{car.inverterTempC}°C</span>
                </div>
                <div className="flex flex-col gap-1.5 font-mono-tabular text-[10.5px]">
                  <button
                    type="button"
                    data-testid={`companion-iso-traction-${car.carNumber}`}
                    onClick={() =>
                      sendCommand({
                        kind: 'toggle_car_isolation',
                        carNumber: car.carNumber,
                        isolationKind: 'traction',
                      })
                    }
                    className={`py-1 px-2 rounded border font-bold cursor-pointer ${
                      car.tractionIsolated
                        ? 'border-amber-300 bg-amber-400 text-slate-950'
                        : 'border-slate-700 bg-slate-800 text-slate-200 hover:border-amber-400'
                    }`}
                  >
                    {car.tractionIsolated ? tr('NAPĘD: IZOLOWANY', 'TRACTION: ISO') : tr('Izoluj Napęd', 'Isolate Traction')}
                  </button>
                  <button
                    type="button"
                    data-testid={`companion-iso-doors-${car.carNumber}`}
                    onClick={() =>
                      sendCommand({
                        kind: 'toggle_car_isolation',
                        carNumber: car.carNumber,
                        isolationKind: 'doors',
                      })
                    }
                    className={`py-1 px-2 rounded border font-bold cursor-pointer ${
                      car.doorsIsolated
                        ? 'border-rose-300 bg-rose-500 text-white'
                        : 'border-slate-700 bg-slate-800 text-slate-200 hover:border-rose-400'
                    }`}
                  >
                    {car.doorsIsolated ? tr('DRZWI: BLOKADA', 'DOORS: LOCKED') : tr('Blokuj Drzwi', 'Lockout Doors')}
                  </button>
                  <button
                    type="button"
                    data-testid={`companion-iso-brake-${car.carNumber}`}
                    onClick={() =>
                      sendCommand({
                        kind: 'toggle_car_isolation',
                        carNumber: car.carNumber,
                        isolationKind: 'brake',
                      })
                    }
                    className={`py-1 px-2 rounded border font-bold cursor-pointer ${
                      car.brakeIsolated
                        ? 'border-cyan-300 bg-cyan-400 text-slate-950'
                        : 'border-slate-700 bg-slate-800 text-slate-200 hover:border-cyan-400'
                    }`}
                  >
                    {car.brakeIsolated ? tr('HAMULEC: IZOL.', 'BRAKE: ISO') : tr('Izoluj Hamulec', 'Isolate Brake')}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {tab === 'timetable' && (
        <section data-testid="companion-panel-timetable" className="rounded-xl border border-slate-700/80 bg-[#0b111e] p-4 space-y-4">
          <h2 className="font-display text-base font-bold text-amber-300">
            {tr('Rozkład Jazdy Służbowy · Asystent Wybiegu Eco-Coast & Profil ‰', 'Service Timetable · Eco-Coast Assistant & Grade Profile ‰')}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 font-mono-tabular">
            <div className="rounded-lg border border-slate-700 bg-slate-900/90 p-3">
              <div className="text-[10px] text-slate-400">{tr('BIEŻĄCA STACJA / CEL W4', 'CURRENT STATION / W4 TARGET')}</div>
              <div className="text-sm font-bold text-white mt-1">{packet.currentStationName}</div>
              <div className="text-xs text-cyan-300 mt-1">
                {tr('Dystans do W4:', 'Distance to W4:')} {Math.round(packet.distanceToStationM)} m
              </div>
            </div>
            <div className="rounded-lg border border-slate-700 bg-slate-900/90 p-3">
              <div className="text-[10px] text-slate-400">{tr('ODCHYŁKA ROZKŁADU', 'SCHEDULE DELTA')}</div>
              <div
                className={`text-lg font-bold mt-1 ${
                  Math.abs(packet.scheduleDeviationSec) <= 15 ? 'text-emerald-300' : 'text-amber-300'
                }`}
              >
                {packet.scheduleDeviationSec > 0 ? `+${packet.scheduleDeviationSec} s` : `${packet.scheduleDeviationSec} s`}
              </div>
            </div>
            <div
              className={`rounded-lg border p-3 ${
                packet.ecoCoastActive
                  ? 'border-emerald-400 bg-emerald-950/60'
                  : 'border-slate-700 bg-slate-900/90'
              }`}
            >
              <div className="text-[10px] text-slate-400">{tr('ASYSTENT ECO-COAST', 'ECO-COAST ASSISTANT')}</div>
              <div className="text-sm font-bold text-emerald-300 mt-1">
                {packet.ecoCoastActive
                  ? tr('ZALECANY WYBIEG (0%) — OSZCZĘDZAJ ENERGIĘ!', 'COASTING RECOMMENDED (0%) — SAVE ENERGY!')
                  : tr(`Rekuperacja: ${packet.ecoCoastSavedWh} Wh`, `Regenerated: ${packet.ecoCoastSavedWh} Wh`)}
              </div>
            </div>
          </div>
        </section>
      )}

      {tab === 'tachograph' && (
        <section data-testid="companion-panel-tachograph" className="rounded-xl border border-slate-700/80 bg-[#0b111e] p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-sky-300">
              {tr('Tachograf na Żywo & Biuletyn WTP Live Warszawa', 'Live Tachograph & WTP Warsaw Live Bulletin')}
            </h2>
            <span className="px-2.5 py-0.5 rounded bg-sky-500/20 border border-sky-400/60 text-sky-200 text-xs font-mono-tabular font-bold">
              {packet.wtpStatus.toUpperCase()} · {packet.wtpHeadwaySec}s
            </span>
          </div>
          <div className="h-32 rounded-lg border border-slate-700 bg-slate-950 p-3 flex items-end gap-1.5">
            {speedHistory.map((v, i) => (
              <div key={i} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                <div
                  className="w-full rounded-t bg-cyan-400 transition-all duration-150"
                  style={{ height: `${Math.max(6, Math.min(100, (v / 90) * 100))}%` }}
                />
              </div>
            ))}
          </div>
          <div className="rounded-lg border border-slate-700 bg-slate-900/90 p-3 font-mono-tabular text-xs text-slate-200">
            <span className="font-bold text-amber-300">{tr('Komunikat SIP / WTP Live:', 'SIP / WTP Live Bulletin:')}</span>{' '}
            {packet.wtpAlerts[0]
              ? tr(packet.wtpAlerts[0].titlePl, packet.wtpAlerts[0].titleEn)
              : tr('Ruch na liniach M1, M2 i M3 odbywa się zgodnie z rozkładem.', 'Traffic on M1, M2 and M3 operates on schedule.')}
          </div>
        </section>
      )}

      {tab === 'radio_intercom' && (
        <section data-testid="companion-panel-radio" className="rounded-xl border border-slate-700/80 bg-[#0b111e] p-4 space-y-4">
          <h2 className="font-display text-base font-bold text-[#f5c71a]">
            {tr('Zdalna Konsola Radia, Interkomu Pasażerskiego, Ewakuacji i Zajezdni 2.0', 'Remote Cab Radio, Passenger Intercom, Evacuation & Depot 2.0 Console')}
          </h2>

          {/* Intercom Call Section */}
          <div className="rounded-lg border border-amber-400/60 bg-amber-950/30 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono-tabular font-bold text-amber-300">
                {tr(
                  `INTERKOM PASAŻERSKI · WAGON #${packet.intercomCarNumber} (${packet.intercomRinging ? 'DZWONI' : 'CZUWANIE'})`,
                  `PASSENGER INTERCOM · CAR #${packet.intercomCarNumber} (${packet.intercomRinging ? 'RINGING' : 'STANDBY'})`,
                )}
              </span>
            </div>
            {packet.intercomRinging && (
              <>
                <p className="text-xs text-white italic">
                  „{tr(packet.intercomQuotePl, packet.intercomQuoteEn)}”
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {packet.intercomChoices.map((ch) => (
                    <button
                      key={ch.index}
                      type="button"
                      data-testid={`companion-intercom-choice-${ch.index}`}
                      onClick={() => sendCommand({ kind: 'select_intercom_choice', choiceIndex: ch.index })}
                      className="p-2 rounded border border-amber-400/70 bg-amber-500/20 hover:bg-amber-400 hover:text-slate-950 text-left text-xs font-semibold cursor-pointer transition-colors"
                    >
                      {tr(ch.labelPl, ch.labelEn)}
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Remote Depot 2.0 & Tunnel Evacuation Controls */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-lg border border-slate-700 bg-slate-900/90 p-3 space-y-2">
              <div className="text-xs font-mono-tabular font-bold text-cyan-300">
                {tr('ZAJEZDNIA 2.0 · BRAMY & TOKARKA PODTOROWA', 'DEPOT 2.0 · GATES & UNDERFLOOR WHEEL LATHE')}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  data-testid="companion-open-gates-btn"
                  onClick={() => sendCommand({ kind: 'open_depot_gates' })}
                  className="px-3 py-1.5 rounded bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-mono-tabular font-bold cursor-pointer"
                >
                  {tr('Otwórz Bramy Hali / Myjni (Kanał 3)', 'Open Hall / Wash Gates (Ch. 3)')}
                </button>
                <button
                  type="button"
                  data-testid="companion-start-lathe-btn"
                  onClick={() => sendCommand({ kind: 'start_wheel_reprofiling' })}
                  className="px-3 py-1.5 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-mono-tabular font-bold cursor-pointer"
                >
                  {tr('Uruchom Tokarkę Podtorową (100%)', 'Start Underfloor Wheel Lathe (100%)')}
                </button>
              </div>
            </div>

            <div className="rounded-lg border border-slate-700 bg-slate-900/90 p-3 space-y-2">
              <div className="text-xs font-mono-tabular font-bold text-rose-300">
                {tr('PROTOKÓŁ EWAKUACJI W TUNELU (750V → 0V)', 'TUNNEL EVACUATION PROTOCOL (750V → 0V)')}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  data-testid="companion-evac-lights-btn"
                  onClick={() => sendCommand({ kind: 'toggle_emergency_tunnel_lights' })}
                  className="px-2.5 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-mono-tabular font-bold cursor-pointer"
                >
                  {tr('Oświetlenie Awaryjne Tunelu', 'Emergency Tunnel Lighting')}
                </button>
                <button
                  type="button"
                  data-testid="companion-evac-cutoff-btn"
                  onClick={() =>
                    sendCommand({
                      kind: 'transmit_cab_radio',
                      actionId: 'ch1_request_750v_cutoff_evac',
                    })
                  }
                  className="px-2.5 py-1.5 rounded bg-rose-600 hover:bg-rose-500 text-white text-xs font-mono-tabular font-bold cursor-pointer"
                >
                  {tr('Żądaj odcięcia 750V w OCC', 'Request OCC 750V Cutoff')}
                </button>
                <button
                  type="button"
                  data-testid="companion-evac-ramp-btn"
                  onClick={() => sendCommand({ kind: 'deploy_evac_ramp' })}
                  className="px-2.5 py-1.5 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-mono-tabular font-bold cursor-pointer"
                >
                  {tr('Rozłóż Trap Ewakuacyjny [E]', 'Deploy Evacuation Ramp [E]')}
                </button>
              </div>
            </div>
          </div>
        </section>
      )}
        </>
      )}
    </div>
  );
}
