import { getLocalizedPhotoFilter } from '../../domain/i18nCatalog';
import {
  DEFAULT_PHOTO_FOCAL_MM,
  MAX_PHOTO_EXPOSURE_EV,
  MAX_PHOTO_FOCAL_MM,
  MAX_PHOTO_TILT_DEG,
  MIN_PHOTO_EXPOSURE_EV,
  MIN_PHOTO_FOCAL_MM,
  MIN_PHOTO_TILT_DEG,
  normalizePhotoFilterId,
  PHOTO_FILTERS,
} from '../../domain/photoMode';
import type { IPhotoCameraState, PhotoFilterId } from '../../domain/types';
import { useI18n } from '../../i18n/LanguageContext';

export function PhotoFilterBackdrop({ filter, showWatermark, capturing }: { readonly filter: PhotoFilterId; readonly showWatermark: boolean; readonly capturing: boolean }) {
  const norm = normalizePhotoFilterId(filter);
  const isAnalog = norm === 'analog_81';
  const hasVignette = norm === 'night_cinema' || norm === 'mono' || norm === 'golden_hour';
  const vignette = norm === 'mono'
    ? 'radial-gradient(circle at center, rgba(0,0,0,0) 48%, rgba(0,0,0,0.52) 100%)'
    : 'radial-gradient(circle at center, rgba(0,0,0,0) 52%, rgba(0,0,0,0.36) 100%)';
  return (
    <>
      {hasVignette && <div aria-hidden="true" className="absolute inset-0 pointer-events-none" style={{ background: vignette }} />}
      {isAnalog && (
        <>
          <div aria-hidden="true" className="absolute inset-0 pointer-events-none opacity-20" style={{ backgroundImage: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.45) 0px, rgba(0,0,0,0.45) 1px, transparent 1px, transparent 4px)' }} />
          {!capturing && <div className="absolute top-4 left-5 font-mono-tabular text-xs font-bold tracking-widest text-amber-200/90 pointer-events-none">ANALOG 35mm · SERIA 81</div>}
        </>
      )}
      {showWatermark && !capturing && (
        <div data-testid="photo-watermark-preview" className="absolute bottom-4 left-4 pointer-events-none px-2.5 py-1 bg-[#080c14]/75 border-l-4 border-[#f5c71a] text-[11px] font-mono-tabular font-bold tracking-wider text-slate-100">
          METRO WARSZAWA SIM
        </div>
      )}
    </>
  );
}

export function PhotoPanelHeader({ trainName, onClose }: { readonly trainName: string; readonly onClose: () => void }) {
  const { tr } = useI18n();
  return (
    <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
      <div>
        <p className="text-[10px] font-mono-tabular uppercase tracking-[0.18em] text-cyan-300">{tr('Tryb Foto DSLR 2.0 · Stop-klatka', 'Photo Mode DSLR 2.0 · Freeze')}</p>
        <p className="font-display text-sm font-bold text-slate-50 leading-tight mt-0.5">{trainName}</p>
      </div>
      <button type="button" data-testid="photo-close-btn" onClick={onClose} className="px-2 py-1 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-[11px] font-mono-tabular text-slate-200 cursor-pointer">
        {tr('Zamknij [F10]', 'Close [F10]')}
      </button>
    </div>
  );
}

interface IPhotoRangeSlidersProps {
  readonly state: IPhotoCameraState;
  readonly onFocalLengthChange: (focalMm: number) => void;
  readonly onTiltChange: (rollDeg: number) => void;
  readonly onExposureEvChange: (ev: number) => void;
}

export function PhotoRangeSliders({ state, onFocalLengthChange, onTiltChange, onExposureEvChange }: IPhotoRangeSlidersProps) {
  const { tr } = useI18n();
  const focalMm = state.focalLengthMm ?? DEFAULT_PHOTO_FOCAL_MM;
  const ev = state.exposureEv ?? 0;
  const evText = ev > 0 ? `+${ev.toFixed(1)} EV` : `${ev.toFixed(1)} EV`;
  return (
    <div className="space-y-2">
      <label className="block">
        <div className="flex items-center justify-between text-[11px] font-mono-tabular mb-0.5">
          <span className="text-slate-300 uppercase">{tr('Ogniskowa (DSLR)', 'Focal Length (DSLR)')}</span>
          <span className="text-cyan-300 font-bold" data-testid="photo-fov-value">{focalMm} mm · {state.fovDeg}°</span>
        </div>
        <input type="range" data-testid="photo-focal-slider" min={MIN_PHOTO_FOCAL_MM} max={MAX_PHOTO_FOCAL_MM} step={1} value={focalMm} onChange={(e) => onFocalLengthChange(Number(e.target.value))} className="w-full accent-cyan-400 cursor-pointer" />
      </label>
      <label className="block">
        <div className="flex items-center justify-between text-[11px] font-mono-tabular mb-0.5">
          <span className="text-slate-300 uppercase">{tr('Przechył kadru (Roll)', 'Camera Roll')}</span>
          <span className="text-cyan-300 font-bold" data-testid="photo-tilt-value">{state.rollDeg > 0 ? `+${state.rollDeg}°` : `${state.rollDeg}°`}</span>
        </div>
        <input type="range" data-testid="photo-tilt-slider" min={MIN_PHOTO_TILT_DEG} max={MAX_PHOTO_TILT_DEG} step={1} value={state.rollDeg} onChange={(e) => onTiltChange(Number(e.target.value))} className="w-full accent-cyan-400 cursor-pointer" />
      </label>
      <label className="block">
        <div className="flex items-center justify-between text-[11px] font-mono-tabular mb-0.5">
          <span className="text-slate-300 uppercase">{tr('Ekspozycja', 'Exposure')}</span>
          <span className="text-amber-300 font-bold" data-testid="photo-ev-value">{evText}</span>
        </div>
        <input type="range" data-testid="photo-ev-slider" min={MIN_PHOTO_EXPOSURE_EV} max={MAX_PHOTO_EXPOSURE_EV} step={0.1} value={ev} onChange={(e) => onExposureEvChange(Number(e.target.value))} className="w-full accent-amber-400 cursor-pointer" />
      </label>
    </div>
  );
}

export function PhotoFilterGrid({ activeFilter, onFilterChange }: { readonly activeFilter: PhotoFilterId; readonly onFilterChange: (f: PhotoFilterId) => void }) {
  const { lang, tr } = useI18n();
  const norm = normalizePhotoFilterId(activeFilter);
  return (
    <div>
      <p className="text-[10px] font-mono-tabular uppercase tracking-wider text-slate-400 mb-1.5">{tr('Filtry filmowe (5 presetów)', 'Cinematic Filters (5 presets)')}</p>
      <div className="grid grid-cols-2 gap-1.5">
        {PHOTO_FILTERS.map((f) => {
          const active = f.id === norm;
          const loc = getLocalizedPhotoFilter(lang, f.id, { label: f.label, shortDesc: f.shortDesc });
          const cls = active ? 'border-cyan-400 bg-cyan-500/20 text-cyan-100' : 'border-slate-700/90 bg-slate-900/90 hover:border-slate-500 text-slate-300';
          return (
            <button key={f.id} type="button" data-testid={`photo-filter-${f.id}`} aria-pressed={active} onClick={() => onFilterChange(f.id)} className={`px-2 py-1.5 rounded border text-left transition-colors cursor-pointer ${cls}`}>
              <span className="block text-[11px] font-mono-tabular font-bold leading-tight">{loc.label}</span>
              <span className="block text-[9.5px] text-slate-400 leading-tight mt-0.5 truncate">{loc.shortDesc}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function PhotoPanelActions({ showWatermark, savedNotice, onToggleWatermark, onCapturePng, onResetCamera }: { readonly showWatermark: boolean; readonly savedNotice: boolean; readonly onToggleWatermark: (show: boolean) => void; readonly onCapturePng: () => void; readonly onResetCamera: () => void }) {
  const { tr } = useI18n();
  return (
    <>
      <label className="flex items-center justify-between gap-2 text-[11px] font-mono-tabular text-slate-200 cursor-pointer border-t border-slate-800 pt-2">
        <span>{tr('Znak wodny „METRO WARSZAWA SIM”', 'Watermark “METRO WARSZAWA SIM”')}</span>
        <input type="checkbox" data-testid="photo-watermark-toggle" checked={showWatermark} onChange={(e) => onToggleWatermark(e.target.checked)} className="accent-[#f5c71a] cursor-pointer" />
      </label>
      <div className="flex items-center gap-1.5">
        <button type="button" data-testid="photo-capture-btn" onClick={onCapturePng} className="flex-1 py-2 px-3 rounded-md bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-display font-bold text-xs tracking-wide cursor-pointer shadow-lg">
          {savedNotice ? tr('✓ Zapisano PNG!', '✓ PNG Saved!') : tr('ZAPISZ ZDJĘCIE PNG', 'SAVE PHOTO PNG')}
        </button>
        <button type="button" data-testid="photo-reset-btn" onClick={onResetCamera} className="py-2 px-2.5 rounded-md border border-slate-700 bg-slate-900 hover:bg-slate-800 text-[11px] font-mono-tabular text-slate-200 cursor-pointer">
          {tr('Reset', 'Reset')}
        </button>
      </div>
      <p className="text-[10px] font-mono-tabular text-slate-400 leading-snug border-t border-slate-800 pt-1.5">
        {tr('Mysz: obrót · WASD: lot · Q/E: dół/góra · Shift: szybciej · Scroll: ogniskowa', 'Drag: look · WASD: fly · Q/E: down/up · Shift: boost · Scroll: focal zoom')}
      </p>
    </>
  );
}
