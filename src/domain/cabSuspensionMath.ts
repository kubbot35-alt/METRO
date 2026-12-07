import type { DoorSide, IStationSpec } from './types';

export interface ICabSuspensionInput {
  readonly speedKmh: number;
  readonly netAccelerationMs2: number;
  readonly cantRollRad: number;
  readonly curvatureRadPerM: number;
  readonly turnoutSwayFactor: number;
  readonly bobPhaseRad: number;
  readonly vibPhaseRad: number;
  readonly cabShakeEnabled: boolean;
  readonly passingTrainImpulse?: number;
  readonly bogieTurnoutImpulseY?: number;
  readonly bogieTurnoutImpulseRollRad?: number;
}

export interface ICabSuspensionTargets {
  readonly targetOffsetX: number;
  readonly targetOffsetY: number;
  readonly targetOffsetZ: number;
  readonly targetPitchOffsetRad: number;
  readonly targetRollRad: number;
}

export interface ICinematicCameraAnchor {
  readonly cameraDistM: number;
  readonly lateralOffsetM: number;
  readonly heightM: number;
  readonly lookAtDistM: number;
  readonly lookAtHeightM: number;
  readonly fovDeg: number;
}

export function computePassingTrainPressureImpulse(
  playerPosM: number,
  oncomingPosM: number | null,
  oncomingSpeedMs: number,
  playerSpeedKmh = 0,
  outdoorBlend = 0,
): number {
  if (oncomingPosM === null || oncomingSpeedMs <= 4) {
    return 0;
  }
  const deltaM = oncomingPosM - playerPosM;
  if (Math.abs(deltaM) >= 28) {
    return 0;
  }
  const u = (28 - deltaM) / 56;
  const envelope = Math.sin(u * Math.PI);
  const combinedKmh = Math.max(0, playerSpeedKmh) + oncomingSpeedMs * 3.6;
  const tunnelBoost = outdoorBlend < 0.35 && combinedKmh > 60 ? 1.42 : 1.0;
  const speedScale = Math.min(1.65, (oncomingSpeedMs / 16) * tunnelBoost);
  return Math.sin(u * Math.PI * 2) * envelope * speedScale;
}

export function computeCabSuspensionTargets(input: ICabSuspensionInput): ICabSuspensionTargets {
  if (!input.cabShakeEnabled) {
    return {
      targetOffsetX: 0,
      targetOffsetY: 0,
      targetOffsetZ: 0,
      targetPitchOffsetRad: 0,
      targetRollRad: 0,
    };
  }
  const speedRatio = Math.min(1, Math.max(0, input.speedKmh) / 85);
  const highSpeedFactor = input.speedKmh > 60 ? Math.min(1, (input.speedKmh - 60) / 28) : 0;
  const turnoutStrength = input.turnoutSwayFactor * Math.min(1.15, Math.max(0, input.speedKmh) / 32);
  const turnoutJoltX = turnoutStrength * (0.088 + Math.sin(input.vibPhaseRad * 2.1) * 0.024);
  const turnoutJoltY = -turnoutStrength * 0.018 * Math.abs(Math.cos(input.vibPhaseRad * 1.9));
  const highSpeedSwayX = Math.sin(input.bobPhaseRad * 0.65) * highSpeedFactor * 0.019;
  const baseSwayX = Math.cos(input.bobPhaseRad * 0.52) * (0.002 + speedRatio * 0.013) +
    Math.cos(input.vibPhaseRad * 1.33) * speedRatio * speedRatio * 0.004;
  const baseBobY = Math.sin(input.bobPhaseRad) * (0.002 + speedRatio * 0.014 + highSpeedFactor * 0.008) +
    Math.sin(input.vibPhaseRad) * speedRatio * speedRatio * 0.0065;
  const brakeDecel = Math.min(2.1, Math.max(0, -input.netAccelerationMs2));
  const accelSquat = Math.min(1.0, Math.max(0, input.netAccelerationMs2));
  const curveCentrifugalRoll = -input.curvatureRadPerM * speedRatio * speedRatio * 3.15;
  const curveRoll = input.cantRollRad * (0.76 + 0.54 * speedRatio) + curveCentrifugalRoll;
  const highSpeedRoll = Math.sin(input.bobPhaseRad * 0.65) * highSpeedFactor * 0.014;
  const pressureImpulse = input.passingTrainImpulse ?? 0;
  const bogieImpulseY = input.bogieTurnoutImpulseY ?? 0;
  const bogieImpulseRoll = input.bogieTurnoutImpulseRollRad ?? 0;
  return {
    targetOffsetX: baseSwayX + highSpeedSwayX + turnoutJoltX - pressureImpulse * 0.044,
    targetOffsetY: baseBobY + turnoutJoltY + bogieImpulseY - brakeDecel * 0.016 + accelSquat * 0.004,
    targetOffsetZ: -brakeDecel * 0.046 + accelSquat * 0.016,
    targetPitchOffsetRad: -brakeDecel * 0.041 + accelSquat * 0.013 + bogieImpulseY * 0.18,
    targetRollRad: curveRoll + highSpeedRoll + bogieImpulseRoll - turnoutStrength * 0.028 - pressureImpulse * 0.02,
  };
}

export function resolveCinematicCameraAnchor(
  trainPositionM: number,
  stations: readonly IStationSpec[],
  defaultPlatformSide: DoorSide = 'left',
): ICinematicCameraAnchor {
  let nearestStation: IStationSpec | null = null;
  let bestDelta = Infinity;
  for (let i = 0; i < stations.length; i += 1) {
    const st = stations[i];
    const delta = Math.abs(st.distanceM - trainPositionM);
    if (delta < bestDelta) {
      bestDelta = delta;
      nearestStation = st;
    }
  }
  const nearStation = nearestStation !== null && bestDelta <= 125;
  const side: DoorSide = nearestStation?.platformSide ?? defaultPlatformSide;
  const sideSign = side === 'left' ? -1 : 1;
  const blockIndex = Math.floor((trainPositionM + 20) / 140);
  const cameraDistM = nearStation && nearestStation
    ? nearestStation.distanceM + 22
    : blockIndex * 140 + 82;
  const lateralOffsetM = nearStation ? sideSign * 2.38 : sideSign * 1.98;
  const heightM = nearStation ? 1.38 : 0.94;
  // Aim toward the front-middle of the 6-car consist (posM - 22m) so all 6 cars sweep across frame
  const lookAtDistM = trainPositionM - 22;
  return {
    cameraDistM,
    lateralOffsetM,
    heightM,
    lookAtDistM,
    lookAtHeightM: 1.72,
    fovDeg: 52,
  };
}
