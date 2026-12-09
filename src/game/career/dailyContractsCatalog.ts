import type { MetroLineId, TrainModelId } from '../../engine/types';

export type DailyContractMetricId =
  | 'vistula_regen_kwh'
  | 'm3_psd_precise_stops'
  | 'seria81_cold_dark_no_hud_stops'
  | 'dead_zones_clean'
  | 'punctual_arrivals'
  | 'som_patrol_tasks'
  | 'tunnel_interventions'
  | 'eco_grade_a_run'
  | 'smooth_comfort_stops'
  | 'wtp_synced_stations';

export interface IDailyContractSpec {
  readonly id: DailyContractMetricId;
  readonly targetValue: number;
  readonly unitPl: string;
  readonly unitEn: string;
  readonly rewardXp: number;
  readonly recommendedLineId?: MetroLineId;
  readonly recommendedTrainId?: TrainModelId;
  readonly recommendColdDark?: boolean;
  readonly recommendStationDuty?: boolean;
  readonly titlePl: string;
  readonly titleEn: string;
  readonly descPl: string;
  readonly descEn: string;
}

export const DAILY_CONTRACTS_POOL: readonly IDailyContractSpec[] = [
  {
    id: 'vistula_regen_kwh',
    targetValue: 45,
    unitPl: 'kWh',
    unitEn: 'kWh',
    rewardXp: 160,
    recommendedLineId: 'M2',
    recommendedTrainId: 'varsovia',
    titlePl: 'Mistrz Rekuperacji (Wisła M2)',
    titleEn: 'Regeneration Master (Vistula M2)',
    descPl: 'Odzyskaj min. 45 kWh podczas hamowania elektrodynamicznego na M2 (zjazd pod Wisłę) bez przegrzania hamulców.',
    descEn: 'Recover at least 45 kWh via regenerative braking on M2 (under-Vistula grade) without brake overheating.',
  },
  {
    id: 'm3_psd_precise_stops',
    targetValue: 5,
    unitPl: 'stacji',
    unitEn: 'stops',
    rewardXp: 150,
    recommendedLineId: 'M3',
    recommendedTrainId: 'varsovia',
    titlePl: 'Szwajcarski Zegarek (PSD M3)',
    titleEn: 'Swiss Precision (M3 PSD)',
    descPl: 'Przejedź 5 stacji na linii M3 z precyzją zatrzymania przy drzwiach PSD poniżej ±0.4 m.',
    descEn: 'Serve 5 stations on line M3 with PSD alignment stop precision within ±0.4 m.',
  },
  {
    id: 'seria81_cold_dark_no_hud_stops',
    targetValue: 4,
    unitPl: 'stacji',
    unitEn: 'stops',
    rewardXp: 185,
    recommendedLineId: 'M1',
    recommendedTrainId: 'seria81',
    recommendColdDark: true,
    titlePl: 'Weteran Klasyki (Seria 81 · Bez HUD)',
    titleEn: 'Classic Veteran (Series 81 · No HUD)',
    descPl: 'Ukończ rozruch Cold & Dark w Serii 81 i obsłuż 4 stacje bez włączonego pełnego HUD (tryb czysty F1).',
    descEn: 'Complete Cold & Dark startup in Series 81 and serve 4 stations with Clean HUD hidden (F1).',
  },
  {
    id: 'dead_zones_clean',
    targetValue: 3,
    unitPl: 'strefy',
    unitEn: 'zones',
    rewardXp: 140,
    recommendedLineId: 'M1',
    recommendedTrainId: 'inspiro',
    titlePl: 'Bezpieczeństwo Przede Wszystkim (750V)',
    titleEn: 'Safety First (750V Dead Zones)',
    descPl: 'Poprawnie pokonaj 3 strefy bezprądowe 3. szyny 750V na wybiegu bez wybicia Wyłącznika Szybkiego (WS).',
    descEn: 'Coast cleanly through 3 third-rail 750V dead zones without tripping the High-Speed Circuit Breaker (WS).',
  },
  {
    id: 'punctual_arrivals',
    targetValue: 6,
    unitPl: 'stacji',
    unitEn: 'stops',
    rewardXp: 130,
    recommendedLineId: 'M1',
    recommendedTrainId: 'alstom',
    titlePl: 'Rozkład Co Do Sekundy',
    titleEn: 'On-The-Dot Timetable',
    descPl: 'Zaliczone 6 punktualnych przyjazdów na stacje (odchylenie od rozkładu ≤ ±25 s).',
    descEn: 'Achieve 6 punctual station arrivals within ±25 seconds of schedule.',
  },
  {
    id: 'som_patrol_tasks',
    targetValue: 3,
    unitPl: 'zadań',
    unitEn: 'tasks',
    rewardXp: 145,
    recommendedLineId: 'M1',
    recommendStationDuty: true,
    titlePl: 'Wzór Dyżurnego Stacji (SOM)',
    titleEn: 'Exemplary Station Officer (SOM)',
    descPl: 'Wykonaj 3 interwencje w trybie Dyżurnego Stacji / Patrolu SOM (schody, SOS, bagaż lub kontrola AED/PSD).',
    descEn: 'Complete 3 duties in Station Duty Officer / SOM Patrol mode (escalator, SOS, luggage, or AED/PSD).',
  },
  {
    id: 'tunnel_interventions',
    targetValue: 1,
    unitPl: 'akcja',
    unitEn: 'repair',
    rewardXp: 165,
    recommendedLineId: 'M1',
    recommendedTrainId: 'inspiro',
    titlePl: 'Inspektor Tunelu z Latarką',
    titleEn: 'Tunnel Flashlight Inspector',
    descPl: 'Wyjdź na kładkę ewakuacyjną w tunelu z latarką [F] i usuń usterkę terenową lub przeszkodę na torze.',
    descEn: 'Step onto the tunnel evacuation walkway with flashlight [F] and complete a field repair or track check.',
  },
  {
    id: 'eco_grade_a_run',
    targetValue: 1,
    unitPl: 'kurs',
    unitEn: 'run',
    rewardXp: 150,
    recommendedLineId: 'M2',
    recommendedTrainId: 'inspiro',
    titlePl: 'Mistrz Eco-Coast (Klasa A)',
    titleEn: 'Eco-Coast Champion (Class A)',
    descPl: 'Ukończ kurs pasażerski z oceną efektywności energetycznej Eco-Driving klasy A.',
    descEn: 'Finish a passenger duty run with an Eco-Driving energy grade of A.',
  },
  {
    id: 'smooth_comfort_stops',
    targetValue: 5,
    unitPl: 'stacji',
    unitEn: 'stops',
    rewardXp: 135,
    recommendedLineId: 'M2',
    recommendedTrainId: 'alstom',
    titlePl: 'Aksamitne Hamowanie (Komfort ≥ 92%)',
    titleEn: 'Velvet Braking (Comfort ≥ 92%)',
    descPl: 'Obsłuż 5 stacji z rzędu utrzymując wysoki komfort pasażerów (≥ 92%) bez szarpnięć.',
    descEn: 'Serve 5 stations while maintaining passenger comfort at or above 92%.',
  },
  {
    id: 'wtp_synced_stations',
    targetValue: 4,
    unitPl: 'stacji',
    unitEn: 'stops',
    rewardXp: 130,
    recommendedLineId: 'M1',
    recommendedTrainId: 'varsovia',
    titlePl: 'Kurs z Danymi Warszawy (WTP)',
    titleEn: 'Warsaw WTP Synced Duty',
    descPl: 'Obsłuż 4 stacje z aktywnym modułem WTP Live Sync (Online lub Model Rozkładowy WTP).',
    descEn: 'Serve 4 stations with WTP Live Sync active (Online or WTP Schedule Model).',
  },
];

export function getDailyContractSpec(id: DailyContractMetricId): IDailyContractSpec {
  return DAILY_CONTRACTS_POOL.find((c) => c.id === id) ?? DAILY_CONTRACTS_POOL[0];
}
