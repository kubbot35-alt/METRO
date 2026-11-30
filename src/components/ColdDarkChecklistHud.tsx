import { useState } from 'react';
import type { IColdDarkState } from '../domain/coldDarkSystem';
import type { ColdDarkStepId } from '../domain/types';
import { useI18n } from '../i18n/LanguageContext';

interface IColdDarkChecklistHudProps {
  readonly coldDark: IColdDarkState;
  readonly onTriggerStep: (step: ColdDarkStepId) => void;
  readonly onToggleHeadlights: () => void;
}

interface IChecklistStepItem {
  readonly id: ColdDarkStepId | 'lights';
  readonly keyHint: string;
  readonly done: boolean;
  readonly active: boolean;
  readonly label: string;
  readonly subLabel?: string;
  readonly onAction: () => void;
}

function buildChecklistSteps(
  coldDark: IColdDarkState,
  tr: (pl: string, en: string) => string,
  onTriggerStep: (step: ColdDarkStepId) => void,
  onToggleHeadlights: () => void,
): readonly IChecklistStepItem[] {
  const bootPct = Math.round(coldDark.bootProgress * 100);
  const batterySub = coldDark.batteryOn && !coldDark.bootComplete
    ? tr(`Rozruch TCMS/SOP-2: ${bootPct}%`, `Booting TCMS/SOP-2: ${bootPct}%`)
    : undefined;
  return [
    {
      id: 'battery', keyHint: '1', done: coldDark.batteryOn && coldDark.bootComplete,
      active: coldDark.activeStep === 'battery',
      label: tr('Bateria 24V/110V (TCMS)', '24V/110V Battery (TCMS)'),
      subLabel: batterySub, onAction: () => onTriggerStep('battery'),
    },
    {
      id: 'third_rail', keyHint: '2', done: coldDark.thirdRail750vOn,
      active: coldDark.activeStep === 'third_rail',
      label: tr('Odbieraki 3. szyny (750V DC)', '750V DC 3rd-Rail Collector'),
      onAction: () => onTriggerStep('third_rail'),
    },
    {
      id: 'brake_test', keyHint: '3', done: coldDark.brakeTestDone && coldDark.parkingBrakeReleased,
      active: coldDark.activeStep === 'brake_test',
      label: tr('Próba hamulca i postojowy', 'Brake Test & Park Release'),
      onAction: () => onTriggerStep('brake_test'),
    },
    {
      id: 'reverser_sip', keyHint: '4', done: coldDark.reverserForward && coldDark.sipBoardSet,
      active: coldDark.activeStep === 'reverser_sip',
      label: tr('Nawrotnik PRZÓD + SIP', 'Reverser FWD + SIP Board'),
      onAction: () => onTriggerStep('reverser_sip'),
    },
    {
      id: 'lights', keyHint: 'L', done: coldDark.headlightsReady,
      active: coldDark.activeStep === 'lights',
      label: tr('Reflektory czołowe', 'Headlights ON'),
      onAction: onToggleHeadlights,
    },
  ];
}

function ChecklistStepRow({ item, bootPct, showBootBar }: { readonly item: IChecklistStepItem; readonly bootPct: number; readonly showBootBar: boolean }) {
  const rowClass = item.done
    ? 'border-emerald-500/40 bg-emerald-950/35 text-emerald-200'
    : item.active
      ? 'border-amber-400 bg-amber-950/55 text-amber-100'
      : 'border-slate-700/70 bg-[#0d1421]/90 text-slate-400 hover:border-slate-500';
  return (
    <button
      type="button"
      data-testid={`cold-dark-step-${item.id}`}
      onClick={(e) => { e.currentTarget.blur(); item.onAction(); }}
      className={`w-full text-left rounded border px-2 py-1.5 transition-colors cursor-pointer ${rowClass}`}
    >
      <div className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular">
        <span className="flex items-center gap-1.5 min-w-0">
          <span className="font-bold shrink-0">{item.done ? '✓' : item.active ? '▸' : '○'}</span>
          <span className="truncate font-medium">{item.label}</span>
        </span>
        <span className="px-1.5 py-0.5 rounded bg-slate-900/90 border border-slate-600/80 text-[10px] font-bold text-slate-200 shrink-0">[{item.keyHint}]</span>
      </div>
      {item.subLabel && <div className="mt-1 text-[10px] font-mono-tabular text-sky-300">{item.subLabel}</div>}
      {showBootBar && (
        <div className="mt-1 h-1.5 w-full rounded bg-slate-800 overflow-hidden">
          <div className="h-full bg-sky-400 transition-all duration-100" style={{ width: `${bootPct}%` }} />
        </div>
      )}
    </button>
  );
}

export function ColdDarkChecklistHud({ coldDark, onTriggerStep, onToggleHeadlights }: IColdDarkChecklistHudProps) {
  const { tr } = useI18n();
  const [collapsed, setCollapsed] = useState(false);
  if (!coldDark.enabled || coldDark.tractionUnlocked) return null;
  const steps = buildChecklistSteps(coldDark, tr, onTriggerStep, onToggleHeadlights);
  const bootPct = Math.round(coldDark.bootProgress * 100);
  return (
    <aside
      data-testid="cold-dark-checklist"
      className="fixed top-[82px] right-3 z-20 w-[278px] rounded-lg border-2 border-amber-400/85 bg-[#090e17]/94 text-slate-100 shadow-xl pointer-events-auto"
    >
      <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 border-b border-slate-700/80 bg-[#121926]">
        <div className="flex items-center gap-1.5">
          <span className="font-display text-xs font-bold tracking-wide text-amber-300">COLD &amp; DARK</span>
          <span className="px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-400/50 text-[9.5px] font-mono-tabular font-bold text-amber-200">+30% XP</span>
        </div>
        <button
          type="button"
          data-testid="cold-dark-collapse-btn"
          onClick={(e) => { e.currentTarget.blur(); setCollapsed((v) => !v); }}
          className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-mono-tabular text-slate-200 cursor-pointer"
        >
          {collapsed ? tr('Rozwiń', 'Expand') : tr('Zwiń', 'Hide')}
        </button>
      </div>
      {!collapsed && (
        <div className="p-2 flex flex-col gap-1.5">
          <div className="grid grid-cols-2 gap-1.5 text-[10px] font-mono-tabular">
            <div className="rounded bg-[#0d1421] border border-slate-700/70 px-2 py-1 flex justify-between">
              <span className="text-slate-400">DC</span>
              <span className={coldDark.lineVoltageV >= 700 ? 'text-emerald-300 font-bold' : 'text-amber-300 font-bold'}>{Math.round(coldDark.lineVoltageV)} V</span>
            </div>
            <div className="rounded bg-[#0d1421] border border-slate-700/70 px-2 py-1 flex justify-between">
              <span className="text-slate-400">{tr('HAM.', 'AIR')}</span>
              <span className={coldDark.brakePipeBar >= 4.5 ? 'text-emerald-300 font-bold' : 'text-rose-300 font-bold'}>{coldDark.brakePipeBar.toFixed(1)} bar</span>
            </div>
          </div>
          {steps.map((item) => (
            <ChecklistStepRow key={item.id} item={item} bootPct={bootPct} showBootBar={item.id === 'battery' && coldDark.batteryOn && !coldDark.bootComplete} />
          ))}
          <p className="text-[10px] text-slate-400 leading-snug pt-0.5">
            {tr('Kliknij przełączniki na pulpicie 3D lub użyj klawiszy [1]-[4] i [L].', 'Click the 3D cab desk switches or press keys [1]-[4] and [L].')}
          </p>
        </div>
      )}
    </aside>
  );
}
