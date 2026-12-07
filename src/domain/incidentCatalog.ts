import type { ICzuwakState, IDoorFaultState, IStationSpec, ITrackworkZone } from './types';

export interface IIncidentStepResult {
  readonly czuwakAlertTriggered: boolean;
  readonly czuwakBuzzerPulse?: boolean;
  readonly czuwakAckChime: boolean;
  readonly czuwakTimedOut: boolean;
  readonly doorFaultResolvedClose: boolean;
  readonly enteredTrackworkWarning: ITrackworkZone | null;
}

export interface IDoorCloseAttemptResult {
  readonly allowedToCloseNow: boolean;
  readonly faultTriggered: boolean;
  readonly retryStarted: boolean;
  readonly blockedCarNumber?: number | null;
}

export interface IIncidentOverrides {
  readonly doorFaultProbability?: number | null;
  readonly czuwakMinSec?: number | null;
  readonly czuwakMaxSec?: number | null;
  readonly czuwakActiveSpeedKmh?: number | null;
  readonly czuwakLampSec?: number | null;
  readonly czuwakBuzzerSec?: number | null;
  readonly caShpEnabled?: boolean | null;
  readonly disableTrackwork?: boolean;
  readonly trackworkCountScale?: number;
}

export interface IIncidentController {
  setStations?(stations: readonly IStationSpec[]): void;
  setEnabled?(enabled: boolean): void;
  setCaShpEnabled?(enabled: boolean): void;
  clearCzuwakLockout?(): void;
  configureOverrides?(overrides: IIncidentOverrides): void;
  forceTriggerCzuwak?(windowSec?: number): boolean;
  forceTriggerPhotocellBlockage?(carNumber?: number): number;
  clearPhotocellViaPa?(): { readonly cleared: boolean; readonly carNumber: number | null };
  reset(): void;
  step(
    positionM: number,
    speedKmh: number,
    doorsOpen: boolean,
    ackCzuwakPressed: boolean,
    dtSec: number,
    leverChanged?: boolean,
  ): IIncidentStepResult;
  attemptDoorClose(
    stationIndex: number,
    faultProbabilityScale?: number,
    crowdingMultiplier?: number,
  ): IDoorCloseAttemptResult;
  getTrackworkZones(): readonly ITrackworkZone[];
  getActiveTrackworkZone(positionM: number): ITrackworkZone | null;
  getUpcomingTrackworkDistance(positionM: number): number | null;
  getUpcomingTrackworkZone?(positionM: number): { readonly zone: ITrackworkZone; readonly distanceM: number } | null;
  getDoorFaultState(): IDoorFaultState;
  getCzuwakState(): ICzuwakState;
  clearDoorFault?(): boolean;
}

export const INCIDENT_LIMITS = {
  TRACKWORK_LIMIT_KMH: 25,
  TRACKWORK_SPEED_OPTIONS: [25, 30, 40, 50] as readonly number[],
  TRACKWORK_LENGTH_M: 200,
  TRACKWORK_WARN_AHEAD_M: 135,
  DOOR_FAULT_PROBABILITY: 0.28,
  DOOR_FAULT_RESET_SEC: 3.0,
  CZUWAK_MIN_INTERVAL_SEC: 35,
  CZUWAK_MAX_INTERVAL_SEC: 45,
  CZUWAK_RESPONSE_WINDOW_SEC: 4.0,
  CZUWAK_ACTIVE_SPEED_KMH: 5.0,
} as const;

const TSR_REASONS: ReadonlyArray<{ readonly pl: string; readonly en: string }> = [
  { pl: 'Prace torowe i regulacja podkładów', en: 'Track maintenance and sleeper alignment' },
  { pl: 'Przegląd szyny prądowej 750V', en: '750V third-rail inspection works' },
  { pl: 'Konserwacja rozjazdu i sygnalizacji', en: 'Turnout & signaling maintenance' },
  { pl: 'Prace wentylacyjne i kontrola obudowy', en: 'Tunnel ventilation & lining inspection' },
];

function buildTrackworkZone(station: IStationSpec, index: number, rng: () => number): ITrackworkZone {
  const startM = station.distanceM - 445;
  const options = INCIDENT_LIMITS.TRACKWORK_SPEED_OPTIONS;
  const speedIdx = Math.min(options.length - 1, Math.floor(rng() * options.length));
  const reason = TSR_REASONS[(index + speedIdx) % TSR_REASONS.length];
  return {
    id: index + 1,
    startM,
    endM: startM + INCIDENT_LIMITS.TRACKWORK_LENGTH_M,
    limitKmh: options[speedIdx],
    reasonPl: reason.pl,
    reasonEn: reason.en,
  };
}

export function generateTrackworkZones(
  stations: readonly IStationSpec[],
  rng: () => number,
  countScale = 1.0,
): ITrackworkZone[] {
  if (stations.length < 2 || countScale <= 0) return [];
  const maxZones = Math.max(1, Math.min(4, Math.round(3 * countScale)));
  const candidates = stations.slice(1).map((_, idx) => idx + 1);
  const picked = new Set<number>();
  const firstPick = candidates[Math.floor(rng() * Math.min(3, candidates.length))];
  if (firstPick !== undefined) picked.add(firstPick);
  for (const idx of candidates) {
    if (!picked.has(idx) && !picked.has(idx - 1) && picked.size < maxZones && rng() < 0.25 * countScale) {
      picked.add(idx);
    }
  }
  return Array.from(picked)
    .sort((a, b) => a - b)
    .map((stationIdx, idIdx) => buildTrackworkZone(stations[stationIdx], idIdx, rng));
}
