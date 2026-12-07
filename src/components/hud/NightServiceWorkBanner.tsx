import type { INightInspectionState } from '../../domain/types';
import { useI18n } from '../../i18n/LanguageContext';

interface INightServiceWorkBannerProps {
  readonly nightInspection: INightInspectionState;
  readonly speedKmh: number;
  readonly onToggleGrinder: () => void;
}

export function NightServiceWorkBanner({
  nightInspection,
  speedKmh,
  onToggleGrinder,
}: INightServiceWorkBannerProps) {
  const { tr } = useI18n();
  if (!nightInspection.active) return null;
  const activeZone = nightInspection.activeGrindingZone ?? null;
  const overallPct = nightInspection.overallGrindingPercent ?? 0;
  const completedCount = nightInspection.grindingZonesCompletedCount ?? 0;
  const totalZones = nightInspection.grindingZones?.length ?? 0;
  const grinderOn = Boolean(nightInspection.grinderEnabled);
  const sparking = Boolean(nightInspection.grinderSparkingNow);
  const speedInBand = speedKmh >= 4 && speedKmh <= 32;

  return (
    <div
      data-testid="night-service-work-banner"
      className="fixed top-[66px] right-3 z-20 pointer-events-auto max-w-[330px] rounded-md border border-orange-400/80 bg-[#1a1007]/95 text-orange-50 px-3 py-2 shadow-xl font-mono-tabular space-y-1.5"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="text-[10px] font-bold uppercase tracking-wider text-orange-300">
          {tr('POCIĄG ROBOCZY · NOC 01:00–04:00', 'WORK TRAIN · NIGHT 01:00–04:00')}
        </span>
        <span className="px-1.5 py-0.5 rounded bg-rose-950 border border-rose-500/70 text-rose-200 text-[9px] font-bold">
          {tr('TOR SĄS. 0V', 'ADJ RAIL 0V')}
        </span>
      </div>

      <div className="flex items-center justify-between gap-2 text-[10.5px]">
        <span className="text-slate-200">
          {tr(`Szlifowanie: ${overallPct}% (${completedCount}/${totalZones})`, `Grinding: ${overallPct}% (${completedCount}/${totalZones})`)}
        </span>
        <span className="text-orange-200">
          {tr(`Ekipy: ${nightInspection.passedCount}/${nightInspection.totalCount}`, `Crews: ${nightInspection.passedCount}/${nightInspection.totalCount}`)}
        </span>
      </div>

      <div className="w-full h-1.5 bg-slate-800 rounded overflow-hidden">
        <div
          className={`h-full transition-all ${sparking ? 'bg-amber-300' : 'bg-orange-500'}`}
          style={{ width: `${Math.max(0, Math.min(100, activeZone ? Math.round(activeZone.progress01 * 100) : overallPct))}%` }}
        />
      </div>

      {activeZone && !activeZone.completed && (
        <div className="text-[10px] text-amber-200 leading-tight">
          {sparking
            ? tr(`ISKRZENIE · Szlifowanie #${activeZone.id}: ${Math.round(activeZone.progress01 * 100)}%`, `SPARKS · Grinding #${activeZone.id}: ${Math.round(activeZone.progress01 * 100)}%`)
            : grinderOn && !speedInBand
              ? tr('Utrzymuj 5–30 km/h aby szlifować szyny!', 'Keep speed 5–30 km/h to grind rails!')
              : tr(`Strefa zużycia #${activeZone.id}: ${activeZone.locationLabel} — włącz [G]`, `Worn rail zone #${activeZone.id}: ${activeZone.locationLabel} — enable [G]`)}
        </div>
      )}

      <button
        type="button"
        data-testid="hud-night-grinder-btn"
        onClick={(e) => { e.currentTarget.blur(); onToggleGrinder(); }}
        className={`w-full px-2.5 py-1 rounded border text-[10.5px] font-bold cursor-pointer transition-colors ${
          sparking
            ? 'bg-amber-400 border-amber-200 text-slate-950 animate-pulse'
            : grinderOn
              ? 'bg-orange-500 border-orange-300 text-slate-950'
              : 'bg-slate-900 hover:bg-slate-800 border-orange-400/60 text-orange-200'
        }`}
      >
        {sparking
          ? tr('SZLIFIERKA PRACUJE · ISKRZENIE [G]', 'RAIL GRINDER ACTIVE · SPARKING [G]')
          : grinderOn
            ? tr('SZLIFIERKA WŁĄCZONA (5–30 km/h) [G]', 'RAIL GRINDER ON (5–30 km/h) [G]')
            : tr('WŁĄCZ SZLIFIERKĘ TOROWĄ [G]', 'ENABLE RAIL GRINDER [G]')}
      </button>
    </div>
  );
}
