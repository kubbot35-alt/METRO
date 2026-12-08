import { clampNumber } from '../types/units';

export interface ILanyardPendulumState {
  readonly rollRad: number;
  readonly pitchRad: number;
  readonly rollVelRadSec: number;
  readonly pitchVelRadSec: number;
}

export const INITIAL_LANYARD_PENDULUM_STATE: ILanyardPendulumState = {
  rollRad: 0,
  pitchRad: 0,
  rollVelRadSec: 0,
  pitchVelRadSec: 0,
};

const SPRING_STIFFNESS = 26.0;
const DAMPING_RATIO = 4.6;
const MAX_SWING_RAD = 0.48;
const GRAVITY_MS2 = 9.81;

function clampAngle(rad: number): number {
  return clampNumber(rad, -MAX_SWING_RAD, MAX_SWING_RAD);
}

export function stepLanyardPendulum(
  state: ILanyardPendulumState,
  lateralAccelMs2: number,
  longitudinalAccelMs2: number,
  dtSec: number,
): ILanyardPendulumState {
  const dt = clampNumber(dtSec, 0, 0.05);
  if (dt <= 0) return state;
  const targetRoll = clampAngle(-(lateralAccelMs2 / GRAVITY_MS2) * 1.45);
  const targetPitch = clampAngle((longitudinalAccelMs2 / GRAVITY_MS2) * 1.35);
  const rollAcc = (targetRoll - state.rollRad) * SPRING_STIFFNESS - state.rollVelRadSec * DAMPING_RATIO;
  const pitchAcc = (targetPitch - state.pitchRad) * SPRING_STIFFNESS - state.pitchVelRadSec * DAMPING_RATIO;
  const nextRollVel = state.rollVelRadSec + rollAcc * dt;
  const nextPitchVel = state.pitchVelRadSec + pitchAcc * dt;
  return {
    rollRad: clampAngle(state.rollRad + nextRollVel * dt),
    pitchRad: clampAngle(state.pitchRad + nextPitchVel * dt),
    rollVelRadSec: nextRollVel,
    pitchVelRadSec: nextPitchVel,
  };
}
