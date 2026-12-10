import { SettingsCareerResetStrip } from './CourseCareerSummaryModal';
import type { IGamepadStatus, IGameSettings } from '../domain/types';
import { useI18n } from '../i18n/LanguageContext';
import type { ISettingsDataBackupProps } from './settings/SettingsDataBackupSection';
import { SettingsFourTabsPanel } from './settings/SettingsFourTabsPanel';
import type { IWtpSettingsProps } from './settings/WtpLiveSettingsSection';
import { ModalDialogShell } from './shared/ModalDialogShell';

interface ISettingsModalProps extends IWtpSettingsProps, ISettingsDataBackupProps {
  readonly settings: IGameSettings;
  readonly gamepadStatus: IGamepadStatus;
  readonly onUpdate: (partial: Partial<IGameSettings>) => void;
  readonly onReset: () => void;
  readonly onOpenSoundpackStudio?: () => void;
  readonly onClose: () => void;
}

export function SettingsModal({
  settings,
  gamepadStatus,
  onUpdate,
  onReset,
  onOpenSoundpackStudio,
  onClose,
  wtpConfig,
  wtpSnapshot,
  wtpTesting,
  onUpdateWtpConfig,
  onTestWtpConnection,
  onExportCareerSave,
  onImportCareerSave,
  onResetProfileAndCache,
}: ISettingsModalProps) {
  const { tr } = useI18n();
  return (
    <ModalDialogShell
      titleId="settings-modal-title"
      testId="settings-modal"
      backdropClassName="bg-[#050810]/75 backdrop-blur-md"
      panelClassName="metro-glass-panel rounded-xl p-5 shadow-2xl max-h-[90vh] overflow-y-auto metro-scroll"
      eyebrow={tr('Konfiguracja symulatora · Zapis automatyczny', 'Simulator Configuration · Auto-saved')}
      eyebrowClassName="text-[10px] font-mono-tabular uppercase tracking-[0.2em] text-[#f5c71a]"
      title={tr('Ustawienia', 'Settings')}
      onClose={onClose}
      closeAriaLabel={tr('Zamknij ustawienia', 'Close settings')}
    >
      <SettingsFourTabsPanel
        settings={settings}
        gamepadStatus={gamepadStatus}
        onUpdate={onUpdate}
        onReset={onReset}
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
      <SettingsCareerResetStrip />
      <div className="flex justify-end mt-4 pt-3 border-t border-slate-800/80">
        <button type="button" data-testid="settings-close-btn" onClick={onClose} className="px-6 py-2 bg-[#f5c71a] hover:bg-amber-300 text-slate-950 font-display font-bold text-sm rounded-md cursor-pointer shadow">
          {tr('Zastosuj i zamknij', 'Apply & Close')}
        </button>
      </div>
    </ModalDialogShell>
  );
}
