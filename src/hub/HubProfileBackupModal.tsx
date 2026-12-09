import { useRef, useState, type ChangeEvent } from 'react';
import { ModalDialogShell } from '../components/shared/ModalDialogShell';
import {
  defaultHubSaveManager,
  HUB_SAVE_VERSION,
  useI18n,
  type IHubSaveProfile,
} from '../core';

export interface IHubProfileBackupModalProps {
  readonly profile: IHubSaveProfile;
  readonly onProfileUpdated: (profile: IHubSaveProfile) => void;
  readonly onClose: () => void;
}

export function HubProfileBackupModal({
  profile,
  onProfileUpdated,
  onClose,
}: IHubProfileBackupModalProps) {
  const { tr } = useI18n();
  const [driverName, setDriverName] = useState<string>(profile.driverName);
  const [notice, setNotice] = useState<{ readonly ok: boolean; readonly text: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleSaveName = (): void => {
    const updated = defaultHubSaveManager.setDriverName(driverName);
    onProfileUpdated(updated);
    setNotice({ ok: true, text: tr('Zapisano nazwę profilu kierowcy WTP.', 'Saved WTP driver profile name.') });
  };

  const handleDownloadJson = (): void => {
    const json = defaultHubSaveManager.exportHubProfileJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `wtp-warszawa-profile-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setNotice({ ok: true, text: tr('Pobrano pełną kopię profilu (.json).', 'Downloaded full profile backup (.json).') });
  };

  const handleImportFile = async (event: ChangeEvent<HTMLInputElement>): Promise<void> => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    const raw = await file.text();
    const result = defaultHubSaveManager.importHubProfileJson(raw);
    if (!result.ok) {
      setNotice({ ok: false, text: tr(result.errorPl, result.errorEn) });
      return;
    }
    setDriverName(result.profile.driverName);
    onProfileUpdated(result.profile);
    setNotice({
      ok: true,
      text: tr(
        `Zaimportowano profil (${result.importedFormat}) · Łącznie ${result.profile.totalXp} XP.`,
        `Imported profile (${result.importedFormat}) · Total ${result.profile.totalXp} XP.`,
      ),
    });
  };

  return (
    <ModalDialogShell
      titleId="hub-backup-modal-title"
      testId="hub-backup-modal"
      backdropClassName="bg-[#050810]/80 backdrop-blur-sm"
      panelClassName="metro-glass-panel rounded-xl p-5 shadow-2xl max-w-lg w-full space-y-4"
      eyebrow={`WTP SAVE SCHEMA · ${HUB_SAVE_VERSION}`}
      eyebrowClassName="text-[10px] font-mono-tabular uppercase tracking-[0.18em] text-[#f5c71a]"
      title={tr('Profil Kierowcy i Kopia Zapisu (.json)', 'Driver Profile & Save Backup (.json)')}
      onClose={onClose}
      closeAriaLabel={tr('Zamknij okno zapisu', 'Close backup modal')}
    >
      <div className="space-y-2">
        <label htmlFor="hub-driver-name-input" className="block text-xs font-semibold text-slate-300">
          {tr('Nazwa kierowcy / maszynisty WTP', 'WTP Driver / Operator Name')}
        </label>
        <div className="flex gap-2">
          <input
            id="hub-driver-name-input"
            type="text"
            maxLength={32}
            value={driverName}
            onChange={(e) => setDriverName(e.target.value)}
            className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-100 focus:border-[#f5c71a] focus:outline-none"
          />
          <button
            type="button"
            onClick={handleSaveName}
            className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-100 cursor-pointer whitespace-nowrap"
          >
            {tr('Zapisz', 'Save')}
          </button>
        </div>
      </div>

      <dl className="grid grid-cols-3 gap-2 rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-xs font-mono-tabular">
        <div>
          <dt className="text-slate-400">METRO</dt>
          <dd className="mt-0.5 font-bold text-[#f5c71a]">{profile.metro.xp} XP</dd>
        </div>
        <div>
          <dt className="text-slate-400">{tr('TRAMWAJE', 'TRAMS')}</dt>
          <dd className="mt-0.5 font-bold text-slate-200">{profile.trams.xp} XP</dd>
        </div>
        <div>
          <dt className="text-slate-400">{tr('AUTOBUSY', 'BUSES')}</dt>
          <dd className="mt-0.5 font-bold text-slate-200">{profile.buses.xp} XP</dd>
        </div>
      </dl>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          data-testid="hub-export-json-btn"
          onClick={handleDownloadJson}
          className="flex-1 py-2.5 px-3 rounded-lg bg-[#f5c71a] hover:bg-amber-300 text-slate-950 font-display font-bold text-xs uppercase tracking-wide cursor-pointer whitespace-nowrap"
        >
          {tr('Eksportuj profil (.json)', 'Export Profile (.json)')}
        </button>
        <button
          type="button"
          data-testid="hub-import-json-btn"
          onClick={() => fileInputRef.current?.click()}
          className="flex-1 py-2.5 px-3 rounded-lg border border-slate-700 bg-slate-900 hover:border-slate-500 text-slate-100 font-display font-bold text-xs uppercase tracking-wide cursor-pointer whitespace-nowrap"
        >
          {tr('Importuj (.json / v1.0)', 'Import (.json / v1.0)')}
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => void handleImportFile(e)}
        />
      </div>

      {notice && (
        <p className={`text-xs font-medium ${notice.ok ? 'text-emerald-300' : 'text-rose-300'}`}>
          {notice.text}
        </p>
      )}

      <div className="flex justify-end pt-2 border-t border-slate-800/80">
        <button
          type="button"
          data-testid="hub-backup-close-btn"
          onClick={onClose}
          className="px-5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-100 cursor-pointer"
        >
          {tr('Zamknij', 'Close')}
        </button>
      </div>
    </ModalDialogShell>
  );
}
