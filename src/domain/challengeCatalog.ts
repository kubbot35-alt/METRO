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
    return { passed: false, reason: `Uszkodzono sprzęg Scharfenberga przy uderzeniu > 6 km/h (${input.rescueDamageCount}x).` };
  }
  if (input.redSignalViolations > 0 || input.czuwakViolations > 0) {
    return { passed: false, reason: 'Naruszenie sygnalizacji ATP lub czuwaka podczas holowania składu.' };
  }
  return { passed: true, reason: 'Bezbłędna akcja ratunkowa! Sprzęg Scharfenberga połączony płynnie, a uszkodzony skład odholowany bezpiecznie (≤ 30 km/h).' };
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

export function evaluateChallengeOutcome(input: IChallengeEvalInput): IChallengeOutcome {
  const id = input.challenge.id;
  if (id === 'inverter_fault') return evaluateInverterFault(input);
  if (id === 'technical_run') return evaluateTechnicalRun(input);
  if (id === 'rescue_towing') return evaluateRescueTowing(input);
  if (id === 'stadium_match') return evaluateStadiumMatch(input);
  if (id === 'homologation_test') return evaluateHomologationTest(input);
  return id === 'night_service' ? evaluateNightService(input) : evaluateBlackSeries(input);
}
