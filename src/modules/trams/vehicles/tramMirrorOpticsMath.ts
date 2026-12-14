/**
 * Pure mirror camera optical placement & look-at geometry for Warsaw tram exterior side mirrors.
 * Zero Three.js dependency so mirror sightlines along the tram consist & platform are unit-tested.
 */

export interface ITramLeadPose {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yawRad: number;
}

export interface ITramMirrorCameraPose {
  readonly posX: number;
  readonly posY: number;
  readonly posZ: number;
  readonly targetX: number;
  readonly targetY: number;
  readonly targetZ: number;
}

function localToWorld(
  lead: ITramLeadPose,
  lx: number,
  ly: number,
  lz: number,
): { readonly x: number; readonly y: number; readonly z: number } {
  const cosY = Math.cos(lead.yawRad);
  const sinY = Math.sin(lead.yawRad);
  return {
    x: lead.x + cosY * lx + sinY * lz,
    y: lead.y + ly,
    z: lead.z - sinY * lx + cosY * lz,
  };
}

/**
 * Computes the exterior side mirror camera position and backward look-at target along the
 * tram consist flank and boarding platform/trackbed (never looking outward into empty space).
 *
 * `side = -1` (left mirror): frames left flank of consist + adjacent track/road.
 * `side = +1` (right mirror): frames right boarding doors + passenger platform/shelter.
 */
export function computeTramMirrorCameraPose(
  lead: ITramLeadPose,
  side: -1 | 1,
): ITramMirrorCameraPose {
  const mountLocalX = side * 1.46;
  const mountLocalY = 2.18;
  const mountLocalZ = -2.95;

  // Aim slightly along the left/right flank so ~35% frames the lead + articulated doors
  // and ~65% frames the boarding platform / adjacent trackbed rather than empty sky.
  const targetLocalX = side === 1 ? 1.44 : -1.42;
  const targetLocalY = 1.42;
  const targetLocalZ = 14.5;

  const pos = localToWorld(lead, mountLocalX, mountLocalY, mountLocalZ);
  const target = localToWorld(lead, targetLocalX, targetLocalY, targetLocalZ);

  return {
    posX: pos.x,
    posY: pos.y,
    posZ: pos.z,
    targetX: target.x,
    targetY: target.y,
    targetZ: target.z,
  };
}

/**
 * Computes the yaw-aligned elevated pantograph inspection camera (Camera 5) framing the
 * collector head contacting the 5.35m overhead contact wire on straight and curved track.
 */
export function computeTramPantographCameraPose(
  pantoPose: ITramLeadPose,
  pantographHeightM = 5.35,
): ITramMirrorCameraPose {
  const clampedH = Math.max(3.68, Math.min(5.6, pantographHeightM));
  const pos = localToWorld(pantoPose, 2.75, clampedH - 0.55, 4.35);
  const target = localToWorld(pantoPose, 0, clampedH - 0.15, 0);
  return {
    posX: pos.x,
    posY: pos.y,
    posZ: pos.z,
    targetX: target.x,
    targetY: target.y,
    targetZ: target.z,
  };
}
