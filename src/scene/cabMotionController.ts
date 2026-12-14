import * as THREE from 'three';
import {
  computeBrakeReleaseReboundOffset,
  computeCabSuspensionProfile,
} from '../domain/cabNextGenProfile';
import {
  computeCabSuspensionTargets,
  computePassingTrainPressureImpulse,
} from '../domain/cabSuspensionMath';
import { computeTunnelPortalImpulse } from '../domain/metroAnimationsMath';
import type { ISimulationSnapshot } from '../domain/types';

export interface ICabMotionState {
  readonly offsetX: number;
  readonly offsetY: number;
  readonly offsetZ: number;
  readonly pitchRad: number;
  readonly rollRad: number;
  readonly targetFov: number;
  readonly leverAngleRad: number;
  readonly headlightIntensity: number;
  readonly cabDomeIntensity: number;
}

export interface ICabMotionController {
  step(snapshot: ISimulationSnapshot, dtSec: number, cabShakeEnabled?: boolean): ICabMotionState;
}

const BASE_PITCH_RAD = -0.035;
const MAX_LEVER_ANGLE_RAD = 0.62;
const HEADLIGHT_LOW_INTENSITY = 92;
const HEADLIGHT_HIGH_INTENSITY = 185;

export class MetroCabMotionController implements ICabMotionController {
  private bobPhase = 0;
  private vibPhase = 0;
  private swayX = 0;
  private bobY = 0;
  private pitchOffset = 0;
  private zDipOffset = 0;
  private rollRad = 0;
  private leverAngle = 0;
  private headlightIntensity = HEADLIGHT_LOW_INTENSITY;
  private cabDomeIntensity = 0.22;
  private lastOutdoorBlend: number | null = null;
  private portalPitchKick = 0;
  private portalRollKick = 0;
  private portalYKick = 0;
  private portalZKick = 0;
  private lastServiceBrake = 0;
  private brakeReboundPitch = 0;

  public step(snapshot: ISimulationSnapshot, dtSec: number, cabShakeEnabled = true): ICabMotionState {
    const dt = Math.max(0, Math.min(dtSec, 0.1));
    const speedRatio = Math.min(1, snapshot.kinematics.speedKmh / 85);
    this.bobPhase += dt * (1.8 + speedRatio * 14.5);
    this.vibPhase += dt * (14 + speedRatio * 48);
    this.stepPortalImpulse(snapshot, cabShakeEnabled, dt);
    this.stepSuspension(snapshot, cabShakeEnabled, dt);
    this.stepControlsAndLights(snapshot, dt);
    return {
      offsetX: this.swayX,
      offsetY: this.bobY + this.portalYKick,
      offsetZ: this.zDipOffset + this.portalZKick,
      pitchRad: BASE_PITCH_RAD + this.pitchOffset + this.portalPitchKick + this.brakeReboundPitch,
      rollRad: this.rollRad + this.portalRollKick,
      targetFov: 64 + speedRatio * 7.5,
      leverAngleRad: this.leverAngle,
      headlightIntensity: this.headlightIntensity,
      cabDomeIntensity: this.cabDomeIntensity,
    };
  }

  private stepPortalImpulse(snapshot: ISimulationSnapshot, cabShakeEnabled: boolean, dt: number): void {
    const outdoor = snapshot.trackProfile.outdoorBlend;
    if (this.lastOutdoorBlend !== null && cabShakeEnabled) {
      const imp = computeTunnelPortalImpulse(this.lastOutdoorBlend, outdoor, snapshot.kinematics.speedKmh);
      if (imp.triggered) {
        this.portalPitchKick = imp.pitchKickRad;
        this.portalRollKick = imp.rollKickRad;
        this.portalYKick = imp.yKickM;
        this.portalZKick = imp.zKickM;
      }
    }
    this.lastOutdoorBlend = outdoor;
    this.portalPitchKick = THREE.MathUtils.damp(this.portalPitchKick, 0, 5.5, dt);
    this.portalRollKick = THREE.MathUtils.damp(this.portalRollKick, 0, 6.0, dt);
    this.portalYKick = THREE.MathUtils.damp(this.portalYKick, 0, 7.5, dt);
    this.portalZKick = THREE.MathUtils.damp(this.portalZKick, 0, 6.2, dt);
  }

  private stepSuspension(snapshot: ISimulationSnapshot, cabShakeEnabled: boolean, dt: number): void {
    const track = snapshot.trackProfile;
    const oncoming = snapshot.oncomingTrain;
    const passingTrainImpulse = computePassingTrainPressureImpulse(
      snapshot.kinematics.positionM,
      oncoming.active ? oncoming.positionM : null,
      oncoming.speedMs,
      snapshot.kinematics.speedKmh,
      track.outdoorBlend,
    );
    const profile = computeCabSuspensionProfile(snapshot.trainModel.visual.theme);
    const rebound = cabShakeEnabled
      ? computeBrakeReleaseReboundOffset(this.lastServiceBrake, snapshot.kinematics.serviceBrake, snapshot.kinematics.speedKmh)
      : 0;
    this.lastServiceBrake = snapshot.kinematics.serviceBrake;
    if (rebound > 0) this.brakeReboundPitch = Math.max(this.brakeReboundPitch, rebound);
    this.brakeReboundPitch = THREE.MathUtils.damp(this.brakeReboundPitch, 0, profile.pitchDamping, dt);

    const targets = computeCabSuspensionTargets({
      speedKmh: snapshot.kinematics.speedKmh,
      netAccelerationMs2: snapshot.kinematics.netAccelerationMs2,
      cantRollRad: track.cantRollRad,
      curvatureRadPerM: track.curvatureRadPerM,
      turnoutSwayFactor: track.turnoutSwayFactor * profile.turnoutRollGain,
      bobPhaseRad: this.bobPhase,
      vibPhaseRad: this.vibPhase,
      cabShakeEnabled,
      passingTrainImpulse,
      bogieTurnoutImpulseY: (track.turnoutBogieImpulseY ?? 0) * profile.verticalStiffness,
      bogieTurnoutImpulseRollRad: (track.turnoutBogieImpulseRollRad ?? 0) * profile.turnoutRollGain,
    });
    this.swayX = THREE.MathUtils.damp(this.swayX, targets.targetOffsetX, profile.swayDamping, dt);
    this.bobY = THREE.MathUtils.damp(this.bobY, targets.targetOffsetY * profile.verticalStiffness, profile.bobDamping, dt);
    this.zDipOffset = THREE.MathUtils.damp(this.zDipOffset, targets.targetOffsetZ * profile.brakeDiveGain, profile.pitchDamping, dt);
    this.pitchOffset = THREE.MathUtils.damp(this.pitchOffset, targets.targetPitchOffsetRad * profile.brakeDiveGain, profile.pitchDamping, dt);
    this.rollRad = THREE.MathUtils.damp(this.rollRad, targets.targetRollRad, profile.rollDamping, dt);
  }

  private stepControlsAndLights(snapshot: ISimulationSnapshot, dt: number): void {
    this.leverAngle = THREE.MathUtils.damp(this.leverAngle, -snapshot.leverTarget * MAX_LEVER_ANGLE_RAD, 10.5, dt);
    const targetLight = snapshot.headlightMode === 'high' ? HEADLIGHT_HIGH_INTENSITY : snapshot.headlightMode === 'low' ? HEADLIGHT_LOW_INTENSITY : 0;
    this.headlightIntensity = THREE.MathUtils.damp(this.headlightIntensity, targetLight, 14, dt);
    const emergencyDim = snapshot.powerOutage?.emergencyLightingActive === true || snapshot.deadZone?.emergencyLightingActive === true;
    const arcBoost = (snapshot.deadZone?.arcFlashRemainingSec ?? 0) > 0 ? 1.45 : 0;
    const desiredCabDome = arcBoost > 0 ? arcBoost : emergencyDim ? 0.14 : snapshot.cabLightOn ? 0.85 : 0.22;
    this.cabDomeIntensity = THREE.MathUtils.damp(this.cabDomeIntensity, desiredCabDome, 14, dt);
  }
}
