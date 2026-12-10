export type BusLineId = '175' | '179' | 'N37';
export type BusVehicleId = 'solaris_urbino_12_electric' | 'solaris_urbino_18_diesel' | 'ikarus_280';
export type BusStartMode = 'loop_quick' | 'depot_r1_cold_dark' | 'continuous_24h';
export type IkarusGearboxMode = 'manual' | 'semi_auto';

export type NightGatheringPhase = 'approaching' | 'boarding_zlot' | 'departing_convoy';

export interface INightZlotBusState {
  readonly lineCode: 'N31' | 'N34' | 'N35' | 'N42' | 'N88';
  readonly destinationPl: string;
  readonly destinationEn: string;
  readonly bayIndex: number;
  readonly doorsOpen: boolean;
  readonly leftBlinkerOn: boolean;
  readonly departureProgressM: number;
}

export interface INightGatheringState {
  readonly active: boolean;
  readonly targetClockLabel: string; // e.g. '00:15' or '00:45'
  readonly countdownSec: number;
  readonly phase: NightGatheringPhase;
  readonly playerInGatheringBay: boolean;
  readonly arrivedOnTime: boolean;
  readonly aiBuses: readonly INightZlotBusState[];
}

export type BusStopId =
  | 'lotnisko_chopina'
  | 'sasanki_nz'
  | 'rakowiec'
  | 'pomnik_lotnika'
  | 'pl_zawiszy'
  | 'dw_centralny'
  | 'centrum'
  | 'foksal_nz'
  | 'uniwersytet'
  | 'pl_pilsudskiego'
  | 'ursynow_pln'
  | 'bartoka_nz'
  | 'metro_ursynow'
  | 'metro_stoklosy'
  | 'metro_imielin'
  | 'cynamonowa_nz'
  | 'metro_natolin'
  | 'wawozowa'
  | 'os_kabaty'
  | 'al_ken_natolin_nz'
  | 'al_ken_ursynow_nz'
  | 'metro_wilanowska_nz'
  | 'dolna_nz'
  | 'pl_unii_nz'
  | 'metro_politechnika_nz'
  | 'centrum_nz'
  | 'dw_centralny_zlot';

export type BusRoadSurfaceType =
  | 'depot_r1_apron'
  | 'airport_terminal'
  | 'buspas_arterial'
  | 'downtown_asphalt'
  | 'royal_route_cobble'
  | 'ursynow_roundabout'
  | 'terminus_loop';

export type RoadTrafficLightPhase = 'red' | 'red_yellow' | 'green' | 'yellow';

export type BusNavManeuver =
  | 'straight'
  | 'pull_into_bay'
  | 'turn_left_royal_route'
  | 'enter_roundabout'
  | 'charger_dock'
  | 'diesel_refuel';

export interface IBusStopSpec {
  readonly id: BusStopId;
  readonly index: number;
  readonly namePl: string;
  readonly nameEn: string;
  readonly distanceM: number;
  readonly bayLateralOffsetM: number;
  readonly dwellSec: number;
  readonly isOnDemand: boolean;
  readonly isTerminalLoop: boolean;
  readonly hasWheelchairPassenger: boolean;
  readonly transferHintPl: string;
  readonly transferHintEn: string;
}

export interface IPantographChargerZone {
  readonly id: string;
  readonly namePl: string;
  readonly nameEn: string;
  readonly centerS: number;
  readonly lateralOffsetM: number;
  readonly powerKw: number;
  readonly toleranceLongM: number;
  readonly toleranceLatM: number;
}

export interface IDieselRefuelStationZone {
  readonly id: string;
  readonly namePl: string;
  readonly nameEn: string;
  readonly centerS: number;
  readonly lateralOffsetM: number;
  readonly flowRatePctPerSec: number;
  readonly toleranceLongM: number;
  readonly toleranceLatM: number;
}

export interface IRoadTrafficSignalSpec {
  readonly id: string;
  readonly intersectionPl: string;
  readonly intersectionEn: string;
  readonly distanceM: number;
  readonly cyclePeriodSec: number;
  readonly greenOffsetSec: number;
  readonly greenDurationSec: number;
  readonly hasGreenArrowS2: boolean;
}

export interface IRoadTrafficSignalState {
  readonly spec: IRoadTrafficSignalSpec;
  readonly phase: RoadTrafficLightPhase;
  readonly s2ArrowActive: boolean;
  readonly remainingPhaseSec: number;
}

export interface IBusRoadSplineSample {
  readonly s: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yawRad: number;
  readonly pitchRad: number;
  readonly curvature: number;
  readonly roadWidthM: number;
  readonly hasBuspas: boolean;
  readonly buspasLaneOffsetM: number;
  readonly curbRightOffsetM: number;
  readonly surfaceType: BusRoadSurfaceType;
  readonly speedLimitKmh: number;
}

export interface IBusSplineProjection {
  readonly sM: number;
  readonly lateralOffsetM: number;
  readonly headingErrorRad: number;
  readonly distanceToCurbM: number;
  readonly inBuspas: boolean;
  readonly inStopBay: boolean;
  readonly sample: IBusRoadSplineSample;
}
