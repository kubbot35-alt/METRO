import { useI18n } from '../../i18n/LanguageContext';

interface IProcedureCardSpec {
  readonly id: string;
  readonly badge: string;
  readonly titlePl: string;
  readonly titleEn: string;
  readonly bodyPl: string;
  readonly bodyEn: string;
}

const PROCEDURES: readonly IProcedureCardSpec[] = [
  {
    id: 'quick_start',
    badge: 'START',
    titlePl: '1. Podstawy jazdy (Szybki Start)',
    titleEn: '1. Driving Basics (Quick Start)',
    bodyPl: 'Przyspieszaj nastawnikiem (W / S lub suwak), hamuj płynnie (Spacja). Na stacji zatrzymaj czoło przy wskaźniku W4 i otwórz drzwi od strony peronu: Lewe [Q] (peron wyspowy) lub Prawe [E] (peron boczny).',
    bodyEn: 'Accelerate with master controller (W / S or slider), brake smoothly (Space). At stations align the nose at the W4 sign and open platform-side doors: Left [Q] (island) or Right [E] (side platform).',
  },
  {
    id: 'cold_dark',
    badge: '1–4',
    titlePl: '2. Rozruch Cold & Dark (Hala STP)',
    titleEn: '2. Cold & Dark Startup (Depot Hall)',
    bodyPl: 'Wykonaj sekwencję klawiszami [1] Bateria 110V → [2] Podłączenie 3. szyny 750V → [3] Próba hamulców pneumatycznych → [4] Nawrotnik + tablice SIP, a następnie włącz reflektory [L]. Za pełny rozruch otrzymasz +30% XP.',
    bodyEn: 'Run sequence [1] 110V Battery → [2] 750V 3rd-Rail Power → [3] Pneumatic Brake Test → [4] Reverser & SIP Boards, then switch on headlights [L]. Completing Cold & Dark awards +30% XP.',
  },
  {
    id: 'sop2',
    badge: 'SOP-2',
    titlePl: '3. System SOP-2 (ATP) i Czuwak CA/SHP',
    titleEn: '3. SOP-2 (ATP) & CA/SHP Vigilance',
    bodyPl: 'SOP-2 pilnuje dozwolonej prędkości i odstępów semaforowych — przekroczenie limitu o >7 km/h przez 2,5 s uruchamia hamowanie nagłe. Powyżej 15 km/h potwierdzaj lampkę/buczer Czuwaka CA/SHP klawiszem [Spacja] lub [C].',
    bodyEn: 'SOP-2 enforces speed limits and signal aspects — exceeding the limit by >7 km/h for 2.5 s triggers emergency braking. Above 15 km/h acknowledge the CA/SHP vigilance lamp/buzzer with [Space] or [C].',
  },
  {
    id: 'w4_psd',
    badge: 'W4 / PSD',
    titlePl: '4. Wskaźnik W4 i Drzwi Peronowe PSD (Linia M3)',
    titleEn: '4. W4 Stop Marker & Platform Screen Doors (Line M3)',
    bodyPl: 'Na linii M3 stacje wyposażono w szklane drzwi PSD. Aby otworzyć drzwi pociągu i PSD, zatrzymaj skład z dokładnością ±1,0 m od znaku W4 — HUD podpowie kierunek korekty (podjedź / cofnij).',
    bodyEn: 'Line M3 stations use glass PSD gates. To open train and platform doors together, stop within ±1.0 m of the W4 marker — the HUD displays exact forward/reverse adjustment guidance.',
  },
  {
    id: 'dead_zones',
    badge: '750V WS',
    titlePl: '5. Strefy Martwe 750V (We8a) i Wyłącznik Szybki (WS)',
    titleEn: '5. 750V Dead Zones (We8a) & High-Speed Breaker (WS)',
    bodyPl: 'Przed wskaźnikiem We8a (izolator sekcyjny 3. szyny) zdejmij moc na 0%, aby przejechać rozpędem. Jeśli wybije Wyłącznik Szybki (WS), ustaw nastawnik w pozycji 0 i załącz WS w kabinie 3D lub w panelu TCMS [T].',
    bodyEn: 'Before a We8a 3rd-rail section insulator, cut throttle to 0% and coast through. If the High-Speed Breaker (WS) trips, return the controller to neutral 0 and close WS in the 3D cab or TCMS [T].',
  },
  {
    id: 'mcb_tcms',
    badge: 'MCB [7]',
    titlePl: '6. Szafa Bezpieczników MCB [7] i Komputer TCMS [T]',
    titleEn: '6. MCB Breaker Cabinet [7] & TCMS Diagnostics [T]',
    bodyPl: 'Przy usterce falownika, drzwi lub sprężarki (ciśnienie <5,5 bar blokuje hamulce sprężynowe) obróć kamerę do szafy MCB klawiszem [7] i kliknij wybity bezpiecznik, albo zresetuj/odizoluj wagon w TCMS [T]. Powrót do kabiny: [1].',
    bodyEn: 'On inverter, door, or compressor faults (pressure <5.5 bar locks spring brakes), switch to the rear MCB cabinet with [7] and click the tripped breaker, or reset/isolate cars in TCMS [T]. Return to cab: [1].',
  },
];

export function QuickStartProceduresList() {
  const { tr } = useI18n();
  return (
    <div data-testid="help-procedures-list" className="space-y-2.5 mb-4">
      {PROCEDURES.map((proc) => (
        <article
          key={proc.id}
          className="rounded-lg border border-slate-800 bg-[#090d16]/90 p-3 space-y-1"
        >
          <div className="flex items-center gap-2">
            <span className="px-1.5 py-0.5 rounded bg-[#f5c71a]/18 border border-[#f5c71a]/60 text-[#f5c71a] text-[10px] font-mono-tabular font-bold shrink-0">
              {proc.badge}
            </span>
            <h3 className="font-display text-xs sm:text-sm font-bold text-slate-100">
              {tr(proc.titlePl, proc.titleEn)}
            </h3>
          </div>
          <p className="text-[11.5px] text-slate-300 leading-relaxed">
            {tr(proc.bodyPl, proc.bodyEn)}
          </p>
        </article>
      ))}
    </div>
  );
}
