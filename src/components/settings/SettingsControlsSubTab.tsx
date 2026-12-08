import type { IGamepadStatus, IGameSettings, TouchControlsMode } from '../../domain/types';
import { useI18n } from '../../i18n/LanguageContext';
import { GamepadSettingsTab } from '../modals/SettingsGamepadTab';
import { SettingsLanguageSection } from '../modals/SettingsGeneralAudioAndLang';
import { KeyRebindingSection } from './KeyRebindingSection';

interface IProps {
  readonly settings: IGameSettings;
  readonly gamepadStatus: IGamepadStatus;
  readonly onUpdate: (partial: Partial<IGameSettings>) => void;
}

function TouchModeSelector({ mode, onUpdate }: { readonly mode: TouchControlsMode; readonly onUpdate: (p: Partial<IGameSettings>) => void }) {
  const { tr } = useI18n();
  const opts = [{ id: 'auto', label: 'Auto' }, { id: 'on', label: tr('Wł.', 'On') }, { id: 'off', label: tr('Wył.', 'Off') }] as const;
  return (
    <div className="flex items-center gap-1 shrink-0" role="group" aria-label={tr('Sterowanie dotykowe', 'Touch Controls')}>
      {opts.map((opt) => (
        <button key={opt.id} type="button" data-testid={`select-touch-${opt.id}`} aria-pressed={mode === opt.id} onClick={() => onUpdate({ touchControlsMode: opt.id as TouchControlsMode })} className={`px-3 py-1.5 rounded-md border text-xs font-mono-tabular font-bold cursor-pointer transition-colors ${mode === opt.id ? 'bg-[#f5c71a]/20 border-[#f5c71a] text-[#f5c71a]' : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-slate-200'}`}>
          {opt.label}
        </button>
      ))}
    </div>
  );
}

export function SettingsControlsSubTab({ settings, gamepadStatus, onUpdate }: IProps) {
  const { tr } = useI18n();
  return (
    <div className="space-y-3" data-testid="settings-subpanel-controls">
      <SettingsLanguageSection language={settings.language} onSelectLanguage={(language) => onUpdate({ language })} />
      <section className="rounded-lg border border-slate-800 bg-[#0a0f18]/85 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <p className="text-xs font-medium text-slate-100">{tr('Sterowanie dotykowe (Telefony / Tablety)', 'Touch Controls (Phones / Tablets)')}</p>
          <p className="text-[11px] text-slate-400">{tr('Suwak nastawnika i przyciski akcji na ekranach dotykowych', 'Vertical throttle slider and on-screen action controls')}</p>
        </div>
        <TouchModeSelector mode={settings.touchControlsMode} onUpdate={onUpdate} />
      </section>
      <KeyRebindingSection
        keyBindings={settings.keyBindings}
        onChange={(keyBindings) => onUpdate({ keyBindings })}
      />
      <GamepadSettingsTab settings={settings} gamepadStatus={gamepadStatus} onUpdate={onUpdate} />
    </div>
  );
}
