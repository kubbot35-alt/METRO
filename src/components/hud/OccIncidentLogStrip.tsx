import { useEffect, useState } from 'react';
import { useI18n } from '../../i18n/LanguageContext';
import {
  sharedIncidentManager,
  type IIncidentManagerSnapshot,
} from '../../systems/IncidentManager';

export interface IOccIncidentLogStripProps {
  /** Optional custom manager instance (defaults to {@link sharedIncidentManager}). */
  readonly manager?: typeof sharedIncidentManager;
  /** Maximum log lines rendered in the panel. */
  readonly maxEntries?: number;
}

/**
 * Live OCC 2.0 dispatch log strip displaying triggered and resolved duty incidents from {@link IncidentManager}.
 */
export function OccIncidentLogStrip({
  manager = sharedIncidentManager,
  maxEntries = 5,
}: IOccIncidentLogStripProps) {
  const { tr } = useI18n();
  const [snap, setSnap] = useState<IIncidentManagerSnapshot>(() => manager.getSnapshot());

  useEffect(() => {
    setSnap(manager.getSnapshot());
    return manager.subscribe(setSnap);
  }, [manager]);

  const entries = snap.occLogs.slice(0, maxEntries);

  return (
    <div
      data-testid="occ-incident-log-strip"
      className="rounded-xl border border-slate-800 bg-slate-900/75 p-2.5 space-y-1.5"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-mono-tabular font-bold uppercase tracking-wider text-amber-300">
          {tr('Dziennik Zdarzeń Służbowych OCC 2.0', 'OCC 2.0 Duty Incident Log')}
        </span>
        <span className="text-[10px] font-mono-tabular text-slate-400">
          {entries.length > 0 ? `${entries.length}` : tr('Brak wpisów', 'Empty')}
        </span>
      </div>
      {entries.length === 0 ? (
        <p className="text-[11px] font-mono-tabular text-slate-400">
          {tr(
            'Brak nowych zdarzeń służbowych w bieżącej sesji.',
            'No duty incidents logged in this session yet.',
          )}
        </p>
      ) : (
        <ul className="space-y-1 max-h-28 overflow-y-auto pr-1">
          {entries.map((entry) => {
            const toneClass =
              entry.eventType === 'resolved'
                ? 'border-emerald-700/60 bg-emerald-950/35 text-emerald-200'
                : entry.eventType === 'violated'
                  ? 'border-rose-700/70 bg-rose-950/40 text-rose-200'
                  : 'border-amber-700/60 bg-amber-950/30 text-amber-100';
            return (
              <li
                key={entry.id}
                data-testid="occ-incident-log-entry"
                className={`rounded-md border px-2 py-1 text-[11px] font-mono-tabular ${toneClass}`}
              >
                <span className="text-slate-400 mr-1.5">[{entry.timestampLabel}]</span>
                <span>{tr(entry.messagePl, entry.messageEn)}</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
