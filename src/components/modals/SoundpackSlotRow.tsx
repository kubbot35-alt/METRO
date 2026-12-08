import { useRef, useState, type DragEvent } from 'react';
import type { ISoundpackEntryMeta } from '../../domain/soundpackTypes';
import { useI18n } from '../../i18n/LanguageContext';

export interface ISoundpackSlotRowProps {
  readonly slotKey: string;
  readonly label: string;
  readonly hint: string;
  readonly meta: ISoundpackEntryMeta | undefined;
  readonly onUploadFile: (slotKey: string, file: File) => void;
  readonly onPreview: (slotKey: string) => void;
  readonly onVolumeChange: (slotKey: string, volume: number) => void;
  readonly onReset: (slotKey: string) => void;
}

function formatKb(byteLength: number): string {
  const kb = Math.max(1, Math.round(byteLength / 1024));
  return kb >= 1024 ? `${(kb / 1024).toFixed(1)} MB` : `${kb} KB`;
}

export function SoundpackSlotRow({
  slotKey,
  label,
  hint,
  meta,
  onUploadFile,
  onPreview,
  onVolumeChange,
  onReset,
}: ISoundpackSlotRowProps) {
  const { tr } = useI18n();
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragOver, setDragOver] = useState(false);

  const handleDrop = (event: DragEvent<HTMLDivElement>): void => {
    event.preventDefault();
    setDragOver(false);
    const file = event.dataTransfer.files?.[0];
    if (file) onUploadFile(slotKey, file);
  };

  const volumePct = Math.round((meta?.volume ?? 1) * 100);

  return (
    <div
      data-testid={`soundpack-slot-${slotKey}`}
      onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
      onDragLeave={() => setDragOver(false)}
      onDrop={handleDrop}
      className={`rounded-lg border p-2.5 transition-colors space-y-2 ${
        dragOver
          ? 'border-[#f5c71a] bg-[#f5c71a]/15'
          : meta
            ? 'border-emerald-500/50 bg-[#0c1614]'
            : 'border-slate-700/80 bg-[#0b1019]'
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="text-xs font-display font-bold text-slate-100">{label}</span>
            <span
              className={`px-1.5 py-0.5 rounded text-[9.5px] font-mono-tabular font-bold ${
                meta
                  ? 'bg-emerald-500/20 border border-emerald-400/60 text-emerald-200'
                  : 'bg-slate-800 border border-slate-700 text-slate-400'
              }`}
            >
              {meta ? `${meta.fileName} (${formatKb(meta.byteLength)})` : 'Audio 4.0'}
            </span>
          </div>
          <p className="text-[10.5px] text-slate-400 mt-0.5">{hint}</p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <input
            ref={inputRef}
            type="file"
            accept=".mp3,.wav,.ogg,audio/mpeg,audio/wav,audio/ogg"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onUploadFile(slotKey, file);
              e.currentTarget.value = '';
            }}
          />
          <button
            type="button"
            data-testid={`soundpack-upload-${slotKey}`}
            onClick={() => inputRef.current?.click()}
            className="px-2.5 py-1 rounded border border-cyan-500/60 bg-cyan-950/60 hover:bg-cyan-500 hover:text-slate-950 text-cyan-200 text-[10.5px] font-mono-tabular font-bold cursor-pointer transition-colors"
          >
            {meta ? tr('Zmień plik', 'Replace File') : tr('Wgraj MP3/WAV/OGG', 'Load MP3/WAV/OGG')}
          </button>
          <button
            type="button"
            data-testid={`soundpack-preview-${slotKey}`}
            disabled={!meta}
            onClick={() => onPreview(slotKey)}
            className={`px-2.5 py-1 rounded border text-[10.5px] font-mono-tabular font-bold transition-colors ${
              meta
                ? 'border-amber-400/70 bg-amber-500/20 hover:bg-[#f5c71a] hover:text-slate-950 text-amber-200 cursor-pointer'
                : 'border-slate-800 bg-slate-900 text-slate-600 cursor-not-allowed'
            }`}
          >
            {tr('▶ Odsłuchaj', '▶ Preview')}
          </button>
          {meta && (
            <button
              type="button"
              data-testid={`soundpack-reset-${slotKey}`}
              onClick={() => onReset(slotKey)}
              className="px-2 py-1 rounded border border-rose-500/50 bg-rose-950/50 hover:bg-rose-600 hover:text-white text-rose-200 text-[10.5px] font-mono-tabular font-bold cursor-pointer transition-colors"
            >
              {tr('Przywróć', 'Reset')}
            </button>
          )}
        </div>
      </div>

      {meta && (
        <div className="flex items-center gap-2.5 pt-1 border-t border-slate-800/80">
          <label
            htmlFor={`sp-vol-${slotKey}`}
            className="text-[10px] font-mono-tabular uppercase text-slate-400 shrink-0"
          >
            {tr('Wzmocnienie', 'Gain')} ({volumePct}%)
          </label>
          <input
            id={`sp-vol-${slotKey}`}
            type="range"
            min={0}
            max={2}
            step={0.05}
            value={meta.volume}
            onChange={(e) => onVolumeChange(slotKey, Number(e.target.value))}
            className="flex-1 accent-[#f5c71a] cursor-pointer h-1.5"
          />
        </div>
      )}
    </div>
  );
}
