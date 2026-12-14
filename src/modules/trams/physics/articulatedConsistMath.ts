import { evaluateSignedCurvature, evaluateSplineArcScale } from '../routes/line9SplineMath';
import { sampleTramTrackPose } from '../routes/tramTrackOffsetMath';
import type { TramLineId, TramVehicleId } from '../routes/tramRouteTypes';
import { wrapAngleRad } from './tramCameraDamping';
import type { ITramArticulatedSectionPose } from './tramPhysicsTypes';

const SWING_SECTION_OFFSETS_M: readonly [number, number, number, number, number] = [0, -6.0, -11.6, -17.2, -23.2];
const SWING_SECTION_HALF_SPANS_M: readonly [number, number, number, number, number] = [2.6, 2.2, 2.2, 2.2, 2.6];
const SWING_SECTION_HAS_BOGIE: readonly [boolean, boolean, boolean, boolean, boolean] = [true, false, true, false, true];

const WARSOLINO_SECTION_OFFSETS_M: readonly [number, number, number, number, number] = [0, -6.5, -13.0, -19.5, -26.0];
const WARSOLINO_SECTION_HALF_SPANS_M: readonly [number, number, number, number, number] = [2.8, 2.4, 2.4, 2.4, 2.8];

const KONSTAL_105NA_CAR_OFFSETS_M: readonly [number, number] = [0, -14.1];
const KONSTAL_105NA_HALF_SPANS_M: readonly [number, number] = [3.6, 3.6];

function sampleChordAlignedSection(
  centerS: number,
  halfSpanM: number,
  lineId: TramLineId,
  routeDirection: 1 | -1,
): {
  readonly sM: number;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yawRad: number;
  readonly pitchRad: number;
  readonly rollRad: number;
} {
  const safeCenter = Math.max(0, centerS);
  const arcScale = evaluateSplineArcScale(safeCenter, lineId);
  const sHalf = halfSpanM / arcScale;
  const sFront = Math.max(0, safeCenter + sHalf * routeDirection);
  const sRear = Math.max(0, safeCenter - sHalf * routeDirection);
  const pFront = sampleTramTrackPose(sFront, lineId, 'player');
  const pRear = sampleTramTrackPose(sRear, lineId, 'player');
  const dx = pFront.x - pRear.x;
  const dy = pFront.y - pRear.y;
  const dz = pFront.z - pRear.z;
  const horiz = Math.hypot(dx, dz);
  const fallback = sampleTramTrackPose(safeCenter, lineId, 'player');
  const yawRad = horiz > 0.05 ? Math.atan2(-dx, -dz) : routeDirection === -1 ? wrapAngleRad(fallback.yawRad + Math.PI) : fallback.yawRad;
  const pitchRad = horiz > 0.05 ? Math.atan2(dy, horiz) : routeDirection === -1 ? -fallback.pitchRad : fallback.pitchRad;
  const signedCurv = evaluateSignedCurvature(safeCenter, lineId);
  const rollRad = Number(Math.max(-0.032, Math.min(0.032, -signedCurv * 2.4 * routeDirection)).toFixed(4));
  return {
    sM: safeCenter,
    x: (pFront.x + pRear.x) * 0.5,
    y: (pFront.y + pRear.y) * 0.5,
    z: (pFront.z + pRear.z) * 0.5,
    yawRad,
    pitchRad,
    rollRad,
  };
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
  const halfSpans =
    vehicleId === 'konstal_105na'
      ? KONSTAL_105NA_HALF_SPANS_M
      : vehicleId === 'hyundai_140n_warsolino'
        ? WARSOLINO_SECTION_HALF_SPANS_M
        : SWING_SECTION_HALF_SPANS_M;

  // Step backward along exact world arc-length so bogies keep constant spacing on curves
  const sectionS: number[] = [Math.max(0, frontPositionM)];
  for (let i = 1; i < offsets.length; i += 1) {
    const prevS = sectionS[i - 1];
    const distM = offsets[i] - offsets[i - 1];
    const localScale = evaluateSplineArcScale(prevS, lineId);
    sectionS.push(Math.max(0, prevS + (distM / localScale) * routeDirection));
  }

  const chordSamples = sectionS.map((sVal, idx) =>
    sampleChordAlignedSection(sVal, halfSpans[idx], lineId, routeDirection),
  );

  return chordSamples.map((sec, idx) => {
    const prevYaw = idx > 0 ? chordSamples[idx - 1].yawRad : sec.yawRad;
    const hingeAngleRad = Number(wrapAngleRad(sec.yawRad - prevYaw).toFixed(4));
    const sectionIndex = idx as 0 | 1 | 2 | 3 | 4;
    const hasBogie = vehicleId === 'konstal_105na' ? true : SWING_SECTION_HAS_BOGIE[idx];
    return {
      sectionIndex,
      sM: sec.sM,
      x: sec.x,
      y: sec.y,
      z: sec.z,
      yawRad: sec.yawRad,
      pitchRad: sec.pitchRad,
      rollRad: sec.rollRad,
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
