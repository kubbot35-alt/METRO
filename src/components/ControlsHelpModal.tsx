import { useI18n } from '../i18n/LanguageContext';
import { ModalDialogShell } from './shared/ModalDialogShell';

interface IControlsHelpModalProps {
  readonly onClose: () => void;
}

interface IShortcutEntry {
  readonly keyPl: string;
  readonly keyEn: string;
  readonly actionPl: string;
  readonly actionEn: string;
}

const SHORTCUTS: readonly IShortcutEntry[] = [
  { keyPl: 'W / S  lub  ↑ / ↓', keyEn: 'W / S  or  ↑ / ↓', actionPl: 'Zwiększ / zmniejsz moc (nastawnik jazdy)', actionEn: 'Increase / decrease power (master controller)' },
  { keyPl: 'Spacja', keyEn: 'Space', actionPl: 'Hamulec roboczy (płynne zwalnianie)', actionEn: 'Service brake (smooth deceleration)' },
  { keyPl: 'Suwak na pulpicie', keyEn: 'Dashboard Slider', actionPl: 'Przeciągnij myszką/palcem w górę (moc) lub dół (hamulec)', actionEn: 'Drag mouse/thumb up (power) or down (brake)' },
  { keyPl: 'A', keyEn: 'A', actionPl: 'Autopilot ATO — automatyczne prowadzenie (Sandbox / Pasażer)', actionEn: 'ATO Autopilot — automatic train operation (Sandbox / Passenger)' },
  { keyPl: 'B', keyEn: 'B', actionPl: 'Hamulec awaryjny', actionEn: 'Emergency brake' },
  { keyPl: 'Q', keyEn: 'Q', actionPl: 'Otwórz / zamknij drzwi LEWE (peron wyspowy)', actionEn: 'Open / close LEFT doors (island platform)' },
  { keyPl: 'E', keyEn: 'E', actionPl: 'Otwórz / zamknij drzwi PRAWE (peron boczny)', actionEn: 'Open / close RIGHT doors (side platform)' },
  { keyPl: 'O', keyEn: 'O', actionPl: 'Roleta przeciwsłoneczna w kabinie (góra / dół) lub klik w 3D', actionEn: 'Cab sun visor blind (up / down) or click in 3D' },
  { keyPl: 'Z  lub  Shift + O', keyEn: 'Z  or  Shift + O', actionPl: 'Tryb Sandbox: automatyczna strona peronu', actionEn: 'Sandbox mode: automatic platform side' },
  { keyPl: 'V', keyEn: 'V', actionPl: 'Zmiana kamery (7 widoków: Kabina · Lusterko · Zewn. · Wnętrze · Wózek · Peron · Kinowa)', actionEn: 'Cycle camera (7 views: Cab · Mirror · Exterior · Interior · Bogie · Station · Cinematic)' },
  { keyPl: 'M / Klik na monitor 3D', keyEn: 'M / Click 3D Monitor', actionPl: 'Powiększony podgląd CCTV (L/P/Wnętrze) w rogu ekranu', actionEn: 'Enlarged CCTV PiP monitor (L/R/Interior) in screen corner' },
  { keyPl: 'Tab', keyEn: 'Tab', actionPl: 'Mapa Linii na żywo (stacje, semafory, pociągi AI na obu torach)', actionEn: 'Live Dispatch Map (stations, signals, AI trains on both tracks)' },
  { keyPl: 'F10 / F', keyEn: 'F10 / F', actionPl: 'Tryb Foto DSLR 2.0 (24–120 mm, przechył, EV, 5 filtrów, znak wodny, PNG)', actionEn: 'Photo Mode DSLR 2.0 (24–120 mm, roll, EV, 5 filters, watermark, PNG)' },
  { keyPl: 'F8', keyEn: 'F8', actionPl: 'Dron 3D / Wolna Kamera (lot WASD + Q/E dół/góra + Shift + mysz)', actionEn: '3D Drone FreeCam (fly WASD + Q/E down/up + Shift + mouse drag)' },
  { keyPl: 'F9', keyEn: 'F9', actionPl: 'Powtórka 30 s (oś czasu, 0.25×–1×, kamery, dron F8)', actionEn: '30s Instant Replay (timeline scrubber, 0.25×–1×, cameras, F8 drone)' },
  { keyPl: 'P (przytrzymaj)', keyEn: 'P (hold)', actionPl: 'Piasecznica — posypanie szyn piaskiem przy poślizgu kół', actionEn: 'Sander — apply sand on wet/snowy rails during wheel slip' },
  { keyPl: 'R', keyEn: 'R', actionPl: 'Radiotelefon 4-kanałowy (CH1 M1 · CH2 M2 · CH3 STP · CH4 PA) / Potwierdź dyspozytora', actionEn: '4-Channel Cab Radio (CH1 M1 · CH2 M2 · CH3 STP · CH4 PA) / Confirm dispatch' },
  { keyPl: 'I', keyEn: 'I', actionPl: 'Interkom PA — komunikaty maszynisty i sprawdzenie hamulca pasażerskiego', actionEn: 'PA Intercom — driver announcements & passenger e-brake check' },
  { keyPl: '4 (poza Cold & Dark)', keyEn: '4 (outside Cold & Dark)', actionPl: 'Wychylenie z okna / Lusterko peronowe 3D (otwiera akustykę peronu)', actionEn: 'Lean-out window / 3D platform mirror view (opens platform acoustics)' },
  { keyPl: 'WS (Klik 3D / TCMS [T])', keyEn: 'WS (3D Click / TCMS [T])', actionPl: 'Załączenie Wyłącznika Szybkiego 750V (po ustawieniu nastawnika na 0)', actionEn: 'Close 750V High-Speed Circuit Breaker (with controller at neutral 0)' },
  { keyPl: 'T', keyEn: 'T', actionPl: 'Komputer pokładowy TCMS (diagnostyka 6 wagonów, WS 750V, reset pętli hamulca) / Zmiana kabiny', actionEn: 'TCMS On-Board Computer (6-car diagnostics, WS 750V, brake loop reset) / Switch cab' },
  { keyPl: 'X', keyEn: 'X', actionPl: 'Wycieraczki przedniej szyby (włącz / wyłącz)', actionEn: 'Windshield wipers (on / off)' },
  { keyPl: 'C / Klamka drzwi 3D', keyEn: 'C / 3D Cab Door Handle', actionPl: 'Tryb Pieszy FPP na postoju (0 km/h · inspekcja 3 pkt STP +25% XP · piesza zmiana kabiny) / Czuwak CA/SHP', actionEn: 'Walk-Around FPP when stopped (0 km/h · 3-pt depot check +25% XP · rear cab walk) / CA/SHP ack' },
  { keyPl: 'Spacja (klik) / 3D', keyEn: 'Space (tap) / 3D', actionPl: 'Potwierdzenie Czuwaka Aktywnego CA/SHP (lampka 4 s → buczer 3 s → blokada TCMS [T])', actionEn: 'Acknowledge Active Vigilance CA/SHP (4s lamp → 3s buzzer → TCMS lockout [T])' },
  { keyPl: 'L', keyEn: 'L', actionPl: 'Reflektory przednie (Wył. → Krótkie → Długie)', actionEn: 'Front headlights (Off → Low → High beams)' },
  { keyPl: 'K / Klik lampki 3D', keyEn: 'K / Click 3D Switch', actionPl: 'Lampka sufitowa w kabinie (włącz / wyłącz)', actionEn: 'Cab ceiling dome light (on / off)' },
  { keyPl: 'Klik E-Rozkład 3D', keyEn: 'Click 3D E-Timetable', actionPl: 'Przełącz stronę tabletu z rozkładem jazdy na słupku', actionEn: 'Cycle pillar E-Timetable tablet view' },
  { keyPl: 'H', keyEn: 'H', actionPl: 'Klakson', actionEn: 'Horn' },
  { keyPl: 'F1', keyEn: 'F1', actionPl: 'Tryb HUD: Pełny → Minimalny → Czysty (bez interfejsu)', actionEn: 'Cycle HUD mode: Full → Minimal → Clean (HUD hidden)' },
  { keyPl: 'Shift + M / U', keyEn: 'Shift + M / U', actionPl: 'Wyciszenie dźwięków', actionEn: 'Mute audio' },
  { keyPl: 'P / Esc', keyEn: 'P / Esc', actionPl: 'Pauza / wznowienie kursu i dostęp do Ustawień', actionEn: 'Pause / resume run and access Settings' },
  { keyPl: 'Shift + R', keyEn: 'Shift + R', actionPl: 'Restart kursu od początku', actionEn: 'Restart run from the beginning' },
];

function ShortcutList() {
  const { tr } = useI18n();
  return (
    <div className="divide-y divide-slate-800/90 border border-slate-800 rounded-lg bg-[#090d16]/85 mb-5">
      {SHORTCUTS.map((item) => (
        <div key={item.keyPl} className="px-3.5 py-2 flex items-center justify-between gap-4 text-xs">
          <span className="font-mono-tabular font-semibold text-[#f5c71a] whitespace-nowrap">{tr(item.keyPl, item.keyEn)}</span>
          <span className="text-slate-200 text-right">{tr(item.actionPl, item.actionEn)}</span>
        </div>
      ))}
    </div>
  );
}

export function ControlsHelpModal({ onClose }: IControlsHelpModalProps) {
  const { tr } = useI18n();
  return (
    <ModalDialogShell
      titleId="controls-help-title" testId="controls-help-modal" maxWidthClassName="max-w-lg"
      backdropClassName="bg-[#05070c]/68 backdrop-blur-md"
      eyebrow={tr('Ściągawka maszynisty · Metro M1 / M2', 'Driver Reference · Metro M1 / M2')}
      title={tr('Sterowanie i skróty', 'Controls & Shortcuts')} onClose={onClose}
      closeAriaLabel={tr('Zamknij pomoc', 'Close help')}
      panelClassName="max-h-[92vh] overflow-y-auto metro-scroll metro-glass-panel rounded-xl p-6 shadow-2xl"
    >
      <ShortcutList />
      <button type="button" onClick={onClose} className="w-full py-2.5 bg-[#f5c71a] hover:bg-amber-300 text-slate-950 font-display font-bold rounded-lg cursor-pointer">
        {tr('Wróć do symulatora', 'Back to Simulator')}
      </button>
    </ModalDialogShell>
  );
}
