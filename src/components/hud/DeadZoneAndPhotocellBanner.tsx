import type { ISimulationSnapshot } from '../../domain/types';
import { useI18n } from '../../i18n/LanguageContext';

interface IDeadZoneAndPhotocellBannerProps {
  readonly snapshot: ISimulationSnapshot;
  readonly onCloseWsBreaker: () => void;
  readonly onOpenCabRadio: () => void;
}

function renderDeadZoneAlert(
  snapshot: ISimulationSnapshot,
  onCloseWsBreaker: () => void,
  tr: (pl: string, en: string) => string,
) {
  const dz = snapshot.deadZone;
  if (!dz) return null;
  if (dz.breakerTripped) {
    return (
      <div data-testid="dead-zone-ws-banner" className="pointer-events-auto flex items-center gap-2.5 px-3.5 py-1.5 rounded border-2 border-rose-500 bg-[#2a0a10] text-rose-100 text-[11px] font-mono-tabular font-bold shadow-lg">
        <span>
          {tr('WYBITY WS (0V) · Ustaw nastawnik na 0 i załącz WS (pulpit 3D / TCMS [T])', 'WS BREAKER TRIPPED (0V) · Set lever to 0 and close WS (3D desk / TCMS [T])')}
        </span>
        {dz.canCloseBreaker && (
          <button
            type="button"
            data-testid="hud-close-ws-btn"
            onClick={onCloseWsBreaker}
            className="px-2.5 py-0.5 rounded bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold cursor-pointer"
          >
            {tr('ZAŁĄCZ WS', 'CLOSE WS')}
          </button>
        )}
      </div>
    );
  }
  if (dz.activeZone) {
    return (
      <div data-testid="dead-zone-active-banner" className="pointer-events-none px-3.5 py-1 rounded border border-amber-400 bg-[#241908] text-amber-200 text-[11px] font-mono-tabular font-bold shadow-lg">
        {tr('STREFA MARTWA 3. SZYNY (0V) · WYBIEG', '3RD RAIL DEAD ZONE (0V) · COASTING')}
      </div>
    );
  }
  if (dz.upcomingZone && dz.upcomingDistanceM !== null && dz.upcomingDistanceM <= 180) {
    const dist = Math.round(dz.upcomingDistanceM);
    return (
      <div data-testid="dead-zone-upcoming-banner" className="pointer-events-none px-3 py-1 rounded border border-sky-400/80 bg-[#0b1929] text-sky-100 text-[11px] font-mono-tabular font-bold shadow-md">
        {tr(
          `Izolator 750V (We8a) za ${dist} m — zdejmij moc na 0!`,
          `750V Section Insulator (We8a) in ${dist} m — coast at 0!`,
        )}
      </div>
    );
  }
  return null;
}

export function DeadZoneAndPhotocellBanner({ snapshot, onCloseWsBreaker, onOpenCabRadio }: IDeadZoneAndPhotocellBannerProps) {
  const { tr } = useI18n();
  if (snapshot.gameMode === 'passenger' || snapshot.gameMode === 'trainspotting' || snapshot.gameMode === 'station_duty') {
    return null;
  }
  const dzNode = renderDeadZoneAlert(snapshot, onCloseWsBreaker, tr);
  const showPhoto = Boolean(snapshot.doorFault.photocellBlocked && snapshot.doorState === 'open');
  if (!dzNode && !showPhoto) return null;
  const carNum = snapshot.doorFault.blockedCarNumber ?? 3;
  const topClass = snapshot.feedback ? 'top-[138px]' : 'top-[100px]';
  return (
    <div className={`fixed ${topClass} left-1/2 -translate-x-1/2 z-20 flex flex-col items-center gap-1.5 pointer-events-none transition-all`}>
      {dzNode}
      {showPhoto && (
        <div data-testid="photocell-door-banner" className="pointer-events-auto flex items-center gap-2.5 px-3.5 py-1.5 rounded border-2 border-amber-400 bg-[#241606] text-amber-100 text-[11px] font-mono-tabular font-bold shadow-lg">
          <span>
            {tr(
              `FOTOKOMÓRKA DRZWI (Wagon #${carNum}) · Nadaj PA [R · CH4] „Odsunąć się od drzwi”`,
              `DOOR PHOTOCELL BLOCKED (Car #${carNum}) · Broadcast PA [R · CH4] "Stand clear"`,
            )}
          </span>
          <button
            type="button"
            data-testid="hud-open-radio-pa-btn"
            onClick={onOpenCabRadio}
            className="px-2 py-0.5 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold cursor-pointer"
          >
            {tr('RADIO [R]', 'RADIO [R]')}
          </button>
        </div>
      )}
    </div>
  );
}
