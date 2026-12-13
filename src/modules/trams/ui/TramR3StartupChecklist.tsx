import React from 'react';
import type { LanguageId } from '../../../core';
import type { IR3DepotStartupState } from '../physics/r3DepotStartupProcedure';

export interface ITramR3StartupChecklistProps {
  readonly state: IR3DepotStartupState;
  readonly locale: LanguageId;
  readonly onToggleBattery: () => void;
  readonly onTogglePantograph: () => void;
  readonly onTestBrake: () => void;
  readonly onTestBell: () => void;
}

/**
 * Compact interactive Zajezdnia R-3 Mokotów (ul. Woronicza) pull-out checklist overlay.
 * Rendered strictly during active R-3 depot startup; zero backdrop-blur over WebGL.
 */
export const TramR3StartupChecklist: React.FC<ITramR3StartupChecklistProps> = ({
  state,
  locale,
  onToggleBattery,
  onTogglePantograph,
  onTestBrake,
  onTestBell,
}) => {
  if (!state.active) return null;
  const isEn = locale === 'en';

  const handleStepClick = (id: IR3DepotStartupState['steps'][number]['id']): void => {
    if (id === 'battery') onToggleBattery();
    else if (id === 'pantograph') onTogglePantograph();
    else if (id === 'brake_test') onTestBrake();
    else if (id === 'bell_test') onTestBell();
  };

  return (
    <aside
      data-testid="r3-startup-checklist"
      className="pointer-events-auto mt-2 w-80 rounded-xl border border-amber-400/60 bg-slate-950/92 p-3 shadow-2xl"
    >
      <div className="mb-2 flex items-center justify-between border-b border-slate-800 pb-1.5">
        <div>
          <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-400">
            {isEn ? 'R-3 MOKOTÓW DEPOT · WORONICZA' : 'ZAJEZDNIA R-3 MOKOTÓW · UL. WORONICZA'}
          </div>
          <div className="text-xs font-extrabold text-white">
            {isEn ? 'Depot Pull-Out Checklist' : 'Procedura Wyjazdu z Zajezdni'}
          </div>
        </div>
        <span className="rounded bg-amber-400 px-2 py-0.5 font-mono text-[11px] font-black text-slate-950">
          {state.completedCount}/{state.totalSteps}
        </span>
      </div>

      <ul className="space-y-1">
        {state.steps.map((step) => {
          const clickable = step.id !== 'exit_woronicza' && !step.completed;
          return (
            <li key={step.id}>
              <button
                type="button"
                disabled={!clickable}
                data-testid={`r3-step-${step.id}`}
                data-completed={String(step.completed)}
                onClick={() => handleStepClick(step.id)}
                className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-left text-[11px] transition ${
                  step.completed
                    ? 'border-emerald-500/40 bg-emerald-950/40 text-emerald-200'
                    : clickable
                      ? 'cursor-pointer border-slate-700 bg-slate-900/90 text-slate-100 hover:border-amber-400'
                      : 'border-slate-800 bg-slate-900/70 text-slate-300'
                }`}
              >
                <span className="flex items-center gap-2 font-medium leading-tight">
                  <span className="font-mono font-black">
                    {step.completed ? '✓' : '○'}
                  </span>
                  <span>{isEn ? step.labelEn : step.labelPl}</span>
                </span>
                <span className="shrink-0 rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                  [{step.hintKey}]
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </aside>
  );
};
