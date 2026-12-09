import type { ISimulationSnapshot } from '../domain/types';
import { useI18n } from '../i18n/LanguageContext';
import { ModalDialogShell } from './shared/ModalDialogShell';
import { StatTileCard } from './shared/ModalUiPrimitives';

interface IStatusModalProps {
  readonly snapshot: ISimulationSnapshot;
  readonly replayAvailable?: boolean;
  readonly exposurePercent?: number;
  readonly onUpdateExposure?: (pct: number) => void;
  readonly onResume: () => void;
  readonly onRestart: () => void;
  readonly onOpenReplay?: () => void;
  readonly onOpenPhotoMode?: () => void;
  readonly onOpenSettings?: () => void;
  readonly onOpenHelp?: () => void;
  readonly onTitle: () => void;
}

function formatDuration(seconds: number): string {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function PauseExtraButtons({ replayAvailable, onOpenReplay, onOpenPhotoMode, onOpenSettings, onOpenHelp, onRestart }: {
  readonly replayAvailable?: boolean;
  readonly onOpenReplay?: () => void;
  readonly onOpenPhotoMode?: () => void;
  readonly onOpenSettings?: () => void;
  readonly onOpenHelp?: () => void;
  readonly onRestart: () => void;
}) {
  const { tr } = useI18n();
  return (
    <>
      {onOpenSettings && (
        <button type="button" data-testid="pause-settings-btn" onClick={onOpenSettings} className="w-full py-2.5 bg-slate-800/85 hover:bg-slate-700 border border-slate-600/80 text-slate-100 font-display font-semibold text-sm rounded-lg cursor-pointer">
          {tr('Ustawienia (Grafika, Audio, Symulacja)', 'Settings (Graphics, Audio, Simulation)')}
        </button>
      )}
      {onOpenHelp && (
        <button type="button" data-testid="pause-help-btn" onClick={onOpenHelp} className="w-full py-2.5 bg-slate-800/85 hover:bg-slate-700 border border-slate-600/80 text-slate-200 font-medium text-sm rounded-lg cursor-pointer">
          {tr('Skróty Klawiszowe i Poradnik [H]', 'Controls & Quick Start Guide [H]')}
        </button>
      )}
      {onOpenReplay && (
        <button type="button" data-testid="pause-replay-btn" disabled={!replayAvailable} onClick={onOpenReplay} className={`w-full py-2.5 border font-display font-bold text-sm rounded-lg ${replayAvailable ? 'bg-[#d61f2c]/20 hover:bg-[#d61f2c]/32 border-[#d61f2c]/70 text-rose-100 cursor-pointer' : 'bg-slate-900/60 border-slate-800 text-slate-500 cursor-not-allowed'}`}>
          {tr('Powtórka 30 s [F9]', 'Instant Replay 30s [F9]')}
        </button>
      )}
      {onOpenPhotoMode && (
        <button type="button" data-testid="pause-photo-mode-btn" onClick={onOpenPhotoMode} className="w-full py-2.5 bg-cyan-500/18 hover:bg-cyan-500/28 border border-cyan-400/70 text-cyan-100 font-display font-bold text-sm rounded-lg cursor-pointer">
          {tr('Tryb Foto DSLR 2.0 [F10]', 'Photo Mode DSLR 2.0 [F10]')}
        </button>
      )}
      <a
        href="?mode=companion"
        target="_blank"
        rel="noopener noreferrer"
        data-testid="pause-open-companion-hud-link"
        className="w-full py-2.5 bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/70 text-emerald-100 font-display font-bold text-sm rounded-lg text-center block cursor-pointer"
      >
        {tr('OTWÓRZ DRUGI EKRAN (COMPANION HUD)', 'OPEN SECOND SCREEN (COMPANION HUD)')}
      </a>
      <button type="button" onClick={onRestart} className="w-full py-2.5 bg-slate-900/85 hover:bg-slate-800 border border-slate-700/80 text-slate-200 font-medium text-sm rounded-lg cursor-pointer">
        {tr('Restartuj kurs', 'Restart Run')}
      </button>
    </>
  );
}

function StatusActionButtons({ isPause, replayAvailable, onResume, onRestart, onOpenReplay, onOpenPhotoMode, onOpenSettings, onOpenHelp, onTitle }: Omit<IStatusModalProps, 'snapshot'> & { readonly isPause: boolean }) {
  const { tr } = useI18n();
  return (
    <div className="flex flex-col gap-2">
      <button type="button" data-start={isPause ? undefined : 'true'} onClick={isPause ? onResume : onRestart} className="w-full py-2.5 bg-[#f5c71a] hover:bg-amber-300 text-slate-950 font-display font-bold text-sm rounded-lg cursor-pointer shadow-lg">
        {isPause ? tr('Wznów jazdę', 'Resume Drive') : tr('Nowy kurs', 'New Run')}
      </button>
      {isPause && <PauseExtraButtons replayAvailable={replayAvailable} onOpenReplay={onOpenReplay} onOpenPhotoMode={onOpenPhotoMode} onOpenSettings={onOpenSettings} onOpenHelp={onOpenHelp} onRestart={onRestart} />}
      <button type="button" onClick={onTitle} className="w-full py-2.5 bg-transparent hover:bg-[#d61f2c]/20 border border-slate-700/80 hover:border-[#d61f2c]/70 text-slate-300 hover:text-rose-200 font-medium text-sm rounded-lg cursor-pointer">
        {tr('Ekran startowy', 'Main Menu')}
      </button>
    </div>
  );
}

export function StatusModal({ snapshot, replayAvailable, exposurePercent = 100, onUpdateExposure, onResume, onRestart, onOpenReplay, onOpenPhotoMode, onOpenSettings, onOpenHelp, onTitle }: IStatusModalProps) {
  const { tr } = useI18n();
  const isPause = snapshot.phase === 'paused';
  const avgError = snapshot.stationsServed > 0 ? `${(snapshot.totalStopErrorM / snapshot.stationsServed).toFixed(1)} m` : '—';
  const tileCls = 'bg-slate-900/75 border border-slate-800 rounded-lg px-3 py-2.5';
  return (
    <ModalDialogShell
      titleId="status-modal-title"
      zIndexClassName="z-30"
      maxWidthClassName="max-w-md"
      backdropClassName="bg-[#05070c]/58"
      panelClassName="metro-glass-panel rounded-xl p-5 shadow-2xl max-h-[90vh] overflow-y-auto metro-scroll"
      eyebrow={isPause ? tr('Symulacja wstrzymana', 'Simulation Paused') : tr(`Kurs zakończony · ${snapshot.line.name}`, `Run Finished · ${snapshot.line.name}`)}
      eyebrowClassName="text-xs font-mono-tabular uppercase tracking-widest text-[#f5c71a] font-bold"
      title={isPause ? tr('Pauza', 'Paused') : tr('Podsumowanie kursu', 'Run Summary')}
    >
      <div className="grid grid-cols-2 gap-2.5 mb-4">
        <StatTileCard label={tr('Wynik', 'Score')} value={`${Math.round(snapshot.score)} ${tr('pkt', 'pts')}`} cardClassName={tileCls} />
        <StatTileCard label={tr('Obsłużone stacje', 'Stations Served')} value={`${snapshot.stationsServed} / ${snapshot.totalStations}`} cardClassName={tileCls} />
        <StatTileCard label={tr('Pasażerowie', 'Passengers')} value={String(snapshot.passengersCarried)} cardClassName={tileCls} />
        <StatTileCard label={isPause ? tr('Czas jazdy', 'Elapsed Time') : tr('Błąd / Czas', 'Error / Time')} value={isPause ? formatDuration(snapshot.elapsedTimeSec) : `${avgError} · ${formatDuration(snapshot.elapsedTimeSec)}`} cardClassName={tileCls} />
      </div>
      {isPause && onUpdateExposure && (
        <div className="mb-4 rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-2.5">
          <div className="flex items-center justify-between text-xs mb-1">
            <label htmlFor="pause-exposure-slider" className="text-slate-200 font-medium">{tr('Jasność / Ekspozycja', 'Brightness / Exposure')}</label>
            <span data-testid="pause-exposure-value" className="font-mono-tabular font-bold text-[#f5c71a]">{exposurePercent}%</span>
          </div>
          <input id="pause-exposure-slider" data-testid="pause-slider-exposure" type="range" min={40} max={115} step={2} value={exposurePercent} onChange={(e) => onUpdateExposure(Number(e.target.value))} className="w-full accent-[#f5c71a] cursor-pointer" />
        </div>
      )}
      <StatusActionButtons isPause={isPause} replayAvailable={replayAvailable} onResume={onResume} onRestart={onRestart} onOpenReplay={onOpenReplay} onOpenPhotoMode={onOpenPhotoMode} onOpenSettings={onOpenSettings} onOpenHelp={onOpenHelp} onTitle={onTitle} />
    </ModalDialogShell>
  );
}
