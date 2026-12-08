import type { TimeOfDayId } from '../types/stationTypes';
import type { ITimeOfDaySpec } from '../types/systemTypes';

export const RUSH_HOUR_SPEC: ITimeOfDaySpec = {
  id: 'rush',
  name: 'Godziny szczytu',
  clockLabel: '08:00',
  description:
    'Tłoczne perony, częstsze pociągi z naprzeciwka, większe ryzyko czerwonych semaforów i wydłużona wymiana pasażerów (7 s).',
  startClockSec: 8 * 3600,
  boardingDurationSec: 7.0,
  passengerMultiplier: 1.65,
  redSignalProbability: 0.34,
  trafficSpawnMinSec: 22,
  trafficSpawnMaxSec: 40,
  stationLightIntensityA: 28,
  stationLightIntensityB: 18,
  ambientLightIntensity: 0.15,
  stationLightColorHex: 0xe0f2fe,
  fogDensity: 0.0095,
};

export const MIDDAY_SPEC: ITimeOfDaySpec = {
  id: 'midday',
  name: 'Południe',
  clockLabel: '12:30',
  description:
    'Jasne słońce nad STP Kabaty, umiarkowany ruch na peronach i szybka wymiana pasażerów (5 s).',
  startClockSec: 12 * 3600 + 30 * 60,
  boardingDurationSec: 5.0,
  passengerMultiplier: 0.95,
  redSignalProbability: 0.2,
  trafficSpawnMinSec: 34,
  trafficSpawnMaxSec: 56,
  stationLightIntensityA: 25,
  stationLightIntensityB: 16,
  ambientLightIntensity: 0.14,
  stationLightColorHex: 0xf0f9ff,
  fogDensity: 0.009,
};

export const SUNSET_SPEC: ITimeOfDaySpec = {
  id: 'sunset',
  name: 'Zachód Słońca',
  clockLabel: '19:45',
  description:
    'Pomarańczowo-fioletowe niebo nad STP Kabaty, długie cienie hali i popołudniowy ruch powrotny.',
  startClockSec: 19 * 3600 + 45 * 60,
  boardingDurationSec: 5.5,
  passengerMultiplier: 1.15,
  redSignalProbability: 0.24,
  trafficSpawnMinSec: 30,
  trafficSpawnMaxSec: 52,
  stationLightIntensityA: 22,
  stationLightIntensityB: 14,
  ambientLightIntensity: 0.12,
  stationLightColorHex: 0xffedd5,
  fogDensity: 0.0102,
};

export const LATE_EVENING_SPEC: ITimeOfDaySpec = {
  id: 'evening',
  name: 'Późny wieczór',
  clockLabel: '23:30',
  description:
    'Przyciemnione, ciepłe oświetlenie stacji, pojedynczy pasażerowie na peronach, rzadsze mijanki i spokojniejszy ruch w tunelu.',
  startClockSec: 23 * 3600 + 30 * 60,
  boardingDurationSec: 5.0,
  passengerMultiplier: 0.25,
  redSignalProbability: 0.08,
  trafficSpawnMinSec: 70,
  trafficSpawnMaxSec: 115,
  stationLightIntensityA: 12,
  stationLightIntensityB: 8,
  ambientLightIntensity: 0.09,
  stationLightColorHex: 0xfde68a,
  fogDensity: 0.0128,
};

export const NIGHT_SERVICE_SPEC: ITimeOfDaySpec = {
  id: 'night_service',
  name: 'Nocny Serwis',
  clockLabel: '02:30',
  description:
    'Nocna przerwa techniczna: brak pasażerów, przygaszone stacje z kogutami i inspekcja ekip torowych (≤ 20 km/h + klakson).',
  startClockSec: 2 * 3600 + 30 * 60,
  boardingDurationSec: 4.0,
  passengerMultiplier: 0,
  redSignalProbability: 0.14,
  trafficSpawnMinSec: 120,
  trafficSpawnMaxSec: 185,
  stationLightIntensityA: 6,
  stationLightIntensityB: 4,
  ambientLightIntensity: 0.06,
  stationLightColorHex: 0xf59e0b,
  fogDensity: 0.0138,
};

export const TIME_OF_DAY_CATALOG: readonly ITimeOfDaySpec[] = [
  RUSH_HOUR_SPEC,
  MIDDAY_SPEC,
  SUNSET_SPEC,
  LATE_EVENING_SPEC,
  NIGHT_SERVICE_SPEC,
];

export function getTimeOfDaySpec(id: TimeOfDayId): ITimeOfDaySpec {
  return TIME_OF_DAY_CATALOG.find((item) => item.id === id) ?? RUSH_HOUR_SPEC;
}

export function computeEffectivePassengers(baseWaiting: number, multiplier: number): number {
  if (multiplier <= 0 || baseWaiting <= 0) {
    return 0;
  }
  return Math.max(2, Math.round(baseWaiting * multiplier));
}
