import type { IWtpLiveSnapshot } from '../../domain/wtp/wtpTypes';
import { useI18n } from '../../i18n/LanguageContext';

interface IWtpOccBulletinPanelProps {
  readonly wtpLive?: IWtpLiveSnapshot;
}

export function WtpOccBulletinPanel({ wtpLive }: IWtpOccBulletinPanelProps) {
  const { tr } = useI18n();
  if (!wtpLive) return null;

  const badgeCls = !wtpLive.enabled
    ? 'border-slate-700 bg-slate-900 text-slate-400'
    : wtpLive.status === 'online'
      ? 'border-emerald-400/70 bg-emerald-950/80 text-emerald-200'
      : wtpLive.status === 'hybrid_cache'
        ? 'border-amber-400/70 bg-amber-950/80 text-amber-200'
        : 'border-sky-400/70 bg-sky-950/80 text-sky-200';

  const statusText = !wtpLive.enabled
    ? tr('WTP SYNC WYŁ. (MODEL)', 'WTP SYNC OFF (MODEL)')
    : wtpLive.status === 'online'
      ? 'ONLINE (WTP LIVE)'
      : wtpLive.status === 'hybrid_cache'
        ? tr('TRYB HYBRYDOWY', 'HYBRID CACHE')
        : tr('OFFLINE FALLBACK (MODEL WTP)', 'OFFLINE FALLBACK (WTP MODEL)');

  return (
    <section
      data-testid="occ-wtp-bulletin-panel"
      className="mb-3 rounded-lg border border-sky-500/45 bg-[#07111e] p-2.5 space-y-2"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[10.5px] font-mono-tabular uppercase tracking-[0.16em] text-sky-300 font-bold">
            {tr('Biuletyn WTP Live · Warszawa', 'WTP Live Bulletin · Warsaw')}
          </span>
          <span className={`px-2 py-0.5 rounded border text-[9.5px] font-mono-tabular font-bold ${badgeCls}`}>
            {statusText}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 font-mono-tabular text-[10.5px]">
          {wtpLive.lineStatuses.map((ls) => (
            <span
              key={ls.lineId}
              className={`px-2 py-0.5 rounded border font-bold ${
                ls.state === 'disrupted'
                  ? 'border-rose-500/70 bg-rose-950/75 text-rose-200'
                  : ls.state === 'minor'
                    ? 'border-amber-500/70 bg-amber-950/75 text-amber-200'
                    : 'border-emerald-500/50 bg-emerald-950/60 text-emerald-200'
              }`}
            >
              {ls.lineId}: {ls.headwayLabel} · {tr(ls.labelPl, ls.labelEn)}
            </span>
          ))}
          <span className="text-slate-400">
            {tr('Zegar WAW:', 'WAW:')} <strong className="text-slate-200">{wtpLive.warsawClockLabel}</strong>
          </span>
        </div>
      </div>

      {wtpLive.alerts.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5">
          {wtpLive.alerts.slice(0, 2).map((alert) => (
            <div
              key={alert.id}
              className={`rounded border px-2.5 py-1.5 text-[11px] leading-snug ${
                alert.severity === 'disruption'
                  ? 'border-rose-500/65 bg-rose-950/55 text-rose-100'
                  : alert.severity === 'warning'
                    ? 'border-amber-500/65 bg-amber-950/45 text-amber-100'
                    : 'border-slate-700/80 bg-slate-900/75 text-slate-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2 font-mono-tabular text-[10px] font-bold opacity-90">
                <span>[{alert.lineIds.join('/')}] {alert.stationName ?? tr('Cała linia', 'Line-wide')}</span>
                <span>{alert.publishedAtLabel}</span>
              </div>
              <div className="font-semibold mt-0.5">{tr(alert.titlePl, alert.titleEn)}</div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
