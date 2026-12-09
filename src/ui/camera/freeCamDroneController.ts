import type { IPhotoMoveInput } from '../../engine/types';

export interface IFreeCamDroneState {
  readonly active: boolean;
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly yaw: number;
  readonly pitch: number;
  readonly boostActive: boolean;
}

export interface IFreeCamDroneController {
  getState(): IFreeCamDroneState;
  enter(x: number, y: number, z: number, yaw: number, pitch: number): IFreeCamDroneState;
  exit(): IFreeCamDroneState;
  stepMovement(input: IPhotoMoveInput, dtSec: number, minFloorY?: number): IFreeCamDroneState;
  applyLookDelta(deltaX: number, deltaY: number): IFreeCamDroneState;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function computeDroneVector(input: IPhotoMoveInput, yaw: number, pitch: number): readonly [number, number, number] {
  const fwd = (input.forward ? 1 : 0) - (input.backward ? 1 : 0);
  const right = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const up = (input.up ? 1 : 0) - (input.down ? 1 : 0);
  if (fwd === 0 && right === 0 && up === 0) return [0, 0, 0];
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const cosP = Math.cos(pitch);
  const mx = -sinY * cosP * fwd + cosY * right;
  const my = Math.sin(pitch) * fwd + up;
  const mz = -cosY * cosP * fwd - sinY * right;
  const len = Math.hypot(mx, my, mz);
  return len > 1e-4 ? [mx / len, my / len, mz / len] : [0, 0, 0];
}

export class FreeCamDroneController implements IFreeCamDroneController {
  private state: IFreeCamDroneState = {
    active: false, x: 0, y: 3, z: 0, yaw: 0, pitch: 0, boostActive: false,
  };

  public getState(): IFreeCamDroneState {
    return this.state;
  }

  public enter(x: number, y: number, z: number, yaw: number, pitch: number): IFreeCamDroneState {
    this.state = {
      active: true, x, y, z, yaw, pitch: clamp(pitch, -1.42, 1.42), boostActive: false,
    };
    return this.state;
  }

  public exit(): IFreeCamDroneState {
    this.state = { ...this.state, active: false, boostActive: false };
    return this.state;
  }

  public stepMovement(input: IPhotoMoveInput, dtSec: number, minFloorY = -55): IFreeCamDroneState {
    if (!this.state.active) return this.state;
    const [dx, dy, dz] = computeDroneVector(input, this.state.yaw, this.state.pitch);
    const boostActive = Boolean(input.boost);
    if (dx === 0 && dy === 0 && dz === 0) {
      this.state = { ...this.state, boostActive };
      return this.state;
    }
    const stepM = (boostActive ? 28 : 11) * clamp(dtSec, 0, 0.1);
    this.state = {
      ...this.state,
      x: this.state.x + dx * stepM,
      y: clamp(this.state.y + dy * stepM, minFloorY, 68),
      z: this.state.z + dz * stepM,
      boostActive,
    };
    return this.state;
  }

  public applyLookDelta(deltaX: number, deltaY: number): IFreeCamDroneState {
    if (!this.state.active) return this.state;
    const sens = 0.0042;
    this.state = {
      ...this.state,
      yaw: this.state.yaw - deltaX * sens,
      pitch: clamp(this.state.pitch - deltaY * sens, -1.42, 1.42),
    };
    return this.state;
  }
}
