import type { ITrackProfileSnapshot } from '../../domain/types';
import { useI18n } from '../../i18n/LanguageContext';

interface IElevationProfileWidgetProps {
  readonly trackProfile: ITrackProfileSnapshot;
  readonly compact?: boolean;
}

function buildElevationPath(trackProfile: ITrackProfileSnapshot): {
  readonly linePath: string;
  readonly areaPath: string;
  readonly minRelY: number;
  readonly maxRelY: number;
} {
  const samples = trackProfile.elevationAhead ?? [];
  if (samples.length < 2) {
    return { linePath: 'M 2 22 L 138 22', areaPath: 'M 2 22 L 138 22 L 138 36 L 2 36 Z', minRelY: 0, maxRelY: 0 };
  }
  const baseY = samples[0].elevationM;
  const rels = samples.map((s) => s.elevationM - baseY);
  const minRelY = Math.min(-3, ...rels);
  const maxRelY = Math.max(3, ...rels);
  const span = Math.max(6, maxRelY - minRelY);
  const pts = samples.map((s, idx) => {
    const x = 2 + (idx / (samples.length - 1)) * 136;
    const norm = (s.elevationM - baseY - minRelY) / span;
    const y = 32 - norm * 26;
    return `${x.toFixed(1)} ${y.toFixed(1)}`;
  });
  const linePath = `M ${pts.join(' L ')}`;
  const areaPath = `${linePath} L 138 36 L 2 36 Z`;
  return { linePath, areaPath, minRelY, maxRelY };
}

export function ElevationProfileWidget({ trackProfile, compact = false }: IElevationProfileWidgetProps) {
  const { tr } = useI18n();
  const permille = Math.round(trackProfile.gradePermille ?? trackProfile.gradePercent * 10);
  const thermal = trackProfile.brakeThermal;
  const tempC = Math.round(thermal?.discTempC ?? 38);
  const regenPct = Math.round(thermal?.regenSharePercent ?? 0);
  const inVistulaNow = Boolean(thermal?.inVistulaDip);
  const hasVistulaAhead = inVistulaNow || (trackProfile.elevationAhead ?? []).some((s) => s.gradePermille <= -28);
  const { linePath, areaPath } = buildElevationPath(trackProfile);

  const gradeArrow = permille <= -3 ? '↓' : permille >= 3 ? '↑' : '→';
  const gradeColor = permille <= -20 ? 'text-rose-400' : permille >= 20 ? 'text-amber-300' : 'text-sky-300';
  const tempColor = thermal?.overheatActive
    ? 'text-rose-400 border-rose-500/60 bg-rose-950/70'
    : thermal?.warningActive
      ? 'text-amber-300 border-amber-500/50 bg-amber-950/60'
      : 'text-slate-300 border-slate-700/80 bg-slate-900/80';

  return (
    <div
      data-testid="elevation-profile-widget"
      className={`rounded-lg border border-slate-700/80 bg-[#080d16]/95 px-1.5 py-1 flex flex-col gap-1 shrink-0 ${compact ? 'w-[126px]' : 'w-[164px]'}`}
    >
      <div className="flex items-center justify-between gap-1">
        <span className="text-[9px] font-mono-tabular uppercase tracking-wide text-slate-400 whitespace-nowrap">
          {inVistulaNow ? (
            <span className="text-cyan-200 font-bold">{tr('WISŁA', 'VISTULA')}</span>
          ) : hasVistulaAhead ? (
            <span className="text-cyan-300 font-bold">{tr('↓ WISŁA', '↓ RIVER')}</span>
          ) : (
            tr('Profil 500m', '500m Grade')
          )}
        </span>
        <span className={`font-mono-tabular text-[11px] font-bold whitespace-nowrap ${gradeColor}`} data-testid="hud-grade-permille">
          {gradeArrow}{Math.abs(permille)}‰
        </span>
      </div>

      <svg viewBox="0 0 140 38" className="w-full h-8 rounded bg-slate-950/90 border border-slate-800/80" aria-hidden="true">
        {hasVistulaAhead && (
          <rect x="0" y="0" width="140" height="8" fill="rgba(6, 182, 212, 0.16)" />
        )}
        <path d={areaPath} fill={inVistulaNow ? 'rgba(16, 185, 129, 0.22)' : 'rgba(56, 189, 248, 0.18)'} />
        <path d={linePath} fill="none" stroke={inVistulaNow ? '#34d399' : '#38bdf8'} strokeWidth="2" />
        <circle cx="4" cy="20" r="2.8" fill="#f5c71a" />
      </svg>

      <div className="flex items-center justify-between gap-1 text-[9px] font-mono-tabular">
        <span className={`px-1 py-0.5 rounded border font-bold whitespace-nowrap ${tempColor}`} data-testid="hud-brake-temp">
          {tr('Tarcze', 'Disc')} {tempC}°C
        </span>
        <span className="text-emerald-300 font-semibold whitespace-nowrap">
          {regenPct > 5 ? `R${regenPct}%` : `${Math.round(trackProfile.elevationM)}m`}
        </span>
      </div>
    </div>
  );
}
