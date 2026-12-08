import { useState } from 'react';
import {
  getScenarioEventMeta,
  SCENARIO_EVENT_CATALOG,
  type IScenarioPinnedEvent,
  type ScenarioEventKind,
  type ScenarioEventLocationType,
} from '../../domain/scenarioStudioTypes';
import type { IStationSpec } from '../../domain/types';
import { useI18n } from '../../i18n/LanguageContext';

interface IScenarioEventPinListProps {
  readonly stations: readonly IStationSpec[];
  readonly pinnedEvents: readonly IScenarioPinnedEvent[];
  readonly onAddEvent: (ev: IScenarioPinnedEvent) => void;
  readonly onRemoveEvent: (id: string) => void;
}

export function ScenarioEventPinList({
  stations,
  pinnedEvents,
  onAddEvent,
  onRemoveEvent,
}: IScenarioEventPinListProps) {
  const { lang, tr } = useI18n();
  const [kind, setKind] = useState<ScenarioEventKind>('emergency_brake_fault');
  const [stationIndex, setStationIndex] = useState<number>(Math.min(1, Math.max(0, stations.length - 1)));
  const [locationType, setLocationType] = useState<ScenarioEventLocationType>('tunnel_after');

  const safeIdx = Math.max(0, Math.min(Math.max(0, stations.length - 1), stationIndex));

  const handlePin = (): void => {
    onAddEvent({
      id: `pin_${Date.now()}_${Math.floor(Math.random() * 999)}`,
      kind,
      stationIndex: safeIdx,
      locationType,
    });
  };

  return (
    <div className="rounded-lg border border-slate-800 bg-[#080d16] p-3 space-y-2.5">
      <div className="flex items-center justify-between">
        <h4 className="text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-[#f5c71a] font-bold">
          {tr('Przypinanie zdarzeń na osi trasy', 'Event Pinning Timeline')}
        </h4>
        <span className="text-[10px] font-mono-tabular text-slate-400">
          {pinnedEvents.length} {tr('zdarzeń', 'events')}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1.15fr)_minmax(0,1fr)_auto] gap-1.5 items-center">
        <select
          aria-label={tr('Typ zdarzenia', 'Event Type')}
          data-testid="scenario-event-kind-select"
          value={kind}
          onChange={(e) => setKind(e.target.value as ScenarioEventKind)}
          className="min-w-0 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-100"
        >
          {SCENARIO_EVENT_CATALOG.map((item) => (
            <option key={item.kind} value={item.kind}>
              {lang === 'en' ? item.labelEn : item.labelPl}
            </option>
          ))}
        </select>

        <select
          aria-label={tr('Stacja docelowa', 'Target Station')}
          data-testid="scenario-event-station-select"
          value={safeIdx}
          onChange={(e) => setStationIndex(Number(e.target.value))}
          className="min-w-0 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-100"
        >
          {stations.map((st, idx) => (
            <option key={`${st.code}-${idx}`} value={idx}>
              {idx + 1}. {st.name}
            </option>
          ))}
        </select>

        <select
          aria-label={tr('Lokalizacja zdarzenia', 'Event Location')}
          value={locationType}
          onChange={(e) => setLocationType(e.target.value as ScenarioEventLocationType)}
          className="min-w-0 w-full rounded border border-slate-700 bg-slate-900 px-2 py-1.5 text-xs text-slate-100"
        >
          <option value="station">{tr('Przed/na stacji', 'At station')}</option>
          <option value="tunnel_after">{tr('Tunel za stacją', 'Tunnel after')}</option>
        </select>

        <button
          type="button"
          data-testid="scenario-pin-event-btn"
          onClick={handlePin}
          className="px-2.5 py-1.5 rounded bg-[#f5c71a] hover:bg-amber-300 text-slate-950 text-xs font-bold cursor-pointer shrink-0 whitespace-nowrap"
        >
          + {tr('Przypnij', 'Pin')}
        </button>
      </div>

      {pinnedEvents.length === 0 ? (
        <p className="text-[11px] text-slate-400 italic">
          {tr('Brak przypiętych zdarzeń — dodaj awarię, TSR 30 km/h lub sygnał Sz powyżej.', 'No pinned events yet — pin a fault, TSR 30 km/h, or Sz signal above.')}
        </p>
      ) : (
        <ul className="space-y-1.5 max-h-36 overflow-y-auto metro-scroll pr-1">
          {pinnedEvents.map((ev) => {
            const meta = getScenarioEventMeta(ev.kind);
            const stName = stations[Math.min(stations.length - 1, ev.stationIndex)]?.name ?? `#${ev.stationIndex + 1}`;
            return (
              <li
                key={ev.id}
                data-testid={`pinned-event-${ev.kind}`}
                className="flex items-center justify-between gap-2 rounded border border-slate-800 bg-slate-900/80 px-2.5 py-1.5 text-xs"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className={`px-1.5 py-0.5 rounded border text-[10px] font-mono-tabular font-bold shrink-0 ${meta.badgeClass}`}>
                    {lang === 'en' ? meta.shortEn : meta.shortPl}
                  </span>
                  <span className="text-slate-200 truncate">
                    {stName} · {ev.locationType === 'tunnel_after' ? tr('tunel za stacją', 'tunnel after') : tr('podejście / stacja', 'approach / station')}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => onRemoveEvent(ev.id)}
                  className="text-slate-400 hover:text-rose-400 text-xs font-bold px-1 cursor-pointer"
                  aria-label={tr('Usuń zdarzenie', 'Remove event')}
                >
                  ✕
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
