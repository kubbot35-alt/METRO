import {
  CAB_RADIO_CHANNELS,
  getCabRadioActionsForChannel,
  type CabRadioActionId,
  type CabRadioChannelId,
} from '../domain/cabRadioCatalog';
import type { ISimulationSnapshot } from '../domain/types';
import { useI18n } from '../i18n/LanguageContext';

interface ICabRadioPanelProps {
  readonly snapshot: ISimulationSnapshot;
  readonly onSelectChannel: (channel: CabRadioChannelId) => void;
  readonly onTransmit: (actionId: CabRadioActionId) => void;
  readonly onClose: () => void;
}

export function CabRadioPanel({ snapshot, onSelectChannel, onTransmit, onClose }: ICabRadioPanelProps) {
  const { tr } = useI18n();
  const radio = snapshot.cabRadio;
  if (!radio) return null;
  const activeChannelSpec = CAB_RADIO_CHANNELS.find((c) => c.id === radio.activeChannel) ?? CAB_RADIO_CHANNELS[0];
  const actions = getCabRadioActionsForChannel(radio.activeChannel);
  const lastTx = radio.lastTransmission;

  return (
    <aside
      data-testid="cab-radio-panel"
      className="fixed right-3 top-14 sm:top-16 z-30 w-[332px] max-w-[94vw] rounded-xl border-2 border-cyan-500/75 bg-[#09111d]/96 text-slate-100 shadow-2xl pointer-events-auto overflow-hidden"
    >
      <div className="flex items-center justify-between px-3 py-2 bg-[#0e1a2b] border-b border-cyan-500/35">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-block w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
          <span className="text-[11px] font-mono-tabular font-bold tracking-wider text-cyan-300 uppercase truncate">
            {tr('RADIOTELEFON KABINOWY', 'CAB RADIO TRANSCEIVER')}
          </span>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[10px] font-mono-tabular font-bold px-1.5 py-0.5 rounded bg-slate-900 border border-cyan-500/40 text-cyan-200">
            {activeChannelSpec.freqLabel}
          </span>
          <button
            type="button"
            data-testid="cab-radio-close-btn"
            onClick={onClose}
            className="text-xs font-mono-tabular font-bold text-slate-300 hover:text-white px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 cursor-pointer"
          >
            ✕
          </button>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-1 p-2 bg-[#070d16] border-b border-slate-800">
        {CAB_RADIO_CHANNELS.map((ch) => {
          const active = ch.id === radio.activeChannel;
          return (
            <button
              key={ch.id}
              type="button"
              data-testid={`cab-radio-ch-${ch.id}`}
              onClick={() => onSelectChannel(ch.id)}
              className={`px-1.5 py-1.5 rounded-lg border text-center cursor-pointer transition-colors ${
                active
                  ? 'bg-cyan-600/30 border-cyan-400 text-cyan-100 font-bold'
                  : 'bg-slate-900/90 border-slate-700/80 text-slate-400 hover:text-slate-100 hover:border-slate-500'
              }`}
            >
              <div className="text-[10px] font-mono-tabular font-bold">{ch.code}</div>
              <div className="text-[9px] truncate">{tr(ch.shortNamePl, ch.shortNameEn)}</div>
            </button>
          );
        })}
      </div>

      <div className="px-3 pt-2 pb-1 flex items-center justify-between text-[10px] font-mono-tabular">
        <span className="text-slate-300 font-semibold truncate">
          {tr(activeChannelSpec.namePl, activeChannelSpec.nameEn)}
        </span>
        {radio.comfortDecayShieldActive ? (
          <span className="px-1.5 py-0.5 rounded bg-emerald-950 border border-emerald-400/70 text-emerald-200 font-bold shrink-0">
            {tr('KOMFORT CHRONIONY', 'COMFORT SHIELD')} ({radio.comfortDecayShieldRemainingSec.toFixed(0)}s)
          </span>
        ) : (
          <span className="text-emerald-300 font-bold shrink-0">{tr('GOTOWY DO NADAWANIA', 'TX READY')}</span>
        )}
      </div>

      {snapshot.liveDispatchOrder?.active && (radio.activeChannel === 1 || radio.activeChannel === 2) && (
        <div data-testid="cab-radio-live-order" className="mx-2 mt-2 p-2 rounded-lg border border-amber-400/70 bg-amber-950/35 text-[10px] space-y-1">
          <div className="flex items-center justify-between font-mono-tabular font-bold text-amber-200">
            <span>{tr('AKTYWNY ROZKAZ DYSPOZYTORA', 'ACTIVE DISPATCHER ORDER')}</span>
            <span>{snapshot.liveDispatchOrder.confirmed ? tr('✓ POTWIERDZONO', '✓ CONFIRMED') : tr('WYMAGA [R]', 'CONFIRM [R]')}</span>
          </div>
          <div className="text-slate-100 leading-snug">
            {tr(snapshot.liveDispatchOrder.messagePl, snapshot.liveDispatchOrder.messageEn)}
          </div>
        </div>
      )}

      {snapshot.wtpLive?.enabled && (() => {
        const lineKey: 'M1' | 'M2' | 'M3' = snapshot.line.id === 'M2' ? 'M2' : snapshot.line.id === 'M3' ? 'M3' : 'M1';
        const wtpAlert = snapshot.wtpLive.alerts.find((a) => a.lineIds.includes(lineKey)) ?? snapshot.wtpLive.alerts[0];
        if (!wtpAlert) return null;
        const cardCls = wtpAlert.severity === 'disruption'
          ? 'border-rose-500/70 bg-rose-950/45 text-rose-100'
          : wtpAlert.severity === 'warning'
            ? 'border-amber-500/70 bg-amber-950/40 text-amber-100'
            : 'border-sky-500/60 bg-sky-950/35 text-sky-100';
        return (
          <div data-testid="cab-radio-wtp-alert" className={`mx-2 mt-2 p-2 rounded-lg border text-[10px] space-y-0.5 ${cardCls}`}>
            <div className="flex items-center justify-between font-mono-tabular font-bold">
              <span>{tr(`BIULETYN WTP [${lineKey}]`, `WTP BULLETIN [${lineKey}]`)}</span>
              <span>{wtpAlert.publishedAtLabel}</span>
            </div>
            <div className="font-semibold leading-snug">{tr(wtpAlert.titlePl, wtpAlert.titleEn)}</div>
          </div>
        );
      })()}

      <div className="p-2 space-y-1.5">
        {actions.map((act) => {
          const isUrgentTunnel =
            Boolean(snapshot.tunnelIntervention?.active && !snapshot.tunnelIntervention.dispatchReported) &&
            (act.id === 'ch1_report_tunnel_exit' || act.id === 'ch2_report_tunnel_exit');
          const isUrgentSom =
            snapshot.stationDuty?.activeTaskKind === 'unattended_luggage' &&
            snapshot.stationDuty.taskStage === 'perimeter_set' &&
            act.id === 'som_report_luggage_occ';
          const urgent = isUrgentTunnel || isUrgentSom;
          return (
            <button
              key={act.id}
              type="button"
              data-testid={`cab-radio-tx-${act.id}`}
              onClick={() => onTransmit(act.id)}
              className={`w-full text-left px-2.5 py-2 rounded-lg border cursor-pointer transition-colors ${
                urgent
                  ? 'border-amber-400 bg-amber-950/55 hover:bg-amber-900/65'
                  : 'border-slate-700/90 bg-[#101c2e] hover:border-cyan-400/80 hover:bg-[#15253d]'
              }`}
            >
              <div className={`text-[11px] font-bold leading-snug ${urgent ? 'text-amber-100' : 'text-slate-100'}`}>
                {tr(act.labelPl, act.labelEn)}
              </div>
              {(act.effectBadgePl || act.effectBadgeEn) && (
                <div className={`text-[10px] leading-tight mt-0.5 ${urgent ? 'text-amber-200' : 'text-cyan-200/85'}`}>
                  {tr(act.effectBadgePl ?? '', act.effectBadgeEn ?? '')}
                </div>
              )}
            </button>
          );
        })}
      </div>

      {lastTx && (
        <div data-testid="cab-radio-last-tx" className="px-3 py-2 bg-[#060c14] border-t border-slate-800 space-y-1">
          <div className="text-[9px] font-mono-tabular uppercase tracking-wider text-cyan-400 font-bold">
            CH {lastTx.channel} · {tr('OSTATNIA ŁĄCZNOŚĆ', 'LAST TRANSMISSION')}
          </div>
          <div className="text-[11px] text-slate-200 leading-snug">
            “{tr(lastTx.txPl, lastTx.txEn)}”
          </div>
          <div className="text-[10px] text-emerald-300 font-mono-tabular leading-snug">
            ↳ {tr(lastTx.replyPl, lastTx.replyEn)}
          </div>
        </div>
      )}
    </aside>
  );
}
