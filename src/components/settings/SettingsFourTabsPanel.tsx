import { useState } from 'react';
import type { IGamepadStatus, IGameSettings } from '../../domain/types';
import { useI18n } from '../../i18n/LanguageContext';
import { SettingsAudioSection } from '../modals/SettingsGeneralAudioAndLang';
import { SettingsControlsSubTab } from './SettingsControlsSubTab';
import { SettingsGraphicsSubTab } from './SettingsGraphicsSubTab';
import type { ISettingsDataBackupProps } from './SettingsDataBackupSection';
import { SettingsSimulationSubTab } from './SettingsSimulationSubTab';
import type { IWtpSettingsProps } from './WtpLiveSettingsSection';

export type SettingsSubTabId = 'graphics' | 'audio' | 'simulation' | 'controls';

interface IProps extends IWtpSettingsProps, ISettingsDataBackupProps {
  readonly settings: IGameSettings;
  readonly gamepadStatus: IGamepadStatus;
  readonly onUpdate: (partial: Partial<IGameSettings>) => void;
  readonly onReset: () => void;
  readonly onOpenSoundpackStudio?: () => void;
}

const SUB_TABS: ReadonlyArray<{ readonly id: SettingsSubTabId; readonly pl: string; readonly en: string }> = [
  { id: 'graphics', pl: 'Grafika i 4K', en: 'Graphics & 4K' },
  { id: 'audio', pl: 'Audio i Lektor', en: 'Audio & Voice' },
  { id: 'simulation', pl: 'Symulacja', en: 'Simulation' },
  { id: 'controls', pl: 'Sterowanie i Język', en: 'Controls & Lang' },
];

export function SettingsFourTabsPanel({
  settings,
  gamepadStatus,
  onUpdate,
  onReset,
  onOpenSoundpackStudio,
  wtpConfig,
  wtpSnapshot,
  wtpTesting,
  onUpdateWtpConfig,
  onTestWtpConnection,
  onExportCareerSave,
  onImportCareerSave,
  onResetProfileAndCache,
}: IProps) {
  const { tr } = useI18n();
  const [subTab, setSubTab] = useState<SettingsSubTabId>('graphics');
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
        <div className="flex flex-wrap items-center gap-1.5" role="tablist" aria-label={tr('Kategorie ustawień', 'Settings categories')}>
          {SUB_TABS.map((t) => {
            const active = subTab === t.id;
            const cls = active
              ? 'bg-[#f5c71a]/18 border-[#f5c71a] text-[#f5c71a]'
              : 'bg-slate-900/75 border-slate-700/75 text-slate-400 hover:text-slate-100';
            return (
              <button key={t.id} type="button" role="tab" aria-selected={active} data-testid={`settings-tab-${t.id}`} onClick={() => setSubTab(t.id)} className={`px-3 py-1.5 rounded-md border text-xs font-mono-tabular font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${cls}`}>
                <span>{tr(t.pl, t.en)}</span>
                {t.id === 'controls' && gamepadStatus.connected && <span className="w-2 h-2 rounded-full bg-emerald-400" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
        <button type="button" data-testid="settings-reset-btn" onClick={onReset} className="px-3 py-1.5 rounded-md border border-slate-700 bg-slate-900 hover:bg-slate-800 text-[11px] font-mono-tabular text-slate-300 cursor-pointer">
          {tr('Przywróć domyślne', 'Restore Defaults')}
        </button>
      </div>
      {subTab === 'graphics' && <SettingsGraphicsSubTab settings={settings} onUpdate={onUpdate} />}
      {subTab === 'audio' && <SettingsAudioSection settings={settings} onUpdate={onUpdate} onOpenSoundpackStudio={onOpenSoundpackStudio} />}
      {subTab === 'simulation' && (
        <SettingsSimulationSubTab
          settings={settings}
          onUpdate={onUpdate}
          wtpConfig={wtpConfig}
          wtpSnapshot={wtpSnapshot}
          wtpTesting={wtpTesting}
          onUpdateWtpConfig={onUpdateWtpConfig}
          onTestWtpConnection={onTestWtpConnection}
          onExportCareerSave={onExportCareerSave}
          onImportCareerSave={onImportCareerSave}
          onResetProfileAndCache={onResetProfileAndCache}
        />
      )}
      {subTab === 'controls' && <SettingsControlsSubTab settings={settings} gamepadStatus={gamepadStatus} onUpdate={onUpdate} />}
    </div>
  );
}
