import { evaluateSblAiBlockOccupancy } from '../../domain/stationLifeAiSync';
import { LINE_M1_STATIONS } from '../stations/metroLineCatalog';
import type { IStationSpec } from '../types/stationTypes';
import type { ISemaphoreState, SignalAspect } from '../types/systemTypes';
import {
  resolveWarsawSignalCode,
  type IWarsawPlacementContext,
  type IWarsawSemaphoreProfile,
} from './warsawSignalingCatalog';

export interface ISignalStepResult {
  readonly redSignalViolated: boolean;
  readonly clearedToGreen: boolean;
  readonly activeCautionLimitKmh: number | null;
  readonly waitingAtRedRemainingSec: number | null;
}

export interface IScriptedSignalConfig {
  readonly distanceM: number;
  readonly aspect: SignalAspect;
  readonly waitSec: number;
  readonly profile?: Partial<IWarsawSemaphoreProfile>;
}

export interface ISignalController {
  setRedProbability?(probability: number): void;
  setDistances?(distances: readonly number[]): void;
  configureWarsawContext?(ctx: IWarsawPlacementContext): void;
  configureScriptedSignals?(configs: readonly IScriptedSignalConfig[]): void;
  cycleNextSignalAspect?(positionM: number): SignalAspect | null;
  authorizeSubstituteSignal?(signalId: number): boolean;
  setShuntingExitAspect?(aspect: SignalAspect): void;
  syncLeadingTrainBlocks?(leadPosM: number | null, trainLengthM?: number, trailingPosM?: number | null): void;
  reset(): void;
  step(prevPosM: number, nextPosM: number, speedKmh: number, dtSec: number): ISignalStepResult;
  getSignals(): readonly ISemaphoreState[];
  getNextSignal(positionM: number): ISemaphoreState | null;
}

export interface IMutableSemaphore {
  readonly id: number;
  readonly distanceM: number;
  aspect: SignalAspect;
  baseAspect: SignalAspect;
  blockOverride: SignalAspect | null;
  waitRequiredSec: number;
  waitElapsedSec: number;
  violated: boolean;
  substituteAuthorized: boolean;
  readonly profile: IWarsawSemaphoreProfile;
}

export const STATION_PLATFORM_EXCLUSION_BEFORE_M = 132;
export const STATION_PLATFORM_EXCLUSION_AFTER_M = 14;
export const EXIT_PORTAL_SEMAPHORE_OFFSET_M = 15;
export const TUNNEL_APPROACH_SBL_OFFSET_M = 285;
export const TUNNEL_DEPARTURE_SBL_OFFSET_M = 55;

const PORTAL_EXIT_SIGNAL_STATION_KEYWORDS: readonly string[] = [
  'kabaty', 'wilanowska', 'politechnika', 'centrum', 'świętokrzyska', 'swietokrzyska',
  'plac wilsona', 'marymont', 'młociny', 'mlociny', 'bródno', 'brodno', 'trocka',
  'dworzec wileński', 'dworzec wilenski', 'stadion narodowy', 'rondo daszyńskiego',
  'rondo daszynskiego', 'księcia janusza', 'ksiecia janusza', 'bemowo', 'karolin',
  'dworzec wschodni', 'rondo wiatraczna', 'gocław', 'goclaw',
];

export function isPortalExitSignalStation(
  station: IStationSpec,
  index: number,
  totalStations: number,
): boolean {
  if (index === 0 || index === totalStations - 1) return true;
  const lower = station.name.toLowerCase();
  return PORTAL_EXIT_SIGNAL_STATION_KEYWORDS.some((kw) => lower.includes(kw));
}

export function isDistanceInsideStationPlatformZone(
  distanceM: number,
  stations: readonly IStationSpec[],
): boolean {
  for (let i = 0; i < stations.length; i += 1) {
    const s = stations[i];
    if (
      distanceM >= s.distanceM - STATION_PLATFORM_EXCLUSION_BEFORE_M &&
      distanceM <= s.distanceM + STATION_PLATFORM_EXCLUSION_AFTER_M
    ) {
      return true;
    }
  }
  return false;
}

function clampOutsidePlatformZones(candidateM: number, stations: readonly IStationSpec[]): number {
  let d = Math.round(candidateM);
  for (let i = 0; i < stations.length; i += 1) {
    const s = stations[i];
    const minExcl = s.distanceM - STATION_PLATFORM_EXCLUSION_BEFORE_M;
    const maxExcl = s.distanceM + STATION_PLATFORM_EXCLUSION_AFTER_M;
    if (d >= minExcl && d <= maxExcl) {
      d = d < s.distanceM ? Math.round(minExcl - 20) : Math.round(s.distanceM + EXIT_PORTAL_SEMAPHORE_OFFSET_M);
    }
  }
  return d;
}

export function buildSemaphoreDistances(stations: readonly IStationSpec[]): readonly number[] {
  const distances: number[] = [];
  stations.forEach((station, idx) => {
    const rawMid = idx === 0
      ? Math.min(250, station.distanceM - STATION_PLATFORM_EXCLUSION_BEFORE_M - 30)
      : station.distanceM - TUNNEL_APPROACH_SBL_OFFSET_M;
    const rawSecond = isPortalExitSignalStation(station, idx, stations.length)
      ? station.distanceM + EXIT_PORTAL_SEMAPHORE_OFFSET_M
      : station.distanceM + TUNNEL_DEPARTURE_SBL_OFFSET_M;
    distances.push(
      clampOutsidePlatformZones(rawMid, stations),
      clampOutsidePlatformZones(rawSecond, stations),
    );
  });
  return distances;
}

export const SEMAPHORE_DISTANCES_M: readonly number[] = buildSemaphoreDistances(LINE_M1_STATIONS);

export function toSemaphoreSnapshot(s: IMutableSemaphore): ISemaphoreState {
  const { code, speedStripKmh } = resolveWarsawSignalCode(s.aspect, s.profile, s.substituteAuthorized);
  return {
    id: s.id,
    distanceM: s.distanceM,
    aspect: s.aspect,
    violated: s.violated,
    substituteAuthorized: s.substituteAuthorized,
    waitRemainingSec:
      s.aspect === 'red' && s.waitElapsedSec > 0
        ? Math.max(0, s.waitRequiredSec - s.waitElapsedSec)
        : null,
    code,
    designation: s.profile.designation,
    kind: s.profile.kind,
    speedStripKmh,
    directionArrow: s.profile.directionArrow,
  };
}

function setBlockOverride(sig: IMutableSemaphore | undefined, aspect: SignalAspect): void {
  if (!sig || sig.profile.isShunting || (aspect === 'yellow' && sig.aspect === 'red')) return;
  sig.blockOverride = aspect;
  sig.aspect = aspect;
}

export function applyLeadingTrainBlockOverrides(
  signals: readonly IMutableSemaphore[],
  leadPosM: number | null,
  trainLengthM: number,
  trailingPosM: number | null = null,
): void {
  for (let i = 0; i < signals.length; i += 1) {
    const sig = signals[i];
    if (sig.blockOverride !== null) { sig.blockOverride = null; sig.aspect = sig.baseAspect; }
  }
  if (leadPosM === null && trailingPosM === null) return;
  const occ = evaluateSblAiBlockOccupancy({
    signalDistancesM: signals.map((s) => s.distanceM),
    leadingTrainPosM: leadPosM,
    trailingTrainPosM: trailingPosM,
    trainLengthM,
  });
  for (let i = 0; i < occ.occupiedRedIndices.length; i += 1) {
    setBlockOverride(signals[occ.occupiedRedIndices[i]], 'red');
  }
  for (let i = 0; i < occ.cautionYellowIndices.length; i += 1) {
    setBlockOverride(signals[occ.cautionYellowIndices[i]], 'yellow');
  }
}
