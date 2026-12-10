import {
  OsmCabinGpsWidget,
  type ISurfaceBusCompanionTelemetry,
  type ISurfaceTramCompanionTelemetry,
  type LanguageId,
} from '../../core';

export const DEFAULT_TRAM_COMPANION_PACKET: ISurfaceTramCompanionTelemetry = {
  activeModule: 'trams',
  timestampMs: 0,
  lineId: '9',
  lineNamePl: 'Linia 9: Pl. Narutowicza ↔ Most Poniatowskiego ↔ Wiatraczna',
  lineNameEn: 'Line 9: Narutowicz Sq. ↔ Poniatowski Bridge ↔ Wiatraczna',
  vehicleId: 'pesa_120na_swing',
  vehicleLabel: 'Pesa 120Na „Swing”',
  fleetNumber: '#3148',
  speedKmh: 0,
  speedLimitKmh: 50,
  lineVoltageV: 600,
  tractionCurrentA: 0,
  pantographUp: true,
  wsBreakerTripped: false,
  contactorNotchStep: 0,
  doorState: 'closed',
  nextStopNamePl: 'Pl. Narutowicza 01',
  nextStopNameEn: 'Narutowicz Sq. 01',
  distanceToNextStopM: 0,
  nextSbSignalAspect: 'go_straight',
  nextSbSignalDistM: 120,
  turnoutDirection: 'straight',
  cabinTempC: 20.5,
  passengerComfortPct: 98,
  defoggerOn: true,
  activeEventLabel: null,
  completedHalfTrips: 0,
  shiftMultiplier: 1.0,
  stops: [
    { id: 's1', namePl: 'Pl. Narutowicza (Pętla)', nameEn: 'Narutowicz Sq. (Loop)', distanceM: 60 },
    { id: 's2', namePl: 'Pl. Zawiszy', nameEn: 'Zawisza Sq.', distanceM: 640 },
    { id: 's3', namePl: 'Dw. Centralny', nameEn: 'Central Station', distanceM: 1240 },
    { id: 's4', namePl: 'Centrum (Rondo Dmowskiego)', nameEn: 'Centrum (Dmowski Rnd.)', distanceM: 1750 },
    { id: 's5', namePl: 'Most Poniatowskiego', nameEn: 'Poniatowski Bridge', distanceM: 2350 },
    { id: 's6', namePl: 'Wiatraczna (Pętla)', nameEn: 'Wiatraczna (Loop)', distanceM: 3000 },
  ],
};

export const DEFAULT_BUS_COMPANION_PACKET: ISurfaceBusCompanionTelemetry = {
  activeModule: 'buses',
  timestampMs: 0,
  lineId: '175',
  lineNamePl: 'Linia 175: Lotnisko Chopina ↔ Al. Żwirki i Wigury ↔ Pl. Piłsudskiego',
  lineNameEn: 'Line 175: Chopin Airport ↔ Żwirki i Wigury ↔ Piłsudski Sq.',
  vehicleId: 'solaris_urbino_18_diesel',
  vehicleLabel: 'Solaris Urbino 18 Diesel (ZF 6AP)',
  fleetNumber: '#8832',
  speedKmh: 0,
  speedLimitKmh: 50,
  gearLabel: 'N (650 RPM)',
  engineRunning: true,
  batterySocPct: 92,
  dieselFuelPct: 84,
  coolantTempC: 85,
  airPressureBar: 9.4,
  articulationAngleDeg: 0,
  antiJackknifeActive: false,
  kneelingActive: false,
  doorsOpen: [false, false, false, false],
  onDemandMustStop: false,
  inBuspas: true,
  distanceToCurbM: 0.22,
  nextStopNamePl: 'Lotnisko Chopina – Przyloty 01',
  nextStopNameEn: 'Chopin Airport – Arrivals 01',
  distanceToNextStopM: 0,
  cabinTempC: 20.4,
  passengerComfortPct: 98,
  defoggerOn: true,
  absActive: false,
  activeEventLabel: null,
  completedHalfTrips: 0,
  shiftMultiplier: 1.0,
  stops: [
    { id: 'b1', namePl: 'Lotnisko Chopina 01', nameEn: 'Chopin Airport 01', distanceM: 70 },
    { id: 'b2', namePl: ' Komitetu Obrony Robotników (NŻ)', nameEn: 'KOR Ave. (On-Demand)', distanceM: 690, isOnDemand: true },
    { id: 'b3', namePl: 'Uniwersytet Medyczny (BUSPAS)', nameEn: 'Medical Univ. (BUSPAS)', distanceM: 1320 },
    { id: 'b4', namePl: 'Dw. Centralny 02', nameEn: 'Central Station 02', distanceM: 1960 },
    { id: 'b5', namePl: 'Ordynacka (Nowy Świat · NŻ)', nameEn: 'Ordynacka (Royal Route · NŻ)', distanceM: 2540, isOnDemand: true },
    { id: 'b6', namePl: 'Pl. Piłsudskiego (Pętla)', nameEn: 'Piłsudski Sq. (Terminus)', distanceM: 3100 },
  ],
};

export function TramCompanionPanel({
  packet,
  lang,
}: {
  readonly packet: ISurfaceTramCompanionTelemetry;
  readonly lang: LanguageId;
}) {
  const tr = (pl: string, en: string): string => (lang === 'en' ? en : pl);

  return (
    <section
      data-testid="companion-tram-dashboard"
      className="space-y-4"
    >
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 font-mono-tabular">
        <div className="rounded-lg border border-slate-700 bg-[#0d1526] p-3">
          <div className="text-[10px] uppercase text-slate-400">{tr('PRĘDKOŚĆ / LIMIT', 'SPEED / LIMIT')}</div>
          <div className="text-xl font-bold text-amber-300 mt-0.5">
            {packet.speedKmh.toFixed(1)} <span className="text-xs text-slate-400">/ {packet.speedLimitKmh} km/h</span>
          </div>
        </div>
        <div className="rounded-lg border border-slate-700 bg-[#0d1526] p-3">
          <div className="text-[10px] uppercase text-slate-400">{tr('TRAKCJA 600V DC / WS', '600V DC CATENARY / WS')}</div>
          <div className={`text-lg font-bold mt-0.5 ${packet.wsBreakerTripped ? 'text-rose-400' : 'text-emerald-300'}`}>
            {packet.lineVoltageV} V · {packet.tractionCurrentA} A · {packet.wsBreakerTripped ? 'WS TRIP' : 'WS ON'}
          </div>
        </div>
        <div className="rounded-lg border border-slate-700 bg-[#0d1526] p-3">
          <div className="text-[10px] uppercase text-slate-400">{tr('PANTOGRAF & ZWROTNICA', 'PANTOGRAPH & TURNOUT')}</div>
          <div className="text-sm font-bold text-sky-300 mt-0.5">
            {packet.pantographUp ? tr('PANTO: GÓRA', 'PANTO: UP') : tr('PANTO: DÓŁ', 'PANTO: DOWN')} ·{' '}
            {packet.turnoutDirection === 'straight' ? tr('ZWR: WPROST', 'TURN: STRAIGHT') : tr('ZWR: BOK', 'TURN: BRANCH')}
          </div>
        </div>
        <div className="rounded-lg border border-slate-700 bg-[#0d1526] p-3">
          <div className="text-[10px] uppercase text-slate-400">{tr('SYGNALIZATOR SB', 'SB TRAM SIGNAL')}</div>
          <div className="text-sm font-bold text-amber-300 mt-0.5">
            {packet.nextSbSignalAspect === 'stop'
              ? 'SB: — STOP'
              : packet.nextSbSignalAspect === 'go_straight'
                ? 'SB: | JEDŹ'
                : 'SB: ••• UWAGA'}{' '}
            ({Math.round(packet.nextSbSignalDistM)} m)
          </div>
        </div>
        <div className="rounded-lg border border-slate-700 bg-[#0d1526] p-3">
          <div className="text-[10px] uppercase text-slate-400">{tr('DRZWI / STYCZNIK / HVAC', 'DOORS / CONTACTOR / HVAC')}</div>
          <div className="text-sm font-bold text-emerald-300 mt-0.5">
            {packet.vehicleId === 'hyundai_140n_warsolino'
              ? `L:${packet.leftDoorsOpen ? 'OTW' : 'ZAM'} P:${packet.rightDoorsOpen ? 'OTW' : 'ZAM'} · KAB ${packet.activeCab ?? 'A'}`
              : `${packet.doorState.toUpperCase()} · [${packet.contactorNotchStep >= 0 ? `+${packet.contactorNotchStep}` : packet.contactorNotchStep}/7]`}
          </div>
          <div className="text-[10px] text-slate-300 mt-0.5">
            {Math.round(packet.cabinTempC ?? 20)}°C · {tr('Komfort', 'Comfort')} {Math.round(packet.passengerComfortPct ?? 98)}%
            {packet.collisionAssistActive ? ' · ⚠ FCA RADAR!' : ''}
            {(packet.shiftMultiplier ?? 1) > 1 ? ` · ${(packet.shiftMultiplier ?? 1).toFixed(2)}x` : ''}
          </div>
        </div>
      </div>

      {(packet.academyTrialLabel || packet.occStatusSummary) && (
        <div
          data-testid="companion-tram-krok9-strip"
          className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 font-mono-tabular text-xs"
        >
          {packet.academyTrialLabel && (
            <div className="rounded-lg border border-sky-500/50 bg-sky-950/35 px-3 py-2 flex items-center justify-between">
              <span className="font-bold text-sky-200">
                {tr('AKADEMIA TW R-3:', 'TW R-3 ACADEMY:')} {packet.academyTrialLabel}
              </span>
              {typeof packet.academyScorePct === 'number' && (
                <span className="font-extrabold text-amber-300">{Math.round(packet.academyScorePct)}%</span>
              )}
            </div>
          )}
          {packet.occStatusSummary && (
            <div className="rounded-lg border border-emerald-500/45 bg-emerald-950/30 px-3 py-2 text-emerald-200 font-bold">
              {packet.occStatusSummary}
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-8 rounded-xl border border-slate-700 bg-[#0b111e] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-amber-300">
              {tr(packet.lineNamePl, packet.lineNameEn)} · {packet.vehicleLabel} ({packet.fleetNumber})
            </h2>
            <span className="font-mono-tabular text-xs text-slate-300">
              {tr('Następny przystanek:', 'Next stop:')} {tr(packet.nextStopNamePl, packet.nextStopNameEn)} ({Math.round(packet.distanceToNextStopM)} m)
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono-tabular text-xs">
            {packet.stops.map((st, idx) => (
              <div key={st.id} className="rounded-lg border border-slate-800 bg-slate-900/90 p-2.5">
                <div className="text-[10px] text-amber-400">#{idx + 1} · {st.distanceM} m</div>
                <div className="font-bold text-slate-100 mt-0.5">{tr(st.namePl, st.nameEn)}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="lg:col-span-4 flex justify-center">
          <OsmCabinGpsWidget
            corridorId={packet.lineId === '17' ? 'line_17' : 'line_9'}
            sM={Math.max(60, 1200 - packet.distanceToNextStopM)}
            headingYawRad={0}
            nextStopName={tr(packet.nextStopNamePl, packet.nextStopNameEn)}
            distanceToNextStopM={packet.distanceToNextStopM}
            lineCode={packet.lineId}
          />
        </div>
      </div>
    </section>
  );
}

export function BusCompanionPanel({
  packet,
  lang,
}: {
  readonly packet: ISurfaceBusCompanionTelemetry;
  readonly lang: LanguageId;
}) {
  const tr = (pl: string, en: string): string => (lang === 'en' ? en : pl);
  const isUrbino18 = packet.vehicleId === 'solaris_urbino_18_diesel';
  const isIkarus = packet.vehicleId === 'ikarus_280';
  const isArticulated = isUrbino18 || isIkarus;

  return (
    <section
      data-testid="companion-bus-dashboard"
      className="space-y-4"
    >
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5 font-mono-tabular">
        <div className="rounded-lg border border-slate-700 bg-[#0d1526] p-3">
          <div className="text-[10px] uppercase text-slate-400">{tr('PRĘDKOŚĆ / SKRZYNIA', 'SPEED / GEARBOX')}</div>
          <div className="text-xl font-bold text-cyan-300 mt-0.5">
            {packet.speedKmh.toFixed(1)}{' '}
            <span className="text-xs text-slate-400">
              km/h · {packet.gearLabel}
              {isIkarus && packet.engineRpm ? ` · ${Math.round(packet.engineRpm)} RPM` : ''}
            </span>
          </div>
        </div>
        <div className="rounded-lg border border-slate-700 bg-[#0d1526] p-3">
          <div className="text-[10px] uppercase text-slate-400">
            {isArticulated ? tr('PALIWO ON % / TEMP.', 'DIESEL ON % / TEMP.') : tr('BATERIA HV SoC %', 'HV BATTERY SoC %')}
          </div>
          <div className="text-lg font-bold text-emerald-300 mt-0.5">
            {isArticulated
              ? `ON: ${packet.dieselFuelPct.toFixed(1)}% · ${packet.coolantTempC.toFixed(0)}°C`
              : `SoC: ${packet.batterySocPct.toFixed(1)}%`}
          </div>
        </div>
        <div className="rounded-lg border border-slate-700 bg-[#0d1526] p-3">
          <div className="text-[10px] uppercase text-slate-400">
            {isIkarus ? tr('DRZWI 1–4 & PODŁOGA', 'DOORS 1–4 & FLOOR') : tr('DRZWI 1–4 & PRZYKLĘK ECAS', 'DOORS 1–4 & ECAS KNEEL')}
          </div>
          <div className="text-xs font-bold text-amber-300 mt-1 flex items-center gap-1.5">
            {packet.doorsOpen.slice(0, isArticulated ? 4 : 3).map((open, i) => (
              <span
                key={i}
                className={`px-1.5 py-0.5 rounded ${open ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-300'}`}
              >
                D{i + 1}
              </span>
            ))}
            <span>
              · {isIkarus ? tr('Wysoka podłoga', 'High-Floor') : packet.kneelingActive ? 'ECAS ON' : 'ECAS 0'}
            </span>
          </div>
        </div>
        <div className="rounded-lg border border-slate-700 bg-[#0d1526] p-3">
          <div className="text-[10px] uppercase text-slate-400">{tr('KĄT PRZEGUBU / KRAWĘŻNIK', 'ARTICULATION / CURB')}</div>
          <div
            className={`text-sm font-bold mt-0.5 ${
              packet.curbImpactActive || packet.antiJackknifeActive ? 'text-rose-400' : 'text-sky-300'
            }`}
          >
            {isArticulated ? `${packet.articulationAngleDeg.toFixed(1)}°` : '12m SOLO'} · {packet.distanceToCurbM.toFixed(2)} m
            {packet.curbImpactActive ? tr(' · KRAWĘŻNIK!', ' · CURB!') : ''}
          </div>
        </div>
        <div className="rounded-lg border border-slate-700 bg-[#0d1526] p-3">
          <div className="text-[10px] uppercase text-slate-400">{tr('NŻ / BUSPAS / KOMFORT', 'ON-DEMAND / BUSPAS / HVAC')}</div>
          <div className={`text-sm font-bold mt-0.5 ${packet.onDemandMustStop ? 'text-rose-400' : 'text-emerald-300'}`}>
            {packet.onDemandMustStop ? 'STOP (NŻ)!' : tr('BRAK ŻĄDANIA', 'NO REQUEST')} · {packet.inBuspas ? 'BUSPAS' : 'PAS OGÓLNY'}
          </div>
          <div className="text-[10px] text-slate-300 mt-0.5">
            {Math.round(packet.cabinTempC ?? 20)}°C · {Math.round(packet.passengerComfortPct ?? 98)}% {packet.absActive ? '· ABS!' : ''}
          </div>
        </div>
      </div>

      {(packet.lineId === 'N37' || packet.academyTrialLabel || packet.occStatusSummary) && (
        <div
          data-testid="companion-bus-krok9-strip"
          className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 font-mono-tabular text-xs"
        >
          {packet.lineId === 'N37' && (
            <div className="rounded-lg border border-amber-400/60 bg-indigo-950/55 px-3 py-2 flex items-center justify-between">
              <span className="font-bold text-amber-200">
                {tr('ZLOT DW. CENTRALNY', 'DW. CENTRALNY ZLOT')} ({packet.nightGatheringTargetClock ?? '00:15'})
              </span>
              <span className="font-black text-amber-300">
                {typeof packet.nightGatheringCountdownSec === 'number'
                  ? `${Math.max(0, Math.ceil(packet.nightGatheringCountdownSec))}s`
                  : packet.nightGatheringPhase ?? 'N37'}
              </span>
            </div>
          )}
          {packet.academyTrialLabel && (
            <div className="rounded-lg border border-sky-500/50 bg-sky-950/35 px-3 py-2 flex items-center justify-between">
              <span className="font-bold text-sky-200 truncate">
                {tr('AKADEMIA MZA:', 'MZA ACADEMY:')} {packet.academyTrialLabel}
              </span>
              {typeof packet.academyScorePct === 'number' && (
                <span className="font-extrabold text-amber-300 ml-2">{Math.round(packet.academyScorePct)}%</span>
              )}
            </div>
          )}
          {packet.occStatusSummary && (
            <div className="rounded-lg border border-emerald-500/45 bg-emerald-950/30 px-3 py-2 text-emerald-200 font-bold">
              {packet.occStatusSummary}
            </div>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        <div className="lg:col-span-8 rounded-xl border border-slate-700 bg-[#0b111e] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[#f5c71a]">
              {tr(packet.lineNamePl, packet.lineNameEn)} · {packet.vehicleLabel} ({packet.fleetNumber})
            </h2>
            <span className="font-mono-tabular text-xs text-slate-300">
              {tr('Następny przystanek:', 'Next stop:')} {tr(packet.nextStopNamePl, packet.nextStopNameEn)} ({Math.round(packet.distanceToNextStopM)} m)
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 font-mono-tabular text-xs">
            {packet.stops.map((st, idx) => (
              <div key={st.id} className="rounded-lg border border-slate-800 bg-slate-900/90 p-2.5">
                <div className="text-[10px] text-sky-400">
                  #{idx + 1} · {st.distanceM} m {st.isOnDemand ? '[NŻ]' : ''}
                </div>
                <div className="font-bold text-slate-100 mt-0.5">{tr(st.namePl, st.nameEn)}</div>
              </div>
            ))}
          </div>
        </div>
        <div className="lg:col-span-4 flex justify-center">
          <OsmCabinGpsWidget
            corridorId={
              packet.lineId === 'N37'
                ? 'line_n37'
                : packet.lineId === '179'
                  ? 'line_179'
                  : 'line_175'
            }
            sM={Math.max(70, 1250 - packet.distanceToNextStopM)}
            headingYawRad={0}
            nextStopName={tr(packet.nextStopNamePl, packet.nextStopNameEn)}
            distanceToNextStopM={packet.distanceToNextStopM}
            lineCode={packet.lineId}
          />
        </div>
      </div>
    </section>
  );
}
