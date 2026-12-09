import { STATION_DUTY_TASK_CATALOG } from '../../domain/stationDutyCatalog';
import type { ISimulationSnapshot } from '../../domain/types';
import type { WalkInteractableId } from '../../domain/walkAroundTypes';
import { useI18n } from '../../i18n/LanguageContext';

interface IStationDutyHudOverlayProps {
  readonly snapshot: ISimulationSnapshot;
  readonly onInteract: (target?: WalkInteractableId) => void;
  readonly onToggleFlashlight: () => void;
  readonly onToggleRadio: () => void;
  readonly onReturnToTitle: () => void;
}

export function StationDutyHudOverlay({
  snapshot,
  onInteract,
  onToggleFlashlight,
  onToggleRadio,
  onReturnToTitle,
}: IStationDutyHudOverlayProps) {
  const { tr } = useI18n();
  const duty = snapshot.stationDuty;
  const wa = snapshot.walkAround;
  if (!duty?.active || !wa?.active) return null;

  const taskSpec = duty.activeTaskKind ? STATION_DUTY_TASK_CATALOG[duty.activeTaskKind] : null;
  const lineKey: 'M1' | 'M2' | 'M3' = snapshot.line.id === 'M2' ? 'M2' : snapshot.line.id === 'M3' ? 'M3' : 'M1';
  const headwaySec = snapshot.wtpLive?.headwaysByLine[lineKey]?.headwaySec ?? 210;
  const wtpLabel = snapshot.wtpLive?.status === 'online'
    ? tr('WTP LIVE ONLINE', 'WTP LIVE ONLINE')
    : tr('WTP ROZKŁAD OFFLINE', 'WTP SCHEDULE MODEL');

  const distanceToTargetM = Math.hypot(wa.localX - duty.targetLocalX, wa.localZ - duty.targetLocalZ);

  const interactId: WalkInteractableId | undefined =
    duty.activeTaskKind === 'escalator_reset'
      ? 'som_escalator'
      : duty.activeTaskKind === 'sos_phone'
        ? 'som_sos'
        : duty.activeTaskKind === 'unattended_luggage'
          ? 'som_luggage'
          : duty.activeTaskKind === 'aed_psd_check'
            ? 'som_aed'
            : undefined;

  const luggageNeedsOcc = duty.activeTaskKind === 'unattended_luggage' && duty.taskStage === 'perimeter_set';
  const luggageAwaitingPatrol = duty.activeTaskKind === 'unattended_luggage' && duty.taskStage === 'occ_notified';

  return (
    <div data-testid="station-duty-hud" className="fixed inset-0 z-20 pointer-events-none">
      {/* Center FPP Reticle */}
      <div className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-2 h-2 rounded-full bg-white/90 ring-2 ring-slate-950/85" />

      {/* Top Bar: Station Duty Header & Quick Controls */}
      <div className="fixed top-3 inset-x-3 flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex flex-wrap items-center gap-2 px-3 py-1.5 rounded-lg border border-sky-400/75 bg-[#081220]/94 text-slate-100 shadow-xl">
          <span className="px-1.5 py-0.5 rounded bg-sky-500 text-slate-950 text-[10px] font-mono-tabular font-bold">
            {tr('DYŻURNY STACJI · SOM', 'STATION OFFICER · SOM')}
          </span>
          <span className="font-display text-xs font-bold text-white">
            {lineKey} · {duty.stationName}
          </span>
          <span className="text-slate-500">|</span>
          <span className="text-[10.5px] font-mono-tabular text-cyan-200">
            {wtpLabel} ({Math.round(headwaySec / 60)} min)
          </span>
          <span className="text-slate-500">|</span>
          <span data-testid="som-tasks-counter" className="text-[10.5px] font-mono-tabular font-bold text-emerald-300">
            {tr('Zadania:', 'Tasks:')} {duty.tasksCompletedCount} · +{duty.earnedXp} XP
          </span>
        </div>

        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            data-testid="som-flashlight-btn"
            onClick={onToggleFlashlight}
            className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-mono-tabular font-bold cursor-pointer transition-colors ${
              wa.flashlightOn
                ? 'border-amber-300 bg-amber-400 text-slate-950'
                : 'border-slate-600 bg-[#0b1524]/94 text-slate-200 hover:border-amber-400'
            }`}
          >
            {wa.flashlightOn ? tr('[F] LATARKA: WŁ.', '[F] FLASHLIGHT: ON') : tr('[F] LATARKA: WYŁ.', '[F] FLASHLIGHT: OFF')}
          </button>

          <button
            type="button"
            data-testid="som-radio-btn"
            onClick={onToggleRadio}
            className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-mono-tabular font-bold cursor-pointer ${
              luggageNeedsOcc
                ? 'border-amber-300 bg-amber-500 text-slate-950'
                : 'border-cyan-500/75 bg-[#0b1726]/95 hover:bg-[#13263d] text-cyan-200'
            }`}
          >
            {tr('[R] RADIO OCC', '[R] OCC RADIO')}
          </button>

          <button
            type="button"
            data-testid="som-exit-menu-btn"
            onClick={onReturnToTitle}
            className="px-3 py-1.5 rounded-lg border border-rose-400/75 bg-[#200d12]/95 hover:bg-rose-500 hover:text-white text-rose-200 text-[11px] font-display font-bold cursor-pointer"
          >
            {tr('Zakończ dyżur', 'End Shift')}
          </button>
        </div>
      </div>

      {/* Active SOM Task Card */}
      <aside
        data-testid="som-active-task-card"
        className="fixed left-3 top-16 w-[328px] max-w-[92vw] pointer-events-auto rounded-xl border-2 border-sky-400/75 bg-[#08111e]/95 p-3 shadow-2xl space-y-2"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-mono-tabular uppercase tracking-wider text-sky-300 font-bold">
            {taskSpec ? tr('AKTYWNA INTERWENCJA SOM', 'ACTIVE SOM INTERVENTION') : tr('PATROL PERONOWY SOM', 'SOM PLATFORM PATROL')}
          </span>
          {taskSpec && (
            <span className="px-1.5 py-0.5 rounded bg-slate-900 border border-sky-500/45 text-[10px] font-mono-tabular font-bold text-amber-200">
              +{taskSpec.rewardXp} XP
            </span>
          )}
        </div>

        <h3 className="font-display text-sm font-bold text-white leading-snug">
          {tr(duty.titlePl, duty.titleEn)}
        </h3>
        <p className="text-[11px] text-slate-300 leading-relaxed">
          {tr(duty.instructionPl, duty.instructionEn)}
        </p>

        {taskSpec && (
          <div className="rounded-lg border border-slate-700/80 bg-slate-900/85 px-2.5 py-1.5 flex items-center justify-between text-[10.5px] font-mono-tabular">
            <span className="text-slate-400">{tr('Odległość do celu:', 'Distance to target:')}</span>
            <span className={distanceToTargetM <= 4.5 ? 'text-emerald-300 font-bold' : 'text-amber-200 font-bold'}>
              {distanceToTargetM.toFixed(1)} m
            </span>
          </div>
        )}

        {duty.nonStopPassActive && (
          <div className="rounded-md border border-amber-400/75 bg-amber-950/55 px-2.5 py-1.5 text-[10.5px] font-mono-tabular font-bold text-amber-200">
            {tr('OCC: Pociągi przejeżdżają bez zatrzymania (NON-STOP)', 'OCC: Trains bypassing station NON-STOP')}
          </div>
        )}

        {luggageNeedsOcc ? (
          <button
            type="button"
            data-testid="som-task-occ-btn"
            onClick={onToggleRadio}
            className="w-full py-2 rounded-lg border border-amber-300 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-mono-tabular font-bold cursor-pointer"
          >
            {tr('[R] Zgłoś bagaż do OCC (wstrzymaj ruch na stacji)', '[R] Report luggage to OCC (activate station bypass)')}
          </button>
        ) : luggageAwaitingPatrol ? (
          <div
            data-testid="som-patrol-countdown"
            className="rounded-lg border border-cyan-400/65 bg-cyan-950/45 px-2.5 py-2 text-center text-xs font-mono-tabular font-bold text-cyan-200"
          >
            {tr(
              `Patrol pirotechniczny zabezpiecza walizkę (${Math.ceil(duty.patrolCountdownSec)} s)...`,
              `Security patrol clearing luggage (${Math.ceil(duty.patrolCountdownSec)} s)...`,
            )}
          </div>
        ) : taskSpec && duty.actionPromptPl ? (
          <button
            type="button"
            data-testid="som-task-action-btn"
            onClick={() => onInteract(interactId)}
            className="w-full py-2 rounded-lg border border-emerald-400 bg-emerald-600/90 hover:bg-emerald-500 text-white text-xs font-mono-tabular font-bold cursor-pointer transition-colors"
          >
            {tr(duty.actionPromptPl, duty.actionPromptEn)}
          </button>
        ) : null}
      </aside>

      {/* Fare Gate Side Barrier Notice */}
      {wa.fareGateBlocked && (
        <div
          data-testid="som-fare-gate-warning"
          className="fixed top-16 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-lg border border-amber-400 bg-[#1c1306]/95 text-amber-100 text-xs font-mono-tabular font-bold shadow-2xl"
        >
          {tr('Przejście bokiem zablokowane ścianą ochronną — skorzystaj ze środkowej bramki ZTM', 'Side bypass blocked by security partition — use the central ZTM gate')}
        </div>
      )}

      {/* Nearby ZTM Ticket Machine Prompt */}
      {wa.nearbyInteractable === 'ticket_machine' && (
        <div className="fixed bottom-14 left-1/2 -translate-x-1/2 pointer-events-auto">
          <button
            type="button"
            data-testid="som-ticket-machine-prompt"
            onClick={() => onInteract('ticket_machine')}
            className="px-4 py-2 rounded-xl border-2 border-[#f5c71a] bg-[#071a38]/95 text-amber-100 text-xs font-mono-tabular font-bold shadow-2xl cursor-pointer hover:bg-[#0d2c5c]"
          >
            {tr('[E] Otwórz Biletomat WTP / ZTM Warszawa', '[E] Open WTP / ZTM Ticket Machine')}
          </button>
        </div>
      )}

      {/* Bottom Controls Strip */}
      <div className="fixed bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-lg border border-slate-700/80 bg-[#080f1a]/92 text-[10px] font-mono-tabular text-slate-300 shadow-lg whitespace-nowrap">
        {tr(
          'WSAD: Patrol peronu · Shift: Szybki krok · Przeciągnij myszką: Rozglądanie · F: Latarka · R: Radio OCC · E/Klik: Interakcja',
          'WASD: Patrol platform · Shift: Brisk pace · Drag mouse: Look · F: Flashlight · R: OCC Radio · E/Click: Interact',
        )}
      </div>
    </div>
  );
}
