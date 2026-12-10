import type {
  BusLineId,
  IBusStopSpec,
  IDieselRefuelStationZone,
  IPantographChargerZone,
  IRoadTrafficSignalSpec,
} from './busRouteTypes';
import {
  LINE_175_CHARGER_ZONES,
  LINE_175_STOPS,
  LINE_175_TOTAL_DISTANCE_M,
  LINE_175_TRAFFIC_SIGNALS,
} from './line175Catalog';
import {
  LINE_N37_CHARGER_ZONES,
  LINE_N37_STOPS,
  LINE_N37_TOTAL_DISTANCE_M,
  LINE_N37_TRAFFIC_SIGNALS,
} from './lineN37Catalog';

export const LINE_179_TOTAL_DISTANCE_M = 3450;
export const R1_WORONICZA_BARRIER_GATE_M = 58;

export const R1_WORONICZA_DIESEL_STATION: IDieselRefuelStationZone = {
  id: 'r1_woronicza_on_station',
  namePl: 'Stacja Paliw ON · Zajezdnia Autobusowa MZA R-1 Woronicza',
  nameEn: 'ON Diesel Refueling Station · MZA R-1 Woronicza Bus Depot',
  centerS: 34,
  lateralOffsetM: 2.95,
  flowRatePctPerSec: 18,
  toleranceLongM: 12.0,
  toleranceLatM: 2.2,
};

export const LINE_179_CHARGER_ZONES: readonly IPantographChargerZone[] = [
  {
    id: 'chg_ursynow_pln_450kw',
    namePl: 'Ładowarka Pantografowa MZA 450 kW · Pętla Ursynów Płn.',
    nameEn: 'MZA 450 kW Pantograph Charger · Ursynów Płn. Loop',
    centerS: 92,
    lateralOffsetM: 3.15,
    powerKw: 450,
    toleranceLongM: 6.0,
    toleranceLatM: 1.5,
  },
  {
    id: 'chg_os_kabaty_450kw',
    namePl: 'Ładowarka Pantografowa MZA 450 kW · Pętla Os. Kabaty',
    nameEn: 'MZA 450 kW Pantograph Charger · Os. Kabaty Loop',
    centerS: 3340,
    lateralOffsetM: 3.15,
    powerKw: 450,
    toleranceLongM: 6.0,
    toleranceLatM: 1.5,
  },
];

export const LINE_179_STOPS: readonly IBusStopSpec[] = [
  {
    id: 'ursynow_pln',
    index: 0,
    namePl: 'Ursynów Płn. (Pętla)',
    nameEn: 'Ursynów North (Terminus)',
    distanceM: 92,
    bayLateralOffsetM: 3.15,
    dwellSec: 12,
    isOnDemand: false,
    isTerminalLoop: true,
    hasWheelchairPassenger: false,
    transferHintPl: 'Pętla Ursynów Płn. / Wyjazd z Zajezdni MZA R-1 Woronicza',
    transferHintEn: 'Ursynów North Loop / Pull-Out from MZA R-1 Woronicza Depot',
  },
  {
    id: 'bartoka_nz',
    index: 1,
    namePl: 'Bartóka (NŻ)',
    nameEn: 'Bartóka St. (On-Demand)',
    distanceM: 480,
    bayLateralOffsetM: 3.2,
    dwellSec: 11,
    isOnDemand: true,
    isTerminalLoop: false,
    hasWheelchairPassenger: false,
    transferHintPl: 'PRZYSTANEK NA ŻĄDANIE · ul. Jastrzębowskiego / Bartóka',
    transferHintEn: 'ON-DEMAND STOP · Jastrzębowskiego / Bartóka St.',
  },
  {
    id: 'metro_ursynow',
    index: 2,
    namePl: 'Metro Ursynów',
    nameEn: 'Metro Ursynów (M1)',
    distanceM: 880,
    bayLateralOffsetM: 3.25,
    dwellSec: 14,
    isOnDemand: false,
    isTerminalLoop: false,
    hasWheelchairPassenger: true,
    transferHintPl: 'Węzeł Przesiadkowy: Stacja Metra M1 Ursynów · Al. KEN',
    transferHintEn: 'Transfer Hub: Metro M1 Ursynów Station · KEN Ave',
  },
  {
    id: 'metro_stoklosy',
    index: 3,
    namePl: 'Metro Stokłosy',
    nameEn: 'Metro Stokłosy (M1)',
    distanceM: 1290,
    bayLateralOffsetM: 3.25,
    dwellSec: 13,
    isOnDemand: false,
    isTerminalLoop: false,
    hasWheelchairPassenger: false,
    transferHintPl: 'Węzeł Przesiadkowy: Stacja Metra M1 Stokłosy · Rondo Ursynowskie',
    transferHintEn: 'Transfer Hub: Metro M1 Stokłosy Station · Ursynów Roundabout',
  },
  {
    id: 'metro_imielin',
    index: 4,
    namePl: 'Metro Imielin',
    nameEn: 'Metro Imielin (M1)',
    distanceM: 1730,
    bayLateralOffsetM: 3.25,
    dwellSec: 15,
    isOnDemand: false,
    isTerminalLoop: false,
    hasWheelchairPassenger: true,
    transferHintPl: 'Urząd Dzielnicy Ursynów · Stacja Metra M1 Imielin · ul. Gandhi',
    transferHintEn: 'Ursynów District Hall · Metro M1 Imielin Station · Gandhi St.',
  },
  {
    id: 'cynamonowa_nz',
    index: 5,
    namePl: 'Cynamonowa (NŻ)',
    nameEn: 'Cynamonowa St. (On-Demand)',
    distanceM: 2150,
    bayLateralOffsetM: 3.15,
    dwellSec: 11,
    isOnDemand: true,
    isTerminalLoop: false,
    hasWheelchairPassenger: false,
    transferHintPl: 'PRZYSTANEK NA ŻĄDANIE · Al. KEN / Cynamonowa (Rondo)',
    transferHintEn: 'ON-DEMAND STOP · KEN Ave / Cynamonowa (Roundabout)',
  },
  {
    id: 'metro_natolin',
    index: 6,
    namePl: 'Metro Natolin',
    nameEn: 'Metro Natolin (M1)',
    distanceM: 2560,
    bayLateralOffsetM: 3.25,
    dwellSec: 14,
    isOnDemand: false,
    isTerminalLoop: false,
    hasWheelchairPassenger: false,
    transferHintPl: 'Węzeł Przesiadkowy: Stacja Metra M1 Natolin · ul. Belgradzka',
    transferHintEn: 'Transfer Hub: Metro M1 Natolin Station · Belgradzka St.',
  },
  {
    id: 'wawozowa',
    index: 7,
    namePl: 'Wąwozowa',
    nameEn: 'Wąwozowa St.',
    distanceM: 2950,
    bayLateralOffsetM: 3.2,
    dwellSec: 13,
    isOnDemand: false,
    isTerminalLoop: false,
    hasWheelchairPassenger: false,
    transferHintPl: 'Al. Komisji Edukacji Narodowej / Wąwozowa',
    transferHintEn: 'KEN Avenue / Wąwozowa St.',
  },
  {
    id: 'os_kabaty',
    index: 8,
    namePl: 'Os. Kabaty (Pętla)',
    nameEn: 'Os. Kabaty (Terminus)',
    distanceM: 3340,
    bayLateralOffsetM: 3.15,
    dwellSec: 15,
    isOnDemand: false,
    isTerminalLoop: true,
    hasWheelchairPassenger: false,
    transferHintPl: 'Pętla Końcowa Linii 179 · Stacja Metra M1 Kabaty · Las Kabacki',
    transferHintEn: 'Line 179 Final Terminus · Metro M1 Kabaty · Kabaty Forest',
  },
];

export const LINE_179_TRAFFIC_SIGNALS: readonly IRoadTrafficSignalSpec[] = [
  { id: 'sig_179_ursynow', intersectionPl: 'Al. KEN / Surowieckiego (Metro Ursynów)', intersectionEn: 'KEN Ave / Surowieckiego (Metro Ursynów)', distanceM: 830, cyclePeriodSec: 44, greenOffsetSec: 2, greenDurationSec: 26, hasGreenArrowS2: true },
  { id: 'sig_179_imielin', intersectionPl: 'Al. KEN / Indiry Gandhi (Metro Imielin)', intersectionEn: 'KEN Ave / Gandhi St. (Metro Imielin)', distanceM: 1680, cyclePeriodSec: 46, greenOffsetSec: 10, greenDurationSec: 28, hasGreenArrowS2: true },
  { id: 'sig_179_natolin', intersectionPl: 'Al. KEN / Belgradzka (Metro Natolin)', intersectionEn: 'KEN Ave / Belgradzka (Metro Natolin)', distanceM: 2515, cyclePeriodSec: 44, greenOffsetSec: 6, greenDurationSec: 26, hasGreenArrowS2: true },
  { id: 'sig_179_wawozowa', intersectionPl: 'Al. KEN / Wąwozowa (Wjazd na Kabaty)', intersectionEn: 'KEN Ave / Wąwozowa (Kabaty Entry)', distanceM: 2910, cyclePeriodSec: 42, greenOffsetSec: 12, greenDurationSec: 25, hasGreenArrowS2: true },
];

export function getBusRouteCatalog(lineId: BusLineId): {
  readonly totalDistanceM: number;
  readonly stops: readonly IBusStopSpec[];
  readonly chargerZones: readonly IPantographChargerZone[];
  readonly trafficSignals: readonly IRoadTrafficSignalSpec[];
} {
  if (lineId === 'N37') {
    return {
      totalDistanceM: LINE_N37_TOTAL_DISTANCE_M,
      stops: LINE_N37_STOPS,
      chargerZones: LINE_N37_CHARGER_ZONES,
      trafficSignals: LINE_N37_TRAFFIC_SIGNALS,
    };
  }
  if (lineId === '179') {
    return {
      totalDistanceM: LINE_179_TOTAL_DISTANCE_M,
      stops: LINE_179_STOPS,
      chargerZones: LINE_179_CHARGER_ZONES,
      trafficSignals: LINE_179_TRAFFIC_SIGNALS,
    };
  }
  return {
    totalDistanceM: LINE_175_TOTAL_DISTANCE_M,
    stops: LINE_175_STOPS,
    chargerZones: LINE_175_CHARGER_ZONES,
    trafficSignals: LINE_175_TRAFFIC_SIGNALS,
  };
}
