export type SpecialModeCardId =
  | 'depot_shunting'
  | 'tunnel_evacuation'
  | 'station_duty'
  | 'museum_night'
  | 'rescue_vistula_m2'
  | 'homologation_test'
  | 'stadium_match'
  | 'rescue_towing'
  | 'dispatcher'
  | 'passenger_spotting'
  | 'night_service'
  | 'academy'
  | 'line_builder';

export interface ISpecialModeCardSpec {
  readonly id: SpecialModeCardId;
  readonly accentHex: string;
  readonly badgePl: string;
  readonly badgeEn: string;
  readonly titlePl: string;
  readonly titleEn: string;
  readonly descPl: string;
  readonly descEn: string;
  readonly ctaPl: string;
  readonly ctaEn: string;
}

const RAW_CARDS: ReadonlyArray<Omit<ISpecialModeCardSpec, 'ctaPl' | 'ctaEn'>> = [
  {
    id: 'depot_shunting',
    accentHex: '#14b8a6',
    badgePl: 'STP KABATY / KAROLIN · TOKARKA & MYJNIA 3D',
    badgeEn: 'STP KABATY / KAROLIN · WHEEL LATHE & 3D WASH',
    titlePl: 'Służba Manewrowa w Zajezdni (Tokarka & Myjnia 3D)',
    titleEn: 'Depot Shunting Duty (Underfloor Wheel Lathe & 3D Wash)',
    descPl: 'Najedź składem z płaskimi miejscami na kołach na Tokarkę Podtorową (-94 m), przetocz obręcze do 100%, otwórz bramy segmentowe [R]/[H] i przejedź 2–5 km/h przez Myjnię 3D ze szczotkami!',
    descEn: 'Drive a consist with wheel flats onto the Underfloor Wheel Lathe (-94 m), reprofile rims to 100%, open segmented gates [R]/[H], and pass at 2–5 km/h through the 3D brush wash!',
  },
  {
    id: 'tunnel_evacuation',
    accentHex: '#ef4444',
    badgePl: 'KRYZYS W TUNELU · 0V + TRAP EWAKUACYJNY',
    badgeEn: 'TUNNEL CRISIS · 0V + EVACUATION RAMP',
    titlePl: 'Protokół Ewakuacji Pasażerów w Tunelu (0V)',
    titleEn: 'Tunnel Passenger Evacuation Protocol (0V)',
    descPl: 'Odbierz pilne wezwanie z Interkomu Pasażerskiego, zatrzymaj skład w tunelu, włącz oświetlenie awaryjne i PA, zażądaj odcięcia 750V (0V) od OCC [R] i wyprowadź pasażerów po kładce!',
    descEn: 'Answer an urgent Passenger Intercom call, stop in the tunnel, enable emergency lights & PA, request 750V cutoff (0V) from OCC [R], and evacuate passengers along the walkway!',
  },
  {
    id: 'station_duty',
    accentHex: '#0ea5e9',
    badgePl: 'SOM · PATROL FPP · M1 / M2 / M3',
    badgeEn: 'SOM · FPP PATROL · M1 / M2 / M3',
    titlePl: 'Dyżurny Stacji / Patrol SOM (FPP)',
    titleEn: 'Station Duty Officer / SOM Patrol (FPP)',
    descPl: 'Zejdź na wybraną stację M1/M2/M3 w widoku FPP z latarką [F] i radiem [R]: restartuj schody, odbieraj SOS, zabezpieczaj bagaż z wstrzymaniem ruchu OCC i sprawdzaj AED/PSD.',
    descEn: 'Patrol any M1/M2/M3 station in FPP with flashlight [F] & radio [R]: restart escalators, answer SOS calls, secure unattended luggage with OCC bypass & inspect AED/PSD.',
  },
  {
    id: 'museum_night',
    accentHex: '#a855f7',
    badgePl: 'EVENT · SERIA 81 · M1→M2→M3',
    badgeEn: 'EVENT · SERIES 81 · M1→M2→M3',
    titlePl: 'Noc Muzeów w Metrze Warszawskim',
    titleEn: 'Museum Night in Warsaw Metro',
    descPl: 'Zabytkowa Seria 81 z rozświetlonego STP Kabaty przez M1, łącznicę Świętokrzyska, podwiślany tunel M2 i finał na M3 z drzwiami PSD oraz miłośnikami z aparatami!',
    descEn: 'Heritage Series 81 from illuminated STP Kabaty via M1, Świętokrzyska connector, under-Vistula M2, and M3 PSD finale with railfan camera flashes!',
  },
  {
    id: 'rescue_vistula_m2',
    accentHex: '#f97316',
    badgePl: 'HOLOWANIE 2.0 · WISŁA M2 · [8]',
    badgeEn: 'RESCUE 2.0 · VISTULA M2 · [8]',
    titlePl: 'Wyciąganie składu spod dna Wisły (M2)',
    titleEn: 'Under-Vistula Consist Rescue (M2)',
    descPl: 'Kamera Sprzęgu [8], precyzyjny dojazd 1–3 km/h, zapięcie Scharfenberga [G] i wyciągnięcie 12-wagonowego składu (2x masa) pod stromy podjazd M2!',
    descEn: 'Coupler Camera [8], precision 1–3 km/h approach, Scharfenberg latch [G], and pulling a 12-car consist (2× mass) up the steep M2 Vistula climb!',
  },
  {
    id: 'homologation_test',
    accentHex: '#eab308',
    badgePl: 'CERTYFIKAT +350 XP',
    badgeEn: 'CERTIFICATE +350 XP',
    titlePl: 'Jazda Homologacyjna (Test Składu)',
    titleEn: 'Homologation Test Run',
    descPl: 'Pusty skład z balastem wodnym z STP Karolin / Kabaty: test 0→80 km/h, próba hamowania 80→0 km/h i strefa 750V.',
    descEn: 'Empty test consist with water ballast from STP Karolin / Kabaty: 0→80 km/h sprint, 80→0 km/h brake test & 750V zone.',
  },
  {
    id: 'stadium_match',
    accentHex: '#dc2626',
    badgePl: 'M2 · 23:30 · 280 T',
    badgeEn: 'M2 · 23:30 · 280 T',
    titlePl: 'Mecz na Narodowym (M2)',
    titleEn: 'Match at Narodowy (M2)',
    descPl: 'Tłum kibiców po meczu na Stadionie Narodowym (100% obciążenia, 280 t) i ciasny takt na M2.',
    descEn: 'Post-match fan surge at Stadion Narodowy (100% crush load, 280 t) and tight M2 headway.',
  },
  {
    id: 'rescue_towing',
    accentHex: '#f59e0b',
    badgePl: 'HOLOWANIE 2.0 · [8] & [G]',
    badgeEn: 'RESCUE 2.0 · [8] & [G]',
    titlePl: 'Holowanie (Pomoc Techniczna)',
    titleEn: 'Rescue Towing (Recovery)',
    descPl: 'Użyj Kamery Sprzęgu [8], podejdź 1–3 km/h, sprzęgnij Scharfenberga [G] i odholuj 12 wagonów na stację.',
    descEn: 'Use Coupler Camera [8], creep in at 1–3 km/h, latch Scharfenberg [G], and tow all 12 cars.',
  },
  {
    id: 'dispatcher',
    accentHex: '#38bdf8',
    badgePl: 'NASTAWNIA SBL',
    badgeEn: 'CTC CONSOLE',
    titlePl: 'Dyspozytor Ruchu',
    titleEn: 'Traffic Dispatcher',
    descPl: 'Zarządzaj ruchem AI, semaforami SBL i usterkami na żywym schemacie linii metra.',
    descEn: 'Control AI trains, block signals, and track incidents from the live CTC schematic.',
  },
  {
    id: 'passenger_spotting',
    accentHex: '#10b981',
    badgePl: 'ATO · OBSERWATOR',
    badgeEn: 'ATO · SPOTTER',
    titlePl: 'Tryb Pasażera / Trainspotting',
    titleEn: 'Passenger / Trainspotting',
    descPl: 'Podróżuj w 6-wagonowym składzie z autopilotem ATO lub obserwuj ruch AI na peronach.',
    descEn: 'Ride inside the 6-car passenger consist under ATO or spot live AI trains on platforms.',
  },
  {
    id: 'night_service',
    accentHex: '#fb923c',
    badgePl: 'INSPEKCJA 02:30',
    badgeEn: 'NIGHT INSPECTION',
    titlePl: 'Nocny Serwis',
    titleEn: 'Night Service',
    descPl: 'Nocny objazd techniczny w ciemnym tunelu — mijaj ekipy BHP ≤ 20 km/h z klaksonem [H].',
    descEn: 'Late-night track inspection — pass maintenance crews at ≤ 20 km/h and sound horn [H].',
  },
  {
    id: 'academy',
    accentHex: '#22d3ee',
    badgePl: 'SZKOLENIE +250 XP',
    badgeEn: 'TRAINING +250 XP',
    titlePl: 'Akademia Maszynisty',
    titleEn: 'Driver Academy',
    descPl: 'Pięcioetapowy kurs interaktywny: światła, nastawnik, czuwak, radio i precyzyjne W4.',
    descEn: 'Five-step guided tutorial: headlights, controller, vigilance, radio, and W4 braking.',
  },
  {
    id: 'line_builder',
    accentHex: '#d61f2c',
    badgePl: 'EDYTOR TRAS',
    badgeEn: 'ROUTE EDITOR',
    titlePl: 'Kreator Tras',
    titleEn: 'Route Builder',
    descPl: 'Zaprojektuj własną linię z dowolnym kolorem, układem stacji, łukami i wyjazdem z STP.',
    descEn: 'Design a custom metro line with your own stations, track curves, and optional surface depot.',
  },
];

export const SPECIAL_MODE_CARDS: readonly ISpecialModeCardSpec[] = RAW_CARDS.map((item) => ({
  ...item,
  ctaPl: item.id === 'line_builder' ? 'Otwórz kreator' : item.id === 'passenger_spotting' ? 'Wybierz widok' : 'Uruchom tryb',
  ctaEn: item.id === 'line_builder' ? 'Open Editor' : item.id === 'passenger_spotting' ? 'Open View' : 'Launch Mode',
}));
