import { useCallback, useEffect, useRef, useState } from 'react';
import { LINE_M1_STATIONS, LINE_M2_STATIONS, LINE_M3_STATIONS } from '../../domain/routeData';
import { defaultSoundpackStorage } from '../../domain/soundpackStorageService';
import {
  makeGlobalSlotKey,
  makeStationPaSlotKey,
  makeTrainSlotKey,
  SOUNDPACK_GLOBAL_SLOTS,
  SOUNDPACK_TRAIN_SLOTS,
  type ISoundpackEntryMeta,
  type SoundpackGlobalSlotId,
  type SoundpackTrainSlotId,
} from '../../domain/soundpackTypes';
import { TRAIN_CATALOG } from '../../domain/trainCatalog';
import type { TrainModelId } from '../../domain/types';
import { useI18n } from '../../i18n/LanguageContext';
import { ModalDialogShell } from '../shared/ModalDialogShell';
import { SoundpackSlotRow } from './SoundpackSlotRow';

type StudioTabId = 'train' | 'global' | 'stations';
type StationLineTabId = 'M1' | 'M2' | 'M3';

export interface ISoundpackStudioModalProps {
  readonly initialModelId: TrainModelId;
  readonly onSoundpackChanged: () => Promise<void>;
  readonly onPreviewSlot: (slotKey: string) => Promise<boolean>;
  readonly onClose: () => void;
}

const LINE_STATIONS: Record<StationLineTabId, readonly string[]> = {
  M1: LINE_M1_STATIONS.map((s) => s.name),
  M2: LINE_M2_STATIONS.map((s) => s.name),
  M3: LINE_M3_STATIONS.map((s) => s.name),
};

export function SoundpackStudioModal({
  initialModelId,
  onSoundpackChanged,
  onPreviewSlot,
  onClose,
}: ISoundpackStudioModalProps) {
  const { tr } = useI18n();
  const [tab, setTab] = useState<StudioTabId>('train');
  const [modelId, setModelId] = useState<TrainModelId>(initialModelId);
  const [stationLine, setStationLine] = useState<StationLineTabId>('M1');
  const [selectedStation, setSelectedStation] = useState<string>(LINE_STATIONS.M1[0] ?? 'Kabaty');
  const [metaMap, setMetaMap] = useState<Record<string, ISoundpackEntryMeta>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  const reloadMeta = useCallback(async (): Promise<void> => {
    const items = await defaultSoundpackStorage.listMeta();
    const map: Record<string, ISoundpackEntryMeta> = {};
    for (const item of items) map[item.key] = item;
    setMetaMap(map);
  }, []);

  useEffect(() => { void reloadMeta(); }, [reloadMeta]);

  const handleUpload = async (slotKey: string, file: File): Promise<void> => {
    try {
      const buffer = await file.arrayBuffer();
      await defaultSoundpackStorage.saveSlot(slotKey, file.name, file.type || 'audio/mpeg', buffer, 1);
      await reloadMeta();
      await onSoundpackChanged();
      setNotice(tr(`Zapisano w IndexedDB: ${file.name}`, `Saved to IndexedDB: ${file.name}`));
    } catch {
      setNotice(tr('Nie udało się odczytać pliku audio.', 'Could not read audio file.'));
    }
  };

  const handleVolume = async (slotKey: string, volume: number): Promise<void> => {
    await defaultSoundpackStorage.setVolume(slotKey, volume);
    await reloadMeta();
    await onSoundpackChanged();
  };

  const handleResetSlot = async (slotKey: string): Promise<void> => {
    await defaultSoundpackStorage.deleteSlot(slotKey);
    await reloadMeta();
    await onSoundpackChanged();
    setNotice(tr('Przywrócono syntezę Audio 4.0.', 'Restored built-in Audio 4.0 synthesis.'));
  };

  const handleExport = async (): Promise<void> => {
    const json = await defaultSoundpackStorage.exportBundleJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'metro-warszawa-soundpack.json';
    a.click();
    URL.revokeObjectURL(url);
    setNotice(tr('Wyeksportowano paczkę dźwiękową (.json).', 'Exported soundpack bundle (.json).'));
  };

  const handleImport = async (file: File): Promise<void> => {
    try {
      const count = await defaultSoundpackStorage.importBundleJson(await file.text());
      await reloadMeta();
      await onSoundpackChanged();
      setNotice(tr(`Zaimportowano ${count} slotów audio.`, `Imported ${count} audio slots.`));
    } catch {
      setNotice(tr('Nieprawidłowy plik paczki .json.', 'Invalid soundpack .json file.'));
    }
  };

  const handleClearAll = async (): Promise<void> => {
    await defaultSoundpackStorage.clearAll();
    await reloadMeta();
    await onSoundpackChanged();
    setNotice(tr('Wyczyszczono wszystkie własne dźwięki — aktywny Audio 4.0.', 'Cleared all custom sounds — Audio 4.0 active.'));
  };

  const customCount = Object.keys(metaMap).length;
  const stationSlotKey = makeStationPaSlotKey(selectedStation);

  return (
    <ModalDialogShell
      titleId="soundpack-studio-title"
      testId="soundpack-studio-modal"
      backdropClassName="bg-[#050810]/85"
      panelClassName="bg-[#080d16] border border-slate-700 rounded-xl p-5 shadow-2xl max-h-[90vh] overflow-y-auto metro-scroll w-full max-w-3xl"
      eyebrow={tr('Audio 4.0 · IndexedDB (metro_warszawa_soundpacks) · Drag & Drop MP3/WAV/OGG', 'Audio 4.0 · IndexedDB (metro_warszawa_soundpacks) · Drag & Drop MP3/WAV/OGG')}
      eyebrowClassName="text-[10px] font-mono-tabular uppercase tracking-[0.18em] text-[#f5c71a]"
      title={tr('Real Soundpack Studio', 'Real Soundpack Studio')}
      onClose={onClose}
      closeAriaLabel={tr('Zamknij Soundpack Studio', 'Close Soundpack Studio')}
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
          <div className="flex flex-wrap gap-1.5" role="tablist">
            {(
              [
                { id: 'train', pl: 'Tabor (4 składy)', en: 'Rolling Stock (4 trains)' },
                { id: 'global', pl: 'Globalne (Tor & PA)', en: 'Global (Track & PA)' },
                { id: 'stations', pl: 'Zapowiedzi Stacji PA', en: 'Station PA Voices' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                data-testid={`soundpack-tab-${t.id}`}
                onClick={() => setTab(t.id)}
                className={`px-3 py-1.5 rounded-md border text-xs font-mono-tabular font-bold cursor-pointer ${
                  tab === t.id
                    ? 'bg-[#f5c71a]/20 border-[#f5c71a] text-[#f5c71a]'
                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
                }`}
              >
                {tr(t.pl, t.en)}
              </button>
            ))}
          </div>
          <span data-testid="soundpack-custom-count" className="text-[11px] font-mono-tabular text-emerald-300 font-bold">
            {tr(`Własne pliki: ${customCount}`, `Custom slots: ${customCount}`)}
          </span>
        </div>

        {notice && (
          <div data-testid="soundpack-notice" className="rounded border border-cyan-500/50 bg-cyan-950/50 px-3 py-1.5 text-xs font-mono-tabular text-cyan-200">
            {notice}
          </div>
        )}

        {tab === 'train' && (
          <div className="space-y-2.5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {TRAIN_CATALOG.map((spec) => (
                <button
                  key={spec.id}
                  type="button"
                  data-testid={`soundpack-train-${spec.id}`}
                  aria-pressed={modelId === spec.id}
                  onClick={() => setModelId(spec.id)}
                  className={`px-2.5 py-1.5 rounded-md border text-xs font-display font-bold cursor-pointer ${
                    modelId === spec.id
                      ? 'border-[#f5c71a] bg-[#f5c71a]/20 text-white'
                      : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  {spec.name}
                </button>
              ))}
            </div>
            <div className="space-y-2">
              {SOUNDPACK_TRAIN_SLOTS.map((slot) => {
                const key = makeTrainSlotKey(modelId, slot.id as SoundpackTrainSlotId);
                return (
                  <SoundpackSlotRow
                    key={key}
                    slotKey={key}
                    label={tr(slot.labelPl, slot.labelEn)}
                    hint={tr(slot.hintPl, slot.hintEn)}
                    meta={metaMap[key]}
                    onUploadFile={(k, f) => void handleUpload(k, f)}
                    onPreview={(k) => void onPreviewSlot(k)}
                    onVolumeChange={(k, v) => void handleVolume(k, v)}
                    onReset={(k) => void handleResetSlot(k)}
                  />
                );
              })}
            </div>
          </div>
        )}

        {tab === 'global' && (
          <div className="space-y-2">
            {SOUNDPACK_GLOBAL_SLOTS.map((slot) => {
              const key = makeGlobalSlotKey(slot.id as SoundpackGlobalSlotId);
              return (
                <SoundpackSlotRow
                  key={key}
                  slotKey={key}
                  label={tr(slot.labelPl, slot.labelEn)}
                  hint={tr(slot.hintPl, slot.hintEn)}
                  meta={metaMap[key]}
                  onUploadFile={(k, f) => void handleUpload(k, f)}
                  onPreview={(k) => void onPreviewSlot(k)}
                  onVolumeChange={(k, v) => void handleVolume(k, v)}
                  onReset={(k) => void handleResetSlot(k)}
                />
              );
            })}
          </div>
        )}

        {tab === 'stations' && (
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              {(['M1', 'M2', 'M3'] as const).map((ln) => (
                <button
                  key={ln}
                  type="button"
                  data-testid={`soundpack-line-${ln}`}
                  onClick={() => { setStationLine(ln); setSelectedStation(LINE_STATIONS[ln][0]); }}
                  className={`px-3 py-1 rounded border text-xs font-mono-tabular font-bold cursor-pointer ${
                    stationLine === ln
                      ? 'border-[#f5c71a] bg-[#f5c71a] text-slate-950'
                      : 'border-slate-700 bg-slate-900 text-slate-300'
                  }`}
                >
                  {tr(`Linia ${ln}`, `Line ${ln}`)}
                </button>
              ))}
              <select
                aria-label={tr('Wybierz stację metra', 'Select metro station')}
                data-testid="soundpack-station-select"
                value={selectedStation}
                onChange={(e) => setSelectedStation(e.target.value)}
                className="flex-1 min-w-[200px] rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-mono-tabular text-slate-100"
              >
                {LINE_STATIONS[stationLine].map((name) => (
                  <option key={name} value={name}>
                    {name}{metaMap[makeStationPaSlotKey(name)] ? ' ★' : ''}
                  </option>
                ))}
              </select>
            </div>
            <SoundpackSlotRow
              slotKey={stationSlotKey}
              label={tr(`Zapowiedź PA: ${selectedStation}`, `PA Announcement: ${selectedStation}`)}
              hint={tr('Zastępuje lektora TTS dla tej stacji i przechodzi przez łańcuch DSP głośników PA.', 'Replaces TTS voice for this station and plays through the station PA loudspeaker DSP chain.')}
              meta={metaMap[stationSlotKey]}
              onUploadFile={(k, f) => void handleUpload(k, f)}
              onPreview={(k) => void onPreviewSlot(k)}
              onVolumeChange={(k, v) => void handleVolume(k, v)}
              onReset={(k) => void handleResetSlot(k)}
            />
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-800">
          <div className="flex flex-wrap items-center gap-1.5">
            <input
              ref={importInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleImport(f);
                e.currentTarget.value = '';
              }}
            />
            <button type="button" data-testid="soundpack-export-btn" onClick={() => void handleExport()} className="px-3 py-1.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-mono-tabular text-slate-200 cursor-pointer">
              {tr('Eksportuj .json', 'Export .json')}
            </button>
            <button type="button" data-testid="soundpack-import-btn" onClick={() => importInputRef.current?.click()} className="px-3 py-1.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs font-mono-tabular text-slate-200 cursor-pointer">
              {tr('Importuj .json', 'Import .json')}
            </button>
            <button type="button" data-testid="soundpack-clear-all-btn" onClick={() => void handleClearAll()} className="px-3 py-1.5 rounded border border-rose-500/50 bg-rose-950/50 hover:bg-rose-600 hover:text-white text-xs font-mono-tabular text-rose-200 cursor-pointer">
              {tr('Resetuj wszystko', 'Reset All')}
            </button>
          </div>
          <button type="button" data-testid="soundpack-close-btn" onClick={onClose} className="px-5 py-1.5 rounded bg-[#f5c71a] hover:bg-amber-300 text-slate-950 font-display font-bold text-xs cursor-pointer">
            {tr('Zastosuj i zamknij', 'Apply & Close')}
          </button>
        </div>
      </div>
    </ModalDialogShell>
  );
}
