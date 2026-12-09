import type { ChallengeId, IChallengeOutcome, IChallengeSpec } from '../../engine/types';
import { BASE_CHALLENGE_SPECS } from './challengeSpecsBaseData';
import { EVENT_CHALLENGE_SPECS } from './challengeSpecsEventsData';

export const CHALLENGE_CATALOG: readonly IChallengeSpec[] = [
  ...BASE_CHALLENGE_SPECS,
  ...EVENT_CHALLENGE_SPECS,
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
