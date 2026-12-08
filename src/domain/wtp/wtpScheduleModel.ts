import {
  WTP_STATION_TRANSFER_HUBS,
  findWtpTransferHub,
} from './wtpStationCatalog';
import type {
  IWtpAlert,
  IWtpHeadwaySpec,
  IWtpLineStatus,
  IWtpSurfaceDeparture,
  WtpDataSource,
  WtpDayType,
} from './wtpTypes';

export interface IWarsawDateTimeParts {
  readonly year: number;
  readonly month: number;
  readonly day: number;
  readonly weekday: number; // 0 = Sun, 1 = Mon, ..., 6 = Sat
  readonly hour: number;
  readonly minute: number;
  readonly second: number;
  readonly minuteOfDay: number;
  readonly clockLabel: string;
}

const FIXED_PL_HOLIDAYS = new Set<string>([
  '01-01', '01-06', '05-01', '05-03', '08-15', '11-01', '11-11', '12-25', '12-26',
]);

function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

export function getWarsawDateTimeParts(now: Date = new Date()): IWarsawDateTimeParts {
  try {
    const fmt = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Warsaw',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
    const parts = fmt.formatToParts(now);
    const get = (type: string): string => parts.find((p) => p.type === type)?.value ?? '';
    const year = Number.parseInt(get('year'), 10) || now.getUTCFullYear();
    const month = Number.parseInt(get('month'), 10) || (now.getUTCMonth() + 1);
    const day = Number.parseInt(get('day'), 10) || now.getUTCDate();
    const hourRaw = Number.parseInt(get('hour'), 10);
    const hour = Number.isFinite(hourRaw) ? hourRaw % 24 : now.getHours();
    const minute = Number.parseInt(get('minute'), 10) || 0;
    const second = Number.parseInt(get('second'), 10) || 0;
    const wdMap: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    const weekday = wdMap[get('weekday')] ?? now.getDay();
    return {
      year,
      month,
      day,
      weekday,
      hour,
      minute,
      second,
      minuteOfDay: hour * 60 + minute,
      clockLabel: `${pad2(hour)}:${pad2(minute)}`,
    };
  } catch {
    const hour = now.getHours();
    const minute = now.getMinutes();
    return {
      year: now.getFullYear(),
      month: now.getMonth() + 1,
      day: now.getDate(),
      weekday: now.getDay(),
      hour,
      minute,
      second: now.getSeconds(),
      minuteOfDay: hour * 60 + minute,
      clockLabel: `${pad2(hour)}:${pad2(minute)}`,
    };
  }
}

export function resolveWtpDayType(parts: IWarsawDateTimeParts): WtpDayType {
  const mmdd = `${pad2(parts.month)}-${pad2(parts.day)}`;
  if (parts.weekday === 0 || FIXED_PL_HOLIDAYS.has(mmdd)) return 'sunday_holiday';
  if (parts.weekday === 6) return 'saturday';
  return 'weekday';
}

export function isWeekendNightMetroRunning(parts: IWarsawDateTimeParts): boolean {
  // Friday night -> Saturday 00:15-03:00 and Saturday night -> Sunday 00:15-03:00
  const isSatOrSunEarly = (parts.weekday === 6 || parts.weekday === 0) && parts.hour >= 0 && parts.hour < 3;
  const isFriOrSatLate = (parts.weekday === 5 || parts.weekday === 6) && parts.hour === 23 && parts.minute >= 45;
  return isSatOrSunEarly || isFriOrSatLate;
}

export function formatHeadwayLabel(headwaySec: number): string {
  const clamped = Math.max(60, Math.round(headwaySec));
  const mins = Math.floor(clamped / 60);
  const secs = clamped % 60;
  return secs >= 10 ? `${mins} min ${secs} s` : `${mins} min`;
}

function resolveModelHeadwaySec(lineId: 'M1' | 'M2' | 'M3', parts: IWarsawDateTimeParts, dayType: WtpDayType): { readonly sec: number; readonly isNight: boolean } {
  const h = parts.hour + parts.minute / 60;
  const weekendNight = isWeekendNightMetroRunning(parts);
  if (h >= 0.25 && h < 4.9) {
    if (weekendNight && h < 3.0) {
      return { sec: 900, isNight: true }; // 15 min Fri/Sat night courses
    }
    return { sec: 900, isNight: true };
  }
  if (dayType === 'weekday') {
    const isMorningPeak = h >= 6.5 && h < 9.5;
    const isAfternoonPeak = h >= 15.0 && h < 19.0;
    if (isMorningPeak || isAfternoonPeak) {
      if (lineId === 'M1') return { sec: 140, isNight: false }; // 2 min 20 s
      if (lineId === 'M2') return { sec: 170, isNight: false }; // 2 min 50 s
      return { sec: 200, isNight: false }; // M3 planned 3 min 20 s
    }
    if (h >= 9.5 && h < 15.0) {
      if (lineId === 'M1') return { sec: 240, isNight: false }; // 4 min
      if (lineId === 'M2') return { sec: 270, isNight: false }; // 4 min 30 s
      return { sec: 280, isNight: false };
    }
    if (h >= 19.0 && h < 22.0) {
      if (lineId === 'M1') return { sec: 330, isNight: false }; // 5 min 30 s
      if (lineId === 'M2') return { sec: 360, isNight: false }; // 6 min
      return { sec: 300, isNight: false };
    }
    return { sec: lineId === 'M1' ? 480 : 540, isNight: false }; // 8-9 min late evening / early morning
  }
  // Saturday / Sunday / Holiday
  if (h >= 8.0 && h < 20.5) {
    if (dayType === 'saturday') {
      return { sec: lineId === 'M1' ? 300 : lineId === 'M2' ? 330 : 300, isNight: false };
    }
    return { sec: lineId === 'M1' ? 360 : lineId === 'M2' ? 390 : 360, isNight: false };
  }
  return { sec: 540, isNight: false };
}

export function calibrateAiTrafficFromHeadway(
  lineId: 'M1' | 'M2' | 'M3',
  headwaySec: number,
  dayType: WtpDayType,
  isNightService: boolean,
  source: WtpDataSource,
): IWtpHeadwaySpec {
  const safeSec = Math.max(110, Math.min(960, Math.round(headwaySec)));
  // Map real Warsaw headway (140s..900s) to engaging simulator encounter intervals (16s..95s)
  const ratio = Math.max(0, Math.min(1, (safeSec - 140) / (900 - 140)));
  const trafficSpawnMinSec = Math.round(16 + ratio * 52);
  const trafficSpawnMaxSec = Math.round(28 + ratio * 76);
  const activeAiCount = Math.max(2, Math.min(9, Math.round(9 - ratio * 7)));
  const depotReleaseIntervalSec = Math.round(35 + ratio * 115);
  const peakFactor = Math.round((1.5 - ratio * 0.95) * 100) / 100;
  return {
    lineId,
    headwaySec: safeSec,
    headwayLabel: formatHeadwayLabel(safeSec),
    dayType,
    isNightService,
    source,
    activeAiCount,
    trafficSpawnMinSec,
    trafficSpawnMaxSec,
    depotReleaseIntervalSec,
    peakFactor,
  };
}

export function buildWtpHeadwaysForTime(
  parts: IWarsawDateTimeParts,
  liveOverrides?: Partial<Record<'M1' | 'M2' | 'M3', { readonly headwaySec: number; readonly source: WtpDataSource }>>,
): Readonly<Record<'M1' | 'M2' | 'M3', IWtpHeadwaySpec>> {
  const dayType = resolveWtpDayType(parts);
  const lines: readonly ('M1' | 'M2' | 'M3')[] = ['M1', 'M2', 'M3'];
  const result = {} as Record<'M1' | 'M2' | 'M3', IWtpHeadwaySpec>;
  for (const lineId of lines) {
    const model = resolveModelHeadwaySec(lineId, parts, dayType);
    const live = liveOverrides?.[lineId];
    const sec = live && Number.isFinite(live.headwaySec) ? live.headwaySec : model.sec;
    const source: WtpDataSource = live ? live.source : 'offline_model';
    result[lineId] = calibrateAiTrafficFromHeadway(lineId, sec, dayType, model.isNight, source);
  }
  return result;
}

export function buildSurfaceTransfersForStation(
  stationName: string,
  parts: IWarsawDateTimeParts,
  source: WtpDataSource = 'offline_model',
): readonly IWtpSurfaceDeparture[] {
  const hub = findWtpTransferHub(stationName);
  if (!hub) return [];
  const dayType = resolveWtpDayType(parts);
  const isPeak = dayType === 'weekday' && ((parts.hour >= 6 && parts.hour < 10) || (parts.hour >= 15 && parts.hour < 19));
  const isNight = parts.hour >= 0 && parts.hour < 5;
  const departures: IWtpSurfaceDeparture[] = [];
  for (const spec of hub.lines) {
    const baseInterval = isNight
      ? Math.max(25, spec.offPeakIntervalMin * 2)
      : isPeak
        ? spec.peakIntervalMin
        : spec.offPeakIntervalMin;
    const mod = (parts.minuteOfDay + spec.phaseOffsetMin) % baseInterval;
    const etaMin = mod === 0 ? 1 : baseInterval - mod;
    const depMinute = (parts.minuteOfDay + etaMin) % 1440;
    departures.push({
      line: spec.line,
      mode: spec.mode,
      destination: spec.destination,
      etaMin,
      clockLabel: `${pad2(Math.floor(depMinute / 60))}:${pad2(depMinute % 60)}`,
      source,
    });
  }
  departures.sort((a, b) => a.etaMin - b.etaMin);
  return departures;
}

export function buildAllHubTransfersMap(parts: IWarsawDateTimeParts): Readonly<Record<string, readonly IWtpSurfaceDeparture[]>> {
  const map: Record<string, readonly IWtpSurfaceDeparture[]> = {};
  for (const hub of WTP_STATION_TRANSFER_HUBS) {
    map[hub.normalizedKey] = buildSurfaceTransfersForStation(hub.stationName, parts, 'offline_model');
  }
  return map;
}

export function buildOfflineSimulatedWtpAlerts(
  parts: IWarsawDateTimeParts,
  includeSimulatedAlerts: boolean,
): readonly IWtpAlert[] {
  if (!includeSimulatedAlerts) return [];
  const slot = Math.floor(parts.minuteOfDay / 30) % 4;
  const pubMin = Math.max(0, parts.minuteOfDay - (parts.minute % 15));
  const pubLabel = `${pad2(Math.floor(pubMin / 60))}:${pad2(pubMin % 60)}`;
  if (slot === 0) {
    return [
      {
        id: `wtp_offline_stadion_${slot}`,
        lineIds: ['M2', 'M3'],
        stationName: 'Stadion Narodowy',
        severity: 'warning',
        publishedAtLabel: pubLabel,
        titlePl: 'WTP: Zwiększona liczba pasażerów w rejonie stacji Stadion Narodowy',
        titleEn: 'WTP: Elevated passenger volume near Stadion Narodowy station',
        bodyPl: 'Zalecana zachowawcza prędkość wjazdu w peron i wydłużony czas wymiany pasażerskiej (M2 / M3).',
        bodyEn: 'Cautious platform entry and extended boarding dwell advised on M2 / M3.',
        source: 'offline_model',
      },
      {
        id: `wtp_offline_m1_info_${slot}`,
        lineIds: ['M1'],
        stationName: 'Centrum',
        severity: 'info',
        publishedAtLabel: pubLabel,
        titlePl: 'WTP: Linia M1 kursuje zgodnie z rozkładem · przesiadki na Al. Jerozolimskie bez utrudnień',
        titleEn: 'WTP: Line M1 operating on schedule · Centrum surface transfers normal',
        bodyPl: 'Pociągi M1 utrzymują rozkładowy takt. Dostępne sprawne przesiadki na tramwaje 9, 17, 24.',
        bodyEn: 'M1 trains maintain scheduled headway with normal transfers to trams 9, 17, 24.',
        source: 'offline_model',
      },
    ];
  }
  if (slot === 1) {
    return [
      {
        id: `wtp_offline_m1_delay_${slot}`,
        lineIds: ['M1'],
        stationName: 'Politechnika',
        severity: 'warning',
        publishedAtLabel: pubLabel,
        titlePl: 'WTP: Czasowe utrudnienia w kursowaniu linii M1 – wydłużony czas oczekiwania',
        titleEn: 'WTP: Temporary M1 service disruption – extended waiting times',
        bodyPl: 'Wzmożony ruch w rejonie stacji Politechnika. Możliwe niewielkie wydłużenie taktu pociągów AI.',
        bodyEn: 'Heavy passenger demand near Politechnika station. Minor AI headway extension possible.',
        source: 'offline_model',
      },
    ];
  }
  if (slot === 2) {
    return [
      {
        id: `wtp_offline_m2_wola_${slot}`,
        lineIds: ['M2'],
        stationName: 'Rondo Daszyńskiego',
        severity: 'warning',
        publishedAtLabel: pubLabel,
        titlePl: 'WTP: Wzmożony ruch przesiadkowy na stacji Rondo Daszyńskiego (M2)',
        titleEn: 'WTP: Heavy transfer flow at Rondo Daszyńskiego station (M2)',
        bodyPl: 'Duże potoki pasażerskie z linii tramwajowych 1, 11, 22, 24. Zachowaj ostrożność przy zamykaniu drzwi.',
        bodyEn: 'High commuter transfers from trams 1, 11, 22, 24. Use caution during door closing.',
        source: 'offline_model',
      },
    ];
  }
  return [
    {
      id: `wtp_offline_m1_swietokrzyska_${slot}`,
      lineIds: ['M1', 'M2'],
      stationName: 'Świętokrzyska',
      severity: 'info',
      publishedAtLabel: pubLabel,
      titlePl: 'WTP: Sprawna przesiadka M1 ↔ M2 na stacji Świętokrzyska · bilet ważny w całej I strefie',
      titleEn: 'WTP: Smooth M1 ↔ M2 interchange at Świętokrzyska · Zone 1 tickets valid',
      bodyPl: 'Wszystkie linie metra M1, M2 i M3 kursują płynnie według rozkładu Warszawskiego Transportu Publicznego.',
      bodyEn: 'All Warsaw Metro lines M1, M2, and M3 are running smoothly per WTP schedule.',
      source: 'offline_model',
    },
  ];
}

export function buildWtpLineStatuses(
  headways: Readonly<Record<'M1' | 'M2' | 'M3', IWtpHeadwaySpec>>,
  alerts: readonly IWtpAlert[],
): readonly IWtpLineStatus[] {
  const lines: readonly ('M1' | 'M2' | 'M3')[] = ['M1', 'M2', 'M3'];
  return lines.map((lineId) => {
    const hw = headways[lineId];
    const relevant = alerts.filter((a) => a.lineIds.includes(lineId));
    const hasDisruption = relevant.some((a) => a.severity === 'disruption');
    const hasWarning = relevant.some((a) => a.severity === 'warning');
    const state = hasDisruption ? 'disrupted' : hasWarning ? 'minor' : 'normal';
    return {
      lineId,
      state,
      headwaySec: hw.headwaySec,
      headwayLabel: hw.headwayLabel,
      labelPl: state === 'disrupted' ? 'Utrudnienia' : state === 'minor' ? 'Wzmożony ruch' : 'Ruch płynny',
      labelEn: state === 'disrupted' ? 'Disrupted' : state === 'minor' ? 'Minor Delay' : 'Normal Flow',
    };
  });
}
