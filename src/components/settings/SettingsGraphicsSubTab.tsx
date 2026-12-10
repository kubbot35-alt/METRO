import { RESOLUTION_SCALE_OPTIONS } from '../../domain/graphicsCalibration';
import { getLocalizedQuality } from '../../domain/i18nCatalog';
import { getMirrorPerformancePolicy } from '../../domain/mirrorCctvSystem';
import { GRAPHICS_QUALITY_PRESETS } from '../../domain/settingsService';
import type {
  GraphicsQualityId,
  IGameSettings,
  MirrorQualityId,
  ResolutionScaleId,
  StreetDetailDensityId,
} from '../../domain/types';
import { useI18n } from '../../i18n/LanguageContext';
import { ToggleSwitchButton } from '../shared/ModalUiPrimitives';

interface IProps {
  readonly settings: IGameSettings;
  readonly onUpdate: (partial: Partial<IGameSettings>) => void;
}

function QualityPresetGrid({ settings, onUpdate }: IProps) {
  const { lang } = useI18n();
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
      {GRAPHICS_QUALITY_PRESETS.map((preset) => {
        const selected = preset.id === settings.graphicsQuality;
        const loc = getLocalizedQuality(lang, preset.id, preset);
        const cls = selected ? 'border-[#f5c71a] bg-[#f5c71a]/12 text-slate-50' : 'border-slate-700/70 bg-slate-900/70 hover:border-slate-500 text-slate-300';
        const patch: Partial<IGameSettings> = {
          graphicsQuality: preset.id as GraphicsQualityId,
          ...(preset.id === 'low' ? { liveMirrorsEnabled: false, resolutionScale: '75' as ResolutionScaleId } : { liveMirrorsEnabled: true }),
          ...(preset.id === 'ultra' ? { resolutionScale: 'native' as ResolutionScaleId } : {}),
        };
        return (
          <button key={preset.id} type="button" data-testid={`select-quality-${preset.id}`} aria-pressed={selected} onClick={() => onUpdate(patch)} className={`text-left rounded-lg border p-2.5 transition-colors cursor-pointer ${cls}`}>
            <div className="flex items-center justify-between gap-1">
              <span className="font-display text-xs font-bold leading-tight">{loc.label}</span>
              <span className="text-[10px] font-mono-tabular text-[#f5c71a] shrink-0">{preset.drawDistanceM} m</span>
            </div>
            <p className="text-[10px] text-slate-400 mt-1 leading-snug">{loc.description}</p>
          </button>
        );
      })}
    </div>
  );
}

function StreetDetailDensityRow({ settings, onUpdate }: IProps) {
  const { tr } = useI18n();
  const active: StreetDetailDensityId = settings.streetDetailDensity ?? 'high';
  const options: readonly { id: StreetDetailDensityId; labelPl: string; labelEn: string; descPl: string; descEn: string }[] = [
    {
      id: 'low',
      labelPl: 'Niska',
      labelEn: 'Low',
      descPl: 'Krawężniki, chodniki, główne latarnie i pasy',
      descEn: 'Curbs, sidewalks, primary lamps & road markings',
    },
    {
      id: 'medium',
      labelPl: 'Średnia',
      labelEn: 'Medium',
      descPl: 'Dodaje znaki drogowe, słupki, MSI i kosze',
      descEn: 'Adds traffic signs, bollards, MSI plates & bins',
    },
    {
      id: 'high',
      labelPl: 'Wysoka (Warszawa 3D)',
      labelEn: 'High (Warsaw 3D)',
      descPl: 'Pełne detale: pastorały, zaparkowane auta, szafki i piesi',
      descEn: 'Full streetscape: historic lamps, parked cars & pedestrians',
    },
  ];
  return (
    <div className="pt-2.5 border-t border-slate-800/80 space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-slate-200">{tr('Gęstość detali ulicznych (Tramwaje / Autobusy)', 'Streetscape Detail Density (Trams / Buses)')}</span>
        <span className="text-[10px] font-mono-tabular text-[#f5c71a]">{active.toUpperCase()}</span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {options.map((opt) => {
          const selected = active === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              data-testid={`select-street-density-${opt.id}`}
              aria-pressed={selected}
              onClick={() => onUpdate({ streetDetailDensity: opt.id })}
              className={`text-left rounded-md border px-2.5 py-2 cursor-pointer transition-colors ${selected ? 'border-[#f5c71a] bg-[#f5c71a]/12 text-[#f5c71a]' : 'border-slate-700/70 bg-slate-900/70 hover:border-slate-500 text-slate-300'}`}
            >
              <div className="font-mono-tabular text-[11px] font-bold">{tr(opt.labelPl, opt.labelEn)}</div>
              <p className="text-[10px] text-slate-400 mt-0.5 leading-snug">{tr(opt.descPl, opt.descEn)}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function MirrorQualityRow({ settings, onUpdate }: IProps) {
  const { tr } = useI18n();
  const active: MirrorQualityId = settings.mirrorQuality ?? 'medium';
  const options: readonly { id: MirrorQualityId; labelPl: string; labelEn: string; res: string }[] = [
    { id: 'low', labelPl: 'Niska (FPS+)', labelEn: 'Low (FPS+)', res: '128×85' },
    { id: 'medium', labelPl: 'Średnia', labelEn: 'Medium', res: '192×128' },
    { id: 'high', labelPl: 'Wysoka (HD)', labelEn: 'High (HD)', res: '256×170' },
  ];
  return (
    <div className="pt-2.5 border-t border-slate-800/80 space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-slate-200">{tr('Jakość lusterek wstecznych (Tramwaje / Autobusy)', 'Rearview Mirror Quality (Trams / Buses)')}</span>
        <span className="text-[10px] font-mono-tabular text-[#f5c71a]">{active.toUpperCase()}</span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {options.map((opt) => {
          const selected = active === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              data-testid={`select-mirror-quality-${opt.id}`}
              aria-pressed={selected}
              onClick={() => onUpdate({ mirrorQuality: opt.id })}
              className={`text-left rounded-md border px-2.5 py-2 cursor-pointer transition-colors ${selected ? 'border-[#f5c71a] bg-[#f5c71a]/12 text-[#f5c71a]' : 'border-slate-700/70 bg-slate-900/70 hover:border-slate-500 text-slate-300'}`}
            >
              <div className="font-mono-tabular text-[11px] font-bold">{tr(opt.labelPl, opt.labelEn)}</div>
              <p className="text-[10px] text-slate-400 mt-0.5 leading-snug">{opt.res}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ResolutionScaleRow({ settings, onUpdate }: IProps) {
  const { lang, tr } = useI18n();
  const active = settings.resolutionScale;
  const dprLabel = active === 'native' ? '4K / Native' : active === '100' ? '1.0×' : active === '75' ? '0.75×' : 'Auto ≤ 1.5×';
  return (
    <div className="pt-2.5 border-t border-slate-800/80 space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-slate-200">{tr('Skala rozdzielczości / 4K', 'Resolution Scale / 4K')}</span>
        <span className="text-[10px] font-mono-tabular text-slate-400">DPR: {dprLabel}</span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {RESOLUTION_SCALE_OPTIONS.map((opt) => {
          const selected = active === opt.id;
          return (
            <button key={opt.id} type="button" data-testid={`select-resolution-${opt.id}`} aria-pressed={selected} onClick={() => onUpdate({ resolutionScale: opt.id })} className={`text-left rounded-md border px-2.5 py-2 cursor-pointer transition-colors ${selected ? 'border-[#f5c71a] bg-[#f5c71a]/12 text-[#f5c71a]' : 'border-slate-700/70 bg-slate-900/70 hover:border-slate-500 text-slate-300'}`}>
              <div className="font-mono-tabular text-[11px] font-bold">{lang === 'en' ? opt.labelEn : opt.labelPl}</div>
              <p className="text-[10px] text-slate-400 mt-0.5 leading-snug">{lang === 'en' ? opt.descEn : opt.descPl}</p>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function ToggleRow({ label, desc, checked, testId, badge, onToggle }: {
  readonly label: string;
  readonly desc: string;
  readonly checked: boolean;
  readonly testId: string;
  readonly badge?: string;
  readonly onToggle: () => void;
}) {
  const { tr } = useI18n();
  return (
    <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-slate-800/80">
      <div className="min-w-0">
        <div className="flex items-center gap-2 flex-wrap">
          <p className="text-xs font-medium text-slate-100">{label}</p>
          {badge && <span data-testid="mirror-fps-policy-badge" className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10px] font-mono-tabular text-[#f5c71a]">{badge}</span>}
        </div>
        <p className="text-[11px] text-slate-400 leading-snug">{desc}</p>
      </div>
      <ToggleSwitchButton checked={checked} ariaLabel={label} testId={testId} onLabel={tr('WŁ.', 'ON')} offLabel={tr('WYŁ.', 'OFF')} onToggle={onToggle} />
    </div>
  );
}

export function SettingsGraphicsSubTab({ settings, onUpdate }: IProps) {
  const { tr } = useI18n();
  const bloomOn = settings.bloomEnabled !== false;
  const aoOn = settings.aoEnabled === true;
  const exposurePct = settings.exposurePercent ?? 72;
  const fpsBadge = getMirrorPerformancePolicy(settings.graphicsQuality, settings.liveMirrorsEnabled).approxFpsLabel;
  return (
    <div className="space-y-3" data-testid="settings-subpanel-graphics">
      <section className="rounded-lg border border-slate-800 bg-[#0a0f18]/85 p-3.5 space-y-2.5">
        <h3 className="text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-[#f5c71a] font-bold">{tr('Jakość i rozdzielczość 4K', 'Quality & 4K Scaling')}</h3>
        <QualityPresetGrid settings={settings} onUpdate={onUpdate} />
        <ResolutionScaleRow settings={settings} onUpdate={onUpdate} />
        <StreetDetailDensityRow settings={settings} onUpdate={onUpdate} />
        <MirrorQualityRow settings={settings} onUpdate={onUpdate} />
      </section>
      <section className="rounded-lg border border-slate-800 bg-[#0a0f18]/85 p-3.5 space-y-2.5">
        <h3 className="text-[11px] font-mono-tabular uppercase tracking-[0.16em] text-[#f5c71a] font-bold">{tr('Post-Processing i kamera', 'Post-Processing & Camera')}</h3>
        <ToggleRow label={tr('Poświata świetlna (Bloom)', 'Emissive Glow (Bloom)')} desc={tr('Subtelna poświata reflektorów LED, semaforów i iskier', 'Subtle glow on LED headlights, semaphores, and sparks')} checked={bloomOn} testId="toggle-bloom-enabled" onToggle={() => onUpdate({ bloomEnabled: !bloomOn })} />
        <ToggleRow label={tr('Ambiencyjna okluzja (GTAO / AO)', 'Ambient Occlusion (GTAO / AO)')} desc={tr('Opcjonalne miękkie cienie stykowe w tunelu (obniża FPS)', 'Optional soft contact shadows in tunnels (reduces FPS)')} checked={aoOn} testId="toggle-ao-enabled" onToggle={() => onUpdate({ aoEnabled: !aoOn })} />
        <ToggleRow label={tr('Lusterka i kamery CCTV na żywo', 'Live Mirrors & CCTV Cameras')} desc={tr('Renderowanie lusterek (Seria 81) i monitorów CCTV (Inspiro / Varsovia)', 'Real-time side mirrors (Seria 81) and cab CCTV displays (Inspiro / Varsovia)')} checked={settings.liveMirrorsEnabled} testId="toggle-live-mirrors" badge={fpsBadge} onToggle={() => onUpdate({ liveMirrorsEnabled: !settings.liveMirrorsEnabled })} />
        <ToggleRow label={tr('Licznik wydajności (FPS / Draw Calls)', 'Performance Counter (FPS / Draw Calls)')} desc={tr('Dyskretny wskaźnik klatek na sekundę oraz liczby wywołań WebGL', 'Discreet corner FPS, frame time (ms), and WebGL Draw Calls badge')} checked={settings.showFps} testId="toggle-show-fps" onToggle={() => onUpdate({ showFps: !settings.showFps })} />
        <div className="pt-2.5 border-t border-slate-800/80 space-y-3">
          <div>
            <div className="flex items-center justify-between text-xs mb-1">
              <label htmlFor="setting-cab-fov" className="text-slate-100 font-medium">{tr('Kąt widzenia w kabinie (FOV)', 'Cab Field of View (FOV)')}</label>
              <span data-testid="fov-value-label" className="font-mono-tabular font-bold text-[#f5c71a]">{settings.cabFovDeg}°</span>
            </div>
            <input id="setting-cab-fov" data-testid="slider-cab-fov" type="range" min={60} max={95} step={1} value={settings.cabFovDeg} onChange={(e) => onUpdate({ cabFovDeg: Number(e.target.value) })} className="w-full accent-[#f5c71a] cursor-pointer" />
          </div>
          <div className="pt-2 border-t border-slate-800/70">
            <div className="flex items-center justify-between text-xs mb-1">
              <label htmlFor="setting-cab-motion" className="text-slate-100 font-medium">{tr('Fizyka zawieszenia / Ruch kamery w kabinie', 'Suspension Physics / Cab Camera Motion')}</label>
              <span data-testid="cab-motion-value-label" className="font-mono-tabular font-bold text-[#f5c71a]">{Math.round((settings.cabCameraMotionScale ?? 1.0) * 100)}%</span>
            </div>
            <input id="setting-cab-motion" data-testid="slider-cab-motion-scale" type="range" min={0} max={150} step={5} value={Math.round((settings.cabCameraMotionScale ?? 1.0) * 100)} onChange={(e) => onUpdate({ cabCameraMotionScale: Number(e.target.value) / 100 })} className="w-full accent-[#f5c71a] cursor-pointer" />
            <p className="text-[10px] text-slate-400 mt-0.5">{tr('Nurek przodu przy hamowaniu, przechył na zakrętach i drgania kostki / zwrotnic (0% wyłącza)', 'Braking dive, cornering roll, and cobble/turnout jolts (0% disables)')}</p>
          </div>
          <div className="pt-2 border-t border-slate-800/70">
            <div className="flex items-center justify-between text-xs mb-1">
              <label htmlFor="setting-exposure-pct" className="text-slate-100 font-medium">{tr('Jasność / Ekspozycja (40% – 115%)', 'Brightness / Exposure (40% – 115%)')}</label>
              <span data-testid="exposure-value-label" className="font-mono-tabular font-bold text-[#f5c71a]">{exposurePct}%</span>
            </div>
            <input id="setting-exposure-pct" data-testid="slider-exposure-percent" type="range" min={40} max={115} step={1} value={exposurePct} onChange={(e) => onUpdate({ exposurePercent: Number(e.target.value) })} className="w-full accent-[#f5c71a] cursor-pointer" />
            <p className="text-[10px] text-slate-400 mt-0.5">{tr('Na żywo dostraja ekspozycję ACES w tunelach i na stacjach (domyślnie 72%)', 'Live ACES tone-mapping exposure for tunnels and stations (default 72%)')}</p>
          </div>
        </div>
      </section>
    </div>
  );
}
