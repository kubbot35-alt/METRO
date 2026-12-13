import { isSwietokrzyskaStationName, resolveSwietokrzyskaStationIndex } from './passengerFreeRoamSystem';
import { LINE_M1_STATIONS, LINE_M2_STATIONS } from './routeData';
import type { ISimulationSnapshot, IStationSpec } from './types';

/**
 * Direction of an active player transfer walkthrough through the Świętokrzyska M1 ↔ M2 hub.
 */
export type SwietokrzyskaTransferDirection = 'm1_to_m2' | 'm2_to_m1';

/**
 * Architectural variant of the Świętokrzyska transfer hub in 3D space.
 */
export type SwietokrzyskaHubVariant = 'M1' | 'M2';

/**
 * Spatial footprint constants for the A14 Świętokrzyska (M1) south-end under-platform descent
 * and transverse M2 transfer corridor (all coordinates in station-local space).
 */
export const SWIETOKRZYSKA_M1_DESCENT_Z_START = 81.5;
export const SWIETOKRZYSKA_M1_DESCENT_Z_END = 97.5;
export const SWIETOKRZYSKA_M1_DESCENT_HALF_W = 2.1;
export const SWIETOKRZYSKA_M1_CORRIDOR_FLOOR_Y = -3.45;
export const SWIETOKRZYSKA_M1_CORRIDOR_Z = 97.2;

/**
 * Spatial constants for the C11 Świętokrzyska (M2) upward mezzanine exit toward M1.
 */
export const SWIETOKRZYSKA_M2_MEZZ_FLOOR_Y = 5.28;
export const SWIETOKRZYSKA_M2_UPPER_GALLERY_Y = 8.15;
export const SWIETOKRZYSKA_M2_UPPER_GALLERY_Z = -10.4;

/**
 * Total duration (seconds) of the FPP walkthrough camera animation between M1 and M2.
 */
export const SWIETOKRZYSKA_WALKTHROUGH_DURATION_SEC = 2.8;

/**
 * Normalized progress `[0..1]` at which the simulation swaps to the destination line
 * while the transition cross-fade is at peak opacity.
 */
export const SWIETOKRZYSKA_WALKTHROUGH_SWAP_PROGRESS = 0.52;

/**
 * Eligibility offer for the player to transfer between lines M1 and M2 at Świętokrzyska.
 */
export interface ISwietokrzyskaTransferOffer {
  readonly available: boolean;
  readonly fromLine: SwietokrzyskaHubVariant;
  readonly targetLine: SwietokrzyskaHubVariant;
  readonly targetStationIndex: number;
  readonly direction: SwietokrzyskaTransferDirection;
  readonly buttonLabelPl: string;
  readonly buttonLabelEn: string;
  readonly subtitlePl: string;
  readonly subtitleEn: string;
}

/**
 * Runtime state of an in-progress FPP transfer walkthrough animation.
 */
export interface ISwietokrzyskaWalkthroughState {
  readonly active: boolean;
  readonly direction: SwietokrzyskaTransferDirection;
  readonly progress01: number;
  readonly swappedLine: boolean;
  readonly fadeOpacity: number;
  readonly captionPl: string;
  readonly captionEn: string;
}

/**
 * Station-local FPP camera pose returned by the deterministic walkthrough sampler.
 */
export interface ISwietokrzyskaWalkthroughCameraSample {
  readonly localX: number;
  readonly localY: number;
  readonly localZ: number;
  readonly lookX: number;
  readonly lookY: number;
  readonly lookZ: number;
  readonly fovDeg: number;
  readonly fadeOpacity: number;
}

/**
 * Station-local pose of a single AI commuter traversing the Świętokrzyska transfer hub.
 */
export interface ITransferPassengerPose {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yawRad: number;
  readonly stridePhase: number;
  readonly ridingEscalator: boolean;
}

interface IVec3 {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

const MAX_TRANSFER_STOP_SPEED_KMH = 0.5;
const MAX_TRANSFER_STATION_DIST_M = 68;
const ISLAND_CENTER_X = -4.9;

/**
 * Creates the idle (inactive) walkthrough animation state.
 *
 * @returns Inactive walkthrough state ready for UI and renderer binding.
 */
export function createIdleSwietokrzyskaWalkthroughState(): ISwietokrzyskaWalkthroughState {
  return {
    active: false,
    direction: 'm1_to_m2',
    progress01: 0,
    swappedLine: false,
    fadeOpacity: 0,
    captionPl: '',
    captionEn: '',
  };
}

/**
 * Resolves whether the current line belongs to M1 or M2 for the Świętokrzyska interchange hub.
 *
 * @param lineId - Active simulation line identifier.
 * @param badgeCode - Optional line badge code (`M1`, `M2`, etc.).
 * @returns `'M1'`, `'M2'`, or `null` when outside M1/M2 interchange service.
 */
export function resolveSwietokrzyskaSourceLine(
  lineId: string,
  badgeCode?: string,
): SwietokrzyskaHubVariant | null {
  const normalized = (badgeCode ?? lineId).toUpperCase();
  if (normalized === 'M1' || lineId === 'M1') return 'M1';
  if (normalized === 'M2' || lineId === 'M2') return 'M2';
  return null;
}

/**
 * Finds the nearest station spec to a track position.
 */
function findNearestStation(stations: readonly IStationSpec[], posM: number): IStationSpec | null {
  if (stations.length === 0) return null;
  let best = stations[0];
  let bestDist = Math.abs(best.distanceM - posM);
  for (let i = 1; i < stations.length; i += 1) {
    const d = Math.abs(stations[i].distanceM - posM);
    if (d < bestDist) {
      bestDist = d;
      best = stations[i];
    }
  }
  return best;
}

/**
 * Evaluates whether the player is currently eligible to trigger the Świętokrzyska M1 ↔ M2 transfer.
 *
 * Transfer is offered strictly when:
 * 1. Session phase is `'playing'` (excluding dispatcher/trainspotting/exam/academy locked modes),
 * 2. Active line is M1 or M2,
 * 3. Train is stopped (`speedKmh < 0.5`) within the Świętokrzyska station platform envelope,
 * 4. Train doors are open (`doorState === 'open'`).
 *
 * @param snapshot - Current immutable simulation snapshot.
 * @returns Transfer offer descriptor with `available: true` when eligible, or `null` otherwise.
 */
export function resolveSwietokrzyskaTransferOffer(
  snapshot: Pick<
    ISimulationSnapshot,
    'phase' | 'gameMode' | 'line' | 'stations' | 'currentStation' | 'kinematics' | 'doorState'
  >,
): ISwietokrzyskaTransferOffer | null {
  if (snapshot.phase !== 'playing') return null;
  if (
    snapshot.gameMode === 'dispatcher' ||
    snapshot.gameMode === 'trainspotting' ||
    snapshot.gameMode === 'academy' ||
    snapshot.gameMode === 'exam' ||
    snapshot.gameMode === 'station_duty'
  ) {
    return null;
  }

  const fromLine = resolveSwietokrzyskaSourceLine(snapshot.line.id, snapshot.line.badgeCode);
  if (!fromLine) return null;

  if (Math.abs(snapshot.kinematics.speedKmh) >= MAX_TRANSFER_STOP_SPEED_KMH) return null;
  if (snapshot.doorState !== 'open') return null;

  const nearest = findNearestStation(snapshot.stations, snapshot.kinematics.positionM);
  const currentSt = snapshot.currentStation.station;
  const matchedStation =
    nearest && isSwietokrzyskaStationName(nearest.name)
      ? nearest
      : isSwietokrzyskaStationName(currentSt.name)
        ? currentSt
        : null;
  if (!matchedStation) return null;

  const distM = Math.abs(matchedStation.distanceM - snapshot.kinematics.positionM);
  if (distM > MAX_TRANSFER_STATION_DIST_M) return null;

  const targetLine: SwietokrzyskaHubVariant = fromLine === 'M1' ? 'M2' : 'M1';
  const targetStations = targetLine === 'M2' ? LINE_M2_STATIONS : LINE_M1_STATIONS;
  const targetStationIndex = resolveSwietokrzyskaStationIndex(targetStations);
  const direction: SwietokrzyskaTransferDirection = fromLine === 'M1' ? 'm1_to_m2' : 'm2_to_m1';

  return {
    available: true,
    fromLine,
    targetLine,
    targetStationIndex,
    direction,
    buttonLabelPl:
      targetLine === 'M2'
        ? 'Przejdź łącznikiem na linię M2'
        : 'Przejdź łącznikiem na linię M1',
    buttonLabelEn:
      targetLine === 'M2'
        ? 'Walk transfer corridor to Line M2'
        : 'Walk transfer corridor to Line M1',
    subtitlePl:
      targetLine === 'M2'
        ? 'A14 → C11 Świętokrzyska (Bemowo / Bródno)'
        : 'C11 → A14 Świętokrzyska (Kabaty / Młociny)',
    subtitleEn:
      targetLine === 'M2'
        ? 'A14 → C11 Świętokrzyska (Bemowo / Bródno)'
        : 'C11 → A14 Świętokrzyska (Kabaty / Młociny)',
  };
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / Math.max(0.0001, edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function samplePolyline(waypoints: readonly IVec3[], t01: number): { readonly pos: IVec3; readonly tangent: IVec3 } {
  if (waypoints.length <= 1) {
    const p = waypoints[0] ?? { x: 0, y: 0, z: 0 };
    return { pos: p, tangent: { x: 0, y: 0, z: 1 } };
  }
  const segLens: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < waypoints.length - 1; i += 1) {
    const a = waypoints[i];
    const b = waypoints[i + 1];
    const len = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
    segLens.push(len);
    totalLen += len;
  }
  const targetDist = clamp01(t01) * Math.max(0.0001, totalLen);
  let acc = 0;
  for (let i = 0; i < segLens.length; i += 1) {
    const segLen = Math.max(0.0001, segLens[i]);
    if (acc + segLen >= targetDist || i === segLens.length - 1) {
      const localT = clamp01((targetDist - acc) / segLen);
      const a = waypoints[i];
      const b = waypoints[i + 1];
      return {
        pos: {
          x: a.x + (b.x - a.x) * localT,
          y: a.y + (b.y - a.y) * localT,
          z: a.z + (b.z - a.z) * localT,
        },
        tangent: {
          x: (b.x - a.x) / segLen,
          y: (b.y - a.y) / segLen,
          z: (b.z - a.z) / segLen,
        },
      };
    }
    acc += segLen;
  }
  const last = waypoints[waypoints.length - 1];
  return { pos: last, tangent: { x: 0, y: 0, z: 1 } };
}

/**
 * Computes the cross-fade opacity curve peaking cleanly around the midpoint line swap.
 *
 * @param progress01 - Normalized walkthrough progress `[0..1]`.
 * @returns Overlay opacity in `[0..1]`.
 */
export function computeTransferFadeOpacity(progress01: number): number {
  const p = clamp01(progress01);
  if (p < 0.42 || p > 0.64) return 0;
  if (p <= SWIETOKRZYSKA_WALKTHROUGH_SWAP_PROGRESS) {
    return smoothstep(0.42, SWIETOKRZYSKA_WALKTHROUGH_SWAP_PROGRESS, p);
  }
  return 1 - smoothstep(SWIETOKRZYSKA_WALKTHROUGH_SWAP_PROGRESS, 0.64, p);
}

/**
 * Builds the localized HUD caption displayed during the FPP transfer walkthrough.
 */
export function buildSwietokrzyskaWalkthroughCaption(
  direction: SwietokrzyskaTransferDirection,
  swappedLine: boolean,
): { readonly captionPl: string; readonly captionEn: string } {
  if (direction === 'm1_to_m2') {
    return swappedLine
      ? {
          captionPl: 'C11 Świętokrzyska (Linia M2) · Wyjście na peron (Bemowo / Bródno)',
          captionEn: 'C11 Świętokrzyska (Line M2) · Arriving at platform (Bemowo / Bródno)',
        }
      : {
          captionPl: 'Łącznik Świętokrzyska M1 → M2 · Zejście pod peron do korytarza M2…',
          captionEn: 'Świętokrzyska Transfer M1 → M2 · Descending under platform to M2 corridor…',
        };
  }
  return swappedLine
    ? {
        captionPl: 'A14 Świętokrzyska (Linia M1) · Wyjście na peron (Kabaty / Młociny)',
        captionEn: 'A14 Świętokrzyska (Line M1) · Arriving at platform (Kabaty / Młociny)',
      }
    : {
        captionPl: 'Łącznik Świętokrzyska M2 → M1 · Wyjście z antresoli w stronę linii M1…',
        captionEn: 'Świętokrzyska Transfer M2 → M1 · Ascending mezzanine toward Line M1…',
      };
}

const M1_DESCENT_CAM_PATH: readonly IVec3[] = [
  { x: ISLAND_CENTER_X + 0.1, y: 2.75, z: 75.5 },
  { x: ISLAND_CENTER_X - 0.85, y: 2.72, z: 81.8 },
  { x: ISLAND_CENTER_X - 0.9, y: -1.72, z: 94.6 },
  { x: ISLAND_CENTER_X - 0.8, y: -1.75, z: SWIETOKRZYSKA_M1_CORRIDOR_Z },
  { x: ISLAND_CENTER_X - 9.2, y: -1.75, z: SWIETOKRZYSKA_M1_CORRIDOR_Z },
];

const M1_ARRIVAL_CAM_PATH: readonly IVec3[] = [
  { x: ISLAND_CENTER_X - 7.5, y: -1.75, z: SWIETOKRZYSKA_M1_CORRIDOR_Z },
  { x: ISLAND_CENTER_X + 0.95, y: -1.72, z: 95.0 },
  { x: ISLAND_CENTER_X + 0.95, y: 2.74, z: 82.0 },
  { x: ISLAND_CENTER_X + 1.45, y: 2.72, z: 72.0 },
  { x: -2.1, y: 2.55, z: 18.0 },
];

const M2_ASCENT_CAM_PATH: readonly IVec3[] = [
  { x: ISLAND_CENTER_X + 0.3, y: 2.75, z: 21.5 },
  { x: ISLAND_CENTER_X, y: 2.78, z: 15.2 },
  { x: ISLAND_CENTER_X, y: 6.95, z: 3.4 },
  { x: ISLAND_CENTER_X - 0.85, y: 7.0, z: -2.0 },
  { x: ISLAND_CENTER_X - 0.85, y: 9.8, z: SWIETOKRZYSKA_M2_UPPER_GALLERY_Z + 1.0 },
];

const M2_ARRIVAL_CAM_PATH: readonly IVec3[] = [
  { x: ISLAND_CENTER_X + 0.85, y: 9.75, z: SWIETOKRZYSKA_M2_UPPER_GALLERY_Z + 1.4 },
  { x: ISLAND_CENTER_X + 0.85, y: 6.98, z: -1.4 },
  { x: ISLAND_CENTER_X + 0.3, y: 6.94, z: 3.6 },
  { x: ISLAND_CENTER_X + 0.3, y: 2.76, z: 15.5 },
  { x: -2.2, y: 2.55, z: 22.0 },
];

/**
 * Samples the deterministic station-local FPP camera pose for the Świętokrzyska transfer walkthrough.
 *
 * Phase 1 (`progress01 < swapProgress`) traverses the departure station's transfer stairs/corridor;
 * Phase 2 (`progress01 >= swapProgress`) emerges onto the destination line's Świętokrzyska platform.
 *
 * @param progress01 - Normalized animation progress `[0..1]`.
 * @param direction - Transfer direction (`'m1_to_m2'` or `'m2_to_m1'`).
 * @returns Station-local camera position, lookAt target, FOV, and fade opacity.
 */
export function sampleTransferWalkthroughCamera(
  progress01: number,
  direction: SwietokrzyskaTransferDirection,
): ISwietokrzyskaWalkthroughCameraSample {
  const p = clamp01(progress01);
  const inFirstHalf = p < SWIETOKRZYSKA_WALKTHROUGH_SWAP_PROGRESS;
  const phaseT = inFirstHalf
    ? smoothstep(0, SWIETOKRZYSKA_WALKTHROUGH_SWAP_PROGRESS, p)
    : smoothstep(SWIETOKRZYSKA_WALKTHROUGH_SWAP_PROGRESS, 1, p);

  const path =
    direction === 'm1_to_m2'
      ? inFirstHalf
        ? M1_DESCENT_CAM_PATH
        : M2_ARRIVAL_CAM_PATH
      : inFirstHalf
        ? M2_ASCENT_CAM_PATH
        : M1_ARRIVAL_CAM_PATH;

  const sample = samplePolyline(path, phaseT);
  const ahead = samplePolyline(path, Math.min(1, phaseT + 0.08));
  const headBobY = Math.sin(p * Math.PI * 14) * 0.032;

  let lookX = ahead.pos.x + sample.tangent.x * 2.2;
  let lookY = ahead.pos.y - 0.14 + sample.tangent.y * 1.4;
  let lookZ = ahead.pos.z + sample.tangent.z * 2.2;

  // On final approach of Phase 2, gently pan gaze toward the waiting train on the right track (x = 0)
  if (!inFirstHalf && phaseT > 0.65) {
    const panT = smoothstep(0.65, 1.0, phaseT);
    const trainLookX = 0.0;
    const trainLookY = 2.15;
    const trainLookZ = direction === 'm1_to_m2' ? 8.0 : 4.0;
    lookX = lookX + (trainLookX - lookX) * panT;
    lookY = lookY + (trainLookY - lookY) * panT;
    lookZ = lookZ + (trainLookZ - lookZ) * panT;
  }

  return {
    localX: sample.pos.x,
    localY: sample.pos.y + headBobY,
    localZ: sample.pos.z,
    lookX,
    lookY,
    lookZ,
    fovDeg: 68,
    fadeOpacity: computeTransferFadeOpacity(p),
  };
}

const M1_NPC_DOWN_STAIRS_PATH: readonly IVec3[] = [
  { x: ISLAND_CENTER_X - 1.05, y: 1.08, z: 75.5 },
  { x: ISLAND_CENTER_X - 1.05, y: 1.08, z: 81.8 },
  { x: ISLAND_CENTER_X - 1.05, y: SWIETOKRZYSKA_M1_CORRIDOR_FLOOR_Y, z: 94.5 },
  { x: ISLAND_CENTER_X - 1.05, y: SWIETOKRZYSKA_M1_CORRIDOR_FLOOR_Y, z: SWIETOKRZYSKA_M1_CORRIDOR_Z + 0.5 },
  { x: ISLAND_CENTER_X - 11.8, y: SWIETOKRZYSKA_M1_CORRIDOR_FLOOR_Y, z: SWIETOKRZYSKA_M1_CORRIDOR_Z + 0.5 },
];

const M1_NPC_UP_ESCALATOR_PATH: readonly IVec3[] = [
  { x: ISLAND_CENTER_X + 1.05, y: SWIETOKRZYSKA_M1_CORRIDOR_FLOOR_Y, z: SWIETOKRZYSKA_M1_CORRIDOR_Z - 0.5 },
  { x: ISLAND_CENTER_X + 1.05, y: SWIETOKRZYSKA_M1_CORRIDOR_FLOOR_Y, z: 94.6 },
  { x: ISLAND_CENTER_X + 1.05, y: 1.08, z: 81.8 },
  { x: ISLAND_CENTER_X + 1.05, y: 1.08, z: 74.5 },
];

const M2_NPC_UP_TRANSFER_PATH: readonly IVec3[] = [
  { x: ISLAND_CENTER_X - 0.65, y: 1.08, z: 22.0 },
  { x: ISLAND_CENTER_X - 0.65, y: 1.08, z: 15.5 },
  { x: ISLAND_CENTER_X - 0.65, y: SWIETOKRZYSKA_M2_MEZZ_FLOOR_Y, z: 3.7 },
  { x: ISLAND_CENTER_X - 0.95, y: SWIETOKRZYSKA_M2_MEZZ_FLOOR_Y, z: -1.6 },
  { x: ISLAND_CENTER_X - 0.95, y: SWIETOKRZYSKA_M2_UPPER_GALLERY_Y, z: SWIETOKRZYSKA_M2_UPPER_GALLERY_Z + 0.6 },
  { x: ISLAND_CENTER_X - 7.4, y: SWIETOKRZYSKA_M2_UPPER_GALLERY_Y, z: SWIETOKRZYSKA_M2_UPPER_GALLERY_Z + 0.6 },
];

const M2_NPC_DOWN_TRANSFER_PATH: readonly IVec3[] = [
  { x: ISLAND_CENTER_X + 7.2, y: SWIETOKRZYSKA_M2_UPPER_GALLERY_Y, z: SWIETOKRZYSKA_M2_UPPER_GALLERY_Z - 0.5 },
  { x: ISLAND_CENTER_X + 0.95, y: SWIETOKRZYSKA_M2_UPPER_GALLERY_Y, z: SWIETOKRZYSKA_M2_UPPER_GALLERY_Z - 0.5 },
  { x: ISLAND_CENTER_X + 0.95, y: SWIETOKRZYSKA_M2_MEZZ_FLOOR_Y, z: -1.6 },
  { x: ISLAND_CENTER_X + 0.65, y: SWIETOKRZYSKA_M2_MEZZ_FLOOR_Y, z: 3.7 },
  { x: ISLAND_CENTER_X + 0.65, y: 1.08, z: 15.5 },
  { x: ISLAND_CENTER_X + 0.65, y: 1.08, z: 23.0 },
];

/**
 * Computes the deterministic station-local pose of an AI commuter walking through
 * the Świętokrzyska transfer stairs and corridor in either direction.
 *
 * @param commuterIndex - Zero-based commuter index in the stream (`0 .. totalCount - 1`).
 * @param totalCount - Total number of commuters in this station's stream.
 * @param elapsedSec - Elapsed simulation time in seconds.
 * @param variant - Station architectural variant (`'M1'` or `'M2'`).
 * @returns Commuter world-aligned station-local pose and stride state.
 */
export function computeTransferPassengerPose(
  commuterIndex: number,
  totalCount: number,
  elapsedSec: number,
  variant: SwietokrzyskaHubVariant,
): ITransferPassengerPose {
  const safeCount = Math.max(2, totalCount);
  const outbound = commuterIndex % 2 === 0;
  const laneSlot = Math.floor(commuterIndex / 2);
  const laneCount = Math.max(1, Math.ceil(safeCount / 2));
  const speedCyclesPerSec = outbound ? 0.044 : 0.048;
  const phaseOffset = laneSlot / laneCount + (outbound ? 0 : 0.13);
  const cycleT = ((elapsedSec * speedCyclesPerSec + phaseOffset) % 1 + 1) % 1;

  const path =
    variant === 'M1'
      ? outbound
        ? M1_NPC_DOWN_STAIRS_PATH
        : M1_NPC_UP_ESCALATOR_PATH
      : outbound
        ? M2_NPC_UP_TRANSFER_PATH
        : M2_NPC_DOWN_TRANSFER_PATH;

  const sampled = samplePolyline(path, cycleT);
  const lateralJitter = ((commuterIndex % 3) - 1) * 0.14;
  const ridingEscalator =
    (variant === 'M1' && !outbound && sampled.pos.y > SWIETOKRZYSKA_M1_CORRIDOR_FLOOR_Y + 0.25 && sampled.pos.y < 0.85) ||
    (variant === 'M2' && sampled.pos.y > 1.35 && sampled.pos.y < SWIETOKRZYSKA_M2_MEZZ_FLOOR_Y - 0.25);

  const yawRad = Math.atan2(sampled.tangent.x, sampled.tangent.z);
  const stridePhase = ridingEscalator ? 0 : (elapsedSec * 5.2 + commuterIndex * 1.37) % (Math.PI * 2);

  return {
    x: sampled.pos.x + (Math.abs(sampled.tangent.z) > 0.5 ? lateralJitter : 0),
    y: sampled.pos.y,
    z: sampled.pos.z + (Math.abs(sampled.tangent.x) > 0.5 ? lateralJitter : 0),
    yawRad,
    stridePhase,
    ridingEscalator,
  };
}
