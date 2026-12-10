import { sampleTramRouteSpline } from '../routes/line9SplineMath';
import type { TramLineId, TramVehicleId } from '../routes/tramRouteTypes';
import type { ITramArticulatedSectionPose } from './tramPhysicsTypes';

const SWING_SECTION_OFFSETS_M: readonly [number, number, number, number, number] = [
  0,
  -6.0,
  -11.6,
  -17.2,
  -23.2,
];

const SWING_SECTION_HAS_BOGIE: readonly [boolean, boolean, boolean, boolean, boolean] = [
  true,
  false,
  true,
  false,
  true,
];

const WARSOLINO_SECTION_OFFSETS_M: readonly [number, number, number, number, number] = [
  0,
  -6.5,
  -13.0,
  -19.5,
  -26.0,
];

const KONSTAL_105NA_CAR_OFFSETS_M: readonly [number, number] = [0, -14.1];

function wrapAngleRad(angle: number): number {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function computeArticulatedSectionPoses(
  frontPositionM: number,
  vehicleId: TramVehicleId = 'pesa_120na_swing',
  lineId: TramLineId = '9',
  routeDirection: 1 | -1 = 1,
): readonly ITramArticulatedSectionPose[] {
  const offsets =
    vehicleId === 'konstal_105na'
      ? KONSTAL_105NA_CAR_OFFSETS_M
      : vehicleId === 'hyundai_140n_warsolino'
        ? WARSOLINO_SECTION_OFFSETS_M
        : SWING_SECTION_OFFSETS_M;
  const samples = offsets.map((offset) =>
    sampleTramRouteSpline(Math.max(0, frontPositionM + offset * routeDirection), lineId),
  );

  return samples.map((sample, idx) => {
    const yawRad = routeDirection === -1 ? wrapAngleRad(sample.yawRad + Math.PI) : sample.yawRad;
    const pitchRad = routeDirection === -1 ? -sample.pitchRad : sample.pitchRad;
    const prevSample = idx > 0 ? samples[idx - 1] : sample;
    const prevYaw = routeDirection === -1 ? wrapAngleRad(prevSample.yawRad + Math.PI) : prevSample.yawRad;
    const hingeAngleRad = Number(wrapAngleRad(yawRad - prevYaw).toFixed(4));
    const sectionIndex = idx as 0 | 1 | 2 | 3 | 4;
    const hasBogie = vehicleId === 'konstal_105na' ? true : SWING_SECTION_HAS_BOGIE[idx];
    return {
      sectionIndex,
      sM: sample.s,
      x: sample.x,
      y: sample.y,
      z: sample.z,
      yawRad,
      pitchRad,
      hingeAngleRad,
      hasBogie,
    };
  });
}

export function computeFlangeSquealLevel(
  speedKmh: number,
  curvature: number,
  sections: readonly ITramArticulatedSectionPose[],
  vehicleId: TramVehicleId = 'pesa_120na_swing',
): number {
  if (speedKmh < 3) return 0;
  let maxHinge = 0;
  for (const sec of sections) {
    maxHinge = Math.max(maxHinge, Math.abs(sec.hingeAngleRad));
  }
  const vehicleBoost = vehicleId === 'konstal_105na' ? 1.45 : 1.0;
  const curveFactor = Math.min(1, (curvature * 420 + maxHinge * 4.5) * vehicleBoost);
  if (curveFactor < 0.14) return 0;
  const speedFactor = Math.min(1, speedKmh / 24);
  return Number(Math.min(1, curveFactor * speedFactor).toFixed(3));
}
