import type { IReplayPlaybackState, ReplayCameraPreset, ReplaySpeedMultiplier } from '../domain/replayBufferSystem';
import { useI18n } from '../i18n/LanguageContext';

interface IReplayPlayerBarProps {
  readonly state: IReplayPlaybackState;
  readonly freeCamActive: boolean;
  readonly onTogglePlay: () => void;
  readonly onSetSpeed: (speed: ReplaySpeedMultiplier) => void;
  readonly onSeek: (progress01: number) => void;
  readonly onSetCamera: (preset: ReplayCameraPreset) => void;
  readonly onToggleDrone: () => void;
  readonly onExit: () => void;
}

const SPEEDS: readonly ReplaySpeedMultiplier[] = [0.25, 0.5, 1];
const CAMERAS: readonly { readonly id: ReplayCameraPreset; readonly pl: string; readonly en: string }[] = [
  { id: 'cab', pl: 'Kabina', en: 'Cab' },
  { id: 'station', pl: 'Stacja', en: 'Station' },
  { id: 'exterior', pl: 'Zewnętrzna', en: 'Exterior' },
  { id: 'cinematic', pl: 'Kinowa', en: 'Cinematic' },
  { id: 'railfan', pl: 'Railfan [9]', en: 'Railfan [9]' },
];

function ReplayTopHeader({
  state, freeCamActive, onToggleDrone, onExit,
}: Pick<IReplayPlayerBarProps, 'state' | 'freeCamActive' | 'onToggleDrone' | 'onExit'>) {
  const { tr } = useI18n();
  const speedKmh = Math.round(state.activeFrame?.speedKmh ?? 0);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="flex items-center gap-2">
        <span className="w-2 h-2 rounded-full bg-[#d61f2c] animate-pulse" />
        <span className="font-mono-tabular text-xs font-bold tracking-wider text-[#f5c71a] uppercase">
          {tr('POWTÓRKA 30 s [F9]', 'INSTANT REPLAY 30s [F9]')}
        </span>
        <span className="px-2 py-0.5 rounded bg-white/8 border border-white/10 font-mono-tabular text-[11px] text-slate-200">
          {speedKmh} km/h
        </span>
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button" data-testid="replay-drone-btn" onClick={onToggleDrone}
          className={`px-2.5 py-1 rounded border text-[11px] font-mono-tabular font-bold cursor-pointer transition-colors ${freeCamActive ? 'bg-[#f5c71a] border-amber-300 text-slate-950' : 'bg-white/5 hover:bg-white/15 border-white/20 text-slate-100'}`}
        >
          {tr('Dron 3D [F8]', '3D Drone [F8]')}
        </button>
        <button
          type="button" data-testid="replay-exit-btn" onClick={onExit}
          className="px-3 py-1 rounded border border-[#d61f2c]/70 bg-[#d61f2c]/20 hover:bg-[#d61f2c]/35 text-rose-100 text-[11px] font-mono-tabular font-bold cursor-pointer"
        >
          {tr('Wyjdź [F9 / Esc]', 'Exit [F9 / Esc]')}
        </button>
      </div>
    </div>
  );
}

export function ReplayPlayerBar({
  state, freeCamActive, onTogglePlay, onSetSpeed, onSeek, onSetCamera, onToggleDrone, onExit,
}: IReplayPlayerBarProps) {
  const { tr } = useI18n();
  const dur = Math.max(0.1, state.durationSec);
  const progress = Math.max(0, Math.min(1, state.cursorSec / dur));
  return (
    <section
      aria-label={tr('Odtwarzacz powtórki', 'Instant Replay Player')}
      data-testid="replay-player-bar"
      className="fixed bottom-3 left-1/2 -translate-x-1/2 z-30 w-[min(96vw,840px)] rounded-xl border border-white/15 bg-[#05080f]/94 px-4 py-3 shadow-2xl text-slate-100 space-y-2.5"
    >
      <ReplayTopHeader state={state} freeCamActive={freeCamActive} onToggleDrone={onToggleDrone} onExit={onExit} />
      <div className="flex items-center gap-3">
        <span className="font-mono-tabular text-[11px] text-slate-300 w-12 text-right">{state.cursorSec.toFixed(1)}s</span>
        <input
          type="range" min={0} max={1} step={0.002} value={progress}
          data-testid="replay-timeline-slider"
          aria-label={tr('Oś czasu powtórki', 'Replay timeline')}
          onChange={(e) => onSeek(Number(e.target.value))}
          className="flex-1 accent-[#f5c71a] cursor-pointer h-1.5"
        />
        <span className="font-mono-tabular text-[11px] text-slate-400 w-12">{dur.toFixed(1)}s</span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button" data-testid="replay-play-btn" onClick={onTogglePlay}
            className="px-3 py-1 rounded bg-[#f5c71a] hover:bg-amber-300 text-slate-950 font-mono-tabular font-bold text-xs cursor-pointer"
          >
            {state.playing ? tr('Pauza [Spacja]', 'Pause [Space]') : tr('Odtwórz [Spacja]', 'Play [Space]')}
          </button>
          {SPEEDS.map((spd) => (
            <button
              key={spd} type="button" data-testid={`replay-speed-${spd}`} onClick={() => onSetSpeed(spd)}
              className={`px-2 py-1 rounded border text-[11px] font-mono-tabular font-bold cursor-pointer ${state.speedMultiplier === spd ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200' : 'bg-white/5 hover:bg-white/10 border-white/15 text-slate-300'}`}
            >
              {spd}×
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-1">
          {CAMERAS.map((cam) => (
            <button
              key={cam.id} type="button" data-testid={`replay-cam-${cam.id}`} onClick={() => onSetCamera(cam.id)}
              className={`px-2.5 py-1 rounded border text-[11px] font-mono-tabular font-semibold cursor-pointer ${!freeCamActive && state.cameraPreset === cam.id ? 'bg-[#f5c71a]/25 border-[#f5c71a] text-[#f5c71a]' : 'bg-white/5 hover:bg-white/10 border-white/15 text-slate-300'}`}
            >
              {tr(cam.pl, cam.en)}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
