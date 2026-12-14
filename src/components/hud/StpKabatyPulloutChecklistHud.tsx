import type { IColdDarkState } from '../../domain/coldDarkSystem';
import type { IStpKabatyPulloutState, IStpPulloutStepItem, StpPulloutActionId } from '../../domain/stpKabatyPulloutScenario';
import type { WarsawSignalCode } from '../../domain/types';

interface IStpKabatyPulloutChecklistHudProps {
  readonly pullout: IStpKabatyPulloutState;
  readonly coldDark: IColdDarkState;
  readonly headlightsOn: boolean;
  readonly nextSignalCode?: WarsawSignalCode | null;
  readonly onAction: (action: StpPulloutActionId) => void;
  readonly onDismiss: () => void;
}

function TelemetryChip({ label, ok }: { readonly label: string; readonly ok: boolean }) {
  return (
    <span
      className={`px-1.5 py-0.5 rounded border text-[9.5px] font-mono-tabular font-bold ${
        ok ? 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200' : 'border-slate-700 bg-slate-900/80 text-slate-300'
      }`}
    >
      {label}
    </span>
  );
}

function PulloutStepRow({
  step,
  pullout,
  coldDark,
  headlightsOn,
  onAction,
}: {
  readonly step: IStpPulloutStepItem;
  readonly pullout: IStpKabatyPulloutState;
  readonly coldDark: IColdDarkState;
  readonly headlightsOn: boolean;
  readonly onAction: (action: StpPulloutActionId) => void;
}) {
  const rowTone = step.completed
    ? 'border-emerald-500/45 bg-emerald-950/30 text-emerald-100'
    : step.current
      ? 'border-amber-400/75 bg-amber-500/12 text-slate-50'
      : 'border-slate-800 bg-slate-950/60 text-slate-400';
  return (
    <div data-testid={`stp-pullout-step-${step.id}`} className={`rounded-lg border px-2 py-1.5 space-y-1 ${rowTone}`}>
      <div className="flex items-center justify-between gap-2 text-[11px] font-display font-bold">
        <span>{step.index}. {step.titlePl}</span>
        <span>{step.completed ? '✓' : step.current ? '●' : '○'}</span>
      </div>
      <p className="text-[9.5px] font-mono-tabular text-slate-300">{step.hintPl}</p>
      {step.current && !step.completed && (
        <StepActionControls
          stepId={step.id}
          pullout={pullout}
          coldDark={coldDark}
          headlightsOn={headlightsOn}
          onAction={onAction}
        />
      )}
    </div>
  );
}

function StepActionControls({
  stepId,
  pullout,
  coldDark,
  headlightsOn,
  onAction,
}: {
  readonly stepId: IStpPulloutStepItem['id'];
  readonly pullout: IStpKabatyPulloutState;
  readonly coldDark: IColdDarkState;
  readonly headlightsOn: boolean;
  readonly onAction: (action: StpPulloutActionId) => void;
}) {
  const btnCls = 'px-2 py-1 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 text-[10px] font-mono-tabular font-bold cursor-pointer';
  if (stepId === 'battery_converter') {
    const waitingBoot = coldDark.batteryOn && !coldDark.bootComplete;
    return (
      <button type="button" data-testid="stp-action-battery-converter" disabled={waitingBoot} onClick={() => onAction('battery_converter')} className={`${btnCls} w-full disabled:opacity-50`}>
        {!coldDark.batteryOn ? 'Załącz baterię [1]' : waitingBoot ? 'Rozruch TCMS (2 s)...' : 'Załącz przetwornicę 750V [2]'}
      </button>
    );
  }
  if (stepId === 'brake_and_czuwak') {
    return (
      <div className="grid grid-cols-2 gap-1.5">
        <button type="button" data-testid="stp-action-brake" disabled={coldDark.brakeTestDone} onClick={() => onAction('brake_test')} className={`${btnCls} disabled:opacity-45`}>
          {coldDark.brakeTestDone ? 'Hamulce OK ✓' : 'Test hamulca [3]'}
        </button>
        <button type="button" data-testid="stp-action-czuwak" disabled={pullout.czuwakTested} onClick={() => onAction('czuwak_test')} className={`${btnCls} disabled:opacity-45`}>
          {pullout.czuwakTested ? 'Czuwak OK ✓' : 'Test czuwaka [C]'}
        </button>
      </div>
    );
  }
  if (stepId === 'reverser_and_ms2') {
    const revOk = coldDark.reverserForward && headlightsOn;
    return (
      <div className="grid grid-cols-2 gap-1.5">
        <button type="button" data-testid="stp-action-reverser-lights" disabled={revOk} onClick={() => onAction('reverser_lights')} className={`${btnCls} disabled:opacity-45`}>
          {revOk ? 'Światła+Przód ✓' : 'Światła [L] + [4]'}
        </button>
        <button type="button" data-testid="stp-action-request-ms2" disabled={!revOk || pullout.ms2Cleared} onClick={() => onAction('request_ms2')} className={`${btnCls} disabled:opacity-45`}>
          {pullout.ms2Cleared ? 'Podano Ms2 ✓' : 'Zgłoś wyjazd Ms2'}
        </button>
      </div>
    );
  }
  return null;
}

export function StpKabatyPulloutChecklistHud({
  pullout,
  coldDark,
  headlightsOn,
  nextSignalCode,
  onAction,
  onDismiss,
}: IStpKabatyPulloutChecklistHudProps) {
  if (!pullout.active) return null;
  const sigLabel = pullout.ms2Cleared ? 'Tm1: Ms2' : `Tm1: ${nextSignalCode ?? 'Ms1'}`;
  return (
    <aside
      data-testid="stp-pullout-checklist-hud"
      className="fixed top-[58px] right-3 z-20 w-[292px] pointer-events-auto metro-glass-hud rounded-xl border border-amber-400/50 p-2.5 space-y-2 shadow-2xl"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-[9px] font-mono-tabular uppercase tracking-wider text-amber-300 font-bold">Scenariusz poranny</p>
          <h3 className="font-display text-xs font-bold text-slate-50">Wyjazd z STP Kabaty → M1</h3>
        </div>
        <button
          type="button"
          data-testid="stp-pullout-dismiss-btn"
          onClick={onDismiss}
          title="Ukryj checklistę"
          className="px-1.5 py-0.5 rounded border border-slate-700 text-slate-400 hover:text-slate-100 text-[10px] font-mono-tabular cursor-pointer"
        >
          ✕
        </button>
      </div>
      <div className="flex flex-wrap gap-1">
        <TelemetryChip label={`${Math.round(coldDark.lineVoltageV)}V`} ok={coldDark.thirdRail750vOn} />
        <TelemetryChip label={`${coldDark.brakePipeBar.toFixed(1)} bar`} ok={coldDark.brakeTestDone} />
        <TelemetryChip label={pullout.czuwakTested ? 'CZUWAK OK' : 'CZUWAK —'} ok={pullout.czuwakTested} />
        <TelemetryChip label={sigLabel} ok={pullout.ms2Cleared} />
      </div>
      <div className="space-y-1.5">
        {pullout.steps.map((step) => (
          <PulloutStepRow
            key={step.id}
            step={step}
            pullout={pullout}
            coldDark={coldDark}
            headlightsOn={headlightsOn}
            onAction={onAction}
          />
        ))}
      </div>
    </aside>
  );
}
