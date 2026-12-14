import { formatDeviationTime } from '../../domain/scheduleSystem';
import { getStationPlatformSide } from '../../domain/trackGeometry';
import type { ISimulationSnapshot } from '../../domain/types';
import { useI18n } from '../../i18n/LanguageContext';
import { Sop2Indicator } from '../Sop2Indicator';

interface IMinimalHudOverlayProps {
  readonly snapshot: ISimulationSnapshot;
  readonly onCycleHudMode: () => void;
  readonly onPause: () => void;
}

function MinimalTopControls({ onCycleHudMode, onPause }: { readonly onCycleHudMode: () => void; readonly onPause: () => void }) {
  const { tr } = useI18n();
  return (
    <div className="fixed top-2 right-2 sm:right-4 z-10 pointer-events-auto flex items-center gap-1.5">
      <button type="button" data-testid="hud-mode-toggle-btn" onClick={(e) => { e.currentTarget.blur(); onCycleHudMode(); }} title={tr('Ukryj / Zmień tryb HUD [H]', 'Hide / Cycle HUD mode [H]')} className="h-8 px-2.5 rounded-lg metro-glass-hud hover:border-[#f5c71a]/70 text-[#f5c71a] text-[11px] font-mono-tabular font-bold flex items-center gap-1.5 cursor-pointer">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z" /><circle cx="12" cy="12" r="3" /></svg>
        <span>[H]</span>
      </button>
      <button type="button" onClick={(e) => { e.currentTarget.blur(); onPause(); }} title={tr('Pauza [Esc]', 'Pause [Esc]')} className="w-8 h-8 rounded-lg metro-glass-hud hover:border-[#f5c71a]/70 text-slate-200 flex items-center justify-center cursor-pointer">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="6" y="4" width="4" height="16" /><rect x="14" y="4" width="4" height="16" /></svg>
      </button>
    </div>
  );
}

function MinimalSpeedCard({ snapshot }: { readonly snapshot: ISimulationSnapshot }) {
  const sig = snapshot.nextSignal?.signal;
  const code = sig?.code ?? (sig?.aspect === 'red' ? 'S1' : sig?.aspect === 'yellow' ? 'S5' : 'S2');
  const badgeTone = code === 'S1'
    ? 'bg-red-600 text-white border-red-300'
    : code === 'Ms1'
      ? 'bg-blue-600 text-white border-blue-300'
      : code === 'S5'
        ? 'bg-amber-400 text-slate-950 border-amber-200'
        : code === 'Ms2'
          ? 'bg-slate-100 text-slate-950 border-slate-300'
          : code === 'S10' || code === 'S13'
            ? 'bg-lime-400 text-slate-950 border-lime-200'
            : 'bg-emerald-500 text-slate-950 border-emerald-300';
  return (
    <div data-testid="minimal-hud-speed-card" className="pointer-events-auto metro-glass-hud rounded-xl px-3 py-2 flex items-center gap-3 shadow-2xl">
      <div className="flex items-baseline gap-1.5">
        <span className={`font-mono-tabular text-3xl font-bold leading-none ${snapshot.isOverspeeding ? 'text-[#d61f2c]' : 'text-slate-50'}`}>
          {Math.round(snapshot.kinematics.speedKmh)}
        </span>
        <div className="flex flex-col text-[10px] font-mono-tabular leading-tight">
          <span className="text-slate-400">km/h</span>
          <span className="text-[#f5c71a] font-bold">LIM {Math.round(snapshot.speedLimitKmh)}</span>
        </div>
      </div>
      <Sop2Indicator sop2={snapshot.sop2} compact />
      <span data-testid="minimal-signal-badge" className={`px-1.5 py-0.5 rounded border text-[10px] font-mono-tabular font-bold shrink-0 ${badgeTone}`}>
        {code}{sig?.designation ? ` · ${sig.designation}` : ''}
      </span>
    </div>
  );
}

function MinimalStationCard({ snapshot }: { readonly snapshot: ISimulationSnapshot }) {
  const { tr } = useI18n();
  const { currentStation, schedule } = snapshot;
  const distM = Math.round(currentStation.distanceToTargetM);
  const side = getStationPlatformSide(currentStation.station) === 'left' ? tr('◀ L [Q]', '◀ L [Q]') : tr('P [E] ▶', 'R [E] ▶');
  const delta = formatDeviationTime(schedule.deviationSec);
  return (
    <div data-testid="minimal-hud-station-card" className="pointer-events-auto metro-glass-hud rounded-xl px-3 py-2 flex items-center gap-3 shadow-2xl">
      <div className="min-w-0">
        <p className="font-display text-sm font-bold text-[#f5c71a] truncate">{currentStation.station.name}</p>
        <p className="text-[10px] font-mono-tabular text-slate-300">{side} · {delta}</p>
      </div>
      <span className={`font-mono-tabular text-base font-bold whitespace-nowrap ${currentStation.inStopZone ? 'text-emerald-300' : 'text-slate-50'}`}>
        {distM >= 0 ? `${distM} m` : `+${Math.abs(distM)} m`}
      </span>
    </div>
  );
}

export function MinimalHudOverlay({ snapshot, onCycleHudMode, onPause }: IMinimalHudOverlayProps) {
  return (
    <>
      <MinimalTopControls onCycleHudMode={onCycleHudMode} onPause={onPause} />
      <div data-testid="minimal-hud-overlay" className="fixed bottom-2.5 inset-x-3 sm:inset-x-5 z-10 pointer-events-none flex items-end justify-between gap-3">
        <MinimalSpeedCard snapshot={snapshot} />
        <MinimalStationCard snapshot={snapshot} />
      </div>
    </>
  );
}
