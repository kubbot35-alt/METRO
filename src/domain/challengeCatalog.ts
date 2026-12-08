import type { ChallengeId, IChallengeOutcome, IChallengeSpec } from './types';

export const CHALLENGE_CATALOG: readonly IChallengeSpec[] = [
  {
    id: 'inverter_fault',
    title: 'Awaria falownika',
    shortLabel: 'Moc 60% · Opóźn. < 20s',
    badge: 'MOC 60%',
    description:
      'Moc silników trakcyjnych ograniczona do 60%. Wolniejsze przyspieszenie i trudniejsze podjazdy — ukończ kurs ze średnim opóźnieniem poniżej 20 sekund.',
    objectiveSummary: 'Moc 60% · Cel: opóźnienie < 20 s · Wszystkie stacje',
    tractionMultiplier: 0.6,
    skipStations: false,
    stationPassLimitKmh: null,
    maxAllowedDelaySec: 20,
    forceTimeOfDay: null,
    redSignalProbability: null,
    doorFaultProbability: null,
    czuwakMinSec: null,
    czuwakMaxSec: null,
    rewardAchievementId: 'challenge_inverter_fault',
  },
  {
    id: 'technical_run',
    title: 'Przejazd techniczny',
    shortLabel: 'Bez postojów · Stacje 40 km/h',
    badge: 'BEZ PASAŻERÓW',
    description:
      'Pusty skład służbowy bez zatrzymań na stacjach. Mijaj perony z ograniczeniem do 40 km/h, pilnując semaforów, zakrętów oraz czuwaka.',
    objectiveSummary: 'Bez postojów · Limit 40 km/h na stacjach · Bez wykroczeń ATP',
    tractionMultiplier: 1.0,
    skipStations: true,
    stationPassLimitKmh: 40,
    maxAllowedDelaySec: null,
    forceTimeOfDay: null,
    redSignalProbability: null,
    doorFaultProbability: 0,
    czuwakMinSec: null,
    czuwakMaxSec: null,
    rewardAchievementId: 'challenge_technical_run',
  },
  {
    id: 'black_series',
    title: 'Czarna seria',
    shortLabel: 'Szczyt · Czuwak 30s · Awarie',
    badge: 'EKSTREMALNY',
    description:
      'Godziny szczytu, bardzo częste czerwone semafory, częstsze awarie drzwi i czuwak co 30 sekund. Sprawdzian dla najlepszych maszynistów.',
    objectiveSummary: 'Szczyt 08:00 · Czuwak co 30 s · Częste semafory i awarie drzwi',
    tractionMultiplier: 1.0,
    skipStations: false,
    stationPassLimitKmh: null,
    maxAllowedDelaySec: null,
    forceTimeOfDay: 'rush',
    redSignalProbability: 0.52,
    doorFaultProbability: 0.65,
    czuwakMinSec: 28,
    czuwakMaxSec: 32,
    rewardAchievementId: 'challenge_black_series',
  },
  {
    id: 'night_service',
    title: 'Nocny Serwis (Inspekcja)',
    shortLabel: '02:30 · Ekipy ≤20 km/h + Klakson',
    badge: '02:30 SERWIS',
    description:
      'Nocna przerwa techniczna bez pasażerów, przygaszone stacje z lampami awaryjnymi i losowe ekipy torowe. Mijaj każdą ekipę ≤ 20 km/h po nadaniu klaksonu [H].',
    objectiveSummary: '02:30 · Brak pasażerów · Ekipy torowe: ≤ 20 km/h + Klakson [H]',
    tractionMultiplier: 1.0,
    skipStations: true,
    stationPassLimitKmh: null,
    maxAllowedDelaySec: null,
    forceTimeOfDay: 'night_service',
    redSignalProbability: 0.14,
    doorFaultProbability: 0,
    czuwakMinSec: null,
    czuwakMaxSec: null,
    rewardAchievementId: 'night_inspector',
  },
  {
    id: 'rescue_towing',
    title: 'Holowanie (Pomoc Techniczna)',
    shortLabel: 'Tunel 10→5 km/h · Sprzęg [G] · 2x Masa',
    badge: 'SPRZĘG [G] · 30 KM/H',
    description:
      'Pociąg techniczny bez pasażerów. Dojedź do uszkodzonego składu w tunelu (10 km/h od 100 m, ≤ 5 km/h na ostatnich 15 m), połącz sprzęg Scharfenberga [G] i przepchnij oba składy (2x masa, limit 30 km/h) do stacji docelowej.',
    objectiveSummary: 'Dojazd ≤ 5 km/h · Sprzęg Scharfenberga [G] · Holowanie 2x masa ≤ 30 km/h',
    tractionMultiplier: 1.0,
    skipStations: true,
    stationPassLimitKmh: 30,
    maxAllowedDelaySec: null,
    forceTimeOfDay: null,
    redSignalProbability: 0.12,
    doorFaultProbability: 0,
    czuwakMinSec: null,
    czuwakMaxSec: null,
    rewardAchievementId: 'technical_rescue',
  },
  {
    id: 'stadium_match',
    title: 'Mecz na Narodowym (M2)',
    shortLabel: '23:30 · 100% Obciążenie · Duży ruch',
    badge: 'MECZE · 280 T',
    description:
      'Wieczorny rozładunek kibiców po meczu na linii M2. Na Stadionie Narodowym do pociągu wsiada tłum (masa rośnie do 280 t!), co wydłuża drogę hamowania przy ciasnym takcie pociągu poprzedzającego.',
    objectiveSummary: 'Linia M2 · Pełne obciążenie (280 t) · Punktualnie ≤ 25 s i komfort ≥ 70%',
    tractionMultiplier: 1.0,
    skipStations: false,
    stationPassLimitKmh: null,
    maxAllowedDelaySec: 25,
    forceTimeOfDay: 'evening',
    forceLineId: 'M2',
    forceLeadingTrain: true,
    stationSurge: { stationName: 'Stadion Narodowy', waitingMultiplier: 7.5 },
    redSignalProbability: 0.36,
    doorFaultProbability: null,
    czuwakMinSec: null,
    czuwakMaxSec: null,
    rewardAchievementId: 'master_match_driver',
  },
  {
    id: 'homologation_test',
    title: 'Jazda Homologacyjna / Próba Hamowania',
    shortLabel: '0→80 km/h · Próba 80→0 · Strefa 750V',
    badge: 'HOMOLOGACJA +350 XP',
    description:
      'Wyjazd pustym składem pomiarowym (ze zbiornikami balastowymi w salonie) z STP Karolin lub STP Kabaty. Wykonaj 3 próby odbiorowe: rozpęd 0→80 km/h, próbę drogi hamowania 80→0 km/h oraz przejazd przez strefę martwą 750V z kontrolą temperatury tarcz.',
    objectiveSummary: 'Etap 1: 0→80 km/h · Etap 2: Hamowanie 80→0 km/h · Etap 3: Strefa 750V i tarcze ≤ 295°C',
    tractionMultiplier: 1.0,
    skipStations: true,
    stationPassLimitKmh: 80,
    maxAllowedDelaySec: null,
    forceTimeOfDay: 'midday',
    redSignalProbability: 0.08,
    doorFaultProbability: 0,
    czuwakMinSec: null,
    czuwakMaxSec: null,
    rewardAchievementId: 'challenge_technical_run',
  },
  {
    id: 'rescue_vistula_m2',
    title: 'Wyciąganie składu spod dna Wisły (M2)',
    shortLabel: 'M2 Wisła · Kamera Sprzęgu [8] · 12 wagonów',
    badge: 'HOLOWANIE 2.0 · M2',
    description:
      'Uszkodzony skład utknął na dnie tunelu pod Wisłą między CNK a Stadionem Narodowym! Zjedź z górki, użyj Kamery Sprzęgu [8], najedź delikatnie 1–3 km/h (>5 km/h uszkodzi sprzęg), połącz Scharfenberga [G] i wyciągnij 12-wagonowy skład (2x masa) po stromym podjeździe!',
    objectiveSummary: 'Kamera Sprzęgu [8] · Dojazd 1–3 km/h · Sprzęg [G] · Podjazd spod Wisły (12 wagonów)',
    tractionMultiplier: 1.0,
    skipStations: true,
    stationPassLimitKmh: 30,
    maxAllowedDelaySec: null,
    forceTimeOfDay: 'evening',
    forceLineId: 'M2',
    redSignalProbability: 0.1,
    doorFaultProbability: 0,
    czuwakMinSec: null,
    czuwakMaxSec: null,
    rewardAchievementId: 'technical_rescue',
  },
  {
    id: 'museum_night',
    title: 'Noc Muzeów w Metrze Warszawskim',
    shortLabel: 'Seria 81 · M1 → M2 pod Wisłą → M3 Gocław',
    badge: 'EVENT · SERIA 81',
    description:
      'Późnowieczorny przejazd zabytkową Serią 81 z rozświetlonego STP Kabaty przez M1, łącznicę Świętokrzyska, tunel M2 pod Wisłą i łącznicę Stadion Narodowy aż na nową linię M3 z drzwiami PSD! Na peronach czekają miłośnicy komunikacji z aparatami.',
    objectiveSummary: 'Zabytkowa Seria 81 · Mega-trasa M1 → M2 → M3 · Zapowiedzi historyczne i fani na peronach',
    tractionMultiplier: 1.0,
    skipStations: false,
    stationPassLimitKmh: null,
    maxAllowedDelaySec: null,
    forceTimeOfDay: 'evening',
    forceLineId: 'MUSEUM_NIGHT',
    redSignalProbability: 0.14,
    doorFaultProbability: 0.12,
    czuwakMinSec: null,
    czuwakMaxSec: null,
    rewardAchievementId: 'master_match_driver',
  },
  {
    id: 'depot_shunting',
    title: 'Służba Manewrowa w Zajezdni (Tokarka Podtorowa & Myjnia 3D)',
    shortLabel: 'Tokarka -94m · Bramy [R]/[H] · Myjnia 2–5 km/h',
    badge: 'STP MANEWRY +300 XP',
    description:
      'Skład po gwałtownym poślizgu hamowania ma płaskie miejsca na kołach (62%). Najedź na sygnał Ms2 na Tokarkę Podtorową w hali STP (-94 m), przetocz obręcze do 100%, otwórz bramy segmentowe przez Kanał 3 [R] lub klakson [H], przejedź 2–5 km/h przez Myjnię 3D ze szczotkami i wyjedź na szlak!',
    objectiveSummary: '1. Tokarka Podtorowa (-94 m → 100% obręczy) · 2. Bramy segmentowe [R]/[H] · 3. Myjnia 3D (2–5 km/h)',
    tractionMultiplier: 1.0,
    skipStations: false,
    stationPassLimitKmh: null,
    maxAllowedDelaySec: null,
    forceTimeOfDay: 'midday',
    redSignalProbability: 0.08,
    doorFaultProbability: 0,
    czuwakMinSec: null,
    czuwakMaxSec: null,
    rewardAchievementId: 'challenge_technical_run',
  },
  {
    id: 'tunnel_evacuation',
    title: 'Protokół Ewakuacji Pasażerów w Tunelu (0V)',
    shortLabel: 'Interkom · Odcięcie 750V (0V) · Trap i Kładka',
    badge: 'EWAKUACJA +400 XP',
    description:
      'Podczas kursu dochodzi do zadymienia pod wagonem i zaniku jazdy w tunelu! Odbierz wezwanie Interkomu Pasażerskiego, zatrzymaj skład (0 km/h), włącz oświetlenie awaryjne i komunikat PA (Kanał 4), zażądaj od OCC odcięcia 750V w 3. szynie (czekaj na potwierdzenie 0V!) i wyprowadź pasażerów po kładce.',
    objectiveSummary: 'Krok 1: Stop + Światła + PA · Krok 2: OCC 750V → 0V · Krok 3: Trap ewakuacyjny i kładka (48/48 pasażerów)',
    tractionMultiplier: 1.0,
    skipStations: false,
    stationPassLimitKmh: null,
    maxAllowedDelaySec: null,
    forceTimeOfDay: 'rush',
    redSignalProbability: 0.15,
    doorFaultProbability: 0,
    czuwakMinSec: null,
    czuwakMaxSec: null,
    rewardAchievementId: 'technical_rescue',
  },
];

export function getChallengeSpec(id: ChallengeId): IChallengeSpec {
  return CHALLENGE_CATALOG.find((item) => item.id === id) ?? CHALLENGE_CATALOG[0];
}

export interface IChallengeEvalInput {
  readonly challenge: IChallengeSpec;
  readonly stationsServed: number;
  readonly stationsMissed: number;
  readonly totalStations: number;
  readonly averageDeviationSec: number;
  readonly finalDeviationSec: number;
  readonly redSignalViolations: number;
  readonly overspeedViolations: number;
  readonly czuwakViolations: number;
  readonly nightCrewTotal?: number;
  readonly nightCrewPassed?: number;
  readonly nightCrewViolated?: number;
  readonly rescueCoupled?: boolean;
  readonly rescueCompleted?: boolean;
  readonly rescueDamageCount?: number;
  readonly comfortAveragePercent?: number;
}

function evaluateInverterFault(input: IChallengeEvalInput): IChallengeOutcome {
  const worstDelay = Math.max(input.averageDeviationSec, input.finalDeviationSec);
  const limit = input.challenge.maxAllowedDelaySec ?? 20;
  if (input.stationsMissed > 0) return { passed: false, reason: `Pominięto stacje (${input.stationsMissed}) — wymagana obsługa całej trasy.` };
  if (worstDelay >= limit) return { passed: false, reason: `Opóźnienie ${Math.round(worstDelay)} s przekroczyło limit ${limit} s.` };
  return { passed: true, reason: `Ukończono z mocą 60% i opóźnieniem ${Math.max(0, Math.round(worstDelay))} s (< 20 s).` };
}

function evaluateTechnicalRun(input: IChallengeEvalInput): IChallengeOutcome {
  if (input.redSignalViolations > 0) return { passed: false, reason: `Przejechano czerwony semafor (${input.redSignalViolations}x).` };
  if (input.czuwakViolations > 0) return { passed: false, reason: `Brak potwierdzenia czuwaka (${input.czuwakViolations}x).` };
  if (input.overspeedViolations > 2) return { passed: false, reason: `Zbyt wiele przekroczeń prędkości (${input.overspeedViolations}x, maks. 2).` };
  return { passed: true, reason: 'Bezpieczny przejazd techniczny przez całą trasę zgodnie z limitami.' };
}

function evaluateNightService(input: IChallengeEvalInput): IChallengeOutcome {
  const total = input.nightCrewTotal ?? 0;
  const passed = input.nightCrewPassed ?? 0;
  const violated = input.nightCrewViolated ?? 0;
  if (violated > 0) return { passed: false, reason: `Naruszenie zasad BHP przy ekipach torowych (${violated} z ${total}) — wymagane ≤ 20 km/h i klakson [H].` };
  if (input.redSignalViolations > 0 || input.czuwakViolations > 0) return { passed: false, reason: 'Naruszenie sygnalizacji ATP lub czuwaka podczas nocnej inspekcji tunelu.' };
  return { passed: true, reason: `Bezbłędna inspekcja nocna! Wszystkie punkty kontrolne (${passed}/${total}) zaliczone bezpiecznie.` };
}

function evaluateBlackSeries(input: IChallengeEvalInput): IChallengeOutcome {
  if (input.stationsMissed > 0) return { passed: false, reason: `Pominięto stacje (${input.stationsMissed}) podczas Czarnej serii.` };
  if (input.redSignalViolations > 1 || input.czuwakViolations > 1) return { passed: false, reason: 'Zbyt wiele poważnych naruszeń ATP lub czuwaka w trybie Czarna seria.' };
  return { passed: true, reason: 'Przetrwałeś Czarną serię i doprowadziłeś skład bezpiecznie do końca trasy!' };
}

function evaluateRescueTowing(input: IChallengeEvalInput): IChallengeOutcome {
  if (!input.rescueCoupled || !input.rescueCompleted) {
    return { passed: false, reason: 'Nie odholowano uszkodzonego składu do stacji docelowej.' };
  }
  if ((input.rescueDamageCount ?? 0) > 0) {
    return { passed: false, reason: `Uszkodzono sprzęg Scharfenberga przy uderzeniu > 5 km/h (${input.rescueDamageCount}x).` };
  }
  if (input.redSignalViolations > 0 || input.czuwakViolations > 0) {
    return { passed: false, reason: 'Naruszenie sygnalizacji ATP lub czuwaka podczas holowania 12-wagonowego składu.' };
  }
  return { passed: true, reason: 'Bezbłędna akcja ratunkowa! Sprzęg Scharfenberga połączony płynnie, a 12-wagonowy skład odholowany bezpiecznie (≤ 30 km/h).' };
}

function evaluateStadiumMatch(input: IChallengeEvalInput): IChallengeOutcome {
  if (input.stationsMissed > 0) return { passed: false, reason: `Pominięto stacje (${input.stationsMissed}) podczas rozwożenia kibiców.` };
  if ((input.comfortAveragePercent ?? 100) < 70) return { passed: false, reason: `Zbyt niski komfort (${Math.round(input.comfortAveragePercent ?? 0)}% < 70%) przy pełnym obciążeniu 280 t.` };
  const worstDelay = Math.max(input.averageDeviationSec, input.finalDeviationSec);
  if (worstDelay > 25) return { passed: false, reason: `Opóźnienie ${Math.round(worstDelay)} s przekroczyło limit 25 s.` };
  return { passed: true, reason: 'Mistrzowski rozładunek Stadionu Narodowego! Płynna jazda składem 280 t.' };
}

function evaluateHomologationTest(input: IChallengeEvalInput): IChallengeOutcome {
  if (input.redSignalViolations > 0) return { passed: false, reason: `Przejechano czerwony semafor S1 (${input.redSignalViolations}x) podczas prób homologacyjnych.` };
  if (input.czuwakViolations > 0) return { passed: false, reason: `Brak potwierdzenia czuwaka CA/SHP (${input.czuwakViolations}x) podczas jazdy pomiarowej.` };
  return { passed: true, reason: 'Certyfikat Homologacji wydany! Próba 0→80 km/h, droga hamowania 80→0 km/h oraz test strefy martwej 750V zaliczone (+350 XP).' };
}

function evaluateMuseumNight(input: IChallengeEvalInput): IChallengeOutcome {
  if (input.redSignalViolations > 0) {
    return { passed: false, reason: `Przejechano czerwony semafor S1 (${input.redSignalViolations}x) podczas Nocy Muzeów.` };
  }
  return {
    passed: true,
    reason: 'Noc Muzeów w Metrze ukończona! Zabytkowa Seria 81 połączyła M1, podwiślany tunel M2 i nowoczesną linię M3 przy owacji pasażerów.',
  };
}

export function evaluateChallengeOutcome(input: IChallengeEvalInput): IChallengeOutcome {
  const id = input.challenge.id;
  if (id === 'inverter_fault') return evaluateInverterFault(input);
  if (id === 'technical_run' || id === 'depot_shunting') return evaluateTechnicalRun(input);
  if (id === 'rescue_towing' || id === 'rescue_vistula_m2') return evaluateRescueTowing(input);
  if (id === 'stadium_match') return evaluateStadiumMatch(input);
  if (id === 'homologation_test') return evaluateHomologationTest(input);
  if (id === 'museum_night' || id === 'tunnel_evacuation') return evaluateMuseumNight(input);
  return id === 'night_service' ? evaluateNightService(input) : evaluateBlackSeries(input);
}
