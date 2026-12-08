import type { ICrewHandoverSnapshot } from '../../domain/crewHandoverSystem';
import { useI18n } from '../../i18n/LanguageContext';

interface ICrewHandoverAndLogbookOverlayProps {
  readonly handover: ICrewHandoverSnapshot | undefined;
  readonly trainModelName: string;
  readonly onBoardCab: () => void;
  readonly onSignLogbook: () => void;
}

export function CrewHandoverAndLogbookOverlay({
  handover,
  trainModelName,
  onBoardCab,
  onSignLogbook,
}: ICrewHandoverAndLogbookOverlayProps) {
  const { tr } = useI18n();
  if (!handover || !handover.active || handover.phase === 'inactive' || handover.phase === 'completed') {
    return null;
  }

  if (handover.phase === 'logbook_open') {
    const { logbook } = handover;
    return (
      <div
        data-testid="handover-logbook-modal"
        className="fixed inset-0 z-40 flex items-center justify-center bg-[#04070d]/82 p-3 sm:p-5 pointer-events-auto"
      >
        <div className="w-full max-w-2xl rounded-xl border-2 border-cyan-400/80 bg-[#0a101b] text-slate-100 shadow-2xl overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#0f1a2d] border-b border-cyan-500/40 px-4 py-3">
            <div>
              <p className="text-[10px] font-mono-tabular uppercase tracking-[0.2em] text-cyan-300 font-bold">
                {tr('METRO WARSZAWSKIE · SYSTEM EKSPLOATACJI', 'WARSAW METRO · FLEET OPERATIONS')}
              </p>
              <h2 className="font-display text-base sm:text-lg font-bold text-white">
                {tr('Elektroniczna Książka Pojazdu (EKP)', 'Electronic Train Logbook (ETB)')}
              </h2>
            </div>
            <div className="text-right font-mono-tabular">
              <div className="px-2.5 py-0.5 rounded bg-[#f5c71a] text-slate-950 font-bold text-xs">
                {tr(`SKŁAD #${logbook.fleetNumber}`, `CONSIST #${logbook.fleetNumber}`)}
              </div>
              <div className="text-[10px] text-slate-300 mt-0.5">{trainModelName}</div>
            </div>
          </div>

          <div className="p-4 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono-tabular text-xs">
              <div className="rounded-lg border border-slate-700/80 bg-slate-900/90 p-2.5">
                <span className="text-[10px] uppercase text-slate-400 block">
                  {tr('Przebieg całkowity', 'Total Odometer')}
                </span>
                <span className="text-sm font-bold text-cyan-200">
                  {logbook.odometerKm.toLocaleString('pl-PL')} km
                </span>
              </div>
              <div className="rounded-lg border border-slate-700/80 bg-slate-900/90 p-2.5">
                <span className="text-[10px] uppercase text-slate-400 block">
                  {tr('Ostatni przegląd', 'Last Inspection')}
                </span>
                <span className="text-sm font-bold text-emerald-300">{logbook.lastInspectionLabel}</span>
              </div>
              <div className="rounded-lg border border-slate-700/80 bg-slate-900/90 p-2.5">
                <span className="text-[10px] uppercase text-slate-400 block">
                  {tr('Stacja przejęcia', 'Handover Station')}
                </span>
                <span className="text-sm font-bold text-amber-200">{handover.stationName}</span>
              </div>
            </div>

            <div className="rounded-lg border border-amber-400/50 bg-amber-950/35 px-3 py-2.5">
              <div className="text-[10px] font-mono-tabular uppercase tracking-wider text-amber-300 font-bold">
                {tr(
                  `Raport ustny maszynisty zdającego (${logbook.outgoingDriverName}):`,
                  `Outgoing driver briefing (${logbook.outgoingDriverName}):`,
                )}
              </div>
              <p className="text-xs sm:text-sm text-amber-50 italic mt-1 leading-snug">
                „{tr(logbook.handoverReportPl, logbook.handoverReportEn)}”
              </p>
            </div>

            <div className="space-y-1.5">
              <div className="text-[10px] font-mono-tabular uppercase tracking-wider text-slate-400 font-bold">
                {tr('Historia wpisów i usterek taborowych', 'Rolling Stock Defect & Maintenance History')}
              </div>
              <div className="divide-y divide-slate-800 rounded-lg border border-slate-700/80 bg-[#0d1422] overflow-hidden">
                {logbook.entries.map((entry) => (
                  <div key={entry.id} className="px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="min-w-0 flex-1">
                      <span className="font-mono-tabular text-[10px] text-slate-400 mr-2">{entry.dateLabel}</span>
                      <span className="font-mono-tabular text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-800 text-cyan-300 mr-2">
                        W{entry.carNumber}
                      </span>
                      <span className="text-slate-100">{tr(entry.notePl, entry.noteEn)}</span>
                    </div>
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-mono-tabular font-bold uppercase shrink-0 ${
                        entry.status === 'monitored'
                          ? 'bg-amber-500/20 text-amber-200 border border-amber-400/50'
                          : 'bg-emerald-500/20 text-emerald-200 border border-emerald-500/50'
                      }`}
                    >
                      {entry.status === 'monitored' ? tr('DO OBSERWACJI', 'MONITORED') : tr('USUNIĘTO', 'RESOLVED')}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-1 flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-slate-800">
              <div className="text-[11px] font-mono-tabular text-slate-400">
                {tr(
                  'Skład rozgrzany (750V OK · SOP-2 aktywny). Podpis odblokuje jazdę i rozkład.',
                  'Train warm & live (750V OK · SOP-2 active). Signature unlocks traction & timetable.',
                )}
              </div>
              <button
                type="button"
                data-testid="handover-sign-logbook-btn"
                onClick={onSignLogbook}
                className="w-full sm:w-auto px-5 py-2.5 rounded-lg bg-[#f5c71a] hover:bg-amber-300 active:bg-amber-500 text-slate-950 font-display font-bold text-sm tracking-wide shadow-xl cursor-pointer transition-colors shrink-0"
              >
                {tr('Podpisz odbiór i przejmij służbę ✓', 'Sign Handover & Take Shift ✓')}
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const distM = Math.max(0, Math.round(Math.abs(handover.incomingTrainOffsetM)));
  const sipLabel = tr(handover.sipCountdownLabelPl, handover.sipCountdownLabelEn);
  const showQuote = handover.phase === 'driver_exiting' && handover.npcExitProgress01 >= 0.35;

  return (
    <div
      data-testid="crew-handover-platform-banner"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 pointer-events-auto w-[min(94vw,640px)] rounded-xl border-2 border-[#f5c71a]/85 bg-[#0a101b]/95 px-4 py-3 shadow-2xl text-slate-100 space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="px-2 py-0.5 rounded bg-[#f5c71a] text-slate-950 font-mono-tabular font-bold text-[10px] uppercase tracking-wider">
            {tr('ZMIANA NA PERONIE · W4', 'PLATFORM HANDOVER · W4')}
          </span>
          <span className="font-display font-bold text-sm text-white">
            {handover.stationName} · {tr(`Skład #${handover.logbook.fleetNumber}`, `Consist #${handover.logbook.fleetNumber}`)}
          </span>
        </div>
        <div className="flex items-center gap-2 font-mono-tabular text-xs">
          <span className="px-2 py-0.5 rounded border border-amber-400/60 bg-amber-950/75 text-amber-200 font-bold">
            SIP: {sipLabel}
          </span>
          {handover.phase === 'train_arriving' && (
            <span className="text-cyan-300 font-bold">{distM} m</span>
          )}
        </div>
      </div>

      {showQuote ? (
        <div className="rounded-lg border border-cyan-400/50 bg-cyan-950/40 px-3 py-2 text-xs text-cyan-50">
          <span className="font-mono-tabular font-bold text-cyan-300 mr-1.5">
            {handover.logbook.outgoingDriverName}:
          </span>
          <span className="italic">„{tr(handover.logbook.handoverReportPl, handover.logbook.handoverReportEn)}”</span>
        </div>
      ) : (
        <p className="text-xs text-slate-300 leading-snug">
          {handover.phase === 'waiting_platform'
            ? tr(
                'Oczekujesz przy wskaźniku W4 na wjazd składu z poprzedniej zmiany...',
                'Waiting at the W4 stop board for the incoming relief train...',
              )
            : handover.phase === 'train_arriving'
              ? tr(
                  'Skład hamuje do czoła peronu (AI). Przygotuj się do przejęcia kabiny.',
                  'Incoming AI consist braking smoothly to W4. Prepare to board the active cab.',
                )
              : tr(
                  'Maszynista zdający opuszcza kabinę z Elektroniczną Książką Pojazdu...',
                  'Outgoing driver is stepping out of the cab with the Electronic Train Logbook...',
                )}
        </p>
      )}

      <div className="flex items-center justify-between gap-2 pt-0.5">
        <span className="text-[10.5px] font-mono-tabular text-slate-400">
          {tr('Pociąg pod napięciem 750V · Rozgrzana kabina', 'Live 750V consist · Warm active cab')}
        </span>
        <button
          type="button"
          data-testid="handover-board-cab-btn"
          disabled={!handover.canBoardCab}
          onClick={onBoardCab}
          className={`px-4 py-1.5 rounded-lg font-display font-bold text-xs tracking-wide transition-colors ${
            handover.canBoardCab
              ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-lg cursor-pointer'
              : 'bg-slate-800 border border-slate-700 text-slate-500 cursor-not-allowed'
          }`}
        >
          {handover.canBoardCab
            ? tr('Wejdź do kabiny i otwórz EKP →', 'Board Cab & Open Logbook →')
            : tr('Oczekiwanie na zatrzymanie...', 'Waiting for stop...')}
        </button>
      </div>
    </div>
  );
}
