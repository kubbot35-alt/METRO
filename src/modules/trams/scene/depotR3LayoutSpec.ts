/**
 * Pure domain specification for Zajezdnia Tramwajowa R-3 Mokotów (ul. Woronicza):
 * exact hall/yard bounds, track gauge, rail head elevation, pantograph contact wire height (5.35m),
 * turnout convergence geometry, and track clearance envelope validation.
 * Zero Three.js dependency so layout safety and wire alignment are unit-tested directly.
 */

export interface IDepotClearanceBox {
  readonly id: string;
  readonly minX: number;
  readonly maxX: number;
  readonly minY: number;
  readonly maxY: number;
  readonly minZ: number;
  readonly maxZ: number;
}

export interface IDepotTurnoutPoint {
  readonly x: number;
  readonly z: number;
}

/** Exact physical height (m) of raised tram pantograph collector head and 600V contact wire. */
export const DEPOT_R3_CONTACT_WIRE_Y_M = 5.35;
export const DEPOT_R3_MESSENGER_WIRE_Y_M = 6.02;

/** Standard Warsaw tramway gauge (1435 mm) half-width and proud steel rail top height. */
export const DEPOT_R3_HALF_GAUGE_M = 0.7175;
export const TRAM_STEEL_RAIL_TOP_Y_M = 0.088;

/** Longitudinal spline bounds of the R-3 depot complex on Line 17. */
export const DEPOT_R3_HALL_START_S_M = 12;
export const DEPOT_R3_HALL_GATE_S_M = 62;
export const DEPOT_R3_YARD_END_S_M = 108;
export const DEPOT_R3_HALL_CENTER_S_M = (DEPOT_R3_HALL_START_S_M + DEPOT_R3_HALL_GATE_S_M) * 0.5;
export const DEPOT_R3_HALL_LENGTH_M = DEPOT_R3_HALL_GATE_S_M - DEPOT_R3_HALL_START_S_M;

/** Lateral track bay centerlines inside the 3-bay R-3 hall (local X in meters). */
export const DEPOT_R3_BAY_OFFSETS_X: readonly number[] = [-5.2, 0, 5.2];

/** Hall interior width and eaves height. */
export const DEPOT_R3_HALL_WIDTH_M = 19.6;
export const DEPOT_R3_HALL_EAVES_Y_M = 7.1;

/** Dynamic clearance envelope around active departure track (x = 0) through hall & yard. */
export const DEPOT_R3_CLEAR_HALF_WIDTH_M = 1.65;
export const DEPOT_R3_CLEAR_HEIGHT_M = 4.95;

/**
 * Checks whether a static prop bounding box intrudes into the active departure track
 * clearance envelope (|x| < 1.65m, 0.095m < y < 4.95m, along hall & yard exit corridor).
 */
export function intrudesActiveDepartureTrack(box: IDepotClearanceBox): boolean {
  const overlapsX = box.maxX > -DEPOT_R3_CLEAR_HALF_WIDTH_M && box.minX < DEPOT_R3_CLEAR_HALF_WIDTH_M;
  const overlapsY = box.maxY > 0.095 && box.minY < DEPOT_R3_CLEAR_HEIGHT_M;
  const overlapsZ = box.maxZ > -76 && box.minZ < 24;
  return overlapsX && overlapsY && overlapsZ;
}

/**
 * Validates that none of the provided depot props or architectural columns encroach on
 * the active departure track. Returns the IDs of any offending obstacles (empty = valid).
 */
export function findDepotTrackIntrusions(boxes: readonly IDepotClearanceBox[]): readonly string[] {
  return boxes.filter(intrudesActiveDepartureTrack).map((b) => b.id);
}

/**
 * Evaluates a smooth S-curve converging turnout centerline from a side bay (`fromBayX`)
 * onto the main departure lead (`x = 0`) between `zStart` (gate apron) and `zMerge` (frog).
 */
export function sampleDepotTurnoutCurve(
  fromBayX: number,
  zStart: number,
  zMerge: number,
  segments = 14,
): readonly IDepotTurnoutPoint[] {
  const count = Math.max(4, segments);
  const pts: IDepotTurnoutPoint[] = [];
  for (let i = 0; i <= count; i += 1) {
    const t = i / count;
    const smooth = t * t * (3 - 2 * t);
    const rawX = fromBayX * (1 - smooth);
    pts.push({
      x: Math.abs(rawX) < 1e-9 ? 0 : rawX,
      z: zStart + (zMerge - zStart) * t,
    });
  }
  return pts;
}

/**
 * Returns whether a Line 17 street element at spline distance `sM` falls inside the
 * R-3 Mokotów depot footprint and should yield to dedicated depot infrastructure.
 */
export function isWithinLine17DepotFootprint(lineId: '9' | '17', sM: number, endM = DEPOT_R3_YARD_END_S_M): boolean {
  return lineId === '17' && sM >= 0 && sM <= endM;
}
