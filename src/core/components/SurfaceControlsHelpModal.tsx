import type { LanguageId } from '../../domain/types';
import type { SurfaceVehicleId } from '../livery/surfaceFleetLivery';

export interface ISurfaceControlsHelpModalProps {
  readonly locale: LanguageId;
  readonly vehicleId: SurfaceVehicleId;
  readonly onClose: () => void;
}

interface IControlRow {
  readonly keyLabel: string;
  readonly descPl: string;
  readonly descEn: string;
}

const TRAM_CONTROLS: readonly IControlRow[] = [
  { keyLabel: 'W / S (↑ / ↓)', descPl: 'Zadajnik jazdy i hamowania (105Na: 7 stopni styczników)', descEn: 'Traction & brake controller (105Na: 7 contactor steps)' },
  { keyLabel: 'Spacja / B', descPl: 'Dzwonek ostrzegawczy motorniczego', descEn: 'Tram warning bell' },
  { keyLabel: 'D / [ / ]', descPl: 'Drzwi wszystkie [D] · Warsolino niezależne Lewe [[] / Prawe []]', descEn: 'All doors [D] · Warsolino independent Left [[] / Right []]' },
  { keyLabel: 'K', descPl: 'Hyundai 140N Warsolino: zmiana kabiny A ↔ B na zawrotce', descEn: 'Hyundai 140N Warsolino: switch Cab A ↔ B at crossover' },
  { keyLabel: 'P', descPl: 'Podniesienie / opuszczenie pantografu 600V DC', descEn: 'Raise / lower 600V DC pantograph' },
  { keyLabel: 'G', descPl: 'Załączenie Wyłącznika Szybkiego WS 600V i otwarcie bramy R-3 Mokotów', descEn: 'Close 600V Fast Breaker WS & open R-3 Mokotów depot gate' },
  { keyLabel: 'Z / E (Obchód)', descPl: 'Zdalna zwrotnica [Z] · Ręczny drąg zwrotnicy w trybie [C] -> [E]', descEn: 'Remote turnout [Z] · Manual iron bar throw in Walk Mode [C] -> [E]' },
  { keyLabel: 'R', descPl: 'Radiotelefon Centrali Ruchu ZTM (Wezwanie Nadzoru Ruchu / Koniec zmiany)', descEn: 'ZTM Supervision Radio (Summon NR Patrol / End 24h Shift)' },
  { keyLabel: 'O / F', descPl: 'Klimatyzacja/Ogrzewanie salonu [O] · Nawiew/Odparowanie szyby [F]', descEn: 'Salon HVAC Heating [O] · Windshield Defogger [F]' },
  { keyLabel: 'X / Q / E', descPl: 'Piasecznica [X] · Kierunkowskazy lewy [Q] / prawy [E]', descEn: 'Sanding [X] · Left [Q] / Right [E] turn signals' },
  { keyLabel: '1–4 / C', descPl: 'Kamery: Kabina 3D, Zewnętrzna, Pantograf, Lusterko, Obchód', descEn: 'Cameras: 3D Cab, Exterior, Pantograph, Mirror, Walk-Around' },
  { keyLabel: 'F10 / H / Esc', descPl: 'Tryb Foto DSLR [F10], Ściągawka sterowania [H], Pauza [Esc]', descEn: 'DSLR Photo Mode [F10], Controls Cheat-Sheet [H], Pause [Esc]' },
];

const BUS_CONTROLS: readonly IControlRow[] = [
  { keyLabel: 'G', descPl: 'Rozrusznik / Zapłon (12E: HV ON · Urbino 18 & Ikarus 280: Diesel)', descEn: 'Starter / Ignition (12E: HV ON · Urbino 18 & Ikarus 280: Diesel)' },
  { keyLabel: 'W / S (↑ / ↓)', descPl: 'Pedał przyspieszenia i hamulca roboczego + retarder (ABS w zimie)', descEn: 'Accelerator & service brake pedal + retarder (winter ABS)' },
  { keyLabel: 'Shift/] · Ctrl/[', descPl: 'Ikarus 280 Manual 5B: wrzucenie wyższego [Shift/]] i niższego [Ctrl/[] biegu', descEn: 'Ikarus 280 5-spd Manual: upshift [Shift/]] & downshift [Ctrl/[]' },
  { keyLabel: 'A / D (← / →)', descPl: 'Skręt kierownicy z siłą samopowrotu (450°)', descEn: 'Steering wheel with self-centering return (450°)' },
  { keyLabel: 'D (na postoju)', descPl: 'Otwarcie / zamknięcie wszystkich par drzwi (D1–D3 / D1–D4)', descEn: 'Open / close all passenger doors at standstill (D1–D3 / D1–D4)' },
  { keyLabel: 'K / U', descPl: 'Przyklęk ECAS (-8 cm) [K] i rampa [U] (w Ikarusie 280: wysoka podłoga)', descEn: 'ECAS kneeling [K] & wheelchair ramp [U] (Ikarus 280: high-floor)' },
  { keyLabel: 'P', descPl: 'Pantograf ładowarki 450 kW (12E) lub tankowanie ON w R-1 Woronicza (18/280)', descEn: '450 kW charger pantograph (12E) or ON refueling at R-1 Woronicza (18/280)' },
  { keyLabel: 'R / Shift+R / N', descPl: 'Radiotelefon ZTM [R] · Bieg Wsteczny [Shift+R] · Neutralny [N]', descEn: 'ZTM Dispatch Radio [R] · Reverse Gear [Shift+R] · Neutral [N]' },
  { keyLabel: 'O / F', descPl: 'Ogrzewanie/HVAC salonu [O] · Nawiew/Odparowanie szyby przedniej [F]', descEn: 'Salon HVAC Heating [O] · Windshield Defogger [F]' },
  { keyLabel: 'Spacja / B', descPl: 'Zwolnienie hamulca postojowego / dwutonowy klakson miejski', descEn: 'Release parking brake / two-tone city horn' },
  { keyLabel: '1–4 / C', descPl: 'Kamery: Kabina 3D z lusterkami, Zewnętrzna, Krawężnik, Obchód', descEn: 'Cameras: 3D Cab with mirrors, Exterior, Curb view, Walk-Around' },
  { keyLabel: 'F10 / H / Esc', descPl: 'Tryb Foto DSLR [F10], Ściągawka sterowania [H], Pauza [Esc]', descEn: 'DSLR Photo Mode [F10], Controls Cheat-Sheet [H], Pause [Esc]' },
];

export function SurfaceControlsHelpModal({
  locale,
  vehicleId,
  onClose,
}: ISurfaceControlsHelpModalProps) {
  const isEn = locale === 'en';
  const isTram =
    vehicleId === 'pesa_120na_swing' ||
    vehicleId === 'konstal_105na' ||
    vehicleId === 'hyundai_140n_warsolino';
  const rows = isTram ? TRAM_CONTROLS : BUS_CONTROLS;

  return (
    <div
      data-testid="surface-controls-help-modal"
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/80 p-4 select-none"
    >
      <div className="w-full max-w-2xl rounded-2xl border border-amber-400/50 bg-[#090d16] p-5 text-slate-100 shadow-2xl space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div>
            <p className="font-mono-tabular text-[10px] font-bold uppercase tracking-widest text-[#f5c71a]">
              {isTram
                ? isEn
                  ? 'WARSAW TRAMS · MOTORNICZY CHEAT-SHEET [H]'
                  : 'TRAMWAJE WARSZAWSKIE · ŚCIĄGAWKA MOTORNICZEGO [H]'
                : isEn
                  ? 'MZA WARSAW · BUS DRIVER CHEAT-SHEET [H]'
                  : 'MZA WARSZAWA · ŚCIĄGAWKA KIEROWCY AUTOBUSU [H]'}
            </p>
            <h2 className="font-display text-lg font-extrabold text-white">
              {vehicleId === 'konstal_105na'
                ? 'Konstal 105Na „Stopiątka” (#1252+1251)'
                : vehicleId === 'hyundai_140n_warsolino'
                  ? 'Hyundai Rotem 140N „Warsolino” (#4205 · Dwukierunkowy)'
                  : vehicleId === 'pesa_120na_swing'
                    ? 'Pesa 120Na „Swing” (#3148)'
                    : vehicleId === 'solaris_urbino_18_diesel'
                      ? 'Solaris Urbino 18 Diesel (#8832 · Przegubowy)'
                      : vehicleId === 'ikarus_280'
                        ? 'Ikarus 280.26 (#5740 · Przegubowiec Manual 5B)'
                        : 'Solaris Urbino 12 Electric (#5842)'}
            </h2>
          </div>
          <button
            type="button"
            data-testid="surface-controls-help-close-btn"
            onClick={onClose}
            className="cursor-pointer rounded-lg bg-[#f5c71a] px-3.5 py-1.5 font-mono-tabular text-xs font-bold text-slate-950 hover:bg-amber-300"
          >
            {isEn ? 'Close [H / Esc]' : 'Zamknij [H / Esc]'}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2 max-h-[55vh] overflow-y-auto pr-1">
          {rows.map((row) => (
            <div
              key={row.keyLabel}
              className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-2 text-xs"
            >
              <span className="shrink-0 rounded bg-slate-800 px-2.5 py-1 font-mono-tabular font-bold text-[#f5c71a]">
                {row.keyLabel}
              </span>
              <span className="text-right text-slate-200">{isEn ? row.descEn : row.descPl}</span>
            </div>
          ))}
        </div>

        <div className="rounded-lg border border-sky-500/40 bg-sky-950/30 p-3 text-xs text-sky-200">
          {isTram
            ? isEn
              ? 'Rule reminder: Drive with 0% throttle (coasting) across red 600V section insulators to prevent tripping the WS Fast Breaker. Observe SB signals: horizontal bar (—) = STOP, vertical (|) = GO.'
              : 'Zasada ruchu TW: Przez czerwone izolatory sekcyjne 600V przejeżdżaj na wybiegu (0% mocy), aby nie wyrzuciło Wyłącznika Szybkiego WS. Sygnalizacja SB: kreska pozioma (—) = STÓJ, pionowa (|) = JEDŹ.'
            : isEn
              ? 'Rule reminder: Pull into stop bays within ≤ 0.35 m of the curb, engage ECAS kneeling [K], and stop at On-Demand (NŻ) stops whenever the red STOP alert lights up. On Urbino 18, watch the articulation angle in Reverse [R] (< 44°).'
              : 'Zasada ruchu MZA: Podjeżdżaj do krawężnika na ≤ 0.35 m, włączaj przyklęk ECAS [K] i zatrzymuj się na przystankach NŻ, gdy świeci kontrolka STOP. W Urbino 18 pilnuj kąta przegubu na wstecznym [R] (< 44°).'}
        </div>
      </div>
    </div>
  );
}
