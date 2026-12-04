import type { ITurnaroundProcedureState, ITurnaroundState, TurnaroundProcedureActionId } from '../domain/types';
import { useI18n } from '../i18n/LanguageContext';

interface ITurnaroundOverlayProps {
  readonly turnaround: ITurnaroundState;
  readonly speedKmh: number;
  readonly onSwitchCab: () => void;
  readonly onPerformStepAction?: (action: TurnaroundProcedureActionId) => void;
  readonly onToggleWalkAround?: () => void;
}

function CabSwitchFadeOverlay({ progress }: { readonly progress: number }) {
  const { tr } = useI18n();
  const fadeOpacity = Math.sin(Math.PI * Math.max(0, Math.min(1, progress)));
  return (
    <div
      data-testid="cab-switch-fade"
      className="fixed inset-0 z-40 pointer-events-none flex items-center justify-center bg-[#04060b]"
      style={{ opacity: Math.min(0.98, Math.max(0.15, fadeOpacity * 1.15)) }}
    >
      <div className="px-5 py-3 rounded-lg border border-cyan-400/70 bg-[#0a1422] text-center shadow-2xl">
        <p className="font-display text-lg font-bold text-cyan-200 tracking-wide">
          {tr('Zmiana kabiny maszynisty...', 'Switching Driver Cab...')}
        </p>
        <p className="font-mono-tabular text-xs text-slate-300 mt-1">
          {tr('Przeliczanie rozkładu i zmiana kierunku na wyświetlaczu LED', 'Recalculating timetable & reversing LED destination display')}
        </p>
      </div>
    </div>
  );
}

function TurnaroundSidingHeader({
  directMode,
  maxSpeedKmh,
  overLimit,
}: {
  readonly directMode: boolean;
  readonly maxSpeedKmh: number;
  readonly overLimit: boolean;
}) {
  const { tr } = useI18n();
  const badgeTone = overLimit
    ? 'bg-red-500/25 border-red-400 text-red-200 animate-pulse'
    : 'bg-slate-800 border-slate-600 text-amber-300';
  return (
    <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular">
      <span className="font-bold uppercase tracking-wider text-cyan-300">
        {directMode
          ? tr('STACJA KOŃCOWA · ZMIANA CZOŁA', 'TERMINUS · CAB REVERSAL')
          : tr('TOR ODSTAWCZY · MANEWR ZAWRACANIA', 'TURNAROUND SIDING · REVERSAL')}
      </span>
      <span className={`px-1.5 py-0.5 rounded font-bold border ${badgeTone}`}>
        {directMode ? '0 km/h' : `MAX ${maxSpeedKmh} km/h`}
      </span>
    </div>
  );
}

function StepCheckButton({
  done,
  disabled,
  label,
  testId,
  onClick,
}: {
  readonly done: boolean;
  readonly disabled?: boolean;
  readonly label: string;
  readonly testId: string;
  readonly onClick: () => void;
}) {
  return (
    <button
      type="button"
      data-testid={testId}
      disabled={done || disabled}
      onClick={(e) => { e.currentTarget.blur(); onClick(); }}
      className={`w-full text-left px-2.5 py-1.5 rounded border text-[11px] font-mono-tabular flex items-center justify-between gap-2 transition-colors ${
        done
          ? 'bg-emerald-950/75 border-emerald-500/70 text-emerald-200 cursor-default'
          : disabled
            ? 'bg-slate-900/60 border-slate-800 text-slate-500 cursor-not-allowed'
            : 'bg-[#102033] hover:bg-[#18314f] border-cyan-500/70 text-slate-100 cursor-pointer'
      }`}
    >
      <span className="truncate">{label}</span>
      <span className="font-bold shrink-0">{done ? '✓' : '○'}</span>
    </button>
  );
}

function TurnaroundProcedureChecklist({
  proc,
  onPerformStepAction,
  onToggleWalkAround,
  onSwitchCab,
}: {
  readonly proc: ITurnaroundProcedureState;
  readonly onPerformStepAction?: (action: TurnaroundProcedureActionId) => void;
  readonly onToggleWalkAround?: () => void;
  readonly onSwitchCab: () => void;
}) {
  const { tr } = useI18n();
  const act = (action: TurnaroundProcedureActionId) => {
    if (onPerformStepAction) onPerformStepAction(action);
    else if (action === 'start_cab_switch') onSwitchCab();
  };

  return (
    <div data-testid="turnaround-procedure-checklist" className="mt-2.5 pt-2 border-t border-cyan-500/30 space-y-2">
      <div className="space-y-1">
        <div className="text-[10px] font-mono-tabular uppercase tracking-wider text-amber-300 font-bold">
          {tr('1/3 Zabezpieczenie aktywnej kabiny', '1/3 Secure active cab')}
        </div>
        <div className={`px-2.5 py-1 rounded border text-[11px] font-mono-tabular flex items-center justify-between ${
          proc.leverNeutral ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-200' : 'bg-amber-950/50 border-amber-500/50 text-amber-200'
        }`}>
          <span>{tr('Nastawnik w pozycji neutralnej (0)', 'Master controller in neutral (0)')}</span>
          <span className="font-bold">{proc.leverNeutral ? '✓' : '0'}</span>
        </div>
        <StepCheckButton
          testId="ta-step-parking-brake"
          done={proc.parkingBrakeApplied}
          disabled={!proc.leverNeutral}
          label={tr('Zaciągnij hamulec postojowy', 'Apply parking brake')}
          onClick={() => act('apply_parking_brake')}
        />
        <StepCheckButton
          testId="ta-step-deactivate-desk"
          done={proc.deskDeactivated}
          disabled={!proc.leverNeutral || !proc.parkingBrakeApplied}
          label={tr('Wyłącz aktywację pulpitu / klucz', 'Deactivate cab desk / control key')}
          onClick={() => act('deactivate_desk')}
        />
      </div>

      <div className="space-y-1">
        <div className="text-[10px] font-mono-tabular uppercase tracking-wider text-amber-300 font-bold">
          {tr('2/3 Przejście do przeciwległej kabiny', '2/3 Move to opposite cab')}
        </div>
        <div className="flex items-center gap-1.5">
          <div className="flex-1">
            <StepCheckButton
              testId="ta-step-transfer-cab"
              done={proc.movedToOppositeCab}
              disabled={!proc.step1Complete}
              label={proc.walkAroundBonusEarned
                ? tr('Przejście piesze zaliczone (+50 pkt)', 'Walk-around cab transfer (+50 pts)')
                : tr('Przejdź do przeciwległej kabiny', 'Transfer to opposite cab')}
              onClick={() => act('move_walk_transfer')}
            />
          </div>
          {!proc.movedToOppositeCab && proc.step1Complete && onToggleWalkAround && (
            <button
              type="button"
              data-testid="ta-walk-around-btn"
              onClick={(e) => { e.currentTarget.blur(); onToggleWalkAround(); }}
              className="px-2 py-1.5 rounded border border-emerald-400/75 bg-emerald-950/70 hover:bg-emerald-900/80 text-emerald-200 text-[10px] font-mono-tabular font-bold cursor-pointer shrink-0"
            >
              {tr('Pieszo [C] +50', 'Walk [C] +50')}
            </button>
          )}
        </div>
      </div>

      <div className="space-y-1">
        <div className="text-[10px] font-mono-tabular uppercase tracking-wider text-amber-300 font-bold">
          {tr('3/3 Aktywacja nowej kabiny i SIP', '3/3 Activate opposite cab & SIP')}
        </div>
        <StepCheckButton
          testId="ta-step-activate-desk"
          done={proc.oppositeDeskActivated}
          disabled={!proc.step2Complete}
          label={tr('Odblokuj nowy pulpit sterowniczy', 'Unlock & activate new control desk')}
          onClick={() => act('activate_opposite_desk')}
        />
        <StepCheckButton
          testId="ta-step-lights"
          done={proc.markerLightsConfigured}
          disabled={!proc.oppositeDeskActivated}
          label={tr('Światła: Białe czoło / Czerwone końcówki', 'Lights: White front / Red tail markers')}
          onClick={() => act('configure_lights')}
        />
        <StepCheckButton
          testId="ta-step-sip"
          done={proc.sipDirectionReversed}
          disabled={!proc.oppositeDeskActivated}
          label={tr('Odwróć kierunek tablic SIP i rozkład', 'Reverse SIP destination & timetable')}
          onClick={() => act('reverse_sip')}
        />
        {!proc.radioDepartureReported && proc.step2Complete && (
          <StepCheckButton
            testId="ta-step-radio-ready"
            done={proc.radioDepartureReported}
            label={tr('Radio CH1/CH2: Zgłoś gotowość (+20 pkt)', 'Radio CH1/CH2: Report ready (+20 pts)')}
            onClick={() => act('report_radio_ready')}
          />
        )}
      </div>

      <button
        type="button"
        data-testid="switch-cab-btn"
        disabled={!proc.step3Complete}
        onClick={(e) => { e.currentTarget.blur(); act('start_cab_switch'); }}
        className={`mt-1 w-full py-2 rounded-md font-display font-bold text-sm tracking-wide shadow-lg transition-colors ${
          proc.step3Complete
            ? 'bg-emerald-500 hover:bg-emerald-400 text-slate-950 cursor-pointer'
            : 'bg-slate-800 text-slate-400 border border-slate-700 cursor-not-allowed'
        }`}
      >
        {proc.step3Complete
          ? tr('Zatwierdź zmianę czoła [T] — Kurs powrotny', 'Confirm Cab Reversal [T] — Start Return Trip')
          : tr('Naciśnij [T] lub kliknij kolejny krok procedury', 'Press [T] or click next step above')}
      </button>
    </div>
  );
}

function getSidingStatusText(turnaround: ITurnaroundState, tr: (pl: string, en: string) => string): string {
  if (turnaround.phase === 'ready_to_switch') {
    return turnaround.directTerminusMode
      ? tr('Pociąg zatrzymany przy peronie — zmiana czoła', 'Train stopped at platform — cab reversal')
      : tr('Zatrzymano w strefie — wykonaj procedurę zmiany kabiny', 'Stopped in zone — complete cab-change procedure');
  }
  if (turnaround.inStopZone) return tr('W strefie zawracania — zatrzymaj pociąg (0 km/h)', 'In turnaround zone — stop train (0 km/h)');
  return tr('Jedź powoli w głąb toru odstawczego', 'Proceed slowly into turnaround siding');
}

export function TurnaroundOverlay({
  turnaround,
  speedKmh,
  onSwitchCab,
  onPerformStepAction,
  onToggleWalkAround,
}: ITurnaroundOverlayProps) {
  const { tr } = useI18n();
  if (turnaround.phase === 'inactive') return null;
  if (turnaround.phase === 'switching_cab') return <CabSwitchFadeOverlay progress={turnaround.switchProgress} />;
  const isReady = turnaround.phase === 'ready_to_switch';
  const overLimit = !turnaround.directTerminusMode && speedKmh > turnaround.maxSidingSpeedKmh + 1;
  return (
    <div data-testid="turnaround-siding-panel" className="fixed top-24 left-1/2 -translate-x-1/2 z-20 pointer-events-auto w-[450px] max-w-[calc(100vw-24px)] max-h-[calc(100vh-140px)] overflow-y-auto rounded-lg border-2 border-cyan-400/80 bg-[#081321]/95 px-4 py-3 shadow-2xl text-slate-100">
      <TurnaroundSidingHeader directMode={Boolean(turnaround.directTerminusMode)} maxSpeedKmh={turnaround.maxSidingSpeedKmh} overLimit={overLimit} />
      <div className="mt-1.5 flex items-center justify-between gap-3 text-xs font-mono-tabular">
        <span className="text-slate-200">{getSidingStatusText(turnaround, tr)}</span>
        {!turnaround.directTerminusMode && (
          <span className="font-bold text-red-300 whitespace-nowrap shrink-0">{tr('Kozioł', 'Buffer')}: {Math.round(turnaround.distanceToBufferM)} m</span>
        )}
      </div>
      {isReady && turnaround.procedure ? (
        <TurnaroundProcedureChecklist
          proc={turnaround.procedure}
          onPerformStepAction={onPerformStepAction}
          onToggleWalkAround={onToggleWalkAround}
          onSwitchCab={onSwitchCab}
        />
      ) : isReady ? (
        <button type="button" data-testid="switch-cab-btn" onClick={(e) => { e.currentTarget.blur(); onSwitchCab(); }} className="mt-2.5 w-full py-2 rounded-md bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-display font-bold text-sm tracking-wide cursor-pointer shadow-lg">
          {tr('Zmień kabinę [T] — Rozpocznij kurs powrotny', 'Switch Cab [T] — Start Return Trip')}
        </button>
      ) : null}
    </div>
  );
}
