import { RAW_WTP_HUB_DATA } from './wtpStationHubData';
import type { WtpTransitMode } from './wtpTypes';

export interface IWtpMetroStopRef {
  readonly lineId: 'M1' | 'M2';
  readonly stationName: string;
  readonly busstopId: string;
  readonly busstopNr: string;
  readonly apiLine: string;
}

export interface IWtpSurfaceLineSpec {
  readonly line: string;
  readonly mode: WtpTransitMode;
  readonly destination: string;
  readonly peakIntervalMin: number;
  readonly offPeakIntervalMin: number;
  readonly phaseOffsetMin: number;
  readonly busstopId?: string;
  readonly busstopNr?: string;
}

export interface IWtpStationTransferHub {
  readonly stationName: string;
  readonly normalizedKey: string;
  readonly isMajorHub: boolean;
  readonly hubLabelPl: string;
  readonly hubLabelEn: string;
  readonly lines: readonly IWtpSurfaceLineSpec[];
}

export const WTP_METRO_API_STOPS: readonly IWtpMetroStopRef[] = [
  { lineId: 'M1', stationName: 'Centrum', busstopId: '7013', busstopNr: '01', apiLine: 'M1' },
  { lineId: 'M1', stationName: 'Politechnika', busstopId: '7002', busstopNr: '01', apiLine: 'M1' },
  { lineId: 'M2', stationName: 'Świętokrzyska', busstopId: '7006', busstopNr: '03', apiLine: 'M2' },
  { lineId: 'M2', stationName: 'Rondo Daszyńskiego', busstopId: '5038', busstopNr: '01', apiLine: 'M2' },
];

export const WARSAW_METRO_STATION_KEYWORDS: readonly string[] = [
  'Kabaty', 'Natolin', 'Imielin', 'Stokłosy', 'Ursynów', 'Służew', 'Wilanowska',
  'Wierzbno', 'Racławicka', 'Pole Mokotowskie', 'Politechnika', 'Centrum',
  'Świętokrzyska', 'Ratusz Arsenał', 'Dworzec Gdański', 'Plac Wilsona',
  'Marymont', 'Słodowiec', 'Stare Bielany', 'Wawrzyszew', 'Młociny',
  'Karolin', 'Chrzanów', 'Lazurowa', 'Bemowo', 'Ulrychów', 'Księcia Janusza',
  'Młynów', 'Płocka', 'Rondo Daszyńskiego', 'Rondo ONZ', 'Nowy Świat-Uniwersytet',
  'Centrum Nauki Kopernik', 'Stadion Narodowy', 'Dworzec Wileński', 'Szwedzka',
  'Targówek Mieszkaniowy', 'Trocka', 'Zacisze', 'Kondratowicza', 'Bródno',
  'Dworzec Wschodni', 'Mińska', 'Rondo Wiatraczna', 'Ostrobramska', 'Jana Nowaka-Jeziorańskiego', 'Gocław',
];

export function normalizeStationKey(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/ł/g, 'l')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export const WTP_STATION_TRANSFER_HUBS: readonly IWtpStationTransferHub[] = RAW_WTP_HUB_DATA.map((hub) => ({
  ...hub,
  normalizedKey: normalizeStationKey(hub.stationName),
}));

const HUB_BY_KEY = new Map<string, IWtpStationTransferHub>(
  WTP_STATION_TRANSFER_HUBS.map((hub) => [hub.normalizedKey, hub]),
);

export function findWtpTransferHub(stationName: string): IWtpStationTransferHub | null {
  const key = normalizeStationKey(stationName);
  const exact = HUB_BY_KEY.get(key);
  if (exact) return exact;
  for (const hub of WTP_STATION_TRANSFER_HUBS) {
    if (key.includes(hub.normalizedKey) || hub.normalizedKey.includes(key)) {
      return hub;
    }
  }
  return null;
}

export function isMajorWtpTransferHub(stationName: string): boolean {
  return findWtpTransferHub(stationName)?.isMajorHub === true;
}
