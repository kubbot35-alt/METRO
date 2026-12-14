import type { ITurnoutChamberSpec } from './turnoutChamberCatalog';
import type { ISpeedLimitZone, IStationSpec } from './types';

export type TunnelIndicatorKind = 'W4' | 'W5' | 'W11a' | 'W11b';

export interface ITunnelHeadlightInput {
  readonly noseWorldX: number;
  readonly noseWorldY: number;
  readonly noseWorldZ: number;
  readonly yawRad: number;
  readonly pitchRad: number;
  readonly highBeam: boolean;
  readonly outdoorBlend: number;
  readonly baseIntensity: number;
}

export interface IHeadlightTangentPose {
  readonly posX: number;
  readonly posY: number;
  readonly posZ: number;
  readonly targetX: number;
  readonly targetY: number;
  readonly targetZ: number;
  readonly intensity: number;
  readonly distanceM: number;
  readonly angleRad: number;
  readonly penumbra: number;
  readonly decay: number;
}

export interface IThirdRailArcEvalInput {
  readonly positionM: number;
  readonly speedKmh: number;
  readonly outdoorBlend: number;
  readonly turnoutSwayFactor: number;
  readonly isInsideTurnout: boolean;
  readonly sparkIntensity: number;
  readonly sparkSide: 'left' | 'right';
  readonly deadZoneArcSec: number;
  readonly flashClockSec: number;
  readonly timeSec: number;
}

export interface IThirdRailArcFlashState {
  readonly active: boolean;
  readonly intensity: number;
  readonly pointLightIntensity: number;
  readonly pointLightDistanceM: number;
  readonly sideSign: -1 | 1;
  readonly forwardOffsetM: number;
  readonly colorHex: number;
  readonly dilatationJointHit: boolean;
}

export interface ITunnelIndicatorSpec {
  readonly id: string;
  readonly kind: TunnelIndicatorKind;
  readonly distanceM: number;
  readonly lateralX: number;
  readonly label: string;
}

export const DILATATION_JOINT_SPACING_M = 75;
export const DILATATION_JOINT_WINDOW_M = 1.65;
export const THIRD_RAIL_ARC_COLOR_HEX = 0x7dd3fc;

export function computeTangentHeadlightPose(input: ITunnelHeadlightInput): IHeadlightTangentPose {
  const b = Math.max(0, Math.min(1, input.outdoorBlend));
  const rangeM = input.highBeam ? 132 : 84;
  const pitchDrop = input.highBeam ? -0.014 : -0.026;
  const effPitch = input.pitchRad + pitchDrop;
  const cosP = Math.cos(effPitch);
  const fwdX = -Math.sin(input.yawRad) * cosP;
  const fwdY = Math.sin(effPitch);
  const fwdZ = -Math.cos(input.yawRad) * cosP;
  const tunnelBoost = 1 + (1 - b) * 0.42;
  const beamGain = input.highBeam ? 1.18 : 0.96;

  return {
    posX: input.noseWorldX,
    posY: input.noseWorldY,
    posZ: input.noseWorldZ,
    targetX: input.noseWorldX + fwdX * rangeM,
    targetY: input.noseWorldY + fwdY * rangeM,
    targetZ: input.noseWorldZ + fwdZ * rangeM,
    intensity: input.baseIntensity * beamGain * tunnelBoost,
    distanceM: input.highBeam ? 320 : 225,
    angleRad: input.highBeam ? Math.PI / 3.15 : Math.PI / 3.65,
    penumbra: input.highBeam ? 0.62 : 0.56,
    decay: 1.15,
  };
}

export function isAtRailDilatationJoint(positionM: number, speedKmh: number, outdoorBlend: number): boolean {
  if (speedKmh < 14 || outdoorBlend > 0.65 || positionM < 40) return false;
  const rem = ((positionM % DILATATION_JOINT_SPACING_M) + DILATATION_JOINT_SPACING_M) % DILATATION_JOINT_SPACING_M;
  const distToJoint = Math.min(rem, DILATATION_JOINT_SPACING_M - rem);
  return distToJoint <= DILATATION_JOINT_WINDOW_M;
}

function deterministicJointHash(jointIndex: number): number {
  const x = Math.sin(jointIndex * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

export function evaluateThirdRailArcFlash(input: IThirdRailArcEvalInput): IThirdRailArcFlashState {
  const jointIndex = Math.round(input.positionM / DILATATION_JOINT_SPACING_M);
  const jointHit =
    isAtRailDilatationJoint(input.positionM, input.speedKmh, input.outdoorBlend) &&
    deterministicJointHash(jointIndex) < 0.42;
  const turnoutPulse =
    (input.isInsideTurnout || Math.abs(input.turnoutSwayFactor) >= 0.12) &&
    input.speedKmh >= 10 &&
    deterministicJointHash(Math.floor(input.positionM / 8)) < 0.38;

  const deadZoneActive = input.deadZoneArcSec > 0;
  const flicker = 0.72 + Math.sin(input.timeSec * 58) * 0.28;
  const baseStrength = Math.max(
    input.sparkIntensity,
    input.flashClockSec > 0 ? 0.94 : 0,
    deadZoneActive ? 1.0 : 0,
    turnoutPulse ? 0.88 : 0,
    jointHit ? 0.76 : 0,
  );
  const active = baseStrength > 0.05;
  const intensity = active ? Math.min(1, baseStrength * flicker) : 0;
  const sideSign: -1 | 1 = deadZoneActive ? -1 : input.sparkSide === 'left' ? -1 : 1;

  return {
    active,
    intensity,
    pointLightIntensity: active ? intensity * (deadZoneActive ? 22 : 16.5) : 0,
    pointLightDistanceM: deadZoneActive ? 34 : 26,
    sideSign,
    forwardOffsetM: deadZoneActive ? 2.6 : 1.9,
    colorHex: THIRD_RAIL_ARC_COLOR_HEX,
    dilatationJointHit: jointHit || turnoutPulse,
  };
}

export function buildTunnelWIndicatorSpecs(
  stations: readonly IStationSpec[],
  chambers: readonly ITurnoutChamberSpec[],
  speedZones: readonly ISpeedLimitZone[],
  undergroundStartM: number,
  routeLengthM: number,
): readonly ITunnelIndicatorSpec[] {
  const specs: ITunnelIndicatorSpec[] = [];
  const pushIfValid = (spec: ITunnelIndicatorSpec): void => {
    if (spec.distanceM > undergroundStartM + 10 && spec.distanceM < routeLengthM - 15) {
      specs.push(spec);
    }
  };
  for (let i = 0; i < stations.length; i += 1) {
    const st = stations[i];
    pushIfValid({ id: `w4_${st.id}`, kind: 'W4', distanceM: st.distanceM + 2.5, lateralX: 2.05, label: 'W4' });
  }
  for (let i = 0; i < chambers.length; i += 1) {
    const ch = chambers[i];
    pushIfValid({ id: `w5_${ch.id}`, kind: 'W5', distanceM: ch.startM + 4, lateralX: 2.28, label: 'W5' });
    pushIfValid({ id: `w11a_${ch.id}`, kind: 'W11a', distanceM: ch.startM - 95, lateralX: 2.38, label: 'W11a' });
    pushIfValid({ id: `w11b_${ch.id}`, kind: 'W11b', distanceM: ch.startM - 45, lateralX: 2.38, label: 'W11b' });
  }
  for (let i = 0; i < speedZones.length; i += 1) {
    const sz = speedZones[i];
    if (sz.limitKmh <= 50 && sz.startM > undergroundStartM + 90) {
      pushIfValid({ id: `w11b_sz_${i}`, kind: 'W11b', distanceM: sz.startM - 65, lateralX: -2.32, label: 'W11b' });
    }
  }
  return specs;
}
