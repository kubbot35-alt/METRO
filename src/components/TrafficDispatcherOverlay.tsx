import type {
  DispatcherTimeScale,
  DispatcherTrackDirection,
} from '../domain/trafficDispatcherTypes';
import type { ISimulationSnapshot } from '../domain/types';
import { useI18n } from '../i18n/LanguageContext';
import { DispatcherTrackSchematic } from './hud/DispatcherTrackSchematic';

interface ITrafficDispatcherOverlayProps {
  readonly snapshot: ISimulationSnapshot;
  readonly onDispatchTrain: (direction: DispatcherTrackDirection) => void;
  readonly onToggleSignal: (signalId: number) => void;
  readonly onToggleTrainHold: (trainId: string) => void;
  readonly onResolveIncident: () => void;
  readonly onSetTimeScale: (scale: DispatcherTimeScale) => void;
  readonly onFinishShift: () => void;
  readonly onReturnToTitle: () => void;
}

function formatTimer(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export function TrafficDispatcherOverlay({
  snapshot,
  onDispatchTrain,
  onToggleSignal,
  onToggleTrainHold,
  onResolveIncident,
  onSetTimeScale,
  onFinishShift,
  onReturnToTitle,
}: ITrafficDispatcherOverlayProps) {
  const { tr } = useI18n();
  const disp = snapshot.trafficDispatcher;
  const totalLenM = snapshot.stations[snapshot.stations.length - 1]?.distanceM ?? 5000;
  const firstStation = snapshot.stations[0]?.name ?? 'Stacja początkowa';
  const lastStation = snapshot.stations[snapshot.stations.length - 1]?.name ?? 'Stacja końcowa';

  return (
    <div
      data-testid="traffic-dispatcher-console"
      className="fixed inset-0 z-30 bg-[#05080f]/95 text-slate-100 flex flex-col justify-between p-3 sm:p-5 overflow-y-auto pointer-events-auto"
    >
      <div>
        <div className="rounded-lg border border-slate-700/90 bg-[#0b101b] p-3.5 mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-mono-tabular uppercase tracking-[0.2em] text-amber-400">
              {tr('Centralna Dyspozytornia Ruchu · Nastawnia SBL', 'Central Traffic Control · Block Signaling Console')}
            </p>
            <h1 className="font-display text-lg sm:text-xl font-bold text-slate-50">
              {tr(`Dyspozytor Ruchu — ${snapshot.line.name}`, `Traffic Dispatcher — ${snapshot.line.name}`)}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3 font-mono-tabular">
            <div className="px-3 py-1.5 rounded border border-emerald-500/50 bg-[#091915]">
              <span className="text-[10px] text-emerald-300 block uppercase">{tr('Płynność Ruchu', 'Traffic Flow')}</span>
              <span data-testid="dispatcher-flow-pct" className="text-lg font-bold text-emerald-200">{disp.flowPercent}%</span>
            </div>
            <div className="px-3 py-1.5 rounded border border-cyan-500/50 bg-[#091620]">
              <span className="text-[10px] text-cyan-300 block uppercase">{tr('Przewiezieni Pasażerowie', 'Passengers Carried')}</span>
              <span data-testid="dispatcher-passengers" className="text-lg font-bold text-cyan-200">{disp.passengersCarried}</span>
            </div>
            <div className="px-3 py-1.5 rounded border border-amber-500/50 bg-[#1c1509]">
              <span className="text-[10px] text-amber-300 block uppercase">{tr('Czas Zmiany (5 min)', 'Shift Timer (5 min)')}</span>
              <span data-testid="dispatcher-remaining-time" className="text-lg font-bold text-amber-200">{formatTimer(disp.remainingShiftSec)}</span>
            </div>
            <div className="flex items-center gap-1">
              {([1, 3, 10] as const).map((sc) => (
                <button
                  key={sc}
                  type="button"
                  data-testid={`dispatcher-speed-${sc}`}
                  onClick={() => onSetTimeScale(sc)}
                  className={`px-2.5 py-1.5 rounded text-xs font-bold cursor-pointer ${
                    disp.timeScale === sc ? 'bg-amber-500 text-slate-950' : 'border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  {sc}x
                </button>
              ))}
            </div>
            <button
              type="button"
              data-testid="dispatcher-finish-btn"
              onClick={onFinishShift}
              className="px-3.5 py-2 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs cursor-pointer"
            >
              {tr('Zakończ zmianę (Raport)', 'End Shift (Report)')}
            </button>
            <button
              type="button"
              data-testid="dispatcher-exit-btn"
              onClick={onReturnToTitle}
              className="px-3 py-2 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs text-slate-300 cursor-pointer"
            >
              {tr('Menu', 'Menu')}
            </button>
          </div>
        </div>

        {disp.activeIncident && (
          <div
            data-testid="dispatcher-incident-banner"
            className="mb-3 rounded-lg border-2 border-rose-500 bg-rose-950/90 p-3 flex flex-wrap items-center justify-between gap-2"
          >
            <div>
              <p className="text-xs font-mono-tabular font-bold text-rose-200">{tr(disp.activeIncident.titlePl, disp.activeIncident.titleEn)}</p>
              <p className="text-xs text-rose-100">{disp.activeIncident.stationName} ({disp.activeIncident.stationCode})</p>
            </div>
            <button
              type="button"
              data-testid="dispatcher-resolve-incident-btn"
              onClick={onResolveIncident}
              className="px-3.5 py-1.5 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 font-mono-tabular font-bold text-xs cursor-pointer"
            >
              {tr(disp.activeIncident.actionLabelPl, disp.activeIncident.actionLabelEn)}
            </button>
          </div>
        )}

        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#090e17] p-2.5">
          <button
            type="button"
            data-testid="dispatcher-spawn-forward"
            disabled={disp.forwardDispatchCooldownSec > 0}
            onClick={() => onDispatchTrain('forward')}
            className="px-3.5 py-2 rounded bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white font-display font-bold text-xs cursor-pointer"
          >
            {tr(`+ Wypuść skład Tor 1 ▶ (${firstStation})`, `+ Dispatch Train Track 1 ▶ (${firstStation})`)}
          </button>
          <span className="text-xs font-mono-tabular text-slate-300">
            {tr('Regularność taktu (2–3 min):', 'Headway regularity (2–3 min):')} {disp.headwayRegularityPercent}% · {tr('Wypuszczone składy:', 'Dispatched trains:')} {disp.trainsDispatchedCount}
          </span>
          <button
            type="button"
            data-testid="dispatcher-spawn-reverse"
            disabled={disp.reverseDispatchCooldownSec > 0}
            onClick={() => onDispatchTrain('reverse')}
            className="px-3.5 py-2 rounded bg-sky-600 hover:bg-sky-500 disabled:opacity-45 text-white font-display font-bold text-xs cursor-pointer"
          >
            {tr(`+ Wypuść skład Tor 2 ◀ (${lastStation})`, `+ Dispatch Train Track 2 ◀ (${lastStation})`)}
          </button>
        </div>

        <DispatcherTrackSchematic
          stations={snapshot.stations}
          totalLengthM={totalLenM}
          signals={disp.signals}
          trains={disp.trains}
          onToggleSignal={onToggleSignal}
          onToggleTrainHold={onToggleTrainHold}
        />

        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {disp.trains.map((t) => {
            const st = snapshot.stations.find((s) => s.code === t.dwellingAtStationCode);
            return (
              <div key={t.id} className="rounded border border-slate-800 bg-[#0b101b] p-2.5 flex items-center justify-between gap-2 font-mono-tabular text-xs">
                <div>
                  <span className="font-bold text-slate-100">{t.code}</span>{' '}
                  <span className="text-slate-400">({t.direction === 'forward' ? 'Tor 1 ▶' : 'Tor 2 ◀'})</span>
                  <p className="text-[11px] text-slate-300">
                    {st?.name ?? tr('Szlak', 'In transit')} · {Math.round(t.speedKmh)} km/h · {t.passengersOnBoard} pax
                  </p>
                </div>
                <button
                  type="button"
                  data-testid={`dispatcher-hold-${t.id}`}
                  onClick={() => onToggleTrainHold(t.id)}
                  className={`px-2.5 py-1 rounded text-[11px] font-bold cursor-pointer ${
                    t.heldByDispatcher ? 'bg-amber-500 text-slate-950' : 'border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  {t.heldByDispatcher ? tr('ZWOLNIJ', 'RELEASE') : tr('WSTRZYMAJ', 'HOLD')}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
