export type PassengerPhase = 'waiting_at_stop' | 'onboard' | 'alighted_at_hub';

export interface IPassengerTransferOption {
  readonly id: string;
  readonly hubNamePl: string;
  readonly hubNameEn: string;
  readonly targetModuleId: 'buses' | 'trams';
  readonly targetLineId: string;
  readonly targetVehicleId: string;
  readonly labelPl: string;
  readonly labelEn: string;
}

export interface IPassengerModeState {
  readonly enabled: boolean;
  readonly phase: PassengerPhase;
  readonly ticketValidated: boolean;
  readonly ticketValidatedAtSec: number | null;
  readonly stopButtonPressed: boolean;
  readonly stopsRiddenCount: number;
  readonly boardingCountdownSec: number;
  readonly currentStopNamePl: string;
  readonly currentStopNameEn: string;
  readonly seatIndex: number; // 0 = front by validator/STOP, 1 = mid window, 2 = rear saloon
}

export const WARSAW_PASSENGER_TRANSFER_HUBS: readonly IPassengerTransferOption[] = [
  {
    id: 'hub-centrum-tram9',
    hubNamePl: 'Centrum · Przesiadka',
    hubNameEn: 'Centrum · Transfer',
    targetModuleId: 'trams',
    targetLineId: '9',
    targetVehicleId: 'pesa_120na_swing',
    labelPl: 'Tramwaj Linia 9 (Pesa Swing)',
    labelEn: 'Tram Line 9 (Pesa Swing)',
  },
  {
    id: 'hub-centralny-n37',
    hubNamePl: 'Dw. Centralny · Zlot Nocny',
    hubNameEn: 'Central Station · Night Gathering',
    targetModuleId: 'buses',
    targetLineId: 'N37',
    targetVehicleId: 'solaris_urbino_18_diesel',
    labelPl: 'Autobus Nocny N37 (Solaris 18)',
    labelEn: 'Night Bus N37 (Solaris 18)',
  },
  {
    id: 'hub-ursynow-179',
    hubNamePl: 'Metro Ursynów · Przesiadka',
    hubNameEn: 'Metro Ursynów · Transfer',
    targetModuleId: 'buses',
    targetLineId: '179',
    targetVehicleId: 'ikarus_280',
    labelPl: 'Autobus Linia 179 (Ikarus 280)',
    labelEn: 'Bus Line 179 (Ikarus 280)',
  },
  {
    id: 'hub-centralny-tram17',
    hubNamePl: 'Dw. Centralny · Al. Jana Pawła II',
    hubNameEn: 'Central Station · Jana Pawła II Ave.',
    targetModuleId: 'trams',
    targetLineId: '17',
    targetVehicleId: 'hyundai_140n_warsolino',
    labelPl: 'Tramwaj Linia 17 (Hyundai 140N)',
    labelEn: 'Tram Line 17 (Hyundai 140N)',
  },
];

export function createPassengerModeState(
  enabled: boolean,
  stopNamePl = 'Przystanek WTP',
  stopNameEn = 'WTP Stop',
): IPassengerModeState {
  return {
    enabled,
    phase: enabled ? 'waiting_at_stop' : 'onboard',
    ticketValidated: false,
    ticketValidatedAtSec: null,
    stopButtonPressed: false,
    stopsRiddenCount: 0,
    boardingCountdownSec: enabled ? 2.5 : 0,
    currentStopNamePl: stopNamePl,
    currentStopNameEn: stopNameEn,
    seatIndex: 0,
  };
}

export function validateZtmTicket(
  state: IPassengerModeState,
  elapsedSec: number,
): IPassengerModeState {
  if (!state.enabled || state.phase !== 'onboard') return state;
  return {
    ...state,
    ticketValidated: true,
    ticketValidatedAtSec: elapsedSec,
  };
}

export function pressPassengerStopButton(
  state: IPassengerModeState,
): IPassengerModeState {
  if (!state.enabled || state.phase !== 'onboard') return state;
  return {
    ...state,
    stopButtonPressed: true,
  };
}

export function boardPassengerVehicle(
  state: IPassengerModeState,
): IPassengerModeState {
  if (!state.enabled) return state;
  return {
    ...state,
    phase: 'onboard',
    boardingCountdownSec: 0,
  };
}

export function alightPassengerAtHub(
  state: IPassengerModeState,
  stopNamePl: string,
  stopNameEn: string,
): IPassengerModeState {
  if (!state.enabled) return state;
  return {
    ...state,
    phase: 'alighted_at_hub',
    stopButtonPressed: false,
    currentStopNamePl: stopNamePl,
    currentStopNameEn: stopNameEn,
  };
}

export function cyclePassengerSeat(state: IPassengerModeState): IPassengerModeState {
  return {
    ...state,
    seatIndex: (state.seatIndex + 1) % 3,
  };
}

export interface IPassengerAiDriverCommand {
  readonly targetSpeedKmh: number;
  readonly shouldOpenDoors: boolean;
  readonly shouldKneel: boolean;
}

/**
 * Pure AI chauffeur/motorman controller used whenever the user rides as a passenger.
 * Respects red STOP button for on-demand (NŻ) stops and smoothly decelerates into stops.
 */
export function computePassengerAiAutopilot(params: {
  readonly phase: PassengerPhase;
  readonly speedLimitKmh: number;
  readonly distToNextStopM: number;
  readonly nextStopIsOnDemand: boolean;
  readonly stopButtonPressed: boolean;
  readonly redSignalAheadDistM: number | null;
  readonly dwellRemainingSec: number;
}): IPassengerAiDriverCommand {
  if (params.phase === 'waiting_at_stop' || params.phase === 'alighted_at_hub') {
    return { targetSpeedKmh: 0, shouldOpenDoors: true, shouldKneel: true };
  }
  if (params.dwellRemainingSec > 0) {
    return { targetSpeedKmh: 0, shouldOpenDoors: true, shouldKneel: true };
  }
  if (params.redSignalAheadDistM !== null && params.redSignalAheadDistM < 45) {
    const ratio = Math.max(0, (params.redSignalAheadDistM - 6) / 39);
    return {
      targetSpeedKmh: Math.min(params.speedLimitKmh, ratio * 30),
      shouldOpenDoors: false,
      shouldKneel: false,
    };
  }
  const mustStopHere = !params.nextStopIsOnDemand || params.stopButtonPressed;
  if (mustStopHere && params.distToNextStopM <= 85 && params.distToNextStopM >= -4) {
    if (params.distToNextStopM <= 4.5) {
      return { targetSpeedKmh: 0, shouldOpenDoors: true, shouldKneel: true };
    }
    const targetKmh = Math.max(6, Math.min(params.speedLimitKmh, Math.sqrt(params.distToNextStopM * 14)));
    return { targetSpeedKmh: targetKmh, shouldOpenDoors: false, shouldKneel: false };
  }
  return {
    targetSpeedKmh: Math.min(44, Math.max(22, params.speedLimitKmh * 0.86)),
    shouldOpenDoors: false,
    shouldKneel: false,
  };
}
