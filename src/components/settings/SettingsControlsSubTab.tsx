import type { IGamepadStatus, IGameSettings } from '../../domain/types';
import { GamepadSettingsTab } from '../modals/SettingsGamepadTab';
import { SettingsLanguageSection } from '../modals/SettingsGeneralAudioAndLang';
import { KeyRebindingSection } from './KeyRebindingSection';

interface IProps {
  readonly settings: IGameSettings;
  readonly gamepadStatus: IGamepadStatus;
  readonly onUpdate: (partial: Partial<IGameSettings>) => void;
}

export function SettingsControlsSubTab({ settings, gamepadStatus, onUpdate }: IProps) {
  return (
    <div className="space-y-3" data-testid="settings-subpanel-controls">
      <SettingsLanguageSection language={settings.language} onSelectLanguage={(language) => onUpdate({ language })} />
      <KeyRebindingSection
        keyBindings={settings.keyBindings}
        onChange={(keyBindings) => onUpdate({ keyBindings })}
      />
      <GamepadSettingsTab settings={settings} gamepadStatus={gamepadStatus} onUpdate={onUpdate} />
    </div>
  );
}
