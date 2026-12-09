import type { PlatformLayout } from './types';

export const STATION_PLATFORM_CENTER_Z = 58.5;
export const STATION_PLATFORM_FLOOR_Y = 1.08;
export const STATION_MEZZANINE_FLOOR_Y = 5.28;
export const STATION_MEZZANINE_CEILING_Y = 9.25;
export const STATION_ESCALATOR_RISE_M = STATION_MEZZANINE_FLOOR_Y - STATION_PLATFORM_FLOOR_Y;
export const STATION_ESCALATOR_RUN_M = 11.8;
export const STATION_CENTRAL_CEILING_HALF_Z = 41.0;
export const STATION_ESCALATOR_CENTER_OFFSET_Z = 48.9;

export const STATION_NORTH_ESC_BOTTOM_Z = STATION_PLATFORM_CENTER_Z - 43.0;
export const STATION_NORTH_ESC_TOP_Z = STATION_NORTH_ESC_BOTTOM_Z - STATION_ESCALATOR_RUN_M;
export const STATION_SOUTH_ESC_BOTTOM_Z = STATION_PLATFORM_CENTER_Z + 43.0;
export const STATION_SOUTH_ESC_TOP_Z = STATION_SOUTH_ESC_BOTTOM_Z + STATION_ESCALATOR_RUN_M;

export const STATION_MEZZ_NORTH_BACK_Z = STATION_PLATFORM_CENTER_Z - 73.7;
export const STATION_MEZZ_SOUTH_BACK_Z = STATION_PLATFORM_CENTER_Z + 73.7;
export const STATION_NORTH_GATE_Z = STATION_NORTH_ESC_TOP_Z - 7.8;
export const STATION_SOUTH_GATE_Z = STATION_SOUTH_ESC_TOP_Z + 7.8;
export const STATION_GATE_ROW_HALF_W = 4.02;
export const STATION_GATE_CENTER_PASS_HALF_W = 0.56;
export const STATION_GATE_BARRIER_HALF_Z = 0.78;
export const STATION_EXIT_CORRIDOR_DEPTH_M = 7.6;
export const STATION_EXIT_CORRIDOR_HALF_W = 2.65;
export const STATION_EXIT_STAIRS_RISE_M = 2.4;

export interface IEscalatorBankSpec {
  readonly centerX: number;
  readonly width: number;
}

export type StationWalkZone =
  | 'platform'
  | 'escalator_north'
  | 'escalator_south'
  | 'mezzanine_north'
  | 'mezzanine_south'
  | 'exit_stairs_north'
  | 'exit_stairs_south';

export interface IStationWalkSample {
  readonly x: number;
  readonly stationRelZ: number;
  readonly floorY: number;
  readonly zone: StationWalkZone;
  readonly fareGateBlocked?: boolean;
}

export interface IStationHallWallBounds {
  readonly leftWallX: number;
  readonly rightWallX: number;
  readonly midX: number;
}

export function getStationHallWallBounds(layout: PlatformLayout): IStationHallWallBounds {
  const leftWallX = layout === 'island' ? -13.2 : -11.3;
  const rightWallX = layout === 'island' ? 3.4 : 6.9;
  return { leftWallX, rightWallX, midX: (leftWallX + rightWallX) * 0.5 };
}

export function getEscalatorBankSpecs(layout: PlatformLayout): readonly IEscalatorBankSpec[] {
  if (layout === 'island') return [{ centerX: -4.9, width: 2.5 }];
  return [
    { centerX: 5.15, width: 1.85 },
    { centerX: -9.55, width: 1.85 },
  ];
}

function findContainingEscalatorBank(x: number, banks: readonly IEscalatorBankSpec[], margin = 0.08): IEscalatorBankSpec | null {
  for (let i = 0; i < banks.length; i += 1) {
    const b = banks[i];
    if (Math.abs(x - b.centerX) <= b.width * 0.5 + margin) return b;
  }
  return null;
}

function clampVal(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function resolvePlatformXBounds(layout: PlatformLayout, sideSign: number): { readonly minX: number; readonly maxX: number } {
  if (layout === 'island') return { minX: -7.95, maxX: -1.85 };
  return sideSign >= 0 ? { minX: 2.05, maxX: 6.35 } : { minX: -10.75, maxX: -6.45 };
}

function enforceMezzanineFareBarrier(
  x: number,
  z: number,
  prevZ: number,
  end: 'north' | 'south',
  midX: number,
  hasFarePass: boolean,
): { readonly x: number; readonly z: number; readonly blocked: boolean } {
  const gateZ = end === 'north' ? STATION_NORTH_GATE_Z : STATION_SOUTH_GATE_Z;
  const zMin = gateZ - STATION_GATE_BARRIER_HALF_Z;
  const zMax = gateZ + STATION_GATE_BARRIER_HALF_Z;
  const crossesOrInside =
    (z > zMin && z < zMax) ||
    (prevZ <= zMin && z >= zMax) ||
    (prevZ >= zMax && z <= zMin);
  if (!crossesOrInside) return { x, z, blocked: false };

  const inCenterGate = Math.abs(x - midX) <= STATION_GATE_CENTER_PASS_HALF_W;
  const isReturningToPaidSide = end === 'north' ? prevZ <= zMin && z > zMin : prevZ >= zMax && z < zMax;

  if (inCenterGate && (!isReturningToPaidSide || hasFarePass)) {
    return {
      x: clampVal(x, midX - STATION_GATE_CENTER_PASS_HALF_W, midX + STATION_GATE_CENTER_PASS_HALF_W),
      z,
      blocked: false,
    };
  }
  const clampedZ = prevZ >= gateZ ? Math.max(z, zMax) : Math.min(z, zMin);
  return { x, z: clampedZ, blocked: true };
}

function evaluateUpperLevelWalk(
  nextX: number,
  nextZ: number,
  prevZ: number,
  end: 'north' | 'south',
  bounds: IStationHallWallBounds,
  banks: readonly IEscalatorBankSpec[],
  hasFarePass: boolean,
): IStationWalkSample {
  const minMezzX = bounds.leftWallX + 0.78;
  const maxMezzX = bounds.rightWallX - 0.78;
  const minStairX = bounds.midX - (STATION_EXIT_CORRIDOR_HALF_W - 0.42);
  const maxStairX = bounds.midX + (STATION_EXIT_CORRIDOR_HALF_W - 0.42);
  if (end === 'north') {
    if (nextZ < STATION_MEZZ_NORTH_BACK_Z) {
      const sz = clampVal(nextZ, STATION_MEZZ_NORTH_BACK_Z - 5.2, STATION_MEZZ_NORTH_BACK_Z);
      const t = (STATION_MEZZ_NORTH_BACK_Z - sz) / 5.2;
      return { x: clampVal(nextX, minStairX, maxStairX), stationRelZ: sz, floorY: STATION_MEZZANINE_FLOOR_Y + t * 1.75, zone: 'exit_stairs_north' };
    }
    const bank = findContainingEscalatorBank(nextX, banks, 0.16);
    if (nextZ > STATION_NORTH_ESC_TOP_Z && bank) {
      const ez = clampVal(nextZ, STATION_NORTH_ESC_TOP_Z, STATION_NORTH_ESC_BOTTOM_Z);
      const t = (STATION_NORTH_ESC_BOTTOM_Z - ez) / STATION_ESCALATOR_RUN_M;
      const ex = clampVal(nextX, bank.centerX - bank.width * 0.5 + 0.22, bank.centerX + bank.width * 0.5 - 0.22);
      return { x: ex, stationRelZ: ez, floorY: STATION_PLATFORM_FLOOR_Y + t * STATION_ESCALATOR_RISE_M, zone: 'escalator_north' };
    }
    const rawX = clampVal(nextX, minMezzX, maxMezzX);
    const rawZ = clampVal(nextZ, STATION_MEZZ_NORTH_BACK_Z, STATION_NORTH_ESC_TOP_Z - 0.28);
    const barrier = enforceMezzanineFareBarrier(rawX, rawZ, prevZ, 'north', bounds.midX, hasFarePass);
    return { x: barrier.x, stationRelZ: barrier.z, floorY: STATION_MEZZANINE_FLOOR_Y, zone: 'mezzanine_north', fareGateBlocked: barrier.blocked };
  }
  if (nextZ > STATION_MEZZ_SOUTH_BACK_Z) {
    const sz = clampVal(nextZ, STATION_MEZZ_SOUTH_BACK_Z, STATION_MEZZ_SOUTH_BACK_Z + 5.2);
    const t = (sz - STATION_MEZZ_SOUTH_BACK_Z) / 5.2;
    return { x: clampVal(nextX, minStairX, maxStairX), stationRelZ: sz, floorY: STATION_MEZZANINE_FLOOR_Y + t * 1.75, zone: 'exit_stairs_south' };
  }
  const bank = findContainingEscalatorBank(nextX, banks, 0.16);
  if (nextZ < STATION_SOUTH_ESC_TOP_Z && bank) {
    const ez = clampVal(nextZ, STATION_SOUTH_ESC_BOTTOM_Z, STATION_SOUTH_ESC_TOP_Z);
    const t = (ez - STATION_SOUTH_ESC_BOTTOM_Z) / STATION_ESCALATOR_RUN_M;
    const ex = clampVal(nextX, bank.centerX - bank.width * 0.5 + 0.22, bank.centerX + bank.width * 0.5 - 0.22);
    return { x: ex, stationRelZ: ez, floorY: STATION_PLATFORM_FLOOR_Y + t * STATION_ESCALATOR_RISE_M, zone: 'escalator_south' };
  }
  const rawX = clampVal(nextX, minMezzX, maxMezzX);
  const rawZ = clampVal(nextZ, STATION_SOUTH_ESC_TOP_Z + 0.28, STATION_MEZZ_SOUTH_BACK_Z);
  const barrier = enforceMezzanineFareBarrier(rawX, rawZ, prevZ, 'south', bounds.midX, hasFarePass);
  return { x: barrier.x, stationRelZ: barrier.z, floorY: STATION_MEZZANINE_FLOOR_Y, zone: 'mezzanine_south', fareGateBlocked: barrier.blocked };
}

function evaluateEscalatorRunWalk(
  nextX: number,
  nextZ: number,
  prevFloorY: number,
  bank: IEscalatorBankSpec,
  end: 'north' | 'south',
): IStationWalkSample | null {
  const halfInner = bank.width * 0.5 - 0.22;
  const ex = clampVal(nextX, bank.centerX - halfInner, bank.centerX + halfInner);
  if (end === 'north') {
    const t = clampVal((STATION_NORTH_ESC_BOTTOM_Z - nextZ) / STATION_ESCALATOR_RUN_M, 0, 1);
    const floorY = STATION_PLATFORM_FLOOR_Y + t * STATION_ESCALATOR_RISE_M;
    if (prevFloorY < 1.65 && t > 0.26) return null;
    return { x: ex, stationRelZ: nextZ, floorY, zone: 'escalator_north' };
  }
  const t = clampVal((nextZ - STATION_SOUTH_ESC_BOTTOM_Z) / STATION_ESCALATOR_RUN_M, 0, 1);
  const floorY = STATION_PLATFORM_FLOOR_Y + t * STATION_ESCALATOR_RISE_M;
  if (prevFloorY < 1.65 && t > 0.26) return null;
  return { x: ex, stationRelZ: nextZ, floorY, zone: 'escalator_south' };
}

export function evaluateStationWalkSurface(
  nextX: number,
  nextStationRelZ: number,
  prevX: number,
  prevStationRelZ: number,
  prevFloorY: number,
  layout: PlatformLayout,
  sideSign: number,
  hasFarePass = true,
): IStationWalkSample {
  const bounds = getStationHallWallBounds(layout);
  const banks = getEscalatorBankSpecs(layout);
  const isNorthHalf = prevStationRelZ < STATION_PLATFORM_CENTER_Z;
  if (prevFloorY >= STATION_MEZZANINE_FLOOR_Y - 0.55) {
    return evaluateUpperLevelWalk(nextX, nextStationRelZ, prevStationRelZ, isNorthHalf ? 'north' : 'south', bounds, banks, hasFarePass);
  }
  if (nextStationRelZ >= STATION_NORTH_ESC_TOP_Z && nextStationRelZ <= STATION_NORTH_ESC_BOTTOM_Z) {
    const bank = findContainingEscalatorBank(nextX, banks, 0.14);
    if (bank) {
      const sample = evaluateEscalatorRunWalk(nextX, nextStationRelZ, prevFloorY, bank, 'north');
      if (sample) return sample;
    }
  }
  if (nextStationRelZ >= STATION_SOUTH_ESC_BOTTOM_Z && nextStationRelZ <= STATION_SOUTH_ESC_TOP_Z) {
    const bank = findContainingEscalatorBank(nextX, banks, 0.14);
    if (bank) {
      const sample = evaluateEscalatorRunWalk(nextX, nextStationRelZ, prevFloorY, bank, 'south');
      if (sample) return sample;
    }
  }
  if (prevFloorY >= 3.4) {
    if (nextStationRelZ < STATION_NORTH_ESC_TOP_Z) {
      return evaluateUpperLevelWalk(nextX, nextStationRelZ, prevStationRelZ, 'north', bounds, banks, hasFarePass);
    }
    if (nextStationRelZ > STATION_SOUTH_ESC_TOP_Z) {
      return evaluateUpperLevelWalk(nextX, nextStationRelZ, prevStationRelZ, 'south', bounds, banks, hasFarePass);
    }
  }
  const platX = resolvePlatformXBounds(layout, sideSign);
  let cx = clampVal(nextX, platX.minX, platX.maxX);
  const cz = clampVal(nextStationRelZ, -9.2, 126.2);
  const inNorthFootprint = cz < STATION_NORTH_ESC_BOTTOM_Z - 1.8 && cz > STATION_NORTH_ESC_TOP_Z - 0.4;
  const inSouthFootprint = cz > STATION_SOUTH_ESC_BOTTOM_Z + 1.8 && cz < STATION_SOUTH_ESC_TOP_Z + 0.4;
  if (inNorthFootprint || inSouthFootprint) {
    const hitBank = findContainingEscalatorBank(cx, banks, 0.1);
    if (hitBank) {
      cx = prevX >= hitBank.centerX
        ? Math.min(platX.maxX, hitBank.centerX + hitBank.width * 0.5 + 0.18)
        : Math.max(platX.minX, hitBank.centerX - hitBank.width * 0.5 - 0.18);
    }
  }
  return { x: cx, stationRelZ: cz, floorY: STATION_PLATFORM_FLOOR_Y, zone: 'platform' };
}
