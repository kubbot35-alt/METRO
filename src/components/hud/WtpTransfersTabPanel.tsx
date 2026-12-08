import { buildSurfaceTransfersForStation, getWarsawDateTimeParts } from '../../domain/wtp/wtpScheduleModel';
import { findWtpTransferHub, normalizeStationKey } from '../../domain/wtp/wtpStationCatalog';
import type { IWtpLiveSnapshot } from '../../domain/wtp/wtpTypes';
import { useI18n } from '../../i18n/LanguageContext';

interface IWtpTransfersTabPanelProps {
  readonly stationName: string;
  readonly lineId: string;
  readonly wtpLive?: IWtpLiveSnapshot;
  readonly onClose: () => void;
}

export function WtpTransfersTabPanel({ stationName, lineId, wtpLive, onClose }: IWtpTransfersTabPanelProps) {
  const { tr } = useI18n();
  const lineKey: 'M1' | 'M2' | 'M3' = lineId === 'M2' ? 'M2' : lineId === 'M3' ? 'M3' : 'M1';
  const normKey = normalizeStationKey(stationName);
  const hub = findWtpTransferHub(stationName);
  const departures = wtpLive?.transfersByStation[normKey]
    ?? buildSurfaceTransfersForStation(stationName, getWarsawDateTimeParts());
  const hw = wtpLive?.headwaysByLine[lineKey];
  const alert = wtpLive?.enabled
    ? (wtpLive.alerts.find((a) => a.lineIds.includes(lineKey)) ?? wtpLive.alerts[0] ?? null)
    : null;

  const statusTag = !wtpLive?.enabled
    ? tr('PODGLĄD', 'PREVIEW')
    : wtpLive.status === 'online'
      ? 'WTP LIVE'
      : wtpLive.status === 'hybrid_cache'
        ? 'CACHE'
        : 'MODEL WTP';

  return (
    <div
      data-testid="hud-wtp-transfers-panel"
      className="w-[300px] max-w-[90vw] rounded-lg border border-sky-500/60 bg-[#08101c]/96 text-slate-100 shadow-2xl p-2.5 space-y-2 pointer-events-auto"
    >
      <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-1.5">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="px-1.5 py-0.5 rounded bg-sky-500/20 border border-sky-400/50 text-[9.5px] font-mono-tabular font-bold text-sky-200">
              {statusTag}
            </span>
            <span className="text-[10.5px] font-mono-tabular font-bold text-amber-300">
              {lineKey}: {hw?.headwayLabel ?? '4 min'}
            </span>
          </div>
          <div className="font-display text-xs font-bold text-white truncate mt-0.5">
            {tr('Przesiadki:', 'Transfers:')} {stationName}
          </div>
          {hub && (
            <div className="text-[9.5px] text-slate-400 truncate">
              {tr(hub.hubLabelPl, hub.hubLabelEn)}
            </div>
          )}
        </div>
        <button
          type="button"
          data-testid="hud-wtp-transfers-close"
          onClick={onClose}
          className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] font-mono-tabular text-slate-300 cursor-pointer shrink-0"
        >
          ✕
        </button>
      </div>

      {alert && (
        <div
          className={`rounded border px-2 py-1 text-[10px] leading-snug ${
            alert.severity === 'disruption'
              ? 'border-rose-500/60 bg-rose-950/60 text-rose-200'
              : alert.severity === 'warning'
                ? 'border-amber-500/60 bg-amber-950/60 text-amber-200'
                : 'border-sky-500/40 bg-sky-950/40 text-sky-200'
          }`}
        >
          <span className="font-mono-tabular font-bold mr-1">[{alert.publishedAtLabel}]</span>
          {tr(alert.titlePl, alert.titleEn)}
        </div>
      )}

      {departures.length === 0 ? (
        <p className="text-[11px] text-slate-400 py-2 text-center">
          {tr('Przystanek lokalny — brak głównego węzła przesiadkowego.', 'Local stop — no major surface transfer hub.')}
        </p>
      ) : (
        <div className="space-y-1">
          {departures.slice(0, 5).map((dep, idx) => {
            const modeBadgeCls = dep.mode === 'tram'
              ? 'bg-rose-600 text-white'
              : dep.mode === 'skm'
                ? 'bg-blue-600 text-white'
                : 'bg-amber-500 text-slate-950';
            return (
              <div
                key={`${dep.line}-${dep.destination}-${idx}`}
                className="flex items-center justify-between gap-2 rounded bg-slate-900/85 border border-slate-800 px-2 py-1 text-[11px]"
              >
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className={`px-1.5 py-0.5 rounded font-mono-tabular text-[10px] font-bold shrink-0 ${modeBadgeCls}`}>
                    {dep.line}
                  </span>
                  <span className="text-slate-100 truncate">{dep.destination}</span>
                </div>
                <span className={`font-mono-tabular font-bold shrink-0 ${dep.etaMin <= 2 ? 'text-emerald-300' : 'text-amber-200'}`}>
                  {dep.etaMin} min
                </span>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
