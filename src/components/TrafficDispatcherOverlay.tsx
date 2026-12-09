import { useState } from 'react';
import type { DispatcherTimeScale, DispatcherTrackDirection } from '../domain/trafficDispatcherTypes';
import type { ISimulationSnapshot, TrainModelId } from '../domain/types';
import { useI18n } from '../i18n/LanguageContext';
import { DispatcherTrackSchematic } from './hud/DispatcherTrackSchematic';
import { OccSwitchesAndSzStrip, OccTrainFleetGrid } from './hud/OccTrainControlPanel';
import { WtpOccBulletinPanel } from './hud/WtpOccBulletinPanel';

interface ITrafficDispatcherOverlayProps {
  readonly snapshot: ISimulationSnapshot;
  readonly onDispatchTrain: (direction: DispatcherTrackDirection) => void;
  readonly onDispatchReserveStp: (modelId?: TrainModelId) => void;
  readonly onToggleSignal: (signalId: number) => void;
  readonly onAuthorizeSignalSz: (signalId: number) => void;
  readonly onToggleSwitch: (switchId: string) => void;
  readonly onToggleTrainHold: (trainId: string) => void;
  readonly onDivertTrainToSiding: (trainId: string) => void;
  readonly onRouteTrainViaConnector: (trainId: string) => void;
  readonly onJumpInTrain: (trainId: string) => void;
  readonly onResolveIncident: () => void;
  readonly onSetTimeScale: (scale: DispatcherTimeScale) => void;
  readonly onFinishShift: () => void;
  readonly onReturnToTitle: () => void;
}

function formatTimer(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function TrafficDispatcherOverlay(props: ITrafficDispatcherOverlayProps) {
  const { tr } = useI18n();
  const disp = props.snapshot.trafficDispatcher;
  const [selectedTrainId, setSelectedTrainId] = useState<string | null>(disp.trains[0]?.id ?? null);
  const effectiveSelectedId = disp.trains.some((t) => t.id === selectedTrainId) ? selectedTrainId : (disp.trains[0]?.id ?? null);
  const totalLenM = props.snapshot.stations[props.snapshot.stations.length - 1]?.distanceM ?? 5000;
  const firstStation = props.snapshot.stations[0]?.name ?? 'Kabaty';
  const lastStation = props.snapshot.stations[props.snapshot.stations.length - 1]?.name ?? 'Młociny';

  return (
    <div data-testid="traffic-dispatcher-console" className="fixed inset-0 z-30 bg-[#05080f]/97 text-slate-100 flex flex-col justify-between p-3 sm:p-4 overflow-y-auto metro-scroll pointer-events-auto">
      <div>
        <div className="rounded-lg border border-slate-700/90 bg-[#0b101b] p-3 mb-3 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-[10px] font-mono-tabular uppercase tracking-[0.2em] text-amber-400">
              {tr('Centralna Dyspozytornia Ruchu OCC 2.0 · M1 + M2 + M3 Gocław + Łącznica + STP', 'Central Traffic Control OCC 2.0 · M1 + M2 + M3 Gocław + Connector + STP')}
            </p>
            <h1 className="font-display text-lg sm:text-xl font-bold text-slate-50">
              {tr('Centrala Ruchu Metra Warszawskiego — Przejmowanie Składów 3D', 'Warsaw Metro OCC Console — Live 3D Jump-In')}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2 font-mono-tabular">
            <div className="px-2.5 py-1 rounded border border-emerald-500/50 bg-[#091915]">
              <span className="text-[9.5px] text-emerald-300 block uppercase">{tr('Płynność', 'Flow')}</span>
              <span data-testid="dispatcher-flow-pct" className="text-base font-bold text-emerald-200">{disp.flowPercent}%</span>
            </div>
            <div className="px-2.5 py-1 rounded border border-cyan-500/50 bg-[#091620]">
              <span className="text-[9.5px] text-cyan-300 block uppercase">{tr('Pasażerowie', 'Passengers')}</span>
              <span data-testid="dispatcher-passengers" className="text-base font-bold text-cyan-200">{disp.passengersCarried}</span>
            </div>
            <div className="px-2.5 py-1 rounded border border-amber-500/50 bg-[#1c1509]">
              <span className="text-[9.5px] text-amber-300 block uppercase">{tr('Zmiana', 'Shift')}</span>
              <span data-testid="dispatcher-remaining-time" className="text-base font-bold text-amber-200">{formatTimer(disp.remainingShiftSec)}</span>
            </div>
            <div className="flex items-center gap-1">
              {([1, 3, 10] as const).map((sc) => (
                <button key={sc} type="button" data-testid={`dispatcher-speed-${sc}`} onClick={() => props.onSetTimeScale(sc)} className={`px-2 py-1.5 rounded text-xs font-bold cursor-pointer ${disp.timeScale === sc ? 'bg-amber-500 text-slate-950' : 'border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'}`}>
                  {sc}x
                </button>
              ))}
            </div>
            <button type="button" data-testid="dispatcher-finish-btn" onClick={props.onFinishShift} className="px-3 py-1.5 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-display font-bold text-xs cursor-pointer">
              {tr('Zakończ zmianę', 'End Shift')}
            </button>
            <button type="button" data-testid="dispatcher-exit-btn" onClick={props.onReturnToTitle} className="px-2.5 py-1.5 rounded border border-slate-700 bg-slate-900 hover:bg-slate-800 text-xs text-slate-300 cursor-pointer">
              {tr('Menu', 'Menu')}
            </button>
          </div>
        </div>

        <WtpOccBulletinPanel wtpLive={props.snapshot.wtpLive} />

        {disp.activeIncident && (
          <div data-testid="dispatcher-incident-banner" className="mb-3 rounded-lg border-2 border-rose-500 bg-rose-950/90 p-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-mono-tabular font-bold text-rose-200">{tr(disp.activeIncident.titlePl, disp.activeIncident.titleEn)}</p>
              <p className="text-xs text-rose-100">{disp.activeIncident.stationName} ({disp.activeIncident.stationCode})</p>
            </div>
            <button type="button" data-testid="dispatcher-resolve-incident-btn" onClick={props.onResolveIncident} className="px-3.5 py-1.5 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 font-mono-tabular font-bold text-xs cursor-pointer">
              {tr(disp.activeIncident.actionLabelPl, disp.activeIncident.actionLabelEn)}
            </button>
          </div>
        )}

        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#090e17] p-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" data-testid="dispatcher-spawn-forward" disabled={disp.forwardDispatchCooldownSec > 0} onClick={() => props.onDispatchTrain('forward')} className="px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 disabled:opacity-45 text-white font-display font-bold text-xs cursor-pointer">
              {tr(`+ Tor 1 ▶ (${firstStation})`, `+ Track 1 ▶ (${firstStation})`)}
            </button>
            <button type="button" data-testid="dispatcher-spawn-reverse" disabled={disp.reverseDispatchCooldownSec > 0} onClick={() => props.onDispatchTrain('reverse')} className="px-3 py-1.5 rounded bg-sky-600 hover:bg-sky-500 disabled:opacity-45 text-white font-display font-bold text-xs cursor-pointer">
              {tr(`+ Tor 2 ◀ (${lastStation})`, `+ Track 2 ◀ (${lastStation})`)}
            </button>
            <button type="button" data-testid="occ-dispatch-stp-reserve" onClick={() => props.onDispatchReserveStp('alstom')} className="px-3 py-1.5 rounded bg-amber-500/20 border border-amber-400/70 hover:bg-amber-500/35 text-amber-200 font-display font-bold text-xs cursor-pointer">
              {tr('+ Rezerwa STP Kabaty (Alstom 98B)', '+ STP Kabaty Reserve (Alstom 98B)')}
            </button>
          </div>
          <span className="text-xs font-mono-tabular text-slate-300">
            {tr('Takt:', 'Headway:')} {disp.headwayRegularityPercent}% · {tr('Składy:', 'Trains:')} {disp.trains.length} · {tr('Rezerwa STP:', 'STP Reserve:')} {disp.reserveStpCount}
          </span>
        </div>

        <OccSwitchesAndSzStrip
          switches={disp.switches}
          signals={disp.signals}
          onToggleSwitch={props.onToggleSwitch}
          onAuthorizeSignalSz={props.onAuthorizeSignalSz}
        />

        <DispatcherTrackSchematic
          stations={props.snapshot.stations}
          totalLengthM={totalLenM}
          signals={disp.signals}
          switches={disp.switches}
          trains={disp.trains}
          selectedTrainId={effectiveSelectedId}
          onToggleSignal={props.onToggleSignal}
          onToggleSwitch={props.onToggleSwitch}
          onSelectTrain={setSelectedTrainId}
        />

        <OccTrainFleetGrid
          trains={disp.trains}
          selectedTrainId={effectiveSelectedId}
          stations={props.snapshot.stations}
          onSelectTrain={setSelectedTrainId}
          onToggleTrainHold={props.onToggleTrainHold}
          onDivertToSiding={props.onDivertTrainToSiding}
          onRouteViaConnector={props.onRouteTrainViaConnector}
          onJumpInTrain={props.onJumpInTrain}
        />
      </div>
    </div>
  );
}
