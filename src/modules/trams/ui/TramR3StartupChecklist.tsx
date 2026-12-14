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
  const [collapsed, setCollapsed] = React.useState<boolean>(false);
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
      className="pointer-events-auto mt-1.5 w-64 rounded-xl border border-amber-400/45 bg-slate-950/82 p-2 shadow-xl"
    >
      <div className={`flex items-center justify-between gap-2 ${collapsed ? '' : 'mb-1.5 border-b border-slate-800/80 pb-1'}`}>
        <div className="min-w-0">
          <div className="truncate font-mono text-[10px] font-bold text-amber-300">
            {isEn ? 'R-3 Mokotów · Pull-Out' : 'Zajezdnia R-3 · Wyjazd'}
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <span className="rounded bg-amber-400 px-1.5 py-0.5 font-mono text-[10px] font-black text-slate-950 tabular-nums">
            {state.completedCount}/{state.totalSteps}
          </span>
          <button
            type="button"
            aria-expanded={!collapsed}
            aria-label={collapsed ? (isEn ? 'Expand checklist' : 'Rozwiń listę') : (isEn ? 'Collapse checklist' : 'Zwiń listę')}
            onClick={() => setCollapsed((c) => !c)}
            className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[10px] text-slate-300 cursor-pointer"
          >
            {collapsed ? '▴' : '▾'}
          </button>
        </div>
      </div>

      {!collapsed && (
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
                  className={`flex w-full items-center justify-between gap-1.5 rounded-lg border px-2 py-1 text-left text-[10px] transition ${
                    step.completed
                      ? 'border-emerald-500/35 bg-emerald-950/35 text-emerald-200'
                      : clickable
                        ? 'cursor-pointer border-slate-700/80 bg-slate-900/85 text-slate-100 hover:border-amber-400'
                        : 'border-slate-800/80 bg-slate-900/60 text-slate-300'
                  }`}
                >
                  <span className="flex items-center gap-1.5 font-medium leading-tight">
                    <span className="font-mono font-black">
                      {step.completed ? '✓' : '○'}
                    </span>
                    <span className="truncate">{isEn ? step.labelEn : step.labelPl}</span>
                  </span>
                  <span className="shrink-0 rounded bg-slate-800 px-1 py-0.5 font-mono text-[9px] font-bold text-amber-300">
                    [{step.hintKey}]
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </aside>
  );
};
