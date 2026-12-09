import type { LanguageId } from '../../domain/types';
import {
  SURFACE_LIVERY_PRESETS,
  type ISurfaceVehicleLiveryConfig,
  type SurfaceLiveryPresetId,
  type SurfaceVehicleId,
} from '../livery/surfaceFleetLivery';
import { defaultHubSaveManager } from '../storage/saveManager';

export interface ISurfaceLiveryStudioWidgetProps {
  readonly locale: LanguageId;
  readonly vehicleId: SurfaceVehicleId;
  readonly config: ISurfaceVehicleLiveryConfig;
  readonly onConfigUpdated: (nextConfig: ISurfaceVehicleLiveryConfig) => void;
}

export function SurfaceLiveryStudioWidget({
  locale,
  vehicleId,
  config,
  onConfigUpdated,
}: ISurfaceLiveryStudioWidgetProps) {
  const isEn = locale === 'en';

  const handleFleetNumberChange = (raw: string): void => {
    const profile = defaultHubSaveManager.updateSurfaceVehicleLivery(vehicleId, {
      fleetNumber: raw,
    });
    onConfigUpdated(profile.surfaceLiveries[vehicleId]);
  };

  const handlePresetChange = (presetId: SurfaceLiveryPresetId): void => {
    const profile = defaultHubSaveManager.updateSurfaceVehicleLivery(vehicleId, {
      presetId,
    });
    onConfigUpdated(profile.surfaceLiveries[vehicleId]);
  };

  return (
    <div
      data-testid="surface-livery-studio-widget"
      className="rounded-xl border border-amber-400/35 bg-slate-900/95 p-3 text-xs space-y-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono-tabular text-[10px] font-bold uppercase tracking-wider text-[#f5c71a]">
          {isEn
            ? '🎨 LIVERY & FLEET NUMBER STUDIO (SAVED IN HUB v2.0)'
            : '🎨 STUDIO MALOWAŃ I NUMERÓW TABOROWYCH (ZAPIS W HUB v2.0)'}
        </span>
        <label className="flex items-center gap-2 font-mono-tabular text-[11px] text-slate-200">
          <span>{isEn ? 'Fleet No.:' : 'Nr taborowy:'}</span>
          <input
            type="text"
            data-testid="surface-fleet-number-input"
            value={config.fleetNumber}
            maxLength={12}
            onChange={(e) => handleFleetNumberChange(e.target.value)}
            onKeyDown={(e) => e.stopPropagation()}
            className="w-28 rounded border border-slate-700 bg-slate-950 px-2 py-0.5 font-mono-tabular text-xs font-bold text-[#f5c71a] focus:border-[#f5c71a] focus:outline-none"
          />
        </label>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
        {SURFACE_LIVERY_PRESETS.map((preset) => {
          const active = config.presetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              data-testid={`livery-preset-${preset.id}`}
              onClick={() => handlePresetChange(preset.id)}
              className={`cursor-pointer flex items-center gap-1.5 rounded-lg border px-2 py-1 text-left font-mono-tabular text-[10.5px] transition ${
                active
                  ? 'border-[#f5c71a] bg-[#f5c71a]/20 text-white font-bold'
                  : 'border-slate-800 bg-slate-950/80 text-slate-300 hover:border-slate-600'
              }`}
            >
              <span
                className="inline-block h-3 w-3 shrink-0 rounded-sm border border-white/30"
                style={{
                  background: `linear-gradient(135deg, ${preset.primaryHex} 50%, ${preset.secondaryHex} 50%)`,
                }}
              />
              <span className="truncate">{isEn ? preset.nameEn : preset.namePl}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
