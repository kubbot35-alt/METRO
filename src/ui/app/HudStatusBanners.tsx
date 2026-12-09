import type { IDepotZoneState } from '../../domain/depotHallSystem';
import type { IFullShiftState } from '../../domain/fullShiftSystem';
import type { IPowerOutageState } from '../../domain/tunnelTechnicalEvents';
import type { IMetroGameController } from '../hooks/useMetroGame';
import { useI18n } from '../i18n';

export function ReturnToOccButton({ active, trainCode, onReturnToOcc }: { readonly active?: boolean; readonly trainCode?: string | null; readonly onReturnToOcc: () => void }) {
  const { tr } = useI18n();
  if (!active) return null;
  return (
    <button
      type="button"
      data-testid="return-to-occ-btn"
      onClick={onReturnToOcc}
      className="fixed top-[66px] left-3 z-30 pointer-events-auto px-3.5 py-1.5 rounded-md border-2 border-[#f5c71a] bg-[#161209]/95 hover:bg-[#f5c71a] text-[#f5c71a] hover:text-slate-950 font-display font-bold text-xs shadow-2xl cursor-pointer transition-colors"
    >
      {tr(`← Powrót do OCC (${trainCode ?? '3D'})`, `← Return to OCC (${trainCode ?? '3D'})`)}
    </button>
  );
}

export function HudModeToastPill({ text }: { readonly text: string | null }) {
  if (!text) return null;
  return (
    <div role="status" data-testid="hud-mode-toast" className="fixed top-14 left-1/2 -translate-x-1/2 z-30 pointer-events-none px-4 py-1.5 rounded-full metro-glass-hud border-[#f5c71a]/75 text-[#f5c71a] text-xs font-mono-tabular font-bold shadow-2xl">
      {text}
    </div>
  );
}

export function DepotZoneBanner({ depotZone, depotId }: { readonly depotZone: IDepotZoneState; readonly depotId?: string }) {
  const { tr } = useI18n();
  if (!depotZone.inHall && !depotZone.inTurnout && !depotZone.inWashZone) return null;
  const stpName = depotId === 'stp_karolin' ? 'STP KAROLIN' : 'STP KABATY';
  const label = depotZone.inWashZone
    ? (depotZone.washSprayActive ? tr('MYJNIA AKTYWNA (≤ 10 km/h)', 'TRAIN WASH ACTIVE (≤ 10 km/h)') : tr('STREFA MYJNI · ZWOLNIJ DO 10 km/h', 'WASH ZONE · SLOW TO 10 km/h'))
    : depotZone.inTurnout ? tr(`ROZJAZD ${stpName} · LIMIT 20 km/h`, `${stpName} TURNOUT · LIMIT 20 km/h`) : tr(`HALA ${stpName} · WYJAZD MAX 20 km/h`, `${stpName} HALL · MAX 20 km/h`);
  const style = depotZone.washSprayActive ? 'border-sky-400 bg-sky-950/90 text-sky-100' : 'border-amber-400/80 bg-[#1a1409]/92 text-amber-100';
  return <div data-testid="depot-zone-banner" className={`fixed top-[66px] left-1/2 -translate-x-1/2 z-20 pointer-events-none px-3 py-1 rounded border text-[11px] font-mono-tabular font-bold shadow-lg ${style}`}>{label}</div>;
}

export function PowerOutageBanner({ powerOutage }: { readonly powerOutage: IPowerOutageState }) {
  const { tr } = useI18n();
  if (!powerOutage.active) return null;
  return (
    <div data-testid="power-outage-banner" className="fixed top-[98px] left-1/2 -translate-x-1/2 z-20 pointer-events-none px-3.5 py-1 rounded border-2 border-rose-400 bg-rose-950/95 text-rose-100 text-[11px] font-mono-tabular font-bold shadow-lg">
      {tr(`ZANIK 750V (0V) · JAZDA Z ROZPĘDU (${powerOutage.remainingSec.toFixed(1)} s)`, `750V OUTAGE (0V) · COASTING (${powerOutage.remainingSec.toFixed(1)} s)`)}
    </div>
  );
}

export function FullShiftStageBanner({ fullShift }: { readonly fullShift: IFullShiftState }) {
  const { tr } = useI18n();
  if (!fullShift.active) return null;
  return (
    <div data-testid="full-shift-stage-banner" className="fixed top-[66px] left-3 z-20 pointer-events-none px-2.5 py-1 rounded border border-amber-400/75 bg-[#161209]/92 text-amber-100 text-[10px] font-mono-tabular shadow-md flex items-center gap-2">
      <span className="font-bold text-amber-300">{tr('PEŁNA SŁUŻBA', 'FULL SHIFT')}</span>
      <span className="text-slate-100 font-bold">{tr(fullShift.stageTitlePl, fullShift.stageTitleEn)}</span>
    </div>
  );
}

export function TunnelInterventionCabBanner({ game }: { readonly game: IMetroGameController }) {
  const { tr } = useI18n();
  const ti = game.snapshot.tunnelIntervention;
  if (!ti?.active || game.snapshot.walkAround?.active) return null;
  return (
    <div
      data-testid="tunnel-intervention-cab-banner"
      className="fixed top-[102px] left-1/2 -translate-x-1/2 z-20 pointer-events-auto rounded-lg border-2 border-amber-400 bg-[#181207]/96 px-3 py-2 shadow-2xl flex flex-wrap items-center gap-2 text-xs max-w-[92vw]"
    >
      <span className="font-mono-tabular font-bold text-amber-300">{tr('AWARIA W TUNELU:', 'TUNNEL FAULT:')}</span>
      <span className="font-display font-bold text-slate-100">{tr(ti.titlePl, ti.titleEn)}</span>
      <button
        type="button"
        onClick={game.toggleCabRadio}
        className="px-2 py-0.5 rounded bg-cyan-600 hover:bg-cyan-500 text-white text-[10.5px] font-mono-tabular font-bold cursor-pointer"
      >
        {ti.dispatchReported ? tr('✓ OCC powiadomione', '✓ OCC notified') : tr('[R] Radio OCC', '[R] OCC Radio')}
      </button>
      <button
        type="button"
        onClick={game.toggleWalkAround}
        className="px-2 py-0.5 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 text-[10.5px] font-mono-tabular font-bold cursor-pointer"
      >
        {tr('[C] Kładka ewakuacyjna', '[C] Evacuation Walkway')}
      </button>
    </div>
  );
}
