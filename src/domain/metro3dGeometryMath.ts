/**
 * Pure 3D geometry & kinematic alignment helpers for Metro Warszawskie scene rigs.
 * Zero Three.js / DOM dependencies so every clearance bound is unit-testable.
 */

export interface IVec3Like {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface ITrackChordOrientation {
  readonly lengthM: number;
  readonly pitchRad: number;
  readonly yawRad: number;
}

export interface ITurnoutBladePose {
  readonly yawRad: number;
  readonly tieBarOffsetX: number;
  readonly leftTipX: number;
  readonly rightTipX: number;
}

export interface IHermeticPistonPositions {
  readonly leftPistonX: number;
  readonly rightPistonX: number;
  readonly leftLeafX: number;
  readonly rightLeafX: number;
}

export const RUNNING_RAIL_CROWN_Y_M = 0.222;
export const RUNNING_RAIL_INNER_GAUGE_HALF_M = 0.684;
export const THIRD_RAIL_INNER_EDGE_X_M = -1.25;

export const TURNOUT_BLADE_GEOMETRY = {
  lengthM: 5.4,
  widthM: 0.062,
  heightM: 0.13,
  centerY: RUNNING_RAIL_CROWN_Y_M - 0.13 * 0.5, // 0.157 -> top flush at 0.222
  heelOffsetX: 0.585,
  maxYawRad: 0.0125, // ~0.72 deg per side (~1.43 deg full throw between stock rails)
  tieBarWidthM: 1.2,
  tieBarCenterY: 0.106,
  tieBarZRatio: 0.82,
  tieBarMaxShiftM: 0.055,
  crossoverRailCenterY: RUNNING_RAIL_CROWN_Y_M - 0.14 * 0.5, // 0.152 -> top flush at 0.222
} as const;

export const DEPOT_GATE_SLAT_LAYOUT = {
  slatCount: 5,
  baseY: 0.52,
  slatPitchY: 0.96,
  slatHeightM: 0.92,
  fullOpenLiftM: 5.45,
  ceilingHideY: 5.55,
} as const;

export const CAB_COFFEE_MUG_ANCHOR = {
  x: -0.59,
  y: -0.368,
  z: -0.64,
  outerRadiusM: 0.039,
  handleLeftExtentM: 0.064,
} as const;

export const HERMETIC_ACTUATOR_LAYOUT = {
  pillarInnerX: 2.75,
  pillarOuterX: 4.15,
  pillarFrontFaceZ: 0.555,
  mountY: 3.1,
  housingCenterX: 3.47,
  housingZ: 0.655,
  housingRadiusM: 0.105,
  housingLengthM: 1.1,
  pistonRadiusM: 0.052,
  pistonLengthM: 1.05,
  pistonRetractedX: 3.45,
  pistonStrokeM: 0.95,
  bracketInnerX: 3.02,
  bracketOuterX: 3.92,
  bracketZ: 0.615,
  manifoldX: 3.95,
  manifoldY: 2.76,
  manifoldZ: 0.57,
  leafOpenX: 3.85,
  leafStrokeM: 2.56,
} as const;

export const HERMETIC_HOSE_LOCAL_POINTS: readonly IVec3Like[] = [
  { x: -0.28, y: 0.095, z: 0.0 },
  { x: -0.42, y: 0.16, z: -0.04 },
  { x: -0.48, y: -0.04, z: -0.075 },
  { x: -0.48, y: -0.34, z: -0.105 },
];

export function computeTrackChordOrientation(
  startPt: IVec3Like,
  endPt: IVec3Like,
): ITrackChordOrientation {
  const dx = endPt.x - startPt.x;
  const dy = endPt.y - startPt.y;
  const dz = endPt.z - startPt.z;
  const horiz = Math.hypot(dx, dz);
  const lengthM = Math.hypot(dx, dy, dz);
  if (lengthM < 1e-6) {
    return { lengthM: 0, pitchRad: 0, yawRad: 0 };
  }
  return {
    lengthM,
    pitchRad: Math.atan2(dy, Math.max(1e-6, horiz)),
    yawRad: Math.atan2(-dx, -dz),
  };
}

export function computeTurnoutBladePose(
  easedProgress01: number,
  branchSign: number,
): ITurnoutBladePose {
  const p = Math.max(0, Math.min(1, easedProgress01));
  const signedThrow = (p - 0.5) * 2;
  const yawRad = -branchSign * signedThrow * TURNOUT_BLADE_GEOMETRY.maxYawRad;
  // Rotating (0, 0, -L) around Y by yawRad shifts tip X by -L * sin(yawRad)
  const tipDeltaX = -TURNOUT_BLADE_GEOMETRY.lengthM * Math.sin(yawRad);
  return {
    yawRad: Math.abs(yawRad) < 1e-9 ? 0 : yawRad,
    tieBarOffsetX: -Math.sin(yawRad) * TURNOUT_BLADE_GEOMETRY.lengthM * TURNOUT_BLADE_GEOMETRY.tieBarZRatio,
    leftTipX: -TURNOUT_BLADE_GEOMETRY.heelOffsetX + tipDeltaX,
    rightTipX: TURNOUT_BLADE_GEOMETRY.heelOffsetX + tipDeltaX,
  };
}

export function computeDepotGateSlatY(slatIndex: number, openProgress01: number): number {
  const p = Math.max(0, Math.min(1, openProgress01));
  return DEPOT_GATE_SLAT_LAYOUT.baseY + slatIndex * DEPOT_GATE_SLAT_LAYOUT.slatPitchY + p * DEPOT_GATE_SLAT_LAYOUT.fullOpenLiftM;
}

export function isDepotGateSlatVisible(slatY: number): boolean {
  return slatY < DEPOT_GATE_SLAT_LAYOUT.ceilingHideY;
}

export function computeHermeticPistonPositions(closure01: number): IHermeticPistonPositions {
  const c = Math.max(0, Math.min(1, closure01));
  const leafOffset = HERMETIC_ACTUATOR_LAYOUT.leafOpenX - c * HERMETIC_ACTUATOR_LAYOUT.leafStrokeM;
  const pistonOffset = HERMETIC_ACTUATOR_LAYOUT.pistonRetractedX - c * HERMETIC_ACTUATOR_LAYOUT.pistonStrokeM;
  return {
    leftLeafX: -leafOffset,
    rightLeafX: leafOffset,
    leftPistonX: -pistonOffset,
    rightPistonX: pistonOffset,
  };
}
