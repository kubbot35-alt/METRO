import { formatClockTime } from '../../domain/scheduleSystem';
import type { ICourseXpReward, ISimulationSnapshot } from '../../domain/types';
import { useI18n } from '../../i18n/LanguageContext';

interface IFullShiftReportPanelProps {
  readonly snapshot: ISimulationSnapshot;
  readonly xpReward?: ICourseXpReward | null;
}

function formatDurationMmSs(totalSec: number): string {
  const safe = Math.max(0, Math.round(totalSec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function FullShiftReportPanel({ snapshot, xpReward }: IFullShiftReportPanelProps) {
  const { tr } = useI18n();
  if (snapshot.gameMode !== 'full_shift') return null;
  const fs = snapshot.fullShift;
  const sched = snapshot.schedule;
  const punctualityPct = sched.punctualitySamples > 0
    ? Math.round(((sched.punctualArrivalsCount ?? 0) / sched.punctualitySamples) * 100)
    : 100;
  return (
    <div data-testid="full-shift-report" className="mb-4 rounded-md border-2 border-amber-400/80 bg-[#15120a]/95 p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/30 pb-2">
        <div>
          <p className="text-[10px] font-mono-tabular uppercase tracking-widest text-amber-300">
            {tr('ZBIORCZY RAPORT ZE SŁUŻBY · 3 ETAPY', 'COMPREHENSIVE SHIFT REPORT · 3 STAGES')}
          </p>
          <p className="font-display font-bold text-sm text-slate-50">
            {tr('Wieloetapowa zmiana maszynisty Metra Warszawskiego', 'Multi-Stage Warsaw Metro Driver Shift')}
          </p>
        </div>
        <span data-testid="full-shift-xp-badge" className="px-2 py-0.5 rounded bg-amber-500/25 border border-amber-400 text-amber-200 font-mono-tabular font-bold text-xs">
          {tr('BONUS SŁUŻBY +150% XP (2.5x)', 'FULL SHIFT BONUS +150% XP (2.5x)')}
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {fs.stages.map((st) => (
          <div key={st.stage} data-testid={`full-shift-stage-${st.stage}`} className={`rounded border p-2 text-xs ${st.completed ? 'border-emerald-400/70 bg-emerald-950/35 text-emerald-100' : 'border-slate-700 bg-slate-900/70 text-slate-300'}`}>
            <div className="flex items-center justify-between gap-1 font-mono-tabular font-bold text-[10px]">
              <span>{tr(st.titlePl, st.titleEn)}</span>
              <span className={st.completed ? 'text-emerald-300' : 'text-amber-300'}>
                {st.completed ? tr('ZALICZONY', 'COMPLETED') : tr('W TOKU', 'ACTIVE')}
              </span>
            </div>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1 text-center font-mono-tabular">
        <div className="rounded bg-slate-900/85 border border-slate-700/80 p-1.5">
          <p className="text-[9px] uppercase text-slate-400">{tr('Czas służby', 'Total Time')}</p>
          <p data-testid="full-shift-total-time" className="text-xs font-bold text-slate-100">{formatDurationMmSs(snapshot.elapsedTimeSec)} ({formatClockTime(sched.currentClockSec).slice(0, 5)})</p>
        </div>
        <div className="rounded bg-slate-900/85 border border-slate-700/80 p-1.5">
          <p className="text-[9px] uppercase text-slate-400">{tr('Przejechane km', 'Driven km')}</p>
          <p data-testid="full-shift-total-km" className="text-xs font-bold text-cyan-300">{fs.totalShiftDistanceKm.toFixed(2)} km</p>
        </div>
        <div className="rounded bg-slate-900/85 border border-slate-700/80 p-1.5">
          <p className="text-[9px] uppercase text-slate-400">{tr('Punktualność', 'Punctuality')}</p>
          <p data-testid="full-shift-punctuality" className="text-xs font-bold text-emerald-300">{punctualityPct}% (±{sched.averageDeviationSec.toFixed(1)}s)</p>
        </div>
        <div className="rounded bg-slate-900/85 border border-slate-700/80 p-1.5">
          <p className="text-[9px] uppercase text-slate-400">{tr('Eco-Driving', 'Eco-Driving')}</p>
          <p data-testid="full-shift-eco" className="text-xs font-bold text-emerald-300">{snapshot.ecoDriving.grade} ({snapshot.ecoDriving.ecoScorePercent}%)</p>
        </div>
        <div className="rounded bg-slate-900/85 border border-slate-700/80 p-1.5 col-span-2 sm:col-span-1">
          <p className="text-[9px] uppercase text-slate-400">{tr('Bezpieczeństwo SOP-2', 'SOP-2 Safety')}</p>
          <p data-testid="full-shift-sop2" className="text-xs font-bold text-amber-300">{fs.sop2SafetyPercent}%{xpReward ? ` · +${xpReward.gainedXp} XP` : ''}</p>
        </div>
      </div>
    </div>
  );
}
