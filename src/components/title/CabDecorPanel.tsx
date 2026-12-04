import { useState } from 'react';
import { computeCabDecorUnlockStatus } from '../../domain/cabDecorStorage';
import type { ICabDecorConfig, MiniTrainDecorId } from '../../domain/cabDecorTypes';
import type { GameModeId, TrainModelId } from '../../domain/types';
import type { IWeeklyRosterState } from '../../domain/weeklyRosterTypes';
import { useI18n } from '../../i18n/LanguageContext';

interface ICabDecorPanelProps {
  readonly config: ICabDecorConfig;
  readonly rosterState: IWeeklyRosterState;
  readonly licensedTrains: readonly TrainModelId[];
  readonly gameMode: GameModeId;
  readonly onUpdate: (patch: Partial<ICabDecorConfig>) => void;
}

const MINI_TRAIN_OPTIONS: ReadonlyArray<{ readonly id: MiniTrainDecorId; readonly pl: string; readonly en: string }> = [
  { id: 'none', pl: 'Brak', en: 'None' },
  { id: 'varsovia', pl: 'Varsovia', en: 'Varsovia' },
  { id: 'seria81', pl: 'Seria 81', en: 'Seria 81' },
];

function DecorToggleRow({
  testId,
  label,
  active,
  unlocked,
  lockNote,
  onClick,
}: {
  readonly testId: string;
  readonly label: string;
  readonly active: boolean;
  readonly unlocked: boolean;
  readonly lockNote?: string;
  readonly onClick: () => void;
}) {
  const { tr } = useI18n();
  return (
    <button
      type="button"
      data-testid={testId}
      aria-pressed={active}
      disabled={!unlocked}
      onClick={onClick}
      className={`w-full rounded-md border px-2.5 py-1.5 flex items-center justify-between gap-2 text-left text-[11px] transition-colors ${
        !unlocked
          ? 'border-slate-800 bg-slate-950/60 text-slate-500 cursor-not-allowed'
          : active
            ? 'border-emerald-400 bg-emerald-500/14 text-slate-50 cursor-pointer'
            : 'border-slate-700/80 bg-slate-900/75 text-slate-300 hover:border-slate-500 cursor-pointer'
      }`}
    >
      <span className="font-display font-semibold truncate">{label}</span>
      <span
        className={`text-[9.5px] font-mono-tabular font-bold px-1.5 py-0.5 rounded shrink-0 ${
          !unlocked
            ? 'bg-slate-800 text-slate-400'
            : active
              ? 'bg-emerald-400 text-slate-950'
              : 'bg-slate-800 text-slate-300'
        }`}
      >
        {!unlocked ? (lockNote ?? tr('ZABLOKOWANE', 'LOCKED')) : active ? tr('WŁ.', 'ON') : tr('WYŁ.', 'OFF')}
      </span>
    </button>
  );
}

export function CabDecorPanel({ config, rosterState, licensedTrains, gameMode, onUpdate }: ICabDecorPanelProps) {
  const { tr } = useI18n();
  const [expanded, setExpanded] = useState(true);
  const unlocks = computeCabDecorUnlockStatus(rosterState, licensedTrains, gameMode);
  return (
    <div data-testid="cab-decor-panel" className="rounded-lg border border-slate-700/90 bg-[#070b12]/90 p-2.5 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-mono-tabular uppercase tracking-wider text-amber-300 font-bold">
          {tr('Personalizacja Kabiny 3D', '3D Cab Personalization')}
        </span>
        <button
          type="button"
          data-testid="toggle-cab-decor-expand"
          onClick={() => setExpanded((v) => !v)}
          className="text-[10px] font-mono-tabular text-slate-300 hover:text-white px-1.5 py-0.5 rounded bg-slate-800 cursor-pointer"
        >
          {expanded ? tr('Zwiń', 'Hide') : tr('Rozwiń', 'Show')}
        </button>
      </div>
      {expanded && (
        <div className="space-y-1.5">
          <DecorToggleRow
            testId="decor-toggle-mug"
            label={tr('Kubek termiczny Metro + para', 'Metro Thermal Mug + Steam')}
            active={config.coffeeMugEnabled}
            unlocked={unlocks.coffeeMugUnlocked}
            onClick={() => onUpdate({ coffeeMugEnabled: !config.coffeeMugEnabled })}
          />
          <DecorToggleRow
            testId="decor-toggle-notes"
            label={tr('Okulary przeciwsłoneczne i notatnik', 'Sunglasses & Duty Notebook')}
            active={config.sunglassesNotebookEnabled}
            unlocked={unlocks.sunglassesNotebookUnlocked}
            onClick={() => onUpdate({ sunglassesNotebookEnabled: !config.sunglassesNotebookEnabled })}
          />
          <DecorToggleRow
            testId="decor-toggle-lanyard"
            label={tr('Smycz WTP + Identyfikator (fizyka G)', 'WTP Lanyard + Driver ID (G-Force)')}
            active={config.wtpLanyardEnabled}
            unlocked={unlocks.wtpLanyardUnlocked}
            lockNote={tr('GRAFIK 5 DNI', '5-DAY ROSTER')}
            onClick={() => onUpdate({ wtpLanyardEnabled: !config.wtpLanyardEnabled })}
          />
          <div className="pt-1 space-y-1">
            <div className="flex items-center justify-between text-[10px] font-mono-tabular text-slate-400">
              <span>{tr('Miniatura 3D na pulpicie', 'Desk 3D Mini Train')}</span>
              {!unlocks.miniTrainUnlocked && <span>{tr('LICENCJA / GRAFIK', 'LICENSE / ROSTER')}</span>}
            </div>
            <div className="grid grid-cols-3 gap-1">
              {MINI_TRAIN_OPTIONS.map((opt) => {
                const selected = config.miniTrainModel === opt.id;
                const canPick = opt.id === 'none' || unlocks.miniTrainUnlocked;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    data-testid={`decor-mini-${opt.id}`}
                    aria-pressed={selected}
                    disabled={!canPick}
                    onClick={() => canPick && onUpdate({ miniTrainModel: opt.id })}
                    className={`rounded border px-1.5 py-1 text-[10px] font-mono-tabular font-bold transition-colors ${
                      !canPick
                        ? 'border-slate-800 bg-slate-950/60 text-slate-600 cursor-not-allowed'
                        : selected
                          ? 'border-[#f5c71a] bg-[#f5c71a]/18 text-[#f5c71a] cursor-pointer'
                          : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500 cursor-pointer'
                    }`}
                  >
                    {tr(opt.pl, opt.en)}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
