import type { ReactNode } from 'react';
import type { HudVisibilityMode } from '../../domain/types';
import { useI18n } from '../../i18n/LanguageContext';

interface ITopHudActionButtonsProps {
  readonly muted: boolean;
  readonly hudMode: HudVisibilityMode;
  readonly cctvPreviewOpen: boolean;
  readonly dispatchMapOpen: boolean;
  readonly tcmsPanelOpen: boolean;
  readonly tcmsFaultActive: boolean;
  readonly cabRadioOpen: boolean;
  readonly canWalkAround: boolean;
  readonly onCycleHudMode: () => void;
  readonly onToggleMute: () => void;
  readonly onToggleCctvPreview: () => void;
  readonly onToggleDispatchMap: () => void;
  readonly onToggleTcmsPanel: () => void;
  readonly onToggleCabRadio: () => void;
  readonly onToggleWalkAround: () => void;
  readonly onCycleCamera: () => void;
  readonly onToggleHelp: () => void;
  readonly onPause: () => void;
  readonly onRestart: () => void;
}

interface IToolbarActionButtonProps {
  readonly testId?: string;
  readonly label: string;
  readonly pressed?: boolean;
  readonly className: string;
  readonly onClick: () => void;
  readonly children: ReactNode;
}

function ToolbarActionButton({ testId, label, pressed, className, onClick, children }: IToolbarActionButtonProps) {
  return (
    <button type="button" tabIndex={-1} data-testid={testId} aria-pressed={pressed} aria-label={label} title={label} onClick={(e) => { e.currentTarget.blur(); onClick(); }} className={className}>
      {children}
    </button>
  );
}

function EyeHudIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  );
}

function MuteVolumeIcon({ muted }: { readonly muted: boolean }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M11 5L6 9H2v6h4l5 4V5z" />
      {muted ? <path d="M23 9l-6 6M17 9l6 6" /> : <path d="M15.5 8.5a5 5 0 010 7M19 5a9.5 9.5 0 010 14" />}
    </svg>
  );
}

function DispatchMapIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
      <path d="M3 7l6-3 6 3 6-3v13l-6 3-6-3-6 3V7z" /><path d="M9 4v13M15 7v13" />
    </svg>
  );
}

const SQ_BTN = 'w-8 h-8 sm:w-9 sm:h-9 rounded-lg metro-glass-hud hover:border-[#f5c71a]/60 flex items-center justify-center cursor-pointer transition-colors';
const PILL_BTN = 'h-8 sm:h-9 px-2 rounded-lg border flex items-center gap-1 cursor-pointer text-[11px] font-mono-tabular font-semibold transition-colors';

function SystemButtonsRow(p: ITopHudActionButtonsProps) {
  const { tr } = useI18n();
  const muteLabel = p.muted ? tr('Włącz dźwięk [Shift+M]', 'Unmute audio [Shift+M]') : tr('Wycisz dźwięk [Shift+M]', 'Mute audio [Shift+M]');
  return (
    <>
      <ToolbarActionButton testId="hud-mode-toggle-btn" label={tr('Ukryj / Tryb HUD [H]', 'Hide / Cycle HUD [H]')} onClick={p.onCycleHudMode} className={`${PILL_BTN} bg-slate-900/75 hover:border-[#f5c71a]/70 border-slate-700/80 text-[#f5c71a]`}>
        <EyeHudIcon /><span className="hidden 2xl:inline">[H]</span>
      </ToolbarActionButton>
      <ToolbarActionButton testId="help-toggle-btn" label={tr('Pomoc [?]', 'Help [?]')} onClick={p.onToggleHelp} className={`${SQ_BTN} text-[#f5c71a] font-mono-tabular font-bold text-sm`}>?</ToolbarActionButton>
      <ToolbarActionButton testId="metro-mute-btn" pressed={p.muted} label={muteLabel} onClick={p.onToggleMute} className={`${SQ_BTN} ${p.muted ? 'border-rose-500/70 text-rose-300' : 'text-slate-200'}`}><MuteVolumeIcon muted={p.muted} /></ToolbarActionButton>
      <ToolbarActionButton label={tr('Pauza [Esc]', 'Pause [Esc]')} onClick={p.onPause} className={`${SQ_BTN} text-slate-200`}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="6" y="4" width="4" height="16" /><rect x="14" y="4" width="4" height="16" /></svg>
      </ToolbarActionButton>
      <ToolbarActionButton label={tr('Restartuj [Shift+R]', 'Restart [Shift+R]')} onClick={p.onRestart} className={`${SQ_BTN} text-slate-200`}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 12a9 9 0 109-9 9.75 9.75 0 00-6.74 2.74L3 8" /><path d="M3 3v5h5" /></svg>
      </ToolbarActionButton>
    </>
  );
}

export function TopHudActionButtons(p: ITopHudActionButtonsProps) {
  const { tr } = useI18n();
  const cctvCls = p.cctvPreviewOpen ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200' : 'bg-[#0b1019]/78 hover:border-slate-500 border-slate-700/80 text-slate-200';
  const mapCls = p.dispatchMapOpen ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200' : 'bg-[#0b1019]/78 hover:border-slate-500 border-slate-700/80 text-slate-200';
  const radioCls = p.cabRadioOpen ? 'bg-cyan-500/30 border-cyan-400 text-cyan-100' : 'bg-[#0b1019]/78 hover:border-cyan-400/70 border-slate-700/80 text-cyan-200';
  const tcmsCls = p.tcmsFaultActive ? 'bg-[#d61f2c]/90 border-rose-300 text-white animate-pulse' : p.tcmsPanelOpen ? 'bg-[#f5c71a]/25 border-[#f5c71a] text-amber-200' : 'bg-[#0b1019]/78 hover:border-slate-500 border-slate-700/80 text-slate-200';
  return (
    <div className="pointer-events-auto flex flex-wrap justify-end items-center gap-1 sm:gap-1.5 max-w-[54vw] sm:max-w-none shrink-0">
      {p.canWalkAround && (
        <ToolbarActionButton testId="walk-around-toggle-btn" label={tr('Wyjdź pieszo z kabiny [C]', 'Exit cab on foot [C]')} onClick={p.onToggleWalkAround} className={`${PILL_BTN} bg-emerald-950/90 hover:border-emerald-300 border-emerald-400/80 text-emerald-200`}>
          <span>{tr('PIESZO', 'WALK')}</span><span className="hidden 2xl:inline">[C]</span>
        </ToolbarActionButton>
      )}
      <ToolbarActionButton testId="cab-radio-toggle-btn" pressed={p.cabRadioOpen} label={tr('Radiotelefon kabinowy [R]', 'Cab Radio [R]')} onClick={p.onToggleCabRadio} className={`${PILL_BTN} ${radioCls}`}>
        <span>RADIO</span><span className="hidden 2xl:inline">[R]</span>
      </ToolbarActionButton>
      <ToolbarActionButton testId="tcms-toggle-btn" pressed={p.tcmsPanelOpen} label={tr('TCMS [T]', 'TCMS [T]')} onClick={p.onToggleTcmsPanel} className={`${PILL_BTN} ${tcmsCls}`}><span>TCMS</span><span className="hidden 2xl:inline">[T]</span></ToolbarActionButton>
      <ToolbarActionButton testId="dispatch-map-toggle-btn" pressed={p.dispatchMapOpen} label={tr('Mapa [Tab]', 'Map [Tab]')} onClick={p.onToggleDispatchMap} className={`${PILL_BTN} ${mapCls}`}><DispatchMapIcon /><span className="hidden 2xl:inline">[Tab]</span></ToolbarActionButton>
      <ToolbarActionButton testId="cctv-toggle-btn" pressed={p.cctvPreviewOpen} label={tr('CCTV [M]', 'CCTV [M]')} onClick={p.onToggleCctvPreview} className={`${PILL_BTN} ${cctvCls}`}><span>CCTV</span><span className="hidden 2xl:inline">[M]</span></ToolbarActionButton>
      <ToolbarActionButton testId="camera-cycle-btn" label={tr('Kamera [V]', 'Camera [V]')} onClick={p.onCycleCamera} className={`${PILL_BTN} bg-[#0b1019]/78 hover:border-slate-500 border-slate-700/80 text-slate-200`}>
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M23 7l-7 5 7 5V7z" /><rect x="1" y="5" width="15" height="14" rx="2" /></svg><span className="hidden 2xl:inline">[V]</span>
      </ToolbarActionButton>
      <SystemButtonsRow {...p} />
    </div>
  );
}
