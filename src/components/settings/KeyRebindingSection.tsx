import { useEffect, useState } from 'react';
import {
  applyKeyRebind,
  DEFAULT_KEY_BINDINGS,
  formatKeyCodeLabel,
  KEY_BINDING_SPECS,
  sanitizeKeyBindings,
  type IKeyBindingsMap,
  type KeyBindingActionId,
} from '../../domain/keyBindings';
import { useI18n } from '../../i18n/LanguageContext';

interface IKeyRebindingSectionProps {
  readonly keyBindings?: Partial<IKeyBindingsMap>;
  readonly onChange: (next: IKeyBindingsMap) => void;
}

export function KeyRebindingSection({ keyBindings, onChange }: IKeyRebindingSectionProps) {
  const { lang, tr } = useI18n();
  const current = sanitizeKeyBindings(keyBindings);
  const [capturingAction, setCapturingAction] = useState<KeyBindingActionId | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!capturingAction) return undefined;
    const onKeyDown = (event: KeyboardEvent): void => {
      event.preventDefault();
      event.stopPropagation();
      if (event.code === 'Escape') {
        setCapturingAction(null);
        setNotice(null);
        return;
      }
      const res = applyKeyRebind(current, capturingAction, event.code);
      onChange(res.bindings);
      setCapturingAction(null);
      if (res.swappedWith) {
        const swappedSpec = KEY_BINDING_SPECS.find((s) => s.id === res.swappedWith);
        const swappedLabel = swappedSpec ? (lang === 'en' ? swappedSpec.labelEn : swappedSpec.labelPl) : res.swappedWith;
        setNotice(
          tr(
            `Zamieniono konflikt klawisza z akcją: ${swappedLabel}`,
            `Swapped conflicting key with: ${swappedLabel}`,
          ),
        );
      } else {
        setNotice(tr(`Przypisano klawisz: ${formatKeyCodeLabel(event.code)}`, `Bound key: ${formatKeyCodeLabel(event.code)}`));
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [capturingAction, current, lang, onChange, tr]);

  const handleReset = (): void => {
    setCapturingAction(null);
    onChange({ ...DEFAULT_KEY_BINDINGS });
    setNotice(tr('Przywrócono domyślne przypisania klawiszy.', 'Restored default key bindings.'));
  };

  return (
    <section data-testid="key-rebinding-section" className="rounded-lg border border-slate-800 bg-[#0a0f18]/85 p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-[#f5c71a] font-bold">
            {tr('Remapping Klawiszy (Własne sterowanie)', 'Key Rebinding (Custom Controls)')}
          </h3>
          <p className="text-[11px] text-slate-400">
            {tr('Kliknij wybrany klawisz, a następnie naciśnij nowy. Escape anuluje.', 'Click any binding, then press a new key. Press Escape to cancel.')}
          </p>
        </div>
        <button
          type="button"
          data-testid="reset-keybindings-btn"
          onClick={handleReset}
          className="px-2.5 py-1 rounded border border-slate-700 bg-slate-900 hover:border-[#f5c71a] text-[11px] font-semibold text-slate-200 cursor-pointer"
        >
          {tr('Przywróć domyślne', 'Reset Defaults')}
        </button>
      </div>

      {notice && (
        <p data-testid="key-rebind-notice" className="text-[11px] font-mono-tabular text-emerald-300">
          {notice}
        </p>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-[11px]">
        {KEY_BINDING_SPECS.map((spec) => {
          const isCapturing = capturingAction === spec.id;
          return (
            <div
              key={spec.id}
              className="flex items-center justify-between gap-2 rounded bg-slate-900/80 border border-slate-800 px-2.5 py-1.5"
            >
              <span className="text-slate-200 truncate">{lang === 'en' ? spec.labelEn : spec.labelPl}</span>
              <button
                type="button"
                data-testid={`rebind-key-${spec.id}`}
                onClick={() => setCapturingAction(isCapturing ? null : spec.id)}
                className={`px-2.5 py-0.5 rounded border font-mono-tabular font-bold text-[11px] cursor-pointer transition-colors shrink-0 ${
                  isCapturing
                    ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                    : 'border-slate-700 bg-slate-950 text-[#f5c71a] hover:border-[#f5c71a]'
                }`}
              >
                {isCapturing ? tr('Naciśnij klawisz...', 'Press a key...') : formatKeyCodeLabel(current[spec.id])}
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
