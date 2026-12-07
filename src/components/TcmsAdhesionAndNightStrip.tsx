import type { ITcmsState } from '../domain/tcmsSystem';
import type { INightInspectionState, IWeatherState } from '../domain/types';
import { useI18n } from '../i18n/LanguageContext';

interface ITcmsAdhesionAndNightStripProps {
  readonly tcms: ITcmsState;
  readonly weather: IWeatherState;
  readonly nightInspection: INightInspectionState;
  readonly onToggleNightGrinder?: () => void;
}

export function TcmsAdhesionAndNightStrip({
  tcms,
  weather,
  nightInspection,
  onToggleNightGrinder,
}: ITcmsAdhesionAndNightStripProps) {
  const { tr } = useI18n();
  const mu = weather.frictionMu ?? 0.32;
  const sandPct = Math.round(weather.sandLevelPercent ?? 100);
  const motorCurrentA = tcms.motorCurrentA ?? 0;
  const rpmSpike = tcms.motorRpmSpikePct ?? 0;
  const axleSlip = Boolean(tcms.axleSlipActive);
  const wspActive = Boolean(tcms.wspActive);
  const lowMu = mu < 0.22;

  return (
    <div className="space-y-2">
      <div data-testid="tcms-adhesion-strip" className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        <div className={`rounded border p-2 ${axleSlip ? 'bg-amber-950/85 border-amber-400 animate-pulse' : 'bg-[#0f1722] border-slate-700'}`}>
          <div className="flex items-center justify-between text-[10px] font-mono-tabular uppercase text-slate-400">
            <span>{tr('PRĄD SILNIKÓW · POŚLIZG', 'TRACTION CURRENT · SLIP')}</span>
            {axleSlip && <span className="px-1 rounded bg-amber-400 text-slate-950 font-bold">+{rpmSpike}% RPM</span>}
          </div>
          <div data-testid="tcms-motor-current" className={`text-sm font-mono-tabular font-bold mt-0.5 ${axleSlip ? 'text-amber-300' : 'text-emerald-300'}`}>
            {motorCurrentA} A {axleSlip ? tr('· POŚLIZG OSI!', '· AXLE SLIP!') : tr('· OK', '· NOMINAL')}
          </div>
        </div>

        <div className={`rounded border p-2 ${wspActive ? 'bg-orange-950/85 border-orange-400 animate-pulse' : lowMu ? 'bg-amber-950/60 border-amber-500/60' : 'bg-[#0f1722] border-slate-700'}`}>
          <div className="flex items-center justify-between text-[10px] font-mono-tabular uppercase text-slate-400">
            <span>{tr('PRZYCZEPNOŚĆ ', 'ADHESION ')}<span className="normal-case">μ</span> · WSP</span>
            <span className={`px-1 rounded text-[9px] font-bold ${wspActive ? 'bg-orange-400 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>
              {wspActive ? tr('WSP AKTYWNY', 'WSP ACTIVE') : tr('WSP GOTOWY', 'WSP STANDBY')}
            </span>
          </div>
          <div data-testid="tcms-adhesion-mu" className={`text-sm font-mono-tabular font-bold mt-0.5 ${lowMu ? 'text-amber-300' : 'text-cyan-300'}`}>
            μ = {mu.toFixed(2)} {weather.wetRailsActive ? tr('(ŚLISKA SZYNA)', '(WET/SLIPPERY)') : tr('(SUCHA SZYNA)', '(DRY RAIL)')}
          </div>
        </div>

        <div className={`rounded border p-2 ${sandPct <= 10 ? 'bg-rose-950/80 border-rose-500' : 'bg-[#0f1722] border-slate-700'}`}>
          <div className="flex items-center justify-between text-[10px] font-mono-tabular uppercase text-slate-400">
            <span>{tr('ZAPAS PIASKU [P]', 'SAND RESERVE [P]')}</span>
            <span data-testid="tcms-sand-percent" className={`font-bold ${sandPct <= 10 ? 'text-rose-300' : 'text-amber-300'}`}>{sandPct}%</span>
          </div>
          <div className="w-full h-2 bg-slate-800 rounded overflow-hidden mt-1.5">
            <div className={`h-full transition-all ${sandPct <= 10 ? 'bg-rose-500' : 'bg-amber-400'}`} style={{ width: `${Math.max(0, Math.min(100, sandPct))}%` }} />
          </div>
          <div className="text-[9.5px] font-mono-tabular text-slate-400 mt-1">
            {sandPct <= 0 ? tr('PUSTY — uzupełnij w STP Kabaty', 'EMPTY — refill at STP Kabaty') : tr('Uzupełnianie: hala STP Kabaty', 'Refill: STP Kabaty depot hall')}
          </div>
        </div>
      </div>

      {nightInspection.active && (
        <div data-testid="tcms-night-service-strip" className="rounded border border-orange-500/60 bg-[#1f1208]/95 p-2.5 flex flex-wrap items-center justify-between gap-2 text-xs font-mono-tabular">
          <div className="space-y-0.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-1.5 py-0.5 rounded bg-orange-500/25 border border-orange-400 text-orange-200 text-[10px] font-bold">
                {tr('SERWIS NOCNY · MAX 40 km/h', 'NIGHT SERVICE · MAX 40 km/h')}
              </span>
              {nightInspection.adjacentThirdRailDeenergized && (
                <span className="px-1.5 py-0.5 rounded bg-rose-950 border border-rose-500/70 text-rose-200 text-[10px] font-bold">
                  {tr('3. SZYNA TORU SĄSIEDNIEGO: WYŁ. (0V)', 'ADJACENT 3RD RAIL: DE-ENERGIZED (0V)')}
                </span>
              )}
            </div>
            <div className="text-[11px] text-orange-100">
              {tr(
                `Postęp szlifowania szyn: ${nightInspection.overallGrindingPercent ?? 0}% (${nightInspection.grindingZonesCompletedCount ?? 0}/${nightInspection.grindingZones?.length ?? 0} stref)`,
                `Rail grinding progress: ${nightInspection.overallGrindingPercent ?? 0}% (${nightInspection.grindingZonesCompletedCount ?? 0}/${nightInspection.grindingZones?.length ?? 0} zones)`,
              )}
            </div>
          </div>
          {onToggleNightGrinder && (
            <button
              type="button"
              data-testid="tcms-grinder-toggle-btn"
              onClick={onToggleNightGrinder}
              className={`px-3 py-1.5 rounded border text-xs font-bold cursor-pointer ${nightInspection.grinderEnabled ? 'bg-amber-400 border-amber-200 text-slate-950' : 'bg-slate-800 hover:bg-slate-700 border-orange-400/60 text-orange-200'}`}
            >
              {nightInspection.grinderEnabled ? tr('SZLIFIERKA AKTYWNA [G]', 'GRINDER ACTIVE [G]') : tr('WŁĄCZ SZLIFIERKĘ [G]', 'ENABLE GRINDER [G]')}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
