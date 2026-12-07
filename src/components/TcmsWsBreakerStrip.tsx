import type { IThirdRailDeadZoneState } from '../domain/thirdRailDeadZoneSystem';
import { useI18n } from '../i18n/LanguageContext';

interface ITcmsWsBreakerStripProps {
  readonly deadZone?: IThirdRailDeadZoneState;
  readonly onCloseWsBreaker?: () => void;
}

function getWsStatusVisuals(deadZone: IThirdRailDeadZoneState | undefined, tr: (pl: string, en: string) => string) {
  if (deadZone?.breakerTripped) {
    return {
      container: 'bg-rose-950/85 border-rose-500',
      badge: 'bg-rose-600 text-white',
      badgeText: tr('WS WYBITY · 0V', 'WS TRIPPED · 0V'),
      hint: deadZone.canCloseBreaker
        ? tr('Nastawnik w 0 — kliknij ZAŁĄCZ WS lub przycisk WS na pulpicie 3D.', 'Lever at 0 — click CLOSE WS or press WS button on the 3D desk.')
        : tr('Ustaw nastawnik w pozycję 0 i opuść strefę martwą, aby załączyć WS.', 'Set master controller to 0 and exit dead zone to close WS.'),
    };
  }
  if (deadZone?.activeZone) {
    return {
      container: 'bg-amber-950/85 border-amber-400',
      badge: 'bg-amber-500 text-slate-950',
      badgeText: tr('STREFA MARTWA 750V', '750V DEAD ZONE'),
      hint: tr('Przerwa w 3. szynie (0V) — jedź wybiegiem bez zadawania mocy.', '3rd rail gap (0V) — coast through with lever at neutral.'),
    };
  }
  const upDist = deadZone?.upcomingDistanceM;
  return {
    container: 'bg-[#0e1622] border-slate-700',
    badge: 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40',
    badgeText: tr('WS ZAŁĄCZONY · 750V', 'WS CLOSED · 750V'),
    hint: deadZone?.upcomingZone && upDist !== null && upDist !== undefined && upDist <= 260
      ? tr(`Izolator sekcyjny za ${Math.round(upDist)} m — zdejmij moc na 0.`, `Section insulator in ${Math.round(upDist)} m — coast at 0.`)
      : tr('Obwód główny 750V DC załączony. Przejazdy wybiegiem: +25 pkt.', '750V DC main circuit closed. Clean coasting pass: +25 pts.'),
  };
}

export function TcmsWsBreakerStrip({ deadZone, onCloseWsBreaker }: ITcmsWsBreakerStripProps) {
  const { tr } = useI18n();
  const vis = getWsStatusVisuals(deadZone, tr);
  const canClose = Boolean(deadZone?.breakerTripped && deadZone.canCloseBreaker && onCloseWsBreaker);
  return (
    <div data-testid="tcms-ws-strip" className={`rounded border px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${vis.container}`}>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className={`px-2 py-0.5 rounded text-[10px] font-mono-tabular font-bold uppercase ${vis.badge}`}>
          {vis.badgeText}
        </span>
        <span className="font-mono-tabular text-[11px] text-slate-200">{vis.hint}</span>
      </div>
      {deadZone?.breakerTripped && (
        <button
          type="button"
          data-testid="tcms-close-ws-btn"
          disabled={!canClose}
          onClick={onCloseWsBreaker}
          className={`px-3 py-1 rounded border text-[11px] font-mono-tabular font-bold shrink-0 transition-colors ${canClose ? 'bg-emerald-400 hover:bg-emerald-300 border-emerald-200 text-slate-950 cursor-pointer' : 'bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed'}`}
        >
          {tr('ZAŁĄCZ WS (750V)', 'CLOSE WS BREAKER (750V)')}
        </button>
      )}
    </div>
  );
}
