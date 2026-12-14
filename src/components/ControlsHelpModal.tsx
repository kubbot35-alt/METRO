import { useState } from 'react';
import {
  DEFAULT_KEY_BINDINGS,
  formatKeyCodeLabel,
  sanitizeKeyBindings,
  type IKeyBindingsMap,
} from '../domain/keyBindings';
import { useI18n } from '../i18n/LanguageContext';
import { QuickStartProceduresList } from './help/QuickStartProceduresList';
import { ModalDialogShell } from './shared/ModalDialogShell';

interface IControlsHelpModalProps {
  readonly keyBindings?: Partial<IKeyBindingsMap>;
  readonly onClose: () => void;
}

interface IShortcutEntry {
  readonly id: string;
  readonly keyPl: string;
  readonly keyEn: string;
  readonly actionPl: string;
  readonly actionEn: string;
  readonly custom?: boolean;
}

type HelpTabId = 'shortcuts' | 'procedures';

function buildDynamicShortcuts(raw?: Partial<IKeyBindingsMap>): readonly IShortcutEntry[] {
  const b = sanitizeKeyBindings(raw ?? DEFAULT_KEY_BINDINGS);
  const k = (code: string): string => formatKeyCodeLabel(code);
  const isCustom = (id: keyof IKeyBindingsMap): boolean => b[id] !== DEFAULT_KEY_BINDINGS[id];
  const hornLabel = b.horn === 'KeyH' ? 'Shift + H / N' : k(b.horn);
  return [
    { id: 'throttle', keyPl: `${k(b.throttleUp)} / ${k(b.throttleDown)} lub ↑/↓`, keyEn: `${k(b.throttleUp)} / ${k(b.throttleDown)} or ↑/↓`, actionPl: 'Nastawnik jazdy (więcej / mniej mocy)', actionEn: 'Master controller (power up / down)', custom: isCustom('throttleUp') || isCustom('throttleDown') },
    { id: 'brake', keyPl: k(b.serviceBrake), keyEn: k(b.serviceBrake), actionPl: 'Hamulec roboczy + potwierdzenie Czuwaka CA/SHP', actionEn: 'Service brake + CA/SHP vigilance ack', custom: isCustom('serviceBrake') },
    { id: 'ebrake', keyPl: k(b.emergencyBrake), keyEn: k(b.emergencyBrake), actionPl: 'Hamulec awaryjny (Nagły)', actionEn: 'Emergency brake', custom: isCustom('emergencyBrake') },
    { id: 'doors', keyPl: `${k(b.doorLeft)} / ${k(b.doorRight)}`, keyEn: `${k(b.doorLeft)} / ${k(b.doorRight)}`, actionPl: 'Drzwi LEWE (peron wyspowy) / PRAWE (peron boczny)', actionEn: 'LEFT doors (island platform) / RIGHT doors (side)', custom: isCustom('doorLeft') || isCustom('doorRight') },
    { id: 'czuwak', keyPl: k(b.czuwak), keyEn: k(b.czuwak), actionPl: 'Tryb Pieszy FPP (0 km/h) / Czuwak CA/SHP', actionEn: 'Walk-Around FPP (0 km/h) / CA/SHP ack', custom: isCustom('czuwak') },
    { id: 'radio', keyPl: k(b.radio), keyEn: k(b.radio), actionPl: 'Radiotelefon 4-kanałowy / Potwierdź dyspozytora', actionEn: '4-Channel Cab Radio / Confirm dispatch', custom: isCustom('radio') },
    { id: 'sander', keyPl: `${k(b.sander)} (przytrzymaj)`, keyEn: `${k(b.sander)} (hold)`, actionPl: 'Piasecznica (poprawa przyczepności na śliskich szynach)', actionEn: 'Sander (improve adhesion on wet/snowy rails)', custom: isCustom('sander') },
    { id: 'lights', keyPl: `${k(b.headlights)} / ${k(b.wipers)} / K / O`, keyEn: `${k(b.headlights)} / ${k(b.wipers)} / K / O`, actionPl: 'Reflektory / Wycieraczki / Lampka kabiny / Roleta', actionEn: 'Headlights / Wipers / Cab dome light / Sun visor', custom: isCustom('headlights') || isCustom('wipers') },
    { id: 'horn', keyPl: hornLabel, keyEn: hornLabel, actionPl: 'Klakson Rp1 Baczność (również przycisk na HUD/pulpicie 3D)', actionEn: 'Rp1 Warning Horn (also clickable on HUD/3D desk)', custom: isCustom('horn') },
    { id: 'cams', keyPl: `1–6 / ${k(b.camera)}`, keyEn: `1–6 / ${k(b.camera)}`, actionPl: 'Kamery: 1 Kabina · 2 Zewn. · 3 Wózek · 4 Lusterko · 5 Wnętrze · 6 Stacja', actionEn: 'Cameras: 1 Cab · 2 Ext · 3 Bogie · 4 Mirror · 5 Interior · 6 Station', custom: isCustom('camera') },
    { id: 'aux_cams', keyPl: '7 / 8 / 9', keyEn: '7 / 8 / 9', actionPl: 'Szafa MCB [7] · Kamera sprzęgu [8] · Railfan [9] (powrót: [1])', actionEn: 'MCB Cabinet [7] · Coupler Cam [8] · Railfan [9] (return: [1])' },
    { id: 'tcms_pa', keyPl: 'T / I / M / Tab', keyEn: 'T / I / M / Tab', actionPl: 'TCMS [T] · Interkom PA [I] · CCTV PiP [M] · Mapa linii [Tab]', actionEn: 'TCMS [T] · PA Intercom [I] · CCTV PiP [M] · Line Map [Tab]' },
    { id: 'cold_dark', keyPl: '1–4 (Cold & Dark)', keyEn: '1–4 (Cold & Dark)', actionPl: 'Sekwencja zimnego rozruchu: Bateria → 750V → Hamulce → SIP', actionEn: 'Cold & Dark startup: Battery → 750V → Brakes → SIP' },
    { id: 'ato', keyPl: 'A / [ / ]', keyEn: 'A / [ / ]', actionPl: 'Autopilot ATO (Wolna Jazda) / Tempomat −5 / +5 km/h', actionEn: 'ATO Autopilot (Sandbox) / Cruise target −5 / +5 km/h' },
    { id: 'media', keyPl: 'F8 / F9 / F10', keyEn: 'F8 / F9 / F10', actionPl: 'Dron 3D [F8] · Powtórka 30 s [F9] · Tryb Foto DSLR [F10]', actionEn: '3D Drone [F8] · 30s Replay [F9] · DSLR Photo Mode [F10]' },
    { id: 'ui_sys', keyPl: 'H / F1 · ? · Esc · Shift+R', keyEn: 'H / F1 · ? · Esc · Shift+R', actionPl: 'Ukryj/Przełącz HUD [H/F1] · Pomoc [?] · Pauza [Esc] · Restart [Shift+R]', actionEn: 'Hide/Cycle HUD [H/F1] · Help [?] · Pause [Esc] · Restart [Shift+R]' },
  ];
}

function ShortcutList({ bindings }: { readonly bindings?: Partial<IKeyBindingsMap> }) {
  const { tr } = useI18n();
  const rows = buildDynamicShortcuts(bindings);
  return (
    <div className="divide-y divide-slate-800/90 border border-slate-800 rounded-lg bg-[#090d16]/85 mb-4">
      {rows.map((item) => (
        <div key={item.id} className="px-3 py-2 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="font-mono-tabular font-semibold text-[#f5c71a] whitespace-nowrap">
              {tr(item.keyPl, item.keyEn)}
            </span>
            {item.custom && (
              <span className="px-1 py-0.5 rounded bg-cyan-500/20 border border-cyan-400/50 text-[9px] font-mono-tabular text-cyan-200 font-bold">
                {tr('WŁASNY', 'CUSTOM')}
              </span>
            )}
          </div>
          <span className="text-slate-200 text-right leading-snug">{tr(item.actionPl, item.actionEn)}</span>
        </div>
      ))}
    </div>
  );
}

export function ControlsHelpModal({ keyBindings, onClose }: IControlsHelpModalProps) {
  const { tr } = useI18n();
  const [tab, setTab] = useState<HelpTabId>('shortcuts');
  return (
    <ModalDialogShell
      titleId="controls-help-title" testId="controls-help-modal" maxWidthClassName="max-w-xl"
      backdropClassName="bg-[#05070c]/72 backdrop-blur-md"
      eyebrow={tr('Metro Warszawa 3D v1.0 · Poradnik Maszynisty', 'Metro Warsaw 3D v1.0 · Driver Guide')}
      title={tr('Skróty Klawiszowe i Poradnik Szybkiego Startu', 'Controls & Quick Start Guide')} onClose={onClose}
      closeAriaLabel={tr('Zamknij pomoc', 'Close help')}
      panelClassName="max-h-[90vh] overflow-y-auto metro-scroll metro-glass-panel rounded-xl p-4 sm:p-5 shadow-2xl"
    >
      <div className="grid grid-cols-2 gap-1.5 mb-3" role="tablist">
        <button
          type="button" role="tab" aria-selected={tab === 'shortcuts'} data-testid="help-tab-shortcuts"
          onClick={() => setTab('shortcuts')}
          className={`py-2 px-3 rounded-lg border text-xs font-display font-bold cursor-pointer transition-colors ${tab === 'shortcuts' ? 'bg-[#f5c71a]/18 border-[#f5c71a] text-[#f5c71a]' : 'bg-slate-900/75 border-slate-700/80 text-slate-300 hover:text-white'}`}
        >
          {tr('Skróty klawiszowe (na żywo)', 'Key Bindings (Live)')}
        </button>
        <button
          type="button" role="tab" aria-selected={tab === 'procedures'} data-testid="help-tab-procedures"
          onClick={() => setTab('procedures')}
          className={`py-2 px-3 rounded-lg border text-xs font-display font-bold cursor-pointer transition-colors ${tab === 'procedures' ? 'bg-[#f5c71a]/18 border-[#f5c71a] text-[#f5c71a]' : 'bg-slate-900/75 border-slate-700/80 text-slate-300 hover:text-white'}`}
        >
          {tr('Poradnik i Procedury', 'Quick Start & Procedures')}
        </button>
      </div>
      {tab === 'shortcuts' ? <ShortcutList bindings={keyBindings} /> : <QuickStartProceduresList />}
      <button type="button" onClick={onClose} className="w-full py-2.5 bg-[#f5c71a] hover:bg-amber-300 text-slate-950 font-display font-bold text-sm rounded-lg cursor-pointer">
        {tr('Wróć do symulatora', 'Back to Simulator')}
      </button>
    </ModalDialogShell>
  );
}
