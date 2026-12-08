export type SpecialModeCardId =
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
    badgePl: 'POMOC TECHNICZNA [G]',
    badgeEn: 'RESCUE TOWING [G]',
    titlePl: 'Holowanie (Pomoc Techniczna)',
    titleEn: 'Rescue Towing (Recovery)',
    descPl: 'Podejdź do uszkodzonego składu z prędkością ≤ 5 km/h, sprzęgnij [G] i odholuj na stację.',
    descEn: 'Approach the disabled consist at ≤ 5 km/h, couple [G], and tow it safely to the station.',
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
