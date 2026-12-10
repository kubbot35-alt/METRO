/**
 * Pure TypeScript damped spring-mass suspension & cab camera motion physics
 * for Warsaw surface vehicles (MZA buses & Warsaw trams).
 *
 * Zero Three.js or DOM dependencies so it runs deterministically in unit tests
 * and at 60 FPS inside both `busSceneRenderer` and `tramSceneRenderer`.
 */

export interface ISurfaceSuspensionState {
  readonly pitchRad: number;
  readonly pitchVelRadS: number;
  readonly rollRad: number;
  readonly rollVelRadS: number;
  readonly heaveM: number;
  readonly heaveVelMs: number;
  readonly roadPhaseRad: number;
  readonly lastBumpTriggerSec: number;
}

export interface ISurfaceSuspensionInput {
  readonly dtSec: number;
  readonly speedKmh: number;
  readonly accelerationMs2: number;
  /** Positive = turning right (body leans left), negative = turning left. */
  readonly lateralAccelMs2: number;
  /** Surface micro-roughness (0 = smooth asphalt/rail, 0.35 = normal Warsaw street, 0.85 = Royal Route cobbles). */
  readonly surfaceRoughness01: number;
  /** Instantaneous bump impulse in m/s (e.g. manhole, curb strike, tram turnout frog clatter). */
  readonly bumpImpulseMs?: number;
  /** User-configurable motion intensity scale (0 = disabled, 1 = standard realistic, 1.5 = pronounced). */
  readonly motionScale?: number;
  /** Vehicle suspension profile ('bus_pneumatic' softer pitch/roll, 'tram_bogie' firmer pitch + sharper rail jolt). */
  readonly profile?: 'bus_pneumatic' | 'tram_bogie';
}

export interface ISurfaceSuspensionStepResult {
  readonly state: ISurfaceSuspensionState;
  readonly camPitchRad: number;
  readonly camRollRad: number;
  readonly camHeaveM: number;
}

export function createInitialSurfaceSuspensionState(): ISurfaceSuspensionState {
  return {
    pitchRad: 0,
    pitchVelRadS: 0,
    rollRad: 0,
    rollVelRadS: 0,
    heaveM: 0,
    heaveVelMs: 0,
    roadPhaseRad: 0,
    lastBumpTriggerSec: -10,
  };
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

/**
 * Advances pneumatic/bogie suspension state by `dtSec` and computes clamped
 * cockpit camera offsets (braking dive, acceleration squat, cornering roll,
 * cobblestone/manhole/frog vertical jolt).
 */
export function stepSurfaceSuspension(
  prev: ISurfaceSuspensionState,
  input: ISurfaceSuspensionInput,
): ISurfaceSuspensionStepResult {
  const dt = clamp(Number.isFinite(input.dtSec) ? input.dtSec : 0.016, 0.001, 0.05);
  const scale = clamp(input.motionScale ?? 1.0, 0, 1.6);
  const isTram = input.profile === 'tram_bogie';

  const speedMs = Math.abs(input.speedKmh) / 3.6;
  const rough = clamp(input.surfaceRoughness01, 0, 1);

  // Target equilibrium pitch: braking (< 0) pitches nose down (negative pitchRad);
  // acceleration (> 0) squats rear down (positive pitchRad).
  const accelClamped = clamp(input.accelerationMs2, -4.5, 3.2);
  const pitchGain = isTram ? 0.0068 : 0.0145;
  const targetPitch = accelClamped * pitchGain;

  // Target lateral roll from cornering / roundabout centripetal force
  const latClamped = clamp(input.lateralAccelMs2, -4.2, 4.2);
  const rollGain = isTram ? 0.0055 : 0.0165;
  const targetRoll = -latClamped * rollGain;

  // Spring-damper integration (semi-implicit Euler)
  const kPitch = isTram ? 42 : 24;
  const cPitch = isTram ? 10.5 : 7.6;
  const kRoll = isTram ? 52 : 26;
  const cRoll = isTram ? 11.5 : 7.8;
  const kHeave = isTram ? 68 : 38;
  const cHeave = isTram ? 12.2 : 8.8;

  // Road / rail micro-undulation excitation proportional to speed & roughness
  const nextRoadPhase = prev.roadPhaseRad + speedMs * dt * (isTram ? 1.85 : 2.35);
  const speedFactor = clamp(speedMs / 10, 0, 1.2);
  const roadWave =
    (Math.sin(nextRoadPhase * 2.1) * 0.55 + Math.sin(nextRoadPhase * 5.7 + 1.1) * 0.45) *
    rough *
    speedFactor;

  const bumpImpulse = clamp(input.bumpImpulseMs ?? 0, -0.65, 0.65);

  const pitchAccel = (targetPitch - prev.pitchRad) * kPitch - prev.pitchVelRadS * cPitch;
  const nextPitchVel = prev.pitchVelRadS + pitchAccel * dt + bumpImpulse * (isTram ? 0.08 : 0.12);
  const nextPitch = clamp(prev.pitchRad + nextPitchVel * dt, -0.055, 0.045);

  const rollAccel = (targetRoll - prev.rollRad) * kRoll - prev.rollVelRadS * cRoll;
  const nextRollVel = prev.rollVelRadS + rollAccel * dt + roadWave * (isTram ? 0.02 : 0.045) * dt * 12;
  const nextRoll = clamp(prev.rollRad + nextRollVel * dt, -0.06, 0.06);

  const targetHeave = roadWave * (isTram ? 0.011 : 0.018);
  const heaveAccel = (targetHeave - prev.heaveM) * kHeave - prev.heaveVelMs * cHeave;
  const nextHeaveVel = prev.heaveVelMs + heaveAccel * dt + bumpImpulse;
  const nextHeave = clamp(prev.heaveM + nextHeaveVel * dt, -0.055, 0.055);

  const nextState: ISurfaceSuspensionState = {
    pitchRad: nextPitch,
    pitchVelRadS: nextPitchVel,
    rollRad: nextRoll,
    rollVelRadS: nextRollVel,
    heaveM: nextHeave,
    heaveVelMs: nextHeaveVel,
    roadPhaseRad: nextRoadPhase % (Math.PI * 200),
    lastBumpTriggerSec: prev.lastBumpTriggerSec,
  };

  return {
    state: nextState,
    camPitchRad: scale === 0 ? 0 : nextPitch * scale,
    camRollRad: scale === 0 ? 0 : nextRoll * scale,
    camHeaveM: scale === 0 ? 0 : nextHeave * scale,
  };
}
