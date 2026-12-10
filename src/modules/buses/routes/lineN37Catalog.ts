import type {
  IBusStopSpec,
  INightGatheringState,
  INightZlotBusState,
  IPantographChargerZone,
  IRoadTrafficSignalSpec,
} from './busRouteTypes';

export const LINE_N37_TOTAL_DISTANCE_M = 3550;
export const DW_CENTRALNY_ZLOT_CENTER_S = 3420;

export const LINE_N37_CHARGER_ZONES: readonly IPantographChargerZone[] = [
  {
    id: 'chg_n37_kabaty_450kw',
    namePl: 'Ładowarka Pantografowa MZA 450 kW · Pętla Os. Kabaty (N37)',
    nameEn: 'MZA 450 kW Pantograph Charger · Os. Kabaty Loop (N37)',
    centerS: 92,
    lateralOffsetM: 3.15,
    powerKw: 450,
    toleranceLongM: 6.5,
    toleranceLatM: 1.5,
  },
  {
    id: 'chg_n37_centralny_450kw',
    namePl: 'Stanowisko Nocne 450 kW · Pętla Zlotowa Dw. Centralny',
    nameEn: 'Night Hub Charger 450 kW · Central Station Gathering Loop',
    centerS: DW_CENTRALNY_ZLOT_CENTER_S,
    lateralOffsetM: 3.15,
    powerKw: 450,
    toleranceLongM: 8.0,
    toleranceLatM: 1.8,
  },
];

/**
 * Authentic Warsaw Night Line N37:
 * Os. Kabaty -> Al. KEN -> Metro Wilanowska -> Puławska -> Marszałkowska -> Dworzec Centralny (Pętla Zlotowa).
 * 100% of intermediate stops are On-Demand (`NŻ`), while termini are regular stops.
 */
export const LINE_N37_STOPS: readonly IBusStopSpec[] = [
  {
    id: 'os_kabaty',
    index: 0,
    namePl: 'Os. Kabaty (Pętla Nocna)',
    nameEn: 'Os. Kabaty (Night Terminus)',
    distanceM: 92,
    bayLateralOffsetM: 3.15,
    dwellSec: 12,
    isOnDemand: false,
    isTerminalLoop: true,
    hasWheelchairPassenger: false,
    transferHintPl: 'Odjazd Linii Nocnej N37 · Kierunek: Dworzec Centralny (Zlot :15 / :45)',
    transferHintEn: 'Night Line N37 Departure · Bound for: Central Station (Gathering :15 / :45)',
  },
  {
    id: 'al_ken_natolin_nz',
    index: 1,
    namePl: 'Metro Natolin (NŻ)',
    nameEn: 'Metro Natolin (On-Demand)',
    distanceM: 520,
    bayLateralOffsetM: 3.2,
    dwellSec: 10,
    isOnDemand: true,
    isTerminalLoop: false,
    hasWheelchairPassenger: false,
    transferHintPl: 'PRZYSTANEK NOCNY NA ŻĄDANIE (NŻ) · Al. KEN / Belgradzka',
    transferHintEn: 'NIGHT ON-DEMAND STOP · Al. KEN / Belgradzka',
  },
  {
    id: 'al_ken_ursynow_nz',
    index: 2,
    namePl: 'Metro Ursynów (NŻ)',
    nameEn: 'Metro Ursynów (On-Demand)',
    distanceM: 980,
    bayLateralOffsetM: 3.2,
    dwellSec: 10,
    isOnDemand: true,
    isTerminalLoop: false,
    hasWheelchairPassenger: false,
    transferHintPl: 'PRZYSTANEK NOCNY NA ŻĄDANIE (NŻ) · Al. KEN / Surowieckiego',
    transferHintEn: 'NIGHT ON-DEMAND STOP · Al. KEN / Surowieckiego',
  },
  {
    id: 'metro_wilanowska_nz',
    index: 3,
    namePl: 'Metro Wilanowska (NŻ)',
    nameEn: 'Metro Wilanowska (On-Demand)',
    distanceM: 1480,
    bayLateralOffsetM: 3.25,
    dwellSec: 11,
    isOnDemand: true,
    isTerminalLoop: false,
    hasWheelchairPassenger: true,
    transferHintPl: 'Węzeł Nocny (NŻ): Puławska / Al. Wilanowska · Przesiadka N33 / N83',
    transferHintEn: 'Night Hub (On-Demand): Puławska / Wilanowska · Transfer N33 / N83',
  },
  {
    id: 'dolna_nz',
    index: 4,
    namePl: 'Dolna (NŻ)',
    nameEn: 'Dolna St. (On-Demand)',
    distanceM: 1960,
    bayLateralOffsetM: 3.2,
    dwellSec: 10,
    isOnDemand: true,
    isTerminalLoop: false,
    hasWheelchairPassenger: false,
    transferHintPl: 'PRZYSTANEK NOCNY NA ŻĄDANIE (NŻ) · ul. Puławska / Dolna (Mokotów)',
    transferHintEn: 'NIGHT ON-DEMAND STOP · Puławska / Dolna (Mokotów)',
  },
  {
    id: 'pl_unii_nz',
    index: 5,
    namePl: 'Pl. Unii Lubelskiej (NŻ)',
    nameEn: 'Unia Lubelska Sq. (On-Demand)',
    distanceM: 2420,
    bayLateralOffsetM: 3.2,
    dwellSec: 10,
    isOnDemand: true,
    isTerminalLoop: false,
    hasWheelchairPassenger: false,
    transferHintPl: 'PRZYSTANEK NOCNY NA ŻĄDANIE (NŻ) · Puławska / Marszałkowska',
    transferHintEn: 'NIGHT ON-DEMAND STOP · Puławska / Marszałkowska',
  },
  {
    id: 'metro_politechnika_nz',
    index: 6,
    namePl: 'Metro Politechnika (NŻ)',
    nameEn: 'Metro Politechnika (On-Demand)',
    distanceM: 2820,
    bayLateralOffsetM: 3.25,
    dwellSec: 11,
    isOnDemand: true,
    isTerminalLoop: false,
    hasWheelchairPassenger: false,
    transferHintPl: 'PRZYSTANEK NOCNY NA ŻĄDANIE (NŻ) · ul. Waryńskiego / Trasa Łazienkowska',
    transferHintEn: 'NIGHT ON-DEMAND STOP · Waryńskiego St. / Łazienkowska',
  },
  {
    id: 'centrum_nz',
    index: 7,
    namePl: 'Centrum / Marszałkowska (NŻ)',
    nameEn: 'Centrum / Marszałkowska (On-Demand)',
    distanceM: 3140,
    bayLateralOffsetM: 3.2,
    dwellSec: 10,
    isOnDemand: true,
    isTerminalLoop: false,
    hasWheelchairPassenger: false,
    transferHintPl: 'PRZYSTANEK NOCNY NA ŻĄDANIE (NŻ) · Rondo Dmowskiego · Wjazd na Zlot',
    transferHintEn: 'NIGHT ON-DEMAND STOP · Dmowski Roundabout · Approaching Gathering',
  },
  {
    id: 'dw_centralny_zlot',
    index: 8,
    namePl: 'Dworzec Centralny (Pętla Zlotowa)',
    nameEn: 'Central Station (Night Gathering Hub)',
    distanceM: DW_CENTRALNY_ZLOT_CENTER_S,
    bayLateralOffsetM: 3.15,
    dwellSec: 18,
    isOnDemand: false,
    isTerminalLoop: true,
    hasWheelchairPassenger: true,
    transferHintPl: 'ZLOT NOCNY WTP (:15 / :45) · Przesiadka na N31, N34, N35, N42, N88',
    transferHintEn: 'WTP NIGHT GATHERING (:15 / :45) · Transfer to N31, N34, N35, N42, N88',
  },
];

export const LINE_N37_TRAFFIC_SIGNALS: readonly IRoadTrafficSignalSpec[] = [
  { id: 'sig_n37_wilanowska', intersectionPl: 'Puławska / Al. Wilanowska', intersectionEn: 'Puławska / Wilanowska Ave.', distanceM: 1420, cyclePeriodSec: 42, greenOffsetSec: 4, greenDurationSec: 26, hasGreenArrowS2: true },
  { id: 'sig_n37_dolna', intersectionPl: 'Puławska / Dolna', intersectionEn: 'Puławska / Dolna St.', distanceM: 1915, cyclePeriodSec: 40, greenOffsetSec: 12, greenDurationSec: 25, hasGreenArrowS2: true },
  { id: 'sig_n37_pl_unii', intersectionPl: 'Pl. Unii Lubelskiej', intersectionEn: 'Unia Lubelska Sq.', distanceM: 2375, cyclePeriodSec: 44, greenOffsetSec: 8, greenDurationSec: 28, hasGreenArrowS2: true },
  { id: 'sig_n37_dmowskiego', intersectionPl: 'Rondo Dmowskiego (Marszałkowska / Jerozolimskie)', intersectionEn: 'Dmowski Roundabout', distanceM: 3095, cyclePeriodSec: 46, greenOffsetSec: 2, greenDurationSec: 28, hasGreenArrowS2: true },
];

const INITIAL_ZLOT_BUSES: readonly INightZlotBusState[] = [
  { lineCode: 'N31', destinationPl: 'SADYBA', destinationEn: 'SADYBA', bayIndex: 0, doorsOpen: true, leftBlinkerOn: false, departureProgressM: 0 },
  { lineCode: 'N34', destinationPl: 'OS. KABATY', destinationEn: 'OS. KABATY', bayIndex: 1, doorsOpen: true, leftBlinkerOn: false, departureProgressM: 0 },
  { lineCode: 'N35', destinationPl: 'URSUS-NIEDŹWIADEK', destinationEn: 'URSUS-NIEDŹWIADEK', bayIndex: 2, doorsOpen: true, leftBlinkerOn: false, departureProgressM: 0 },
  { lineCode: 'N42', destinationPl: 'OS. GÓRCZEWSKA', destinationEn: 'OS. GÓRCZEWSKA', bayIndex: 3, doorsOpen: true, leftBlinkerOn: false, departureProgressM: 0 },
  { lineCode: 'N88', destinationPl: 'CENTRUM JANKI', destinationEn: 'CENTRUM JANKI', bayIndex: 4, doorsOpen: true, leftBlinkerOn: false, departureProgressM: 0 },
];

export function createInitialNightGatheringState(active: boolean): INightGatheringState {
  return {
    active,
    targetClockLabel: '00:15',
    countdownSec: 165, // 2m 45s to reach Dw. Centralny or observe Zlot departure!
    phase: 'approaching',
    playerInGatheringBay: false,
    arrivedOnTime: false,
    aiBuses: INITIAL_ZLOT_BUSES.map((b) => ({ ...b })),
  };
}

/**
 * Pure step function for the iconic Dw. Centralny Night Gathering ("Zlot" at :15 / :45).
 * When the countdown reaches 0, all 5 AI night buses close doors, switch on left turn signals,
 * and pull out in a synchronized convoy!
 */
export function stepNightGatheringState(
  state: INightGatheringState,
  dtSec: number,
  playerSM: number,
  playerSpeedKmh: number,
): INightGatheringState {
  if (!state.active) return state;
  const clampedDt = Math.max(0, Math.min(0.5, dtSec));
  const playerInGatheringBay = Math.abs(playerSM - DW_CENTRALNY_ZLOT_CENTER_S) <= 42;

  // If player arrives early at the Zlot bay while countdown > 24s, accelerate waiting gracefully to 18s so user sees the synchronized departure!
  let nextCountdown = state.countdownSec - clampedDt;
  if (playerInGatheringBay && Math.abs(playerSpeedKmh) < 1.2 && nextCountdown > 20 && state.phase !== 'departing_convoy') {
    nextCountdown = Math.max(16, nextCountdown - clampedDt * 6);
  }

  let nextPhase = state.phase;
  let arrivedOnTime = state.arrivedOnTime;
  if (playerInGatheringBay && nextCountdown >= 0) {
    arrivedOnTime = true;
  }

  let nextTargetClock = state.targetClockLabel;
  let aiBuses: INightZlotBusState[];

  if (nextCountdown > 0) {
    nextPhase = playerInGatheringBay ? 'boarding_zlot' : 'approaching';
    const preDepartWarning = nextCountdown <= 5.5;
    aiBuses = state.aiBuses.map((bus) => ({
      ...bus,
      doorsOpen: !preDepartWarning,
      leftBlinkerOn: preDepartWarning,
      departureProgressM: 0,
    }));
  } else {
    nextPhase = 'departing_convoy';
    // Advance synchronized convoy departure for 18 seconds, then reset for next :45 / :15 wave!
    const departElapsed = -nextCountdown;
    if (departElapsed >= 18) {
      nextTargetClock = state.targetClockLabel.endsWith(':15') ? '00:45' : '01:15';
      nextCountdown = 180;
      nextPhase = playerInGatheringBay ? 'boarding_zlot' : 'approaching';
      aiBuses = INITIAL_ZLOT_BUSES.map((b) => ({ ...b }));
    } else {
      aiBuses = state.aiBuses.map((bus, idx) => {
        const staggerDelay = idx * 0.65;
        const movingSec = Math.max(0, departElapsed - staggerDelay);
        const progressM = Math.min(110, 0.5 * 1.45 * movingSec * movingSec);
        return {
          ...bus,
          doorsOpen: false,
          leftBlinkerOn: movingSec < 6.5,
          departureProgressM: Number(progressM.toFixed(2)),
        };
      });
    }
  }

  return {
    ...state,
    targetClockLabel: nextTargetClock,
    countdownSec: Number(nextCountdown.toFixed(2)),
    phase: nextPhase,
    playerInGatheringBay,
    arrivedOnTime,
    aiBuses,
  };
}
