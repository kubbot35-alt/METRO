/**
 * Pure mathematical 2D/3D cross-section profiles for sculpted railway geometry.
 * Zero Three.js / DOM imports so all curves and dimensions are unit-testable.
 */

export interface IPoint2D {
  readonly x: number;
  readonly y: number;
}

export interface ITunnelVaultPoint {
  readonly nx: number;
  readonly y: number;
  readonly v: number;
}

/**
 * Generates a high-resolution smooth cylindrical TBM shield-tunnel cross-section.
 * Lower walls run vertically to the springline, transitioning smoothly along an elliptical vault.
 */
export function buildTunnelVaultProfile(archSegments = 28): readonly ITunnelVaultPoint[] {
  const safeSegs = Math.max(16, archSegments);
  const points: ITunnelVaultPoint[] = [
    { nx: -1.0, y: -0.35, v: -0.14 },
    { nx: -1.0, y: 1.25, v: 0.46 },
    { nx: -0.995, y: 2.05, v: 0.78 },
  ];
  const springY = 2.05;
  const crownRise = 3.41; // reaches 5.46m at crown
  let vAccum = 0.78;
  let prevX = -0.995;
  let prevY = springY;

  for (let i = 1; i < safeSegs; i += 1) {
    const theta = Math.PI - (i / safeSegs) * Math.PI;
    const nx = Math.cos(theta);
    const y = springY + Math.sin(theta) * crownRise;
    vAccum += Math.hypot((nx - prevX) * 5.2, y - prevY) * 0.36;
    points.push({ nx, y, v: vAccum });
    prevX = nx;
    prevY = y;
  }

  vAccum += 0.32;
  points.push({ nx: 0.995, y: 2.05, v: vAccum });
  points.push({ nx: 1.0, y: 1.25, v: vAccum + 0.32 });
  points.push({ nx: 1.0, y: -0.35, v: vAccum + 0.94 });
  return points;
}

/**
 * True Vignoles 49E1/60E1 I-beam railway rail cross-section (12 vertices).
 * Vertices 0..5 = running head crown with chamfered gauge corners.
 * Vertices 6..11 = recessed web and wide sloped rail foot.
 */
export function buildVignolesRailProfile(): readonly IPoint2D[] {
  return [
    { x: -0.036, y: 0.214 }, // 0: head left shoulder
    { x: -0.022, y: 0.222 }, // 1: head left crown chamfer
    { x: 0.022, y: 0.222 },  // 2: head right crown chamfer
    { x: 0.036, y: 0.214 },  // 3: head right shoulder
    { x: 0.037, y: 0.184 },  // 4: head underside right
    { x: -0.037, y: 0.184 }, // 5: head underside left
    { x: 0.013, y: 0.174 },  // 6: web top right
    { x: 0.014, y: 0.114 },  // 7: web bottom right
    { x: 0.072, y: 0.096 },  // 8: foot upper right
    { x: 0.074, y: 0.084 },  // 9: foot base right
    { x: -0.074, y: 0.084 }, // 10: foot base left
    { x: -0.072, y: 0.096 }, // 11: foot upper left
    { x: -0.014, y: 0.114 }, // 12: web bottom left
    { x: -0.013, y: 0.174 }, // 13: web top left
  ];
}

/**
 * Smoothly arched metro car roof profile cross-section for ExtrudeGeometry.
 */
export function buildArchedRoofProfile(
  halfWidth: number,
  thickness: number,
  crownRise: number,
  segments = 16,
): readonly IPoint2D[] {
  const pts: IPoint2D[] = [];
  const safeSegs = Math.max(8, segments);
  for (let i = 0; i <= safeSegs; i += 1) {
    const t = i / safeSegs;
    const x = -halfWidth + t * halfWidth * 2;
    const norm = x / halfWidth;
    const arch = Math.sqrt(Math.max(0, 1 - norm * norm * 0.92));
    pts.push({ x, y: arch * crownRise });
  }
  for (let i = safeSegs; i >= 0; i -= 1) {
    const t = i / safeSegs;
    const x = -halfWidth + t * halfWidth * 2;
    const norm = x / halfWidth;
    const arch = Math.sqrt(Math.max(0, 1 - norm * norm * 0.92));
    pts.push({ x, y: Math.max(-thickness * 0.5, arch * crownRise - thickness) });
  }
  return pts;
}

/**
 * Turned railway wheel cross-section for LatheGeometry (radius = x, axial width = y).
 * Includes inner flange lip, conical tread, recessed wheel web, and axle boss.
 */
export function buildFlangedWheelLatheProfile(wheelRadius = 0.425): readonly IPoint2D[] {
  const flangeR = wheelRadius + 0.032;
  const hubR = 0.145;
  const webR = 0.34;
  return [
    { x: 0.075, y: -0.072 },
    { x: hubR, y: -0.072 },
    { x: hubR, y: -0.052 },
    { x: webR, y: -0.044 },
    { x: webR, y: -0.068 },
    { x: flangeR, y: -0.066 },
    { x: flangeR, y: -0.046 },
    { x: wheelRadius + 0.004, y: -0.034 },
    { x: wheelRadius - 0.004, y: 0.058 },
    { x: webR, y: 0.066 },
    { x: webR, y: 0.044 },
    { x: hubR, y: 0.052 },
    { x: hubR, y: 0.072 },
    { x: 0.075, y: 0.072 },
  ];
}

/**
 * Ergonomic curved S-profile passenger seat cross-section (side view: X = forward depth, Y = height).
 */
export function buildErgonomicSeatProfile(): readonly IPoint2D[] {
  return [
    { x: 0.22, y: -0.06 },
    { x: 0.24, y: 0.01 },
    { x: 0.16, y: 0.05 },
    { x: -0.08, y: 0.025 },
    { x: -0.14, y: 0.09 },
    { x: -0.18, y: 0.32 },
    { x: -0.21, y: 0.52 },
    { x: -0.17, y: 0.55 },
    { x: -0.13, y: 0.51 },
    { x: -0.1, y: 0.29 },
    { x: -0.07, y: 0.08 },
    { x: 0.15, y: 0.1 },
    { x: 0.2, y: 0.06 },
    { x: 0.18, y: -0.06 },
  ];
}

/**
 * Sculpted driver cab desk side-profile (X = forward Z depth, Y = height) for ExtrudeGeometry.
 */
export function buildErgonomicConsoleProfile(): readonly IPoint2D[] {
  return [
    { x: -0.28, y: -0.12 },
    { x: 0.26, y: -0.12 },
    { x: 0.31, y: -0.04 },
    { x: 0.28, y: 0.07 },
    { x: 0.12, y: 0.12 },
    { x: -0.14, y: 0.09 },
    { x: -0.27, y: 0.02 },
    { x: -0.3, y: -0.06 },
  ];
}
