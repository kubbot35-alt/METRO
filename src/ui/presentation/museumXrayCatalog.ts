import type { TrainModelId } from '../../engine/types';
import { MUSEUM_XRAY_HOTSPOTS, type IMuseumHotspotSpec, type MuseumHotspotId } from './museumHotspotsData';

export { MUSEUM_XRAY_HOTSPOTS, type IMuseumHotspotSpec, type MuseumHotspotId };

export interface IMetroTimelineMilestone {
  readonly id: string;
  readonly year: string;
  readonly trainModelId: TrainModelId;
  readonly lineBadge: string;
  readonly accentHex: string;
  readonly titlePl: string;
  readonly titleEn: string;
  readonly summaryPl: string;
  readonly summaryEn: string;
}

export interface IMuseumShowroomState {
  readonly active: boolean;
  readonly xRayMode: boolean;
  readonly selectedHotspotId: MuseumHotspotId | null;
  readonly selectedTimelineId: string;
  readonly orbitYawRad: number;
  readonly orbitPitchRad: number;
  readonly orbitDistanceM: number;
}

export const DEFAULT_MUSEUM_ORBIT = {
  yawRad: 0.62,
  pitchRad: 0.24,
  distanceM: 17.5,
  minDistanceM: 5.5,
  maxDistanceM: 34.0,
  minPitchRad: -0.05,
  maxPitchRad: 0.88,
} as const;

export const WARSAW_METRO_TIMELINE: readonly IMetroTimelineMilestone[] = [
  {
    id: 'm1_1995',
    year: '1995',
    trainModelId: 'seria81',
    lineBadge: 'M1',
    accentHex: '#2563eb',
    titlePl: 'Otwarcie Metra: Kabaty – Politechnika',
    titleEn: 'Metro Opening: Kabaty – Politechnika',
    summaryPl: '7 kwietnia 1995 r. na tory wyjeżdżają pierwsze wagony Serii 81 (81-717.3/714.3) z bazy STP Kabaty.',
    summaryEn: 'On April 7, 1995, the first Series 81 trains roll out of STP Kabaty serving 11 stations.',
  },
  {
    id: 'alstom_2000',
    year: '2000',
    trainModelId: 'alstom',
    lineBadge: 'M1',
    accentHex: '#0284c7',
    titlePl: 'Debiut Alstom Metropolis 98B',
    titleEn: 'Alstom Metropolis 98B Debut',
    summaryPl: 'Nowoczesne składy z falownikami IGBT i cichym wnętrzem otwierają nową erę warszawskiej kolei podziemnej.',
    summaryEn: 'Modern IGBT-driven trains with quiet interiors usher in a new generation for Warsaw Metro.',
  },
  {
    id: 'm1_mlociny_2008',
    year: '2008',
    trainModelId: 'seria81',
    lineBadge: 'M1',
    accentHex: '#3b82f6',
    titlePl: 'Cała Linia M1: Kabaty – Młociny',
    titleEn: 'Full M1 Line: Kabaty – Młociny',
    summaryPl: 'Ukończenie wszystkich 21 stacji pierwszej linii (23,1 km) łączącej Ursynów z Bielanami.',
    summaryEn: 'Completion of all 21 M1 stations (23.1 km), connecting Ursynów directly to Bielany.',
  },
  {
    id: 'inspiro_2013',
    year: '2013',
    trainModelId: 'inspiro',
    lineBadge: 'M1/M2',
    accentHex: '#eab308',
    titlePl: 'Wejście Siemens Inspiro',
    titleEn: 'Siemens Inspiro Enters Service',
    summaryPl: 'Pierwsze w pełni jednoprzestrzenne 6-wagonowe pociągi z nowoczesnym pulpitem LCD i aluminiowym pudłem.',
    summaryEn: 'First full walk-through 6-car aluminium trains featuring modern LCD cab instrumentation.',
  },
  {
    id: 'm2_2015',
    year: '2015',
    trainModelId: 'inspiro',
    lineBadge: 'M2',
    accentHex: '#dc2626',
    titlePl: 'Otwarcie M2 i tunel pod Wisłą',
    titleEn: 'M2 Opening & Under-Vistula Tunnel',
    summaryPl: 'Centralny odcinek M2 (Rondo Daszyńskiego – Dworzec Wileński) z najgłębszym zjazdem (-38‰) pod dno Wisły.',
    summaryEn: 'Central M2 section opens with the iconic -38‰ tunnel dive beneath the Vistula riverbed.',
  },
  {
    id: 'varsovia_2022',
    year: '2022',
    trainModelId: 'varsovia',
    lineBadge: 'M1/M2',
    accentHex: '#10b981',
    titlePl: 'Premiera Škoda Varsovia',
    titleEn: 'Škoda Varsovia Premiere',
    summaryPl: 'Najnowsza generacja pociągów Metra Warszawskiego z zaawansowanym TCMS 2.0, CCTV HD i pełną klimatyzacją.',
    summaryEn: 'Latest flagship fleet featuring TCMS 2.0 diagnostics, HD platform CCTV, and full HVAC.',
  },
  {
    id: 'karolin_2026',
    year: '2026',
    trainModelId: 'varsovia',
    lineBadge: 'M2',
    accentHex: '#ef4444',
    titlePl: 'Zachodnie M2: Lazurowa – Karolin i STP Karolin',
    titleEn: 'Western M2: Lazurowa – Karolin & STP Karolin',
    summaryPl: 'Rozbudowa M2 na Bemowo i uruchomienie drugiej, nowoczesnej bazy technicznej STP Karolin z fotowoltaiką.',
    summaryEn: 'M2 extension into Bemowo paired with the brand-new solar-roofed STP Karolin depot.',
  },
  {
    id: 'm3_future',
    year: '2026+',
    trainModelId: 'varsovia',
    lineBadge: 'M3',
    accentHex: '#16a34a',
    titlePl: 'Projekt Linii M3: Stadion Narodowy – Gocław',
    titleEn: 'Future M3 Line: Stadion Narodowy – Gocław',
    summaryPl: 'Trzecia linia z automatycznymi szklanymi drzwiami peronowymi PSD i łącznicą techniczną ze Stadionem Narodowym.',
    summaryEn: 'Third metro line introducing full-height automatic platform screen doors (PSD) and M2 connector.',
  },
];

export function createInitialMuseumState(): IMuseumShowroomState {
  return {
    active: false,
    xRayMode: false,
    selectedHotspotId: null,
    selectedTimelineId: 'varsovia_2022',
    orbitYawRad: DEFAULT_MUSEUM_ORBIT.yawRad,
    orbitPitchRad: DEFAULT_MUSEUM_ORBIT.pitchRad,
    orbitDistanceM: DEFAULT_MUSEUM_ORBIT.distanceM,
  };
}

export function clampMuseumOrbit(
  yawRad: number,
  pitchRad: number,
  distanceM: number,
): { readonly yawRad: number; readonly pitchRad: number; readonly distanceM: number } {
  return {
    yawRad,
    pitchRad: Math.max(DEFAULT_MUSEUM_ORBIT.minPitchRad, Math.min(DEFAULT_MUSEUM_ORBIT.maxPitchRad, pitchRad)),
    distanceM: Math.max(DEFAULT_MUSEUM_ORBIT.minDistanceM, Math.min(DEFAULT_MUSEUM_ORBIT.maxDistanceM, distanceM)),
  };
}

export function getMuseumHotspotSpec(id: MuseumHotspotId | null): IMuseumHotspotSpec | null {
  if (!id) return null;
  return MUSEUM_XRAY_HOTSPOTS.find((h) => h.id === id) ?? null;
}

export function getTimelineMilestone(id: string): IMetroTimelineMilestone {
  return WARSAW_METRO_TIMELINE.find((m) => m.id === id) ?? WARSAW_METRO_TIMELINE[0];
}
