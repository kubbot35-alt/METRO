import type { LanguageId, SignalAspect } from './types';

export type AiConsistRole = 'oncoming' | 'leading' | 'trailing';
export type AiMarkerMode = 'forward' | 'reverse' | 'parked' | 'off';
export type PlatformPassengerPhase =
  | 'queue_behind_yellow'
  | 'approach_doors'
  | 'board_or_alight'
  | 'step_back_warning';

export interface IAiTrainVisualTelemetryInput {
  readonly role: AiConsistRole;
  readonly active: boolean;
  readonly distanceToPlayerM: number;
  readonly speedMs: number;
  readonly doorsOpen: boolean;
  readonly headlightsOn: boolean;
  readonly outdoorBlend: number;
  readonly passengerMultiplier: number;
  readonly elapsedTimeSec: number;
  readonly stationIndex: number | null;
}

export interface IAiTrainVisualTelemetry {
  readonly markerMode: AiMarkerMode;
  readonly headlightGlareActive: boolean;
  readonly eo1TailGlowIntensity: number;
  readonly interiorLightActive: boolean;
  readonly passengerOccupancyRatio: number;
  readonly swayPitchRad: number;
  readonly swayRollRad: number;
}

export interface IPlatformPassengerPhaseInput {
  readonly trainDistanceToStopM: number;
  readonly trainSpeedMs: number;
  readonly doorsOpen: boolean;
  readonly boardingCompleted: boolean;
  readonly doorWarningActive: boolean;
}

export interface IPlatformPassengerPhaseResult {
  readonly phase: PlatformPassengerPhase;
  /** 0 = standing at base queue behind yellow line, 1 = stepped up right behind yellow line facing doors. */
  readonly approachBlend: number;
  /** 0 = normal stance, 1 = actively stepping back away from platform edge during door-closing chime. */
  readonly stepBackBlend: number;
  /** True when passengers should visually turn toward the oncoming/arriving train nose. */
  readonly trackIncomingTrain: boolean;
}

export interface ISblAiBlockSyncInput {
  readonly signalDistancesM: readonly number[];
  readonly leadingTrainPosM: number | null;
  readonly trailingTrainPosM: number | null;
  readonly trainLengthM: number;
}

export interface ISblAiBlockSyncResult {
  readonly occupiedRedIndices: readonly number[];
  readonly cautionYellowIndices: readonly number[];
}

export interface ISipDirectionHeader {
  readonly directionArrow: '▶' | '◀';
  readonly countdownSubtext: string;
  readonly pulseHighlight: boolean;
}

const APPROACH_TRIGGER_DIST_M = 82;
const APPROACH_PASS_MARGIN_M = -14;
const APPROACH_MAX_SPEED_MS = 18.5;

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function computeAiOccupancy(passengerMultiplier: number, role: AiConsistRole, stationIndex: number | null): number {
  const todBase = Math.max(0.28, Math.min(1.15, passengerMultiplier || 0.72));
  const roleWeight = role === 'oncoming' ? 0.62 : role === 'leading' ? 0.56 : 0.48;
  const stationRipple = stationIndex !== null ? ((stationIndex % 3) - 1) * 0.06 : 0;
  return clamp01(todBase * roleWeight + stationRipple);
}

function computeEo1GlowIntensity(
  active: boolean,
  distanceToPlayerM: number,
  outdoorBlend: number,
  role: AiConsistRole,
): number {
  if (!active || distanceToPlayerM > 320) return 0;
  const distFactor = 1 - clamp01((distanceToPlayerM - 18) / 280);
  const tunnelBoost = 1 - clamp01(outdoorBlend) * 0.45;
  const roleGain = role === 'leading' ? 1.0 : 0.88;
  return clamp01(distFactor * tunnelBoost * roleGain);
}

export function computeAiTrainVisualTelemetry(input: IAiTrainVisualTelemetryInput): IAiTrainVisualTelemetry {
  if (!input.active) {
    return {
      markerMode: 'off',
      headlightGlareActive: false,
      eo1TailGlowIntensity: 0,
      interiorLightActive: false,
      passengerOccupancyRatio: 0,
      swayPitchRad: 0,
      swayRollRad: 0,
    };
  }
  const moving = input.speedMs > 0.35;
  const markerMode: AiMarkerMode = input.headlightsOn || moving || input.doorsOpen ? 'forward' : 'parked';
  const swayGain = clamp01(input.speedMs / 18) * 0.032;
  return {
    markerMode,
    headlightGlareActive: markerMode === 'forward' && (input.headlightsOn || moving),
    eo1TailGlowIntensity: computeEo1GlowIntensity(true, Math.abs(input.distanceToPlayerM), input.outdoorBlend, input.role),
    interiorLightActive: true,
    passengerOccupancyRatio: computeAiOccupancy(input.passengerMultiplier, input.role, input.stationIndex),
    swayPitchRad: Math.sin(input.elapsedTimeSec * 2.1) * swayGain,
    swayRollRad: Math.cos(input.elapsedTimeSec * 1.65) * swayGain * 0.75,
  };
}

export function evaluatePlatformPassengerBehavior(
  input: IPlatformPassengerPhaseInput,
): IPlatformPassengerPhaseResult {
  if (input.doorWarningActive) {
    return {
      phase: 'step_back_warning',
      approachBlend: 0,
      stepBackBlend: 1,
      trackIncomingTrain: false,
    };
  }
  if (input.doorsOpen && !input.boardingCompleted) {
    return {
      phase: 'board_or_alight',
      approachBlend: 1,
      stepBackBlend: 0,
      trackIncomingTrain: false,
    };
  }
  const inApproachWindow =
    !input.boardingCompleted &&
    input.trainDistanceToStopM <= APPROACH_TRIGGER_DIST_M &&
    input.trainDistanceToStopM >= APPROACH_PASS_MARGIN_M &&
    input.trainSpeedMs <= APPROACH_MAX_SPEED_MS;
  if (inApproachWindow) {
    const proximity = clamp01(1 - Math.max(0, input.trainDistanceToStopM) / APPROACH_TRIGGER_DIST_M);
    return {
      phase: 'approach_doors',
      approachBlend: proximity,
      stepBackBlend: 0,
      trackIncomingTrain: input.trainDistanceToStopM > 4 && input.trainSpeedMs > 1.2,
    };
  }
  return {
    phase: 'queue_behind_yellow',
    approachBlend: 0,
    stepBackBlend: 0,
    trackIncomingTrain: false,
  };
}

function findOccupiedSignalIndex(distancesM: readonly number[], trainPosM: number): number {
  let occupied = -1;
  for (let i = 0; i < distancesM.length; i += 1) {
    if (distancesM[i] <= trainPosM) occupied = i;
    else break;
  }
  return occupied;
}

export function evaluateSblAiBlockOccupancy(input: ISblAiBlockSyncInput): ISblAiBlockSyncResult {
  const redSet = new Set<number>();
  const yellowSet = new Set<number>();
  const trains = [input.leadingTrainPosM, input.trailingTrainPosM];
  for (let t = 0; t < trains.length; t += 1) {
    const posM = trains[t];
    if (posM === null) continue;
    const occIdx = findOccupiedSignalIndex(input.signalDistancesM, posM);
    if (occIdx < 0) continue;
    redSet.add(occIdx);
    const tailStraddlesPrev = occIdx > 0 && posM - input.trainLengthM < input.signalDistancesM[occIdx];
    if (tailStraddlesPrev) {
      redSet.add(occIdx - 1);
      if (occIdx - 2 >= 0) yellowSet.add(occIdx - 2);
    } else if (occIdx - 1 >= 0) {
      yellowSet.add(occIdx - 1);
    }
  }
  redSet.forEach((idx) => yellowSet.delete(idx));
  return {
    occupiedRedIndices: [...redSet].sort((a, b) => a - b),
    cautionYellowIndices: [...yellowSet].sort((a, b) => a - b),
  };
}

export function resolveSblAspectLabel(aspect: SignalAspect): 'S1' | 'S5' | 'S2' {
  if (aspect === 'red') return 'S1';
  if (aspect === 'yellow') return 'S5';
  return 'S2';
}

export function computeSipDirectionHeader(
  trackSide: 'player' | 'opposite',
  distanceToStationM: number,
  speedMs: number,
  doorsOpenAtStation: boolean,
  lang: LanguageId,
): ISipDirectionHeader {
  const directionArrow = trackSide === 'player' ? '▶' : '◀';
  if (doorsOpenAtStation && Math.abs(distanceToStationM) <= 35) {
    return {
      directionArrow,
      countdownSubtext: lang === 'en' ? 'BOARDING · STAND CLEAR' : 'WSIADANIE · ODSUŃ SIĘ',
      pulseHighlight: true,
    };
  }
  if (distanceToStationM > 35 && distanceToStationM <= 200) {
    const sec = Math.max(5, Math.round(distanceToStationM / Math.max(5.5, speedMs || 10)));
    return {
      directionArrow,
      countdownSubtext: lang === 'en' ? `ARRIVING ~${sec}s` : `WJAZD ZA ~${sec} s`,
      pulseHighlight: true,
    };
  }
  return {
    directionArrow,
    countdownSubtext: lang === 'en' ? 'DIRECTION' : 'KIERUNEK',
    pulseHighlight: false,
  };
}
