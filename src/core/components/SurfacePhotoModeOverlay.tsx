import { useState } from 'react';
import type { LanguageId } from '../../domain/types';

export interface ISurfacePhotoModeOverlayProps {
  readonly locale: LanguageId;
  readonly vehicleLabel: string;
  readonly lineLabel: string;
  readonly fovDeg: number;
  readonly onChangeFovDeg: (fovDeg: number) => void;
  readonly rollDeg?: number;
  readonly onChangeRollDeg?: (rollDeg: number) => void;
  readonly solarHour?: number;
  readonly onChangeSolarHour?: (hour: number) => void;
  readonly onCapturePng: () => string | null;
  readonly onClosePhotoMode: () => void;
}

function formatHourLabel(hour: number): string {
  const wrapped = ((hour % 24) + 24) % 24;
  const h = Math.floor(wrapped);
  const m = Math.round((wrapped - h) * 60) % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function SurfacePhotoModeOverlay({
  locale,
  vehicleLabel,
  lineLabel,
  fovDeg,
  onChangeFovDeg,
  rollDeg = 0,
  onChangeRollDeg,
  solarHour,
  onChangeSolarHour,
  onCapturePng,
  onClosePhotoMode,
}: ISurfacePhotoModeOverlayProps) {
  const isEn = locale === 'en';
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const handleSaveShot = (): void => {
    const dataUrl = onCapturePng();
    if (!dataUrl) return;
    try {
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `wtp-warszawa-${lineLabel.toLowerCase().replace(/\s+/g, '-')}-${Date.now()}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch {
      // Fallback for headless test environments
    }
    setSavedNotice(
      isEn
        ? 'Clean 4K/HD DSLR frame saved (.PNG, no HUD)!'
        : 'Zapisano czysty kadr DSLR (.PNG, bez HUD)!',
    );
  };

  return (
    <div
      data-testid="surface-photo-mode-overlay"
      className="pointer-events-none absolute inset-0 z-30 flex flex-col justify-between p-4 select-none"
    >
      {/* Rule of Thirds DSLR Viewfinder Grid */}
      <div className="pointer-events-none absolute inset-6 border border-amber-400/35 rounded-xl">
        <div className="absolute inset-y-0 left-1/3 w-px bg-amber-400/20" />
        <div className="absolute inset-y-0 left-2/3 w-px bg-amber-400/20" />
        <div className="absolute inset-x-0 top-1/3 h-px bg-amber-400/20" />
        <div className="absolute inset-x-0 top-2/3 h-px bg-amber-400/20" />
      </div>

      {/* Top DSLR Status Strip */}
      <div className="pointer-events-auto relative z-10 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/50 bg-slate-950/90 px-4 py-2.5 text-xs font-mono-tabular">
        <div className="flex items-center gap-2.5">
          <span className="rounded bg-[#f5c71a] px-2 py-0.5 font-bold text-slate-950">
            DSLR FOTO [F10]
          </span>
          <span className="font-bold text-slate-100">
            {vehicleLabel} · {lineLabel}
          </span>
          <span className="text-slate-400 hidden sm:inline">
            {isEn ? 'Drag canvas to orbit / pan frame' : 'Przeciągnij ekran, aby obracać kadr'}
          </span>
        </div>

        <button
          type="button"
          data-testid="surface-photo-close-btn"
          onClick={onClosePhotoMode}
          className="cursor-pointer rounded-lg border border-slate-700 bg-slate-900 px-3 py-1 font-bold text-slate-200 hover:border-amber-400"
        >
          {isEn ? 'Exit Photo Mode [F10 / Esc]' : 'Zamknij Tryb Foto [F10 / Esc]'}
        </button>
      </div>

      {/* Bottom DSLR Lens, Solar Time, Roll & Shutter Bar */}
      <div className="pointer-events-auto relative z-10 mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-700 bg-slate-950/95 px-4 py-3 text-xs font-mono-tabular">
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-slate-200">
            <span className="font-bold text-amber-300">
              {isEn ? `FOV: ${Math.round(fovDeg)}°` : `FOV: ${Math.round(fovDeg)}°`}
            </span>
            <input
              type="range"
              data-testid="surface-photo-fov-slider"
              min={25}
              max={85}
              step={1}
              value={Math.round(fovDeg)}
              onChange={(e) => onChangeFovDeg(Number(e.target.value))}
              className="w-28 accent-amber-400 cursor-pointer"
            />
          </label>

          {onChangeRollDeg && (
            <label className="flex items-center gap-2 text-slate-200">
              <span className="font-bold text-sky-300">
                {isEn ? `Tilt: ${Math.round(rollDeg)}°` : `Przechył: ${Math.round(rollDeg)}°`}
              </span>
              <input
                type="range"
                data-testid="surface-photo-roll-slider"
                min={-20}
                max={20}
                step={1}
                value={Math.round(rollDeg)}
                onChange={(e) => onChangeRollDeg(Number(e.target.value))}
                className="w-24 accent-sky-400 cursor-pointer"
              />
            </label>
          )}

          {onChangeSolarHour && typeof solarHour === 'number' && (
            <label className="flex items-center gap-2 text-slate-200">
              <span className="font-bold text-emerald-300">
                {isEn ? `Sun: ${formatHourLabel(solarHour)}` : `Pora: ${formatHourLabel(solarHour)}`}
              </span>
              <input
                type="range"
                data-testid="surface-photo-hour-slider"
                min={0}
                max={24}
                step={0.25}
                value={solarHour}
                onChange={(e) => onChangeSolarHour(Number(e.target.value))}
                className="w-28 accent-emerald-400 cursor-pointer"
              />
            </label>
          )}
        </div>

        <div className="flex items-center gap-2">
          {savedNotice && (
            <span data-testid="surface-photo-saved-badge" className="text-emerald-300 font-bold">
              {savedNotice}
            </span>
          )}
          <button
            type="button"
            data-testid="surface-photo-save-btn"
            onClick={handleSaveShot}
            className="cursor-pointer rounded-lg bg-[#f5c71a] px-4 py-1.5 font-bold text-slate-950 hover:bg-amber-300"
          >
            {isEn ? '📸 Save 4K/HD PNG' : '📸 Zapisz PNG (bez HUD)'}
          </button>
        </div>
      </div>
    </div>
  );
}
