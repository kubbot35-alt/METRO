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

const RAW_HUB_DATA: ReadonlyArray<Omit<IWtpStationTransferHub, 'normalizedKey'>> = [
  {
    stationName: 'Kabaty',
    isMajorHub: true,
    hubLabelPl: 'Węzeł Ursynów Południowy · Pętla autobusowa',
    hubLabelEn: 'South Ursynów Hub · Bus Terminal',
    lines: [
      { line: '192', mode: 'bus', destination: 'Metro Wilanowska', peakIntervalMin: 8, offPeakIntervalMin: 12, phaseOffsetMin: 2 },
      { line: '166', mode: 'bus', destination: 'Pl. Hallera', peakIntervalMin: 10, offPeakIntervalMin: 15, phaseOffsetMin: 5 },
      { line: '179', mode: 'bus', destination: 'Ursynów Płn.', peakIntervalMin: 9, offPeakIntervalMin: 14, phaseOffsetMin: 1 },
      { line: '710', mode: 'bus', destination: 'Konstancin-Jeziorna', peakIntervalMin: 15, offPeakIntervalMin: 20, phaseOffsetMin: 7 },
      { line: '724', mode: 'bus', destination: 'Piaseczno', peakIntervalMin: 20, offPeakIntervalMin: 30, phaseOffsetMin: 11 },
    ],
  },
  {
    stationName: 'Wilanowska',
    isMajorHub: true,
    hubLabelPl: 'Węzeł Dworzec Południowy · Tramwaje i Autobusy',
    hubLabelEn: 'Wilanowska Interchange · Trams & Buses',
    lines: [
      { line: '4', mode: 'tram', destination: 'Żerań Wschodni', peakIntervalMin: 6, offPeakIntervalMin: 10, phaseOffsetMin: 1 },
      { line: '10', mode: 'tram', destination: 'Os. Górczewska', peakIntervalMin: 8, offPeakIntervalMin: 12, phaseOffsetMin: 4 },
      { line: '31', mode: 'tram', destination: 'PKP Służewiec', peakIntervalMin: 5, offPeakIntervalMin: 8, phaseOffsetMin: 2 },
      { line: '192', mode: 'bus', destination: 'Os. Kabaty', peakIntervalMin: 8, offPeakIntervalMin: 12, phaseOffsetMin: 3 },
      { line: '709', mode: 'bus', destination: 'PKP Piaseczno', peakIntervalMin: 6, offPeakIntervalMin: 10, phaseOffsetMin: 5 },
    ],
  },
  {
    stationName: 'Politechnika',
    isMajorHub: true,
    hubLabelPl: 'Węzeł Trasa Łazienkowska · Śródmieście Płd.',
    hubLabelEn: 'Politechnika Hub · Łazienkowska Corridor',
    lines: [
      { line: '10', mode: 'tram', destination: 'Wyścigi', peakIntervalMin: 8, offPeakIntervalMin: 12, phaseOffsetMin: 2 },
      { line: '14', mode: 'tram', destination: 'Miasteczko Wilanów', peakIntervalMin: 8, offPeakIntervalMin: 12, phaseOffsetMin: 5 },
      { line: '15', mode: 'tram', destination: 'Marymont-Potok', peakIntervalMin: 7, offPeakIntervalMin: 10, phaseOffsetMin: 1 },
      { line: '187', mode: 'bus', destination: 'Stegny', peakIntervalMin: 10, offPeakIntervalMin: 15, phaseOffsetMin: 4 },
      { line: '502', mode: 'bus', destination: 'Stara Miłosna', peakIntervalMin: 10, offPeakIntervalMin: 15, phaseOffsetMin: 6 },
      { line: '523', mode: 'bus', destination: 'PKP Olszynka Groch.', peakIntervalMin: 7, offPeakIntervalMin: 10, phaseOffsetMin: 3 },
    ],
  },
  {
    stationName: 'Centrum',
    isMajorHub: true,
    hubLabelPl: 'Węzeł Rondo Dmowskiego · Al. Jerozolimskie / Marszałkowska',
    hubLabelEn: 'Centrum Hub · Dmowski Roundabout',
    lines: [
      { line: '9', mode: 'tram', destination: 'Gocławek / P+R Al. Krak.', peakIntervalMin: 4, offPeakIntervalMin: 6, phaseOffsetMin: 1 },
      { line: '24', mode: 'tram', destination: 'Nowe Bemowo', peakIntervalMin: 6, offPeakIntervalMin: 8, phaseOffsetMin: 3 },
      { line: '17', mode: 'tram', destination: 'Winnica / PKP Służewiec', peakIntervalMin: 5, offPeakIntervalMin: 8, phaseOffsetMin: 2 },
      { line: '175', mode: 'bus', destination: 'Lotnisko Chopina', peakIntervalMin: 8, offPeakIntervalMin: 12, phaseOffsetMin: 4 },
      { line: '504', mode: 'bus', destination: 'Os. Kabaty', peakIntervalMin: 10, offPeakIntervalMin: 15, phaseOffsetMin: 6 },
      { line: '517', mode: 'bus', destination: 'Ursus-Niedźwiadek', peakIntervalMin: 8, offPeakIntervalMin: 12, phaseOffsetMin: 2 },
    ],
  },
  {
    stationName: 'Świętokrzyska',
    isMajorHub: true,
    hubLabelPl: 'Węzeł Przesiadkowy M1 ↔ M2 · Marszałkowska',
    hubLabelEn: 'M1 ↔ M2 Transfer Hub · Marszałkowska St.',
    lines: [
      { line: '4', mode: 'tram', destination: 'Wyścigi / Żerań Wsch.', peakIntervalMin: 6, offPeakIntervalMin: 10, phaseOffsetMin: 1 },
      { line: '15', mode: 'tram', destination: 'P+R Al. Krakowska', peakIntervalMin: 7, offPeakIntervalMin: 10, phaseOffsetMin: 3 },
      { line: '18', mode: 'tram', destination: 'PKP Służewiec', peakIntervalMin: 7, offPeakIntervalMin: 12, phaseOffsetMin: 5 },
      { line: '178', mode: 'bus', destination: 'Skorosze', peakIntervalMin: 12, offPeakIntervalMin: 18, phaseOffsetMin: 4 },
      { line: '520', mode: 'bus', destination: 'Marysin', peakIntervalMin: 8, offPeakIntervalMin: 12, phaseOffsetMin: 2 },
    ],
  },
  {
    stationName: 'Rondo Daszyńskiego',
    isMajorHub: true,
    hubLabelPl: 'Węzeł Wola Biznesowa · Towarowa / Prosta',
    hubLabelEn: 'Wola Business Hub · Towarowa / Prosta',
    lines: [
      { line: '1', mode: 'tram', destination: 'Annopol / Banacha', peakIntervalMin: 4, offPeakIntervalMin: 7, phaseOffsetMin: 1 },
      { line: '11', mode: 'tram', destination: 'Sielce / Piaski', peakIntervalMin: 8, offPeakIntervalMin: 12, phaseOffsetMin: 3 },
      { line: '22', mode: 'tram', destination: 'Wiatraczna / Piaski', peakIntervalMin: 7, offPeakIntervalMin: 10, phaseOffsetMin: 2 },
      { line: '24', mode: 'tram', destination: 'Gocławek', peakIntervalMin: 6, offPeakIntervalMin: 8, phaseOffsetMin: 4 },
      { line: '105', mode: 'bus', destination: 'Os. Górczewska', peakIntervalMin: 8, offPeakIntervalMin: 12, phaseOffsetMin: 5 },
    ],
  },
  {
    stationName: 'Stadion Narodowy',
    isMajorHub: true,
    hubLabelPl: 'Węzeł M2 ↔ M3 ↔ PKP/SKM Stadion · Praga',
    hubLabelEn: 'M2 ↔ M3 ↔ PKP/SKM Stadion Hub',
    lines: [
      { line: 'S1', mode: 'skm', destination: 'Otwock / Pruszków', peakIntervalMin: 15, offPeakIntervalMin: 20, phaseOffsetMin: 4 },
      { line: 'S2', mode: 'skm', destination: 'Sulejówek / Lotnisko', peakIntervalMin: 15, offPeakIntervalMin: 20, phaseOffsetMin: 11 },
      { line: '7', mode: 'tram', destination: 'Kawęczyńska / Al. Krak.', peakIntervalMin: 7, offPeakIntervalMin: 10, phaseOffsetMin: 2 },
      { line: '22', mode: 'tram', destination: 'Wiatraczna', peakIntervalMin: 7, offPeakIntervalMin: 10, phaseOffsetMin: 5 },
      { line: '146', mode: 'bus', destination: 'Falenica', peakIntervalMin: 12, offPeakIntervalMin: 18, phaseOffsetMin: 3 },
      { line: '509', mode: 'bus', destination: 'Gocław / Winnica', peakIntervalMin: 6, offPeakIntervalMin: 10, phaseOffsetMin: 1 },
    ],
  },
  {
    stationName: 'Młociny',
    isMajorHub: true,
    hubLabelPl: 'Węzeł Komunikacyjny Młociny · P+R · Tramwaje / Autobusy',
    hubLabelEn: 'Młociny Transit Terminal · P+R · Trams & Buses',
    lines: [
      { line: '2', mode: 'tram', destination: 'Winnica (Tarchomin)', peakIntervalMin: 3, offPeakIntervalMin: 5, phaseOffsetMin: 1 },
      { line: '6', mode: 'tram', destination: 'Gocławek', peakIntervalMin: 8, offPeakIntervalMin: 12, phaseOffsetMin: 4 },
      { line: '33', mode: 'tram', destination: 'Kielecka', peakIntervalMin: 5, offPeakIntervalMin: 8, phaseOffsetMin: 2 },
      { line: '114', mode: 'bus', destination: 'Bródno-Podgrodzie', peakIntervalMin: 8, offPeakIntervalMin: 12, phaseOffsetMin: 3 },
      { line: '184', mode: 'bus', destination: 'Szczęśliwice', peakIntervalMin: 10, offPeakIntervalMin: 15, phaseOffsetMin: 6 },
    ],
  },
  {
    stationName: 'Ratusz Arsenał',
    isMajorHub: false,
    hubLabelPl: 'Węzeł Plac Bankowy · Trasa W-Z',
    hubLabelEn: 'Bankowy Sq. Hub · W-Z Corridor',
    lines: [
      { line: '23', mode: 'tram', destination: 'Czynszowa / Nowe Bemowo', peakIntervalMin: 6, offPeakIntervalMin: 10, phaseOffsetMin: 2 },
      { line: '26', mode: 'tram', destination: 'Wiatraczna / Metro Młociny', peakIntervalMin: 5, offPeakIntervalMin: 8, phaseOffsetMin: 1 },
      { line: '190', mode: 'bus', destination: 'CH Marki / Znana', peakIntervalMin: 6, offPeakIntervalMin: 10, phaseOffsetMin: 3 },
    ],
  },
  {
    stationName: 'Dworzec Gdański',
    isMajorHub: false,
    hubLabelPl: 'Węzeł PKP / SKM Warszawa Gdańska',
    hubLabelEn: 'Warszawa Gdańska Rail & Tram Hub',
    lines: [
      { line: 'S3', mode: 'skm', destination: 'Legionowo / Lotnisko', peakIntervalMin: 20, offPeakIntervalMin: 30, phaseOffsetMin: 6 },
      { line: '1', mode: 'tram', destination: 'Annopol / Banacha', peakIntervalMin: 5, offPeakIntervalMin: 8, phaseOffsetMin: 2 },
      { line: '15', mode: 'tram', destination: 'Marymont-Potok', peakIntervalMin: 7, offPeakIntervalMin: 10, phaseOffsetMin: 4 },
      { line: '500', mode: 'bus', destination: 'Bródno-Podgrodzie', peakIntervalMin: 8, offPeakIntervalMin: 12, phaseOffsetMin: 1 },
    ],
  },
  {
    stationName: 'Dworzec Wileński',
    isMajorHub: false,
    hubLabelPl: 'Węzeł Praga-Północ · PKP Wileński',
    hubLabelEn: 'Praga-Północ Hub · Wileński Rail',
    lines: [
      { line: '3', mode: 'tram', destination: 'Annopol / Gocławek', peakIntervalMin: 7, offPeakIntervalMin: 10, phaseOffsetMin: 2 },
      { line: '26', mode: 'tram', destination: 'Metro Młociny', peakIntervalMin: 5, offPeakIntervalMin: 8, phaseOffsetMin: 1 },
      { line: '162', mode: 'bus', destination: 'EC Siekierki / Targówek', peakIntervalMin: 8, offPeakIntervalMin: 12, phaseOffsetMin: 4 },
      { line: '509', mode: 'bus', destination: 'Gocław / Winnica', peakIntervalMin: 6, offPeakIntervalMin: 10, phaseOffsetMin: 3 },
    ],
  },
  {
    stationName: 'Rondo ONZ',
    isMajorHub: false,
    hubLabelPl: 'Węzeł Al. Jana Pawła II',
    hubLabelEn: 'Jana Pawła II Ave. Hub',
    lines: [
      { line: '17', mode: 'tram', destination: 'PKP Służewiec / Winnica', peakIntervalMin: 5, offPeakIntervalMin: 8, phaseOffsetMin: 1 },
      { line: '33', mode: 'tram', destination: 'Metro Młociny / Kielecka', peakIntervalMin: 5, offPeakIntervalMin: 8, phaseOffsetMin: 3 },
      { line: '160', mode: 'bus', destination: 'Grodzisk / Dw. Centralny', peakIntervalMin: 10, offPeakIntervalMin: 15, phaseOffsetMin: 5 },
    ],
  },
  {
    stationName: 'Gocław',
    isMajorHub: false,
    hubLabelPl: 'Węzeł M3 Gocław · Pętla Autobusowa',
    hubLabelEn: 'M3 Gocław Hub · Bus Terminal',
    lines: [
      { line: '507', mode: 'bus', destination: 'Dw. Centralny', peakIntervalMin: 6, offPeakIntervalMin: 10, phaseOffsetMin: 1 },
      { line: '509', mode: 'bus', destination: 'Winnica', peakIntervalMin: 6, offPeakIntervalMin: 10, phaseOffsetMin: 3 },
      { line: '111', mode: 'bus', destination: 'Esperanto', peakIntervalMin: 10, offPeakIntervalMin: 15, phaseOffsetMin: 5 },
      { line: '147', mode: 'bus', destination: 'Stara Miłosna', peakIntervalMin: 12, offPeakIntervalMin: 18, phaseOffsetMin: 2 },
    ],
  },
  {
    stationName: 'Karolin',
    isMajorHub: false,
    hubLabelPl: 'Węzeł Bemowo Zachodnie · P+R Karolin',
    hubLabelEn: 'West Bemowo Hub · P+R Karolin',
    lines: [
      { line: '105', mode: 'bus', destination: 'Rondo Daszyńskiego', peakIntervalMin: 8, offPeakIntervalMin: 12, phaseOffsetMin: 2 },
      { line: '194', mode: 'bus', destination: 'PKP Gołąbki', peakIntervalMin: 10, offPeakIntervalMin: 15, phaseOffsetMin: 4 },
      { line: '743', mode: 'bus', destination: 'Wolica k. Płochocina', peakIntervalMin: 20, offPeakIntervalMin: 30, phaseOffsetMin: 9 },
    ],
  },
];

export const WTP_STATION_TRANSFER_HUBS: readonly IWtpStationTransferHub[] = RAW_HUB_DATA.map((hub) => ({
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
