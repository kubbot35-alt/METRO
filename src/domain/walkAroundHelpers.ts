import type { TrainModelId } from './types';
import type { IInspectionCheckpoint, IWalkAroundContext, WalkAroundLocation } from './walkAroundTypes';

export const WALK_EYE_HEIGHT_M = 1.72;
export const WALK_SPEED_MS = 2.55;
export const SPRINT_SPEED_MS = 4.85;
export const INSPECTION_XP_BONUS_PCT = 25;
export const INSPECTION_POINT_BONUS_PTS = 35;

const TRAIN_HALF_W = 1.54;
const TRAIN_FRONT_Z = 0.7;
const TRAIN_REAR_Z = -117.2;
const CORRIDOR_HALF_W = 0.64;

export function buildInitialCheckpoints(sideSign: number): readonly IInspectionCheckpoint[] {
  return [
    {
      id: 'coupler', inspected: false, localX: 0, localZ: 1.55, heightY: 0.78,
      labelPl: 'Sprzęg czołowy Scharfenberga', labelEn: 'Front Scharfenberg Coupler',
      detailPl: 'Sprawdź rygiel mechaniczny i złącza pneumatyczne', detailEn: 'Check mechanical latch & air connectors',
    },
    {
      id: 'shoe', inspected: false, localX: sideSign * 1.66, localZ: -4.4, heightY: 0.56,
      labelPl: 'Odbierak 3. szyny (wózek)', labelEn: '3rd-Rail Collector Shoe (Bogie)',
      detailPl: 'Skontroluj płozy odbieraka 750V DC na wózku 1', detailEn: 'Inspect 750V DC collector shoe on bogie 1',
    },
    {
      id: 'lights_glass', inspected: false, localX: sideSign * 0.68, localZ: 1.25, heightY: 1.65,
      labelPl: 'Szyba czołowa i reflektory LED', labelEn: 'Windshield & LED Headlights',
      detailPl: 'Sprawdź czystość szyby, wycieraczki i klosze lamp', detailEn: 'Check windshield clarity, wiper & lamps',
    },
  ];
}

export function resolveWalkLocation(ctx: IWalkAroundContext): WalkAroundLocation | null {
  if (ctx.phase !== 'playing' || ctx.speedKmh > 0.35) return null;
  if (ctx.gameMode === 'passenger' || ctx.gameMode === 'trainspotting' || ctx.gameMode === 'dispatcher') return null;
  if (ctx.turnaroundPhase !== 'inactive') return 'siding';
  if (ctx.inDepotArea || (ctx.hasSurfaceStart && ctx.positionM <= 62)) return 'depot';
  if (Math.abs(ctx.distanceToStationM) <= 68) return 'station';
  return null;
}

export function supportsInteriorWalk(modelId: TrainModelId): boolean {
  return modelId === 'varsovia' || modelId === 'inspiro';
}

export function clampWalkLocalPosition(
  x: number, z: number, loc: WalkAroundLocation, sideSign: number, canInterior: boolean, inInterior: boolean,
): { readonly x: number; readonly z: number; readonly interior: boolean } {
  const minZ = loc === 'depot' ? -121.5 : loc === 'siding' ? -120.5 : -119.5;
  const maxZ = loc === 'depot' ? 8.5 : loc === 'siding' ? 5.2 : 6.2;
  const cz = Math.max(minZ, Math.min(maxZ, z));
  if (canInterior && inInterior) {
    const insideZ = Math.max(TRAIN_REAR_Z + 1.4, Math.min(-1.2, cz));
    const exitDoor = Math.abs(x) > CORRIDOR_HALF_W + 0.32 && insideZ < -1.5 && insideZ > -115;
    if (exitDoor) return { x: sideSign * 2.15, z: insideZ, interior: false };
    return { x: Math.max(-CORRIDOR_HALF_W, Math.min(CORRIDOR_HALF_W, x)), z: insideZ, interior: true };
  }
  const minX = loc === 'depot' ? -5.0 : sideSign > 0 ? 1.82 : -5.8;
  const maxX = loc === 'depot' ? 5.0 : sideSign > 0 ? 5.8 : -1.82;
  let cx = Math.max(minX, Math.min(maxX, x));
  const insideHullZ = cz <= TRAIN_FRONT_Z && cz >= TRAIN_REAR_Z;
  if (insideHullZ && Math.abs(cx) < TRAIN_HALF_W + 0.24) {
    if (canInterior && cz < -2.2 && cz > -114.5 && Math.abs(cx) < TRAIN_HALF_W) {
      return { x: Math.max(-CORRIDOR_HALF_W, Math.min(CORRIDOR_HALF_W, cx)), z: cz, interior: true };
    }
    cx = cx >= 0 ? Math.max(TRAIN_HALF_W + 0.26, cx) : Math.min(-(TRAIN_HALF_W + 0.26), cx);
  }
  return { x: cx, z: cz, interior: false };
}
