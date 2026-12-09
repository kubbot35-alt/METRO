import {
  buildWtpHeadwaysForTime,
  calibrateAiTrafficFromHeadway,
  formatHeadwayLabel,
  getWarsawDateTimeParts,
  isWeekendNightMetroRunning,
  pad2,
  resolveWtpDayType,
  type IWarsawDateTimeParts,
} from './wtpHeadwayPlanner';
import { WTP_STATION_TRANSFER_HUBS, findWtpTransferHub } from './wtpStationCatalog';
import type {
  IWtpAlert,
  IWtpHeadwaySpec,
  IWtpLineStatus,
  IWtpSurfaceDeparture,
  WtpDataSource,
} from './wtpTypes';

export {
  buildWtpHeadwaysForTime,
  calibrateAiTrafficFromHeadway,
  formatHeadwayLabel,
  getWarsawDateTimeParts,
  isWeekendNightMetroRunning,
  resolveWtpDayType,
  type IWarsawDateTimeParts,
};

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
  const departures: IWtpSurfaceDeparture[] = hub.lines.map((spec) => {
    const baseInterval = isNight ? Math.max(25, spec.offPeakIntervalMin * 2) : isPeak ? spec.peakIntervalMin : spec.offPeakIntervalMin;
    const mod = (parts.minuteOfDay + spec.phaseOffsetMin) % baseInterval;
    const etaMin = mod === 0 ? 1 : baseInterval - mod;
    const depMinute = (parts.minuteOfDay + etaMin) % 1440;
    return {
      line: spec.line, mode: spec.mode, destination: spec.destination, etaMin,
      clockLabel: `${pad2(Math.floor(depMinute / 60))}:${pad2(depMinute % 60)}`, source,
    };
  });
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

const OFFLINE_ALERT_SLOTS: readonly (readonly [Omit<IWtpAlert, 'id' | 'publishedAtLabel'>[], ...never[]])[] = [
  [[
    {
      lineIds: ['M2', 'M3'], stationName: 'Stadion Narodowy', severity: 'warning',
      titlePl: 'WTP: Zwiększona liczba pasażerów w rejonie stacji Stadion Narodowy',
      titleEn: 'WTP: Elevated passenger volume near Stadion Narodowy station',
      bodyPl: 'Zalecana zachowawcza prędkość wjazdu w peron i wydłużony czas wymiany pasażerskiej (M2 / M3).',
      bodyEn: 'Cautious platform entry and extended boarding dwell advised on M2 / M3.',
      source: 'offline_model',
    },
    {
      lineIds: ['M1'], stationName: 'Centrum', severity: 'info',
      titlePl: 'WTP: Linia M1 kursuje zgodnie z rozkładem · przesiadki na Al. Jerozolimskie bez utrudnień',
      titleEn: 'WTP: Line M1 operating on schedule · Centrum surface transfers normal',
      bodyPl: 'Pociągi M1 utrzymują rozkładowy takt. Dostępne sprawne przesiadki na tramwaje 9, 17, 24.',
      bodyEn: 'M1 trains maintain scheduled headway with normal transfers to trams 9, 17, 24.',
      source: 'offline_model',
    },
  ]],
  [[
    {
      lineIds: ['M1'], stationName: 'Politechnika', severity: 'warning',
      titlePl: 'WTP: Czasowe utrudnienia w kursowaniu linii M1 – wydłużony czas oczekiwania',
      titleEn: 'WTP: Temporary M1 service disruption – extended waiting times',
      bodyPl: 'Wzmożony ruch w rejonie stacji Politechnika. Możliwe niewielkie wydłużenie taktu pociągów AI.',
      bodyEn: 'Heavy passenger demand near Politechnika station. Minor AI headway extension possible.',
      source: 'offline_model',
    },
  ]],
  [[
    {
      lineIds: ['M2'], stationName: 'Rondo Daszyńskiego', severity: 'warning',
      titlePl: 'WTP: Wzmożony ruch przesiadkowy na stacji Rondo Daszyńskiego (M2)',
      titleEn: 'WTP: Heavy transfer flow at Rondo Daszyńskiego station (M2)',
      bodyPl: 'Duże potoki pasażerskie z linii tramwajowych 1, 11, 22, 24. Zachowaj ostrożność przy zamykaniu drzwi.',
      bodyEn: 'High commuter transfers from trams 1, 11, 22, 24. Use caution during door closing.',
      source: 'offline_model',
    },
  ]],
  [[
    {
      lineIds: ['M1', 'M2'], stationName: 'Świętokrzyska', severity: 'info',
      titlePl: 'WTP: Sprawna przesiadka M1 ↔ M2 na stacji Świętokrzyska · bilet ważny w całej I strefie',
      titleEn: 'WTP: Smooth M1 ↔ M2 interchange at Świętokrzyska · Zone 1 tickets valid',
      bodyPl: 'Wszystkie linie metra M1, M2 i M3 kursują płynnie według rozkładu Warszawskiego Transportu Publicznego.',
      bodyEn: 'All Warsaw Metro lines M1, M2, and M3 are running smoothly per WTP schedule.',
      source: 'offline_model',
    },
  ]],
];

export function buildOfflineSimulatedWtpAlerts(
  parts: IWarsawDateTimeParts,
  includeSimulatedAlerts: boolean,
): readonly IWtpAlert[] {
  if (!includeSimulatedAlerts) return [];
  const slot = Math.floor(parts.minuteOfDay / 30) % 4;
  const pubMin = Math.max(0, parts.minuteOfDay - (parts.minute % 15));
  const publishedAtLabel = `${pad2(Math.floor(pubMin / 60))}:${pad2(pubMin % 60)}`;
  return OFFLINE_ALERT_SLOTS[slot][0].map((item, idx) => ({
    ...item,
    id: `wtp_offline_${slot}_${idx}`,
    publishedAtLabel,
  }));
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
      lineId, state, headwaySec: hw.headwaySec, headwayLabel: hw.headwayLabel,
      labelPl: state === 'disrupted' ? 'Utrudnienia' : state === 'minor' ? 'Wzmożony ruch' : 'Ruch płynny',
      labelEn: state === 'disrupted' ? 'Disrupted' : state === 'minor' ? 'Minor Delay' : 'Normal Flow',
    };
  });
}
