import type { TrainModelId } from './types';

export type MuseumHotspotId =
  | 'traction_motors'
  | 'igbt_inverters'
  | 'pneumatics'
  | 'coupler_crash'
  | 'third_rail_sop2'
  | 'hvac_roof';

export interface IMuseumHotspotSpec {
  readonly id: MuseumHotspotId;
  readonly localX: number;
  readonly localY: number;
  readonly localZ: number;
  readonly cameraOffsetX: number;
  readonly cameraOffsetY: number;
  readonly cameraOffsetZ: number;
  readonly accentHex: string;
  readonly titlePl: string;
  readonly titleEn: string;
  readonly subtitlePl: string;
  readonly subtitleEn: string;
  readonly principlePl: string;
  readonly principleEn: string;
  readonly metricsByTrain: Readonly<Record<TrainModelId, { readonly pl: string; readonly en: string }>>;
  readonly triviaPl: string;
  readonly triviaEn: string;
  readonly simRolePl: string;
  readonly simRoleEn: string;
}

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

export const MUSEUM_XRAY_HOTSPOTS: readonly IMuseumHotspotSpec[] = [
  {
    id: 'traction_motors',
    localX: 0.25,
    localY: 0.65,
    localZ: 4.0,
    cameraOffsetX: 4.8,
    cameraOffsetY: 1.45,
    cameraOffsetZ: -3.2,
    accentHex: '#f59e0b',
    titlePl: 'Silniki trakcyjne i przekładnie',
    titleEn: 'Traction Motors & Gearboxes',
    subtitlePl: 'Wózek napędny · przeniesienie momentu obrotowego',
    subtitleEn: 'Motor bogie · torque transmission assembly',
    principlePl: 'Silniki elektryczne zamieniają energię 750V DC na moment napędowy kół, a podczas hamowania pracują jako prądnice (rekuperacja).',
    principleEn: 'Electric motors convert 750V DC traction energy into wheel torque and act as regenerative generators during braking.',
    metricsByTrain: {
      seria81: { pl: '24 × 114 kW DC (szeregowe) · 2736 kW łącznej mocy', en: '24 × 114 kW series DC · 2736 kW total output' },
      alstom: { pl: '16 × 180 kW AC asynchroniczne · 2880 kW · przełożenie ciche', en: '16 × 180 kW 3-phase AC · 2880 kW · low-noise gearing' },
      inspiro: { pl: '16 × 140 kW AC · 2240 kW · lekka aluminiowa konstrukcja', en: '16 × 140 kW AC · 2240 kW · lightweight aluminium hull' },
      varsovia: { pl: '16 × 175 kW AC · 2800 kW · wysoka sprawność rekuperacji', en: '16 × 175 kW AC · 2800 kW · high regen efficiency' },
    },
    triviaPl: 'Warszawskie wózki przechodzą pełną rewizję na hali STP Kabaty i STP Karolin co ok. 150 tys. km przebiegu.',
    triviaEn: 'Warsaw bogies undergo major overhauls at STP Kabaty and STP Karolin halls roughly every 150,000 km.',
    simRolePl: 'Odpowiadają za charakterystykę przyspieszenia, pisk kół na łukach, poślizg w deszczu i akustykę falownika.',
    simRoleEn: 'Drives acceleration curves, curve flange squeal, wet-rail wheel slip, and traction acoustics.',
  },
  {
    id: 'igbt_inverters',
    localX: 0,
    localY: 0.65,
    localZ: 10.2,
    cameraOffsetX: 5.8,
    cameraOffsetY: 1.55,
    cameraOffsetZ: -3.4,
    accentHex: '#38bdf8',
    titlePl: 'Falowniki IGBT / Aparatura rozruchowa',
    titleEn: 'IGBT Inverters / Traction Control',
    subtitlePl: 'Moduły mocy pod podłogą i magistrala WN 750V',
    subtitleEn: 'Underfloor power electronics & 750V HV bus',
    principlePl: 'Przekształtniki energoelektroniczne modulują napięcie i częstotliwość (VVVF) dla silników trakcyjnych oraz zwracają prąd do 3. szyny.',
    principleEn: 'VVVF power converters modulate voltage and frequency for traction motors while feeding braking power back into the 3rd rail.',
    metricsByTrain: {
      seria81: { pl: 'Rozruch oporowy z wałem kułakowym EKG-17B · 750V DC', en: 'Camshaft resistor bank EKG-17B · 750V DC' },
      alstom: { pl: 'Falowniki ONIX IGBT (Alstom) · charakterystyczny gwizd 1.4 kHz', en: 'Alstom ONIX IGBT inverters · signature 1.4 kHz whine' },
      inspiro: { pl: 'Moduły Siemens SIBAS 32 IGBT · chłodzenie wymuszone', en: 'Siemens SIBAS 32 IGBT modules · forced-air cooling' },
      varsovia: { pl: 'Falowniki Škoda nowej generacji · diagnostyka TCMS 2.0', en: 'Next-gen Škoda inverters · full TCMS 2.0 diagnostics' },
    },
    triviaPl: 'Charakterystyczna „melodia” ruszania Alstoma, Inspiro i Varsovii wynika z przełączania częstotliwości nośnej tranzystorów IGBT.',
    triviaEn: 'The unmistakable departure "melody" of Alstom, Inspiro, and Varsovia comes from IGBT carrier frequency steps.',
    simRolePl: 'Usterki falownika możesz izolować per wagon w panelu TCMS [T], a także wyłączać bezpiecznikiem MCB [7].',
    simRoleEn: 'Inverter faults can be isolated per car in TCMS [T] or reset via the MCB cabinet [7].',
  },
  {
    id: 'pneumatics',
    localX: 0,
    localY: 0.68,
    localZ: 13.6,
    cameraOffsetX: -5.4,
    cameraOffsetY: 1.45,
    cameraOffsetZ: -3.4,
    accentHex: '#10b981',
    titlePl: 'Sprężarka główna i zbiorniki powietrza',
    titleEn: 'Main Compressor & Air Reservoirs',
    subtitlePl: 'Układ pneumatyczny 8–10 bar · hamulce i zawieszenie',
    subtitleEn: '8–10 bar pneumatic circuit · brakes & air springs',
    principlePl: 'Zasila hamulce tarczowe/klockowe, sprężyny pneumatyczne wózków, piasecznicę oraz mechanizm otwierania drzwi pasażerskich.',
    principleEn: 'Supplies friction brakes, secondary air suspension bellows, wheel sanders, and passenger door actuators.',
    metricsByTrain: {
      seria81: { pl: 'Przewód główny 5.0 bar · sprężarka tłokowa EK-4V · klocki żeliwne', en: '5.0 bar brake pipe · EK-4V piston compressor · cast-iron shoes' },
      alstom: { pl: 'Układ elektropneumatyczny Knorr-Bremse · 8.5 bar', en: 'Knorr-Bremse EP braking · 8.5 bar main reservoir' },
      inspiro: { pl: 'Sprężarka śrubowa bezolejowa · 9.0 bar · zawieszenie samopoziomujące', en: 'Oil-free screw compressor · 9.0 bar · self-leveling air springs' },
      varsovia: { pl: 'Dwustopniowy układ pneumatyczny 9.5 bar · szybki test szczelności', en: 'Dual-stage 9.5 bar pneumatics · rapid leak-test valve' },
    },
    triviaPl: 'Podczas każdego rozruchu Cold & Dark na STP Kabaty maszynista musi sprawdzić spadek ciśnienia podczas próby hamulca.',
    triviaEn: 'During every Cold & Dark start at STP Kabaty, drivers verify brake-pipe pressure response before departure.',
    simRolePl: 'Utrzymuje ciśnienie w przewodzie hamulcowym, steruje zawieszeniem kabiny i sykiem hamowania przy zatrzymaniu.',
    simRoleEn: 'Governs brake-pipe pressure, cab air suspension sway, brake release hiss, and tunnel valve isolation.',
  },
  {
    id: 'coupler_crash',
    localX: 0,
    localY: 0.88,
    localZ: 0.0,
    cameraOffsetX: 3.8,
    cameraOffsetY: 1.45,
    cameraOffsetZ: -4.4,
    accentHex: '#f97316',
    titlePl: 'Sprzęg Scharfenberga i pochłaniacz energii',
    titleEn: 'Scharfenberg Coupler & Crash Absorber',
    subtitlePl: 'Automatyczne łączenie mechaniczne, pneumatyczne i elektryczne',
    subtitleEn: 'Automatic mechanical, pneumatic & electrical coupling',
    principlePl: 'Umożliwia sprzęgnięcie dwóch 6-wagonowych składów w kilkanaście sekund bez wchodzenia między zderzaki oraz pochłania energię kolizji.',
    principleEn: 'Automatically couples two 6-car consists within seconds and absorbs impact energy via staged deformation tubes.',
    metricsByTrain: {
      seria81: { pl: 'Sprzęg automatyczny Szarfemberg typu Metro · rygiel stożkowy', en: 'Metro-spec Scharfenberg coupler · conical latch lock' },
      alstom: { pl: 'Sprzęg Scharfenberga z głowicą niskonapięciową i strefą zgniotu', en: 'Scharfenberg head with LV jumper & crumple zone' },
      inspiro: { pl: 'Moduł EN 15227 z rurą zgniotową i osłoną aerodynamiczną', en: 'EN 15227 crash module with deformation tube & fairing' },
      varsovia: { pl: 'Sprzęg nowej generacji z czujnikiem dociśnięcia w TCMS', en: 'Next-gen coupler with live TCMS latch sensor' },
    },
    triviaPl: 'W trybie awaryjnym dwa połączone pociągi tworzą 12-wagonowy zestaw ratunkowy o długości prawie 235 metrów i masie ok. 380 ton.',
    triviaEn: 'In rescue operations, two coupled trains form a 12-car 235-meter consist weighing roughly 380 metric tons.',
    simRolePl: 'Kluczowy w misjach Holowania 2.0 (kamera sprzęgu [8] i łączenie [G] przy 1–3 km/h) oraz inspekcji przed służbą.',
    simRoleEn: 'Central to Rescue Towing 2.0 (Coupler Camera [8] and latch [G] at 1–3 km/h) and pre-shift inspection.',
  },
  {
    id: 'third_rail_sop2',
    localX: -1.32,
    localY: 0.54,
    localZ: 3.7,
    cameraOffsetX: -4.4,
    cameraOffsetY: 1.25,
    cameraOffsetZ: -3.8,
    accentHex: '#ef4444',
    titlePl: 'Odbierak 3. szyny 750V DC i anteny SOP-2',
    titleEn: '750V DC Collector Shoe & SOP-2 Antennas',
    subtitlePl: 'Pobór prądu z dolnego styku oraz indukcyjny odbiór kodów prędkości',
    subtitleEn: 'Bottom-contact power pickup & cab signaling coils',
    principlePl: 'Sprężynowa płoza dociskana jest od dołu do izolowanej 3. szyny 750V DC. Anteny przed wózkiem odbierają na bieżąco kod prędkości SOP-2.',
    principleEn: 'Spring-loaded shoes press upward against the shrouded 750V DC third rail while forward coils read SOP-2 speed codes.',
    metricsByTrain: {
      seria81: { pl: 'Odbierak dolny 750V DC · cewki SOP-2P (M1)', en: 'Bottom-contact 750V DC shoe · SOP-2P coils (M1)' },
      alstom: { pl: 'Odbieraki odłączane pneumatycznie · podwójne anteny SOP-2', en: 'Pneumatically retractable shoes · dual SOP-2 coils' },
      inspiro: { pl: 'Odbierak kompozytowy 750V DC · zgodność SOP-2P / SOP-2W', en: 'Composite 750V DC collector · SOP-2P / SOP-2W ready' },
      varsovia: { pl: 'Odbierak niskostratny + diagnostyka łuku i stref bezprądowych', en: 'Low-loss collector + dead-zone arc monitoring' },
    },
    triviaPl: 'Przejechanie strefy bezprądowej (izolatora sekcyjnego) pod prądem wywołuje silny łuk elektryczny i wybicie Wyłącznika Szybkiego (WS).',
    triviaEn: 'Crossing a 750V section insulator under power draws an electric arc and trips the High-Speed Circuit Breaker (WS).',
    simRolePl: 'Zasila pociąg poza strefami martwymi 750V, generuje iskry łuku oraz przekazuje limity prędkości ATP/SOP-2.',
    simRoleEn: 'Powers the train outside 750V dead zones, produces third-rail sparks, and feeds SOP-2/ATP speed limits.',
  },
  {
    id: 'hvac_roof',
    localX: 0,
    localY: 3.52,
    localZ: 9.6,
    cameraOffsetX: 5.5,
    cameraOffsetY: 2.35,
    cameraOffsetZ: -4.6,
    accentHex: '#22d3ee',
    titlePl: 'Klimatyzacja dachowa HVAC i kanały wentylacji',
    titleEn: 'Roof HVAC Unit & Ventilation Ducts',
    subtitlePl: 'Wymiana powietrza w kabinie i przedziale pasażerskim',
    subtitleEn: 'Cab & passenger saloon climate conditioning',
    principlePl: 'Kompaktowe agregaty dachowe utrzymują komfortową temperaturę i nadciśnienie w kabinie nawet przy pełnym napełnieniu na M1/M2.',
    principleEn: 'Compact roof pods regulate saloon air exchange and positive cab pressure even during M1/M2 peak crush loads.',
    metricsByTrain: {
      seria81: { pl: 'Wentylacja nawiewna grawitacyjno-wymuszona · czerpnie dachowe', en: 'Ram-air & forced roof scoops · heritage ventilation' },
      alstom: { pl: 'Wentylacja mechaniczna salony + klimatyzacja kabiny maszynisty', en: 'Forced saloon ventilation + driver cab A/C' },
      inspiro: { pl: 'Klimatyzacja kabiny + zintegrowane kanały wentylacyjne', en: 'Cab air conditioning + integrated saloon ducts' },
      varsovia: { pl: 'Pełna klimatyzacja HVAC kabiny i całego 6-wagonowego składu', en: 'Full-consist roof HVAC for cab and all 6 saloons' },
    },
    triviaPl: 'Niska skrajnia tuneli metra wymusza płaskie, aerodynamicznie profilowane obudowy agregatów wtopione w linię dachu.',
    triviaEn: 'Tight metro tunnel clearances require low-profile aerodynamic HVAC cowls recessed into the roofline.',
    simRolePl: 'Wpływa na komfort pasażerów i pobór mocy pomocniczej (widoczny na wskaźniku Eco-Driving oraz w panelu MCB [7]).',
    simRoleEn: 'Affects passenger comfort and auxiliary power draw visible in Eco-Driving and the MCB cabinet [7].',
  },
];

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
