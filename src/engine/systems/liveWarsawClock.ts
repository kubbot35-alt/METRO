import { getTimeOfDaySpec } from './timeOfDayCatalog';
import type { TimeOfDayId } from '../types/stationTypes';
import type { ITimeOfDaySpec } from '../types/systemTypes';

export interface ILiveWarsawClockSpec {
  readonly enabled: boolean;
  readonly startClockSec: number;
  readonly clockLabel: string;
  readonly mappedTimeOfDayId: TimeOfDayId;
  readonly sunElevationDeg: number;
  readonly passengerMultiplier: number;
  readonly trafficSpawnMinSec: number;
  readonly trafficSpawnMaxSec: number;
  readonly phaseLabelPl: string;
  readonly phaseLabelEn: string;
}

function pad2(value: number): string {
  return String(Math.max(0, Math.floor(value))).padStart(2, '0');
}

export function resolveLiveWarsawClockSpec(now: Date = new Date()): ILiveWarsawClockSpec {
  const hours = now.getHours();
  const minutes = now.getMinutes();
  const seconds = now.getSeconds();
  const startClockSec = hours * 3600 + minutes * 60 + seconds;
  const clockLabel = `${pad2(hours)}:${pad2(minutes)}`;
  const hourFloat = hours + minutes / 60;

  // Approximate Warsaw (52.23°N) diurnal solar elevation curve
  const solarWave = Math.sin(((hourFloat - 6) / 12) * Math.PI);
  const sunElevationDeg = Math.round(Math.max(-18, Math.min(58, solarWave * 52)));

  if (hourFloat >= 6.5 && hourFloat < 10.0) {
    return {
      enabled: true,
      startClockSec,
      clockLabel,
      mappedTimeOfDayId: 'rush',
      sunElevationDeg,
      passengerMultiplier: 1.55,
      trafficSpawnMinSec: 22,
      trafficSpawnMaxSec: 38,
      phaseLabelPl: 'Szczyt poranny (Warszawa LIVE)',
      phaseLabelEn: 'Morning Rush (Warsaw LIVE)',
    };
  }

  if (hourFloat >= 10.0 && hourFloat < 15.5) {
    return {
      enabled: true,
      startClockSec,
      clockLabel,
      mappedTimeOfDayId: 'midday',
      sunElevationDeg,
      passengerMultiplier: 1.0,
      trafficSpawnMinSec: 32,
      trafficSpawnMaxSec: 52,
      phaseLabelPl: 'Ruch dzienny (Warszawa LIVE)',
      phaseLabelEn: 'Midday Service (Warsaw LIVE)',
    };
  }

  if (hourFloat >= 15.5 && hourFloat < 20.0) {
    return {
      enabled: true,
      startClockSec,
      clockLabel,
      mappedTimeOfDayId: 'sunset',
      sunElevationDeg,
      passengerMultiplier: 1.35,
      trafficSpawnMinSec: 24,
      trafficSpawnMaxSec: 42,
      phaseLabelPl: 'Szczyt popołudniowy (Warszawa LIVE)',
      phaseLabelEn: 'Afternoon Peak (Warsaw LIVE)',
    };
  }

  if (hourFloat >= 20.0 || hourFloat < 1.0) {
    return {
      enabled: true,
      startClockSec,
      clockLabel,
      mappedTimeOfDayId: 'evening',
      sunElevationDeg,
      passengerMultiplier: 0.45,
      trafficSpawnMinSec: 56,
      trafficSpawnMaxSec: 92,
      phaseLabelPl: 'Ruch wieczorny (Warszawa LIVE)',
      phaseLabelEn: 'Evening Service (Warsaw LIVE)',
    };
  }

  return {
    enabled: true,
    startClockSec,
    clockLabel,
    mappedTimeOfDayId: 'night_service',
    sunElevationDeg,
    passengerMultiplier: 0.15,
    trafficSpawnMinSec: 110,
    trafficSpawnMaxSec: 170,
    phaseLabelPl: 'Przerwa nocna (Warszawa LIVE)',
    phaseLabelEn: 'Overnight Window (Warsaw LIVE)',
  };
}

export function buildLiveTimeOfDaySpec(now: Date = new Date()): {
  readonly timeOfDay: ITimeOfDaySpec;
  readonly liveClock: ILiveWarsawClockSpec;
} {
  const liveClock = resolveLiveWarsawClockSpec(now);
  const base = getTimeOfDaySpec(liveClock.mappedTimeOfDayId);
  return {
    liveClock,
    timeOfDay: {
      ...base,
      name: `${liveClock.phaseLabelPl}`,
      clockLabel: liveClock.clockLabel,
      startClockSec: liveClock.startClockSec,
      passengerMultiplier: liveClock.passengerMultiplier,
      trafficSpawnMinSec: liveClock.trafficSpawnMinSec,
      trafficSpawnMaxSec: liveClock.trafficSpawnMaxSec,
    },
  };
}
