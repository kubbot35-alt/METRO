import { useI18n } from '../i18n/LanguageContext';

interface IFreeCamHudPillProps {
  readonly boostActive: boolean;
  readonly belowTopHud?: boolean;
  readonly onExit: () => void;
}

export function FreeCamHudPill({ boostActive, belowTopHud = false, onExit }: IFreeCamHudPillProps) {
  const { tr } = useI18n();
  const posClass = belowTopHud ? 'bottom-[142px]' : 'top-3';
  return (
    <div
      data-testid="freecam-hud-pill"
      className={`fixed ${posClass} left-1/2 -translate-x-1/2 z-30 max-w-[95vw] rounded-lg border border-[#f5c71a]/70 bg-[#05080f]/92 px-3.5 py-1.5 shadow-xl flex flex-wrap items-center justify-center gap-2.5 text-[11px] font-mono-tabular text-slate-100`}
    >
      <span className="flex items-center gap-1.5 font-bold text-[#f5c71a]">
        <span className="w-2 h-2 rounded-full bg-[#f5c71a] animate-pulse" />
        {tr('DRON 3D [F8]', '3D DRONE [F8]')}
      </span>
      <span className="text-slate-300 hidden sm:inline">
        {tr('WASD Lot · Q/E Dół/Góra · Shift Turbo · Przeciągnij = Obrót', 'WASD Fly · Q/E Down/Up · Shift Boost · Drag = Look')}
      </span>
      {boostActive && (
        <span className="px-1.5 py-0.5 rounded bg-cyan-500/25 border border-cyan-400/60 text-cyan-200 text-[10px] font-bold">
          TURBO
        </span>
      )}
      <button
        type="button"
        data-testid="freecam-exit-btn"
        onClick={onExit}
        className="px-2 py-0.5 rounded bg-[#d61f2c]/25 hover:bg-[#d61f2c]/45 border border-[#d61f2c]/70 text-rose-100 font-bold cursor-pointer"
      >
        {tr('Wyjdź [F8 / Esc]', 'Exit [F8 / Esc]')}
      </button>
    </div>
  );
}
