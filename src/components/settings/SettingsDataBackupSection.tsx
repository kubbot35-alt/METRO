import { useRef, useState, type ChangeEvent } from 'react';
import type { ICareerBackupImportResult } from '../../domain/careerBackupService';
import { CURRENT_SAVE_VERSION } from '../../domain/saveSchemaMigration';
import { useI18n } from '../../i18n/LanguageContext';

export interface ISettingsDataBackupProps {
  readonly onExportCareerSave?: () => string;
  readonly onImportCareerSave?: (rawJson: string) => ICareerBackupImportResult;
  readonly onResetProfileAndCache?: () => number;
}

function triggerJsonDownload(json: string): void {
  const blob = new Blob([json], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `warsaw-metro-v${CURRENT_SAVE_VERSION}-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export function SettingsDataBackupSection({
  onExportCareerSave,
  onImportCareerSave,
  onResetProfileAndCache,
}: ISettingsDataBackupProps) {
  const { tr } = useI18n();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [confirmStep, setConfirmStep] = useState(false);
  const [status, setStatus] = useState<{ readonly ok: boolean; readonly text: string } | null>(null);

  if (!onExportCareerSave && !onImportCareerSave && !onResetProfileAndCache) {
    return null;
  }

  const handleExport = (): void => {
    if (!onExportCareerSave) return;
    triggerJsonDownload(onExportCareerSave());
    setStatus({
      ok: true,
      text: tr(
        `Wyeksportowano kopię zapisu (schemat v${CURRENT_SAVE_VERSION}).`,
        `Save backup exported (schema v${CURRENT_SAVE_VERSION}).`,
      ),
    });
  };

  const handleImportChange = (e: ChangeEvent<HTMLInputElement>): void => {
    const file = e.target.files?.[0];
    if (!file || !onImportCareerSave) return;
    file.text().then((raw) => {
      const res = onImportCareerSave(raw);
      setStatus({
        ok: res.ok,
        text: res.ok
          ? tr(
              `Zaimportowano zapis (${res.summary.xp} XP · ${res.summary.achievementsCount} osiągnięć).`,
              `Save imported (${res.summary.xp} XP · ${res.summary.achievementsCount} achievements).`,
            )
          : tr(res.errorPl, res.errorEn),
      });
    });
    e.target.value = '';
  };

  const handleConfirmReset = (): void => {
    if (!onResetProfileAndCache) return;
    const removed = onResetProfileAndCache();
    setConfirmStep(false);
    setStatus({
      ok: true,
      text: tr(
        `Zresetowano profil i wyczyszczono pamięć podręczną (${removed} wpisów).`,
        `Profile reset and local cache cleared (${removed} entries).`,
      ),
    });
  };

  return (
    <section
      data-testid="settings-data-backup-section"
      className="rounded-lg border border-slate-800 bg-[#0a0f18]/85 p-3.5 space-y-2.5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-[#f5c71a] font-bold">
            {tr('Zapis Gry, Kopia (.json) i Pamięć Cache', 'Save Data, Backup (.json) & Cache')}
          </h3>
          <p className="text-[11px] text-slate-400 mt-0.5">
            {tr(
              'Automatyczna migracja starszych zapisów z uzupełnianiem brakujących pól.',
              'Automatic migration of older saves with safe default merging.',
            )}
          </p>
        </div>
        <span
          data-testid="settings-save-schema-badge"
          className="px-2 py-0.5 rounded border border-emerald-400/45 bg-emerald-500/12 text-[10px] font-mono-tabular font-bold text-emerald-300"
        >
          {tr(`Schemat v${CURRENT_SAVE_VERSION}`, `Schema v${CURRENT_SAVE_VERSION}`)}
        </span>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {onExportCareerSave && (
          <button
            type="button"
            data-testid="settings-export-save-btn"
            onClick={handleExport}
            className="px-3 py-1.5 rounded-md border border-cyan-400/70 bg-cyan-950/75 hover:bg-cyan-900 text-cyan-100 text-xs font-mono-tabular font-bold cursor-pointer"
          >
            {tr('Eksportuj Zapis (.json)', 'Export Save (.json)')}
          </button>
        )}
        {onImportCareerSave && (
          <>
            <button
              type="button"
              data-testid="settings-import-save-btn"
              onClick={() => fileRef.current?.click()}
              className="px-3 py-1.5 rounded-md border border-emerald-400/70 bg-emerald-950/75 hover:bg-emerald-900 text-emerald-100 text-xs font-mono-tabular font-bold cursor-pointer"
            >
              {tr('Importuj Zapis (.json)', 'Import Save (.json)')}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".json,application/json"
              data-testid="settings-import-save-input"
              onChange={handleImportChange}
              className="hidden"
            />
          </>
        )}
        {onResetProfileAndCache && !confirmStep && (
          <button
            type="button"
            data-testid="settings-reset-cache-btn"
            onClick={() => setConfirmStep(true)}
            className="ml-auto px-3 py-1.5 rounded-md border border-rose-500/55 bg-rose-950/55 hover:bg-rose-900/75 text-rose-200 text-xs font-mono-tabular font-bold cursor-pointer"
          >
            {tr('Resetuj Profil / Wyczyść Cache', 'Reset Profile / Clear Cache')}
          </button>
        )}
      </div>

      {onResetProfileAndCache && confirmStep && (
        <div
          data-testid="settings-reset-cache-confirm-box"
          className="rounded-md border border-rose-500/70 bg-rose-950/60 p-2.5 flex flex-wrap items-center justify-between gap-2"
        >
          <p className="text-[11px] text-rose-100 font-medium">
            {tr(
              'Potwierdzenie 2/2: Usunąć cały profil, osiągnięcia, rekordy, malowania i pamięć lokalną?',
              'Confirm 2/2: Permanently wipe profile, achievements, records, liveries, and local cache?',
            )}
          </p>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-testid="settings-confirm-reset-cache-btn"
              onClick={handleConfirmReset}
              className="px-3 py-1.5 rounded bg-rose-600 hover:bg-rose-500 text-white text-xs font-mono-tabular font-bold cursor-pointer"
            >
              {tr('Tak, wyczyść wszystko', 'Yes, wipe everything')}
            </button>
            <button
              type="button"
              data-testid="settings-cancel-reset-cache-btn"
              onClick={() => setConfirmStep(false)}
              className="px-2.5 py-1.5 rounded border border-slate-600 bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-mono-tabular cursor-pointer"
            >
              {tr('Anuluj', 'Cancel')}
            </button>
          </div>
        </div>
      )}

      {status && (
        <p
          data-testid="settings-backup-status"
          className={`text-xs font-mono-tabular font-bold ${status.ok ? 'text-emerald-300' : 'text-rose-300'}`}
        >
          {status.text}
        </p>
      )}
    </section>
  );
}
