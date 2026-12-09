export type PassengerSeatId = 'window_left' | 'window_right' | 'behind_cab';

export const PASSENGER_CAR_COUNT = 6;
export const PASSENGER_CAR_PITCH_M = 19.4;

export interface IPassengerViewState {
  readonly seatId: PassengerSeatId;
  readonly carIndex: number;
}

export interface IPassengerCameraAnchor {
  readonly carShiftBackM: number;
  readonly eyeBackFromLeadM: number;
  readonly eyeLateralM: number;
  readonly eyeHeightM: number;
  readonly baseYawRad: number;
  readonly basePitchRad: number;
  readonly fovDeg: number;
}

export interface IPassengerSeatSpec {
  readonly id: PassengerSeatId;
  readonly labelPl: string;
  readonly labelEn: string;
}

export const PASSENGER_SEAT_CATALOG: readonly IPassengerSeatSpec[] = [
  { id: 'window_left', labelPl: 'Okno lewe', labelEn: 'Left window' },
  { id: 'window_right', labelPl: 'Okno prawe', labelEn: 'Right window' },
  { id: 'behind_cab', labelPl: 'Za szybą kabiny', labelEn: 'Behind cab glass' },
];

export const DEFAULT_PASSENGER_VIEW: IPassengerViewState = {
  seatId: 'window_left',
  carIndex: 0,
};

export function clampPassengerCarIndex(carIndex: number): number {
  return Math.max(0, Math.min(PASSENGER_CAR_COUNT - 1, Math.round(carIndex)));
}

export function resolvePassengerCameraAnchor(
  view: IPassengerViewState,
  standing = false,
): IPassengerCameraAnchor {
  const carIdx = clampPassengerCarIndex(view.carIndex);
  const carShiftBackM = carIdx * PASSENGER_CAR_PITCH_M;
  if (view.seatId === 'behind_cab') {
    return {
      carShiftBackM: 0,
      eyeBackFromLeadM: standing ? 2.24 : 2.12,
      eyeLateralM: 0.0,
      eyeHeightM: standing ? 2.26 : 2.04,
      baseYawRad: 0,
      basePitchRad: -0.025,
      fovDeg: 68,
    };
  }
  const isLeftWindow = view.seatId === 'window_left';
  return {
    carShiftBackM,
    eyeBackFromLeadM: carShiftBackM + (standing ? 8.3 : 10.2),
    eyeLateralM: standing ? 0.0 : isLeftWindow ? -0.72 : 0.72,
    eyeHeightM: standing ? 2.24 : 1.94,
    baseYawRad: standing ? (isLeftWindow ? 0.28 : -0.28) : isLeftWindow ? 0.64 : -0.64,
    basePitchRad: -0.02,
    fovDeg: 70,
  };
}
