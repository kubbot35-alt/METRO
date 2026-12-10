export type TramLineId = '9' | '17';
export type TramVehicleId = 'pesa_120na_swing' | 'konstal_105na' | 'hyundai_140n_warsolino';
export type TramStartMode = 'loop_quick' | 'depot_r3_cold_dark' | 'continuous_24h';
export type TramActiveCabId = 'A' | 'B';
export type TramDoorSide = 'left' | 'right' | 'both';

export type TramStopId =
  | 'pl_narutowicza'
  | 'pl_zawiszy'
  | 'dw_centralny'
  | 'centrum'
  | 'muzeum_narodowe'
  | 'most_poniatowskiego'
  | 'rondo_waszyngtona'
  | 'kinowa'
  | 'wiatraczna'
  | 'sluzewiec'
  | 'r3_mokotow_woronicza'
  | 'domaniewska'
  | 'woloska_szpital'
  | 'pole_mokotowskie'
  | 'gus'
  | 'dw_centralny_17'
  | 'rondo_onz';

export type TrackSurfaceType =
  | 'ballast_green'
  | 'grooved_asphalt'
  | 'bridge_viaduct'
  | 'loop_turnout'
  | 'depot_r3_yard';

export type SbSignalAspect = 'stop' | 'go_straight' | 'go_left' | 'go_right' | 'attention_blinking';

export type TurnoutDirection = 'straight' | 'loop';

export type TramRouteDirection = 'to_wiatraczna' | 'to_narutowicza' | 'to_rondo_onz';

export interface ITramStopSpec {
  readonly id: TramStopId;
  readonly index: number;
  readonly namePl: string;
  readonly nameEn: string;
  readonly distanceM: number;
  readonly dwellSec: number;
  readonly isTerminalLoop: boolean;
  readonly metroTransferLine: 'M1_M2' | 'M2' | null;
  readonly landmarkHintPl: string;
  readonly landmarkHintEn: string;
}

export interface ISectionInsulatorZone {
  readonly id: string;
  readonly labelPl: string;
  readonly labelEn: string;
  readonly startM: number;
  readonly endM: number;
}

export interface ITramSbSignalSpec {
  readonly id: string;
  readonly junctionNamePl: string;
  readonly junctionNameEn: string;
  readonly distanceM: number;
  readonly cyclePeriodSec: number;
  readonly greenOffsetSec: number;
  readonly greenDurationSec: number;
}

export interface ITramSbSignalState {
  readonly spec: ITramSbSignalSpec;
  readonly aspect: SbSignalAspect;
  readonly remainingPhaseSec: number;
  readonly roadTrafficRed: boolean;
}

export interface ITramTurnoutSpec {
  readonly id: string;
  readonly namePl: string;
  readonly nameEn: string;
  readonly distanceM: number;
  readonly requiredDirection: TurnoutDirection;
}

export interface ITramTurnoutState {
  readonly spec: ITramTurnoutSpec;
  readonly currentDirection: TurnoutDirection;
}

export interface ITramSplineSample {
  readonly s: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yawRad: number;
  readonly pitchRad: number;
  readonly curvature: number;
  readonly surfaceType: TrackSurfaceType;
  readonly wireHeightM: number;
  readonly speedLimitKmh: number;
}
