import { TUNNEL_INTERVENTION_BONUS_PTS } from '../../domain/tunnelInterventionSystem';
import type { ISimulationSnapshot } from '../../domain/types';
import type { IWalkAroundState, WalkInteractableId } from '../../domain/walkAroundTypes';
import { useI18n } from '../../i18n/LanguageContext';

interface IWalkAroundHudOverlayProps {
  readonly snapshot: ISimulationSnapshot;
  readonly onExitWalkAround: () => void;
  readonly onInteract: (target?: WalkInteractableId) => void;
  readonly onToggleFlashlight: () => void;
  readonly onToggleRadio: () => void;
}

function resolvePromptLabel(
  wa: IWalkAroundState,
  step1Secured: boolean,
  snapshot: ISimulationSnapshot,
  tr: (pl: string, en: string) => string,
): string | null {
  const id = wa.nearbyInteractable;
  if (!id) return null;
  if (id === 'front_cab') return tr('[E] Wsiądź do kabiny czołowej', '[E] Board front cab');
  if (id === 'rear_cab') {
    return step1Secured
      ? tr('[E] Piesza zmiana kabiny (+50 pkt) — wsiądź do tylnej kabiny', '[E] Walk-around cab switch (+50 pts) — board rear cab')
      : tr('Najpierw zabezpiecz kabinę przednią (Krok 1/3 w panelu)', 'Secure active cab first (Step 1/3)');
  }
  if (id === 'service_board') return tr('[E] Tablica Serwisowa STP — Wykonaj Przegląd Techniczny (120 XP)', '[E] STP Service Board — Technical Service (120 XP)');
  if (id === 'ticket_machine') return tr('[E] Otwórz Biletomat WTP / ZTM Warszawa', '[E] Open WTP / ZTM Ticket Machine');
  if (id === 'tunnel_valve' || id === 'tunnel_shoe' || id === 'tunnel_obstacle') {
    const ti = snapshot.tunnelIntervention;
    return ti?.active
      ? tr(`[E] Wykonaj naprawę: ${ti.titlePl}`, `[E] Complete repair: ${ti.titleEn}`)
      : tr('[E] Usuń usterkę w tunelu', '[E] Complete tunnel field repair');
  }
  const cp = wa.checkpoints.find((c) => c.id === id);
  if (!cp) return null;
  return tr(`[E] Kontroluj: ${cp.labelPl}`, `[E] Inspect: ${cp.labelEn}`);
}

export function WalkAroundHudOverlay({
  snapshot,
  onExitWalkAround,
  onInteract,
  onToggleFlashlight,
  onToggleRadio,
}: IWalkAroundHudOverlayProps) {
  const { tr } = useI18n();
  const wa = snapshot.walkAround;
  if (!wa?.active) return null;
  const posM = snapshot.kinematics.positionM;
  const nearestStation = snapshot.stations.reduce(
    (best, st) => (Math.abs(st.distanceM - posM) < Math.abs(best.distanceM - posM) ? st : best),
    snapshot.currentStation.station,
  );
  const locationLabel = wa.inInteriorCorridor
    ? tr('WNĘTRZE 6-WAGONOWEGO SKŁADU', '6-CAR WALK-THROUGH INTERIOR')
    : wa.location === 'tunnel'
      ? tr('KŁADKA EWAKUACYJNA W TUNELU (PRAWA STRONA)', 'TUNNEL EVACUATION WALKWAY (RIGHT WALL)')
      : wa.location === 'depot'
        ? tr('HALA STP KABATY · INSPEKCJA', 'STP KABATY DEPOT · INSPECTION')
        : wa.location === 'siding'
          ? tr('TOR ODSTAWCZY · ZMIANA KABINY', 'TURNAROUND SIDING · CAB WALK')
          : tr(`PERON: ${nearestStation.name}`, `PLATFORM: ${nearestStation.name}`);
  const surfaceLabel = wa.surfaceType === 'granite'
    ? tr('GRANIT', 'GRANITE')
    : wa.surfaceType === 'car_floor'
      ? tr('PODŁOGA WAGONU', 'SALOON FLOOR')
      : tr('BETON', 'CONCRETE');
  const step1Secured = snapshot.turnaround.procedure?.step1Complete ?? true;
  const promptText = resolvePromptLabel(wa, step1Secured, snapshot, tr);
  const ti = snapshot.tunnelIntervention;

  return (
    <div data-testid="walk-around-hud" className="fixed inset-0 z-20 pointer-events-none">
      <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-white/90 ring-2 ring-slate-950/80" />

      <div className="fixed top-3 inset-x-3 flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex items-center gap-2 px-3 py-1.5 rounded-lg border border-emerald-400/75 bg-[#09131e]/94 text-slate-100 shadow-xl">
          <span className="inline-block w-2 h-2 rounded-full bg-emerald-400" />
          <span className="text-[11px] font-mono-tabular font-bold text-emerald-300">{tr('TRYB PIESZY FPP', 'WALK-AROUND FPP')}</span>
          <span className="text-slate-500">·</span>
          <span className="text-[11px] font-bold text-slate-100">{locationLabel}</span>
          <span className="hidden sm:inline text-[10px] font-mono-tabular text-slate-400">({surfaceLabel} · {wa.eyeY.toFixed(2)} m)</span>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          {!wa.inInteriorCorridor && (
            <button
              type="button"
              data-testid="walk-flashlight-btn"
              onClick={onToggleFlashlight}
              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-mono-tabular font-bold cursor-pointer transition-colors ${
                wa.flashlightOn
                  ? 'border-amber-300 bg-amber-400 text-slate-950'
                  : 'border-slate-600 bg-[#0b1524]/95 hover:border-amber-400 text-slate-200'
              }`}
            >
              {wa.flashlightOn ? tr('[F] LATARKA: WŁ.', '[F] FLASHLIGHT: ON') : tr('[F] LATARKA: WYŁ.', '[F] FLASHLIGHT: OFF')}
            </button>
          )}
          <button
            type="button"
            data-testid="walk-radio-btn"
            onClick={onToggleRadio}
            className="px-2.5 py-1.5 rounded-lg border border-cyan-500/70 bg-[#0b1726]/95 hover:bg-[#13263d] text-cyan-200 text-[11px] font-mono-tabular font-bold cursor-pointer"
          >
            {tr('RADIO [R]', 'RADIO [R]')}
          </button>
          <button
            type="button"
            data-testid="walk-return-cab-btn"
            onClick={onExitWalkAround}
            className="px-3 py-1.5 rounded-lg border border-amber-400/80 bg-[#1d1507]/95 hover:bg-[#2f220b] text-amber-200 text-[11px] font-mono-tabular font-bold cursor-pointer"
          >
            {tr('[C] Powrót do kabiny', '[C] Return to Cab')}
          </button>
        </div>
      </div>

      {/* 750V 3rd-rail collision barrier warning on tunnel walkway */}
      {wa.thirdRailBlocked && (
        <div
          data-testid="walk-third-rail-warning"
          className="fixed top-16 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-lg border-2 border-rose-500 bg-rose-950/95 text-rose-100 text-xs font-mono-tabular font-bold shadow-2xl"
        >
          {tr('UWAGA 750V DC! Pozostań na prawej kładce ewakuacyjnej — zejście w torowisko zablokowane.', 'DANGER 750V DC! Stay on the right evacuation walkway — trackbed entry blocked.')}
        </div>
      )}

      {/* ZTM fare-gate barrier warning */}
      {!wa.thirdRailBlocked && wa.fareGateBlocked && (
        <div
          data-testid="walk-fare-gate-warning"
          className="fixed top-16 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-lg border-2 border-amber-400 bg-[#1c1306]/95 text-amber-100 text-xs font-mono-tabular font-bold shadow-2xl"
        >
          {wa.hasValidTicket
            ? tr('Przejście bokiem zablokowane — przejdź przez środkową bramkę ZTM', 'Side bypass blocked — pass through the central ZTM gate')
            : tr('Bramka ZTM zamknięta — kup bilet WTP w biletomacie obok [E]', 'ZTM fare gate locked — buy a WTP ticket at the ticket machine [E]')}
        </div>
      )}

      {/* Tunnel Field Intervention 3-Step Checklist */}
      {ti?.active && (
        <aside
          data-testid="tunnel-intervention-panel"
          className="fixed left-3 top-16 w-[315px] max-w-[92vw] pointer-events-auto rounded-xl border-2 border-amber-400/80 bg-[#100e08]/95 p-3 shadow-2xl space-y-2"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10px] font-mono-tabular font-bold uppercase tracking-wider text-amber-300">
              {tr('INTERWENCJA AWARYJNA W TUNELU', 'TUNNEL FIELD INTERVENTION')}
            </span>
            <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/60 text-[9.5px] font-mono-tabular font-bold text-amber-200">
              +{TUNNEL_INTERVENTION_BONUS_PTS} pkt
            </span>
          </div>
          <div className="font-display text-sm font-bold text-slate-50 leading-snug">
            {tr(ti.titlePl, ti.titleEn)}
          </div>
          <div className="space-y-1 text-[11px] font-mono-tabular">
            <div className={`px-2 py-1 rounded border ${ti.dispatchReported ? 'border-emerald-500/60 bg-emerald-950/45 text-emerald-200' : 'border-amber-400/60 bg-amber-950/35 text-amber-100'}`}>
              {ti.dispatchReported ? '✓' : '1.'} {tr('Zgłoś wyjście do OCC [R] + kamizelka BHP', 'Report exit to OCC [R] + PPE vest')}
            </div>
            <div className={`px-2 py-1 rounded border ${wa.location === 'tunnel' && wa.flashlightOn ? 'border-emerald-500/60 bg-emerald-950/45 text-emerald-200' : 'border-slate-700 bg-slate-900/75 text-slate-300'}`}>
              {wa.location === 'tunnel' && wa.flashlightOn ? '✓' : '2.'} {tr('Kładka ewakuacyjna + latarka [F]', 'Evacuation walkway + flashlight [F]')}
            </div>
            <div className={`px-2 py-1 rounded border ${ti.phase === 'resolved' ? 'border-emerald-500/60 bg-emerald-950/45 text-emerald-200' : 'border-slate-700 bg-slate-900/75 text-slate-300'}`}>
              {ti.phase === 'resolved' ? '✓' : '3.'} {tr('Podejdź do celu i napraw [E]', 'Walk to target and repair [E]')}
            </div>
          </div>
          <div className="text-[10.5px] text-slate-300 leading-snug">
            {tr(ti.instructionPl, ti.instructionEn)}
          </div>
        </aside>
      )}

      {wa.location === 'depot' && (
        <div data-testid="walk-inspection-panel" className="fixed left-3 top-16 w-[290px] max-w-[90vw] pointer-events-auto rounded-xl border border-amber-400/65 bg-[#0a121e]/95 p-3 shadow-2xl">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-mono-tabular font-bold text-amber-300 uppercase">
              {tr('INSPEKCJA PRZED SŁUŻBĄ', 'PRE-SHIFT INSPECTION')}
            </span>
            <span className="text-[11px] font-mono-tabular font-bold px-1.5 py-0.5 rounded bg-slate-900 text-emerald-300 border border-emerald-500/40">
              {wa.inspectedCount}/{wa.totalCheckpoints}
            </span>
          </div>
          <div className="space-y-1.5">
            {wa.checkpoints.map((cp) => (
              <button
                key={cp.id}
                type="button"
                data-testid={`walk-checkpoint-${cp.id}`}
                onClick={() => onInteract(cp.id)}
                className={`w-full text-left px-2.5 py-1.5 rounded-lg border transition-colors cursor-pointer ${
                  cp.inspected
                    ? 'bg-emerald-950/75 border-emerald-500/60 text-emerald-200'
                    : 'bg-[#111c2d] border-slate-700 hover:border-amber-400 text-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                  <span className="truncate">{tr(cp.labelPl, cp.labelEn)}</span>
                  <span>{cp.inspected ? '✓' : '○'}</span>
                </div>
                <div className="text-[10px] text-slate-400 leading-tight mt-0.5">
                  {tr(cp.detailPl, cp.detailEn)}
                </div>
              </button>
            ))}
          </div>
          <div className="mt-2 pt-1.5 border-t border-slate-800 text-[10px] font-mono-tabular text-amber-200/90">
            {wa.inspectionCompleted
              ? wa.inspectionXpBonusPct > 0
                ? tr('PREMIA AKTYWNA: +25% XP (Cold & Dark)', 'BONUS ACTIVE: +25% XP (Cold & Dark)')
                : tr('Inspekcja ukończona (3/3) — gotowy do jazdy', 'Inspection complete (3/3) — ready to depart')
              : tr('Cold & Dark: sprawdź 3 punkty, aby zyskać +25% XP', 'Cold & Dark: inspect 3 points for +25% XP')}
          </div>
        </div>
      )}

      {promptText && (
        <div className="fixed bottom-14 left-1/2 -translate-x-1/2 pointer-events-auto">
          <button
            type="button"
            data-testid="walk-interact-prompt"
            onClick={() => onInteract(wa.nearbyInteractable ?? undefined)}
            className="px-4 py-2 rounded-xl border-2 border-emerald-400 bg-[#071a14]/95 text-emerald-100 text-xs font-mono-tabular font-bold shadow-2xl cursor-pointer hover:bg-[#0c2b21]"
          >
            {promptText}
          </button>
        </div>
      )}

      <div className="fixed bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-lg border border-slate-700/80 bg-[#080f1a]/92 text-[10px] font-mono-tabular text-slate-300 shadow-lg whitespace-nowrap">
        {tr('WSAD: Chód · Shift: Szybki krok · Przeciągnij myszką: Rozglądanie · F: Latarka · E/Klik: Interakcja · C: Powrót', 'WASD: Walk · Shift: Brisk pace · Drag mouse: Look · F: Flashlight · E/Click: Interact · C: Return')}
        {wa.canUseInteriorCorridor && (
          <span className="ml-2 text-cyan-300 font-bold">
            · {tr('Przejście wnętrzem 6 wagonów aktywne', '6-car interior walk-through active')}
          </span>
        )}
      </div>
    </div>
  );
}
