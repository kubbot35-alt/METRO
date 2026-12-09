import React from 'react';
import type { LanguageId } from '../../domain/types';
import type { IDynamicCityEventState, IEndlessShiftState } from '../livewarsaw/livingWarsawTypes';

export interface ISurfaceZtmRadioModalProps {
  readonly locale: LanguageId;
  readonly mode: 'trams' | 'buses';
  readonly lineId: string;
  readonly fleetNumber: string;
  readonly eventState: IDynamicCityEventState;
  readonly endlessState: IEndlessShiftState;
  readonly onCallNrPatrol: () => void;
  readonly onRequestShiftFinish: () => void;
  readonly onClose: () => void;
}

/**
 * Shared interactive ZTM Central Traffic Control Radio (`R`) dialog for Tram & Bus modules.
 */
export const SurfaceZtmRadioModal: React.FC<ISurfaceZtmRadioModalProps> = ({
  locale,
  mode,
  lineId,
  fleetNumber,
  eventState,
  endlessState,
  onCallNrPatrol,
  onRequestShiftFinish,
  onClose,
}) => {
  const isEn = locale === 'en';
  const canCallNr =
    eventState.activeKind === 'blocked_track_nr' && eventState.nrStage === 'idle_needed';

  return (
    <div
      data-testid="surface-ztm-radio-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/75 p-4 select-none pointer-events-auto"
    >
      <div className="w-full max-w-lg rounded-2xl border border-amber-400/60 bg-[#080c15] p-5 text-slate-100 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <div className="text-[10px] font-mono-tabular font-bold uppercase tracking-widest text-[#f5c71a]">
              {isEn
                ? `ZTM RADIO DISPATCH · CH 457.925 MHz · LINE ${lineId} (${fleetNumber})`
                : `RADIOTELEFON CENTRALI RUCHU ZTM · 457.925 MHz · LINIA ${lineId} (${fleetNumber})`}
            </div>
            <h2 className="font-display text-lg font-extrabold text-white mt-0.5">
              {isEn ? 'Warsaw Traffic Supervision (NR) Console' : 'Centrala Ruchu ZTM & Nadzór Ruchu (NR)'}
            </h2>
          </div>
          <button
            type="button"
            data-testid="ztm-radio-close-btn"
            onClick={onClose}
            className="cursor-pointer rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 font-mono-tabular text-xs font-bold text-slate-200 hover:border-[#f5c71a]"
          >
            {isEn ? 'Close [R]' : 'Zamknij [R]'}
          </button>
        </div>

        {/* Active Incident Status Strip */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-3 font-mono-tabular text-xs space-y-1">
          <div className="flex items-center justify-between">
            <span className="text-slate-400">
              {isEn ? 'ROUTE / INCIDENT STATUS:' : 'STATUS ZDARZEŃ NA TRASIE:'}
            </span>
            <span
              className={`font-bold ${
                eventState.activeKind ? 'text-amber-300' : 'text-emerald-400'
              }`}
            >
              {eventState.activeKind === 'emergency_vehicle'
                ? isEn
                  ? 'EMERGENCY SIREN IN CORRIDOR'
                  : 'POJAZD UPRZYWILEJOWANY NA SYGNALE'
                : eventState.activeKind === 'blocked_track_nr'
                  ? isEn
                    ? `OBSTRUCTION · NR: ${eventState.nrStage.toUpperCase()}`
                    : `ZATOR · NR: ${eventState.nrStage.toUpperCase()}`
                  : eventState.activeKind === 'jammed_turnout'
                    ? isEn
                      ? 'JAMMED TURNOUT (WALK [C] + [E])'
                      : 'ZABLOKOWANA ZWROTNICA (OBCHÓD [C] + [E])'
                    : isEn
                      ? 'CORRIDOR CLEAR'
                      : 'TRASA PRZEJEZDNA'}
            </span>
          </div>
          {endlessState.enabled && (
            <div className="flex items-center justify-between text-[11px] text-sky-300">
              <span>
                {isEn
                  ? `24H ENDLESS SHIFT · HALF-TRIPS: ${endlessState.completedHalfTrips}`
                  : `CIĄGŁA SŁUŻBA 24H · PÓŁKURSY: ${endlessState.completedHalfTrips}`}
              </span>
              <span className="font-bold text-[#f5c71a]">
                {isEn
                  ? `XP MULTIPLIER: ${endlessState.shiftMultiplier.toFixed(2)}x`
                  : `MNOŻNIK PD: ${endlessState.shiftMultiplier.toFixed(2)}x`}
              </span>
            </div>
          )}
        </div>

        {/* Radio Transmission Log */}
        <div className="max-h-48 overflow-y-auto space-y-2 rounded-xl border border-slate-800 bg-[#05080f] p-3 font-mono-tabular text-xs">
          {eventState.radioLogs.map((entry) => (
            <div
              key={entry.id}
              className={`rounded-lg px-2.5 py-2 border ${
                entry.sender === 'NR'
                  ? 'border-amber-500/40 bg-amber-950/25 text-amber-200'
                  : entry.sender === 'DRIVER'
                    ? 'border-sky-500/40 bg-sky-950/25 text-sky-200'
                    : 'border-slate-800 bg-slate-900/70 text-slate-200'
              }`}
            >
              <div className="text-[10px] text-slate-400 mb-0.5">
                [{entry.clockLabel}] · {entry.sender}
              </div>
              <div>{isEn ? entry.messageEn : entry.messagePl}</div>
            </div>
          ))}
        </div>

        {/* Action Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <button
            type="button"
            data-testid="ztm-call-nr-btn"
            onClick={onCallNrPatrol}
            className={`cursor-pointer rounded-xl px-4 py-2.5 font-mono-tabular text-xs font-extrabold uppercase transition ${
              canCallNr
                ? 'bg-[#f5c71a] text-slate-950 hover:bg-amber-300'
                : 'border border-slate-700 bg-slate-900 text-slate-200 hover:border-amber-400'
            }`}
          >
            {canCallNr
              ? isEn
                ? '🚓 Summon Nadzór Ruchu (NR)'
                : '🚓 Wezwij Nadzór Ruchu / Zgłoś zatrzymanie'
              : mode === 'trams'
                ? isEn
                  ? '📻 Radio Check-In / Report Issue'
                  : '📻 Meldunek do Centrali TW'
                : isEn
                  ? '📻 Radio Check-In / Report Issue'
                  : '📻 Meldunek do Centrali MZA'}
          </button>

          <button
            type="button"
            data-testid="ztm-finish-shift-btn"
            onClick={onRequestShiftFinish}
            className="cursor-pointer rounded-xl border border-rose-500/50 bg-rose-950/60 hover:bg-rose-900/70 px-4 py-2.5 font-mono-tabular text-xs font-extrabold uppercase text-rose-200 transition"
          >
            {endlessState.enabled
              ? isEn
                ? `🏁 End 24h Shift (${endlessState.shiftMultiplier.toFixed(2)}x XP)`
                : `🏁 Zjazd do zajezdni / Zakończ zmianę (${endlessState.shiftMultiplier.toFixed(2)}x)`
              : isEn
                ? '🏁 Request Early Depot Return'
                : '🏁 Zjazd awaryjny do zajezdni'}
          </button>
        </div>
      </div>
    </div>
  );
};
