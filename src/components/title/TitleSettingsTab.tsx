import type { IGamepadStatus, IGameSettings } from '../../domain/types';
import { useI18n } from '../../i18n/LanguageContext';
import type { ISettingsDataBackupProps } from '../settings/SettingsDataBackupSection';
import { SettingsFourTabsPanel } from '../settings/SettingsFourTabsPanel';
import type { IWtpSettingsProps } from '../settings/WtpLiveSettingsSection';

interface ITitleSettingsTabProps extends IWtpSettingsProps, ISettingsDataBackupProps {
  readonly settings: IGameSettings;
  readonly gamepadStatus: IGamepadStatus;
  readonly onUpdateSettings: (partial: Partial<IGameSettings>) => void;
  readonly onResetSettings: () => void;
  readonly onOpenSoundpackStudio?: () => void;
}

export function TitleSettingsTab({
  settings,
  gamepadStatus,
  onUpdateSettings,
  onResetSettings,
  onOpenSoundpackStudio,
  wtpConfig,
  wtpSnapshot,
  wtpTesting,
  onUpdateWtpConfig,
  onTestWtpConnection,
  onExportCareerSave,
  onImportCareerSave,
  onResetProfileAndCache,
}: ITitleSettingsTabProps) {
  const { tr } = useI18n();
  return (
    <section data-testid="title-settings-tab" className="w-full max-w-[820px] metro-glass-panel rounded-xl p-4 sm:p-5 space-y-3 shadow-2xl">
      <div>
        <p className="text-[10px] font-mono-tabular uppercase tracking-[0.18em] text-[#f5c71a] font-bold">{tr('Konfiguracja Symulatora', 'Simulator Configuration')}</p>
        <h2 className="font-display text-xl font-bold text-slate-50 mt-0.5">{tr('Ustawienia', 'Settings')}</h2>
      </div>
      <SettingsFourTabsPanel
        settings={settings}
        gamepadStatus={gamepadStatus}
        onUpdate={onUpdateSettings}
        onReset={onResetSettings}
        onOpenSoundpackStudio={onOpenSoundpackStudio}
        wtpConfig={wtpConfig}
        wtpSnapshot={wtpSnapshot}
        wtpTesting={wtpTesting}
        onUpdateWtpConfig={onUpdateWtpConfig}
        onTestWtpConnection={onTestWtpConnection}
        onExportCareerSave={onExportCareerSave}
        onImportCareerSave={onImportCareerSave}
        onResetProfileAndCache={onResetProfileAndCache}
      />
    </section>
  );
}
