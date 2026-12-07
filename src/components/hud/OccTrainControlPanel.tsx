import type { IDispatcherSignal, IDispatcherSwitch, IDispatcherTrain } from '../../domain/trafficDispatcherTypes';
import type { IStationSpec, TrainModelId } from '../../domain/types';
import { useI18n } from '../../i18n/LanguageContext';

const MODEL_SHORT_LABELS: Readonly<Record<TrainModelId, string>> = {
  seria81: 'Seria 81',
  alstom: 'Alstom 98B',
  inspiro: 'Inspiro',
  varsovia: 'Varsovia',
};

function formatDelayLabel(delaySec: number): string {
  const rounded = Math.round(delaySec);
  if (Math.abs(rounded) <= 4) return '0s';
  return rounded > 0 ? `+${rounded}s` : `${rounded}s`;
}

export function OccSwitchesAndSzStrip({
  switches,
  signals,
  onToggleSwitch,
  onAuthorizeSignalSz,
}: {
  readonly switches: readonly IDispatcherSwitch[];
  readonly signals: readonly IDispatcherSignal[];
  readonly onToggleSwitch: (switchId: string) => void;
  readonly onAuthorizeSignalSz: (signalId: number) => void;
}) {
  const { tr } = useI18n();
  const redSignals = signals.filter((s) => s.aspect === 'red');
  return (
    <div className="mb-3 grid grid-cols-1 lg:grid-cols-2 gap-2">
      <div className="rounded-lg border border-slate-800 bg-[#090e17] p-2.5 flex flex-wrap items-center gap-2">
        <span className="text-[10px] font-mono-tabular uppercase tracking-wider text-amber-300 font-bold">
          {tr('Zwrotnice i rozjazdy OCC:', 'OCC Turnouts & Switches:')}
        </span>
        {switches.map((sw) => (
          <button
            key={sw.id}
            type="button"
            data-testid={`occ-switch-${sw.id}`}
            onClick={() => onToggleSwitch(sw.id)}
            className={`px-2.5 py-1 rounded border text-[11px] font-mono-tabular font-bold cursor-pointer ${
              sw.diverted
                ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                : 'border-slate-700 bg-slate-900 text-slate-200 hover:border-slate-500'
            }`}
          >
            {sw.code}: {sw.diverted ? tr('ZWROT', 'DIVERT') : tr('PROSTO', 'STRAIGHT')}
          </button>
        ))}
      </div>
      <div className="rounded-lg border border-slate-800 bg-[#090e17] p-2.5 flex flex-wrap items-center gap-2">
        <span className="text-[10px] font-mono-tabular uppercase tracking-wider text-rose-300 font-bold">
          {tr('Zdalny sygnał zastępczy Sz:', 'Remote Substitute Signal Sz:')}
        </span>
        {redSignals.length === 0 ? (
          <span className="text-[11px] font-mono-tabular text-emerald-300">
            {tr('Wszystkie semafory wolne (S2)', 'All block signals clear (S2)')}
          </span>
        ) : (
          redSignals.slice(0, 4).map((sig) => (
            <button
              key={sig.id}
              type="button"
              data-testid={`occ-sz-signal-${sig.id}`}
              onClick={() => onAuthorizeSignalSz(sig.id)}
              className={`px-2 py-1 rounded border text-[11px] font-mono-tabular font-bold cursor-pointer ${
                sig.szAuthorized
                  ? 'border-cyan-400 bg-cyan-500/25 text-cyan-100'
                  : 'border-rose-500/70 bg-rose-950/80 hover:bg-rose-900 text-rose-100'
              }`}
            >
              {sig.code} {sig.szAuthorized ? '✓ Sz' : '→ Sz'}
            </button>
          ))
        )}
      </div>
    </div>
  );
}

export function OccTrainFleetGrid({
  trains,
  selectedTrainId,
  stations,
  onSelectTrain,
  onToggleTrainHold,
  onDivertToSiding,
  onRouteViaConnector,
  onJumpInTrain,
}: {
  readonly trains: readonly IDispatcherTrain[];
  readonly selectedTrainId: string | null;
  readonly stations: readonly IStationSpec[];
  readonly onSelectTrain: (trainId: string) => void;
  readonly onToggleTrainHold: (trainId: string) => void;
  readonly onDivertToSiding: (trainId: string) => void;
  readonly onRouteViaConnector: (trainId: string) => void;
  readonly onJumpInTrain: (trainId: string) => void;
}) {
  const { tr } = useI18n();
  return (
    <div className="mt-3 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
      {trains.map((t) => {
        const st = stations.find((s) => s.code === t.dwellingAtStationCode);
        const selected = t.id === selectedTrainId;
        const delayTxt = formatDelayLabel(t.delaySec);
        return (
          <div
            key={t.id}
            data-testid={`occ-train-card-${t.id}`}
            onClick={() => onSelectTrain(t.id)}
            className={`rounded-lg border p-2.5 flex flex-col gap-2 font-mono-tabular text-xs cursor-pointer transition-colors ${
              selected ? 'border-cyan-400 bg-[#0d1826]' : 'border-slate-800 bg-[#0b101b] hover:border-slate-600'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="min-w-0">
                <span className="font-bold text-slate-50">{t.code}</span>{' '}
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-cyan-200">{MODEL_SHORT_LABELS[t.modelId]}</span>{' '}
                <span className="text-[10px] text-amber-300">{t.branch.toUpperCase()}</span>
              </div>
              <span className={`text-[11px] font-bold ${t.delaySec > 20 ? 'text-rose-300' : 'text-emerald-300'}`}>
                {delayTxt}
              </span>
            </div>
            <p className="text-[11px] text-slate-300">
              {st?.name ?? tr('Szlak', 'In transit')} · {Math.round(t.speedKmh)} km/h · {tr('Zapeł.', 'Load')} {t.loadPercent}% ({t.passengersOnBoard} pax)
            </p>
            <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-800/80">
              <button
                type="button"
                data-testid={`occ-jump-in-${t.id}`}
                onClick={(e) => { e.stopPropagation(); onJumpInTrain(t.id); }}
                className="flex-1 px-2.5 py-1.5 rounded bg-[#f5c71a] hover:bg-amber-300 text-slate-950 font-display font-bold text-[11px] cursor-pointer"
              >
                {tr('Przejmij stery 3D', 'Jump-In 3D Cab')}
              </button>
              <button
                type="button"
                data-testid={`dispatcher-hold-${t.id}`}
                onClick={(e) => { e.stopPropagation(); onToggleTrainHold(t.id); }}
                className={`px-2 py-1.5 rounded text-[10.5px] font-bold cursor-pointer ${
                  t.heldByDispatcher ? 'bg-amber-500 text-slate-950' : 'border border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                }`}
              >
                {t.heldByDispatcher ? tr('ZWOLNIJ', 'RELEASE') : tr('WSTRZYMAJ', 'HOLD')}
              </button>
              <button
                type="button"
                data-testid={`occ-siding-${t.id}`}
                onClick={(e) => { e.stopPropagation(); onDivertToSiding(t.id); }}
                className="px-2 py-1.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-[10.5px] text-slate-200 cursor-pointer"
              >
                {tr('Tor odst.', 'Siding')}
              </button>
              <button
                type="button"
                data-testid={`occ-connector-${t.id}`}
                onClick={(e) => { e.stopPropagation(); onRouteViaConnector(t.id); }}
                className="px-2 py-1.5 rounded border border-sky-500/50 bg-sky-950/60 hover:bg-sky-900/70 text-[10.5px] text-sky-200 cursor-pointer"
              >
                {tr('Łącznica', 'Connector')}
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
