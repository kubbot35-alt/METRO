import type { TransportModuleId } from '../contracts/transportModule';

export type MultimodalBadgeId =
  | 'master_rails_and_asphalt'
  | 'prl_classic_and_modern'
  | 'flawless_service'
  | 'king_of_depots';

export interface IMultimodalBadgeDescriptor {
  readonly id: MultimodalBadgeId;
  readonly iconCode: string;
  readonly titlePl: string;
  readonly titleEn: string;
  readonly descPl: string;
  readonly descEn: string;
  readonly rewardXp: number;
}

export interface IDailyMultimodalContract {
  readonly id: string;
  readonly moduleId: TransportModuleId;
  readonly lineId: string;
  readonly titlePl: string;
  readonly titleEn: string;
  readonly goalPl: string;
  readonly goalEn: string;
  readonly rewardXp: number;
}

export interface IDailyMultimodalState {
  readonly dateKeyWarsaw: string;
  readonly completedModules: readonly TransportModuleId[];
  readonly bonusClaimed: boolean;
  readonly multimodalStreakDays: number;
}

export const MULTIMODAL_BADGE_CATALOG: readonly IMultimodalBadgeDescriptor[] = [
  {
    id: 'master_rails_and_asphalt',
    iconCode: 'WTP·3X',
    titlePl: 'Władca Szyn i Asfaltu',
    titleEn: 'Master of Rails & Asphalt',
    descPl: 'Ukończ kursy w Metrze, Tramwajach Warszawskich oraz Autobusach MZA.',
    descEn: 'Complete service runs in Metro, Warsaw Trams, and MZA Buses.',
    rewardXp: 350,
  },
  {
    id: 'prl_classic_and_modern',
    iconCode: '81·105·U18',
    titlePl: 'Klasyka PRL i Nowoczesność',
    titleEn: 'PRL Classics & Modernity',
    descPl: 'Poprowadź kultową Serię 81, skład Konstal 105Na oraz przegubowy Solaris Urbino 18.',
    descEn: 'Drive the classic Series 81, Konstal 105Na, and articulated Solaris Urbino 18.',
    rewardXp: 400,
  },
  {
    id: 'flawless_service',
    iconCode: '≥95%',
    titlePl: 'Służba bez Skazy',
    titleEn: 'Flawless Duty',
    descPl: 'Zdobądź ocenę ≥95% bez przekroczenia sygnału S1 / SB / czerwonego światła.',
    descEn: 'Achieve ≥95% rating with zero S1 / SB / red traffic signal violations.',
    rewardXp: 300,
  },
  {
    id: 'king_of_depots',
    iconCode: 'STP·R3·R1',
    titlePl: 'Król Zajezdni',
    titleEn: 'King of Depots',
    descPl: 'Wykonaj pełny wyjazd Cold & Dark z STP Kabaty/Karolin, R-3 Mokotów i R-1 Woronicza.',
    descEn: 'Complete Cold & Dark depot pull-outs from STP Kabaty/Karolin, R-3 Mokotów, and R-1 Woronicza.',
    rewardXp: 450,
  },
];

const METRO_CONTRACT_POOL: readonly Omit<IDailyMultimodalContract, 'id'>[] = [
  {
    moduleId: 'metro',
    lineId: 'M2',
    titlePl: 'M2: Rekuperacja pod Wisłą',
    titleEn: 'M2: Under-Vistula Regeneration',
    goalPl: 'Przejedź odcinek centralny M2 z odzyskiem energii ED i precyzją zatrzymania W4 ≤ 0.5 m.',
    goalEn: 'Drive M2 central section with ED energy recovery and W4 stop precision ≤ 0.5 m.',
    rewardXp: 220,
  },
  {
    moduleId: 'metro',
    lineId: 'M1',
    titlePl: 'M1: Ekspres Kabaty – Centrum',
    titleEn: 'M1: Kabaty – Centrum Express',
    goalPl: 'Utrzymaj punktualność ±15 s na linii M1 bez zadziałania SHP/SOP-2.',
    goalEn: 'Maintain ±15 s schedule punctuality on Line M1 with zero SHP/SOP-2 trips.',
    rewardXp: 220,
  },
  {
    moduleId: 'metro',
    lineId: 'M3',
    titlePl: 'M3: Synchronizacja Drzwi Peronowych PSD',
    titleEn: 'M3: Platform Screen Doors PSD Sync',
    goalPl: 'Wykonaj kurs na linii M3 Stadion Narodowy – Gocław ze 100% synchronizacją PSD.',
    goalEn: 'Complete Line M3 Stadion – Gocław run with 100% PSD alignment.',
    rewardXp: 240,
  },
];

const TRAM_CONTRACT_POOL: readonly Omit<IDailyMultimodalContract, 'id'>[] = [
  {
    moduleId: 'trams',
    lineId: '9',
    titlePl: 'Linia 9: Płynny przejazd przez Most Poniatowskiego',
    titleEn: 'Line 9: Smooth Poniatowski Bridge Crossing',
    goalPl: 'Ukończ kurs na Linii 9 bez użycia awaryjnego hamulca szynowego i bez SPAD na SB.',
    goalEn: 'Complete Line 9 without emergency magnetic track braking and zero SB signal violations.',
    rewardXp: 210,
  },
  {
    moduleId: 'trams',
    lineId: '17',
    titlePl: 'Linia 17: Wyjazd Stopiątką z Zajezdni R-3 Mokotów',
    titleEn: 'Line 17: Konstal 105Na Pull-Out from R-3 Mokotów',
    goalPl: 'Poprowadź kurs na trasie Służewiec / R-3 ↔ Rondo ONZ z bezbłędną jazdą przez izolatory.',
    goalEn: 'Drive Służewiec / R-3 ↔ Rondo ONZ with clean coasting across section insulators.',
    rewardXp: 230,
  },
];

const BUS_CONTRACT_POOL: readonly Omit<IDailyMultimodalContract, 'id'>[] = [
  {
    moduleId: 'buses',
    lineId: '175',
    titlePl: 'Linia 175: Ekspres Lotniskowy BUSPAS',
    titleEn: 'Line 175: Airport BUSPAS Express',
    goalPl: 'Dowiedź pasażerów z Lotniska Chopina na Pl. Piłsudskiego z podjazdem ≤ 0.35 m do krawężnika.',
    goalEn: 'Carry passengers from Chopin Airport to Piłsudski Sq. with ≤ 0.35 m curb docking.',
    rewardXp: 210,
  },
  {
    moduleId: 'buses',
    lineId: '179',
    titlePl: 'Linia 179: 100% Przyklęków ECAS i Przystanków NŻ',
    titleEn: 'Line 179: 100% ECAS Kneeling & On-Demand Stops',
    goalPl: 'Obsłuż wszystkie przystanki Na Żądanie na Ursynowie bez przekroczenia kąta przegubu.',
    goalEn: 'Serve all On-Demand stops across Ursynów roundabouts without jackknife warnings.',
    rewardXp: 230,
  },
];

export function resolveWarsawDateKey(now: Date = new Date()): string {
  try {
    const fmt = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Europe/Warsaw',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    return fmt.format(now);
  } catch {
    return now.toISOString().slice(0, 10);
  }
}

function hashDateKey(dateKey: string): number {
  let h = 2166136261;
  for (let i = 0; i < dateKey.length; i += 1) {
    h ^= dateKey.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export function generateDailyMultimodalContracts(
  dateKeyWarsaw: string = resolveWarsawDateKey(),
): readonly IDailyMultimodalContract[] {
  const seed = hashDateKey(dateKeyWarsaw);
  const m = METRO_CONTRACT_POOL[seed % METRO_CONTRACT_POOL.length];
  const t = TRAM_CONTRACT_POOL[(seed >> 3) % TRAM_CONTRACT_POOL.length];
  const b = BUS_CONTRACT_POOL[(seed >> 6) % BUS_CONTRACT_POOL.length];
  return [
    { ...m, id: `daily-${dateKeyWarsaw}-metro` },
    { ...t, id: `daily-${dateKeyWarsaw}-trams` },
    { ...b, id: `daily-${dateKeyWarsaw}-buses` },
  ];
}
