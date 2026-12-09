import type {
  IPhotoCameraState,
  IPhotoMoveInput,
  PhotoFilterId,
} from '../../engine/types';
import {
  DEFAULT_PHOTO_FOV_DEG,
  MAX_PHOTO_EXPOSURE_EV,
  MAX_PHOTO_FOCAL_MM,
  MAX_PHOTO_FOV_DEG,
  MAX_PHOTO_TILT_DEG,
  MIN_PHOTO_EXPOSURE_EV,
  MIN_PHOTO_FOCAL_MM,
  MIN_PHOTO_FOV_DEG,
  MIN_PHOTO_TILT_DEG,
  clampPhotoScalar,
  createDefaultPhotoCameraState,
  focalLengthToFovDeg,
  fovDegToFocalLengthMm,
  normalizePhotoFilterId,
} from './photoFilterCatalog';

export * from './photoFilterCatalog';

export interface IPhotoCameraController {
  getState(): IPhotoCameraState;
  initializeFromPose(
    x: number,
    y: number,
    z: number,
    yaw: number,
    pitch: number,
    fovDeg?: number,
  ): IPhotoCameraState;
  resetToInitial(): IPhotoCameraState;
  stepMovement(input: IPhotoMoveInput, dtSec: number): IPhotoCameraState;
  applyLookDelta(deltaX: number, deltaY: number): IPhotoCameraState;
  applyWheelZoom(deltaY: number): IPhotoCameraState;
  setFov(fovDeg: number): IPhotoCameraState;
  setFocalLength(focalLengthMm: number): IPhotoCameraState;
  setTilt(rollDeg: number): IPhotoCameraState;
  setExposureEv(exposureEv: number): IPhotoCameraState;
  setShowWatermark(showWatermark: boolean): IPhotoCameraState;
  setFilter(filter: PhotoFilterId): IPhotoCameraState;
}

function computeCameraMoveDelta(
  input: IPhotoMoveInput,
  yaw: number,
  pitch: number,
): readonly [number, number, number] {
  const fwdInput = (input.forward ? 1 : 0) - (input.backward ? 1 : 0);
  const rightInput = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const upInput = (input.up ? 1 : 0) - (input.down ? 1 : 0);
  if (fwdInput === 0 && rightInput === 0 && upInput === 0) return [0, 0, 0];
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const cosP = Math.cos(pitch);
  const moveX = -sinY * cosP * fwdInput + cosY * rightInput;
  const moveY = Math.sin(pitch) * fwdInput + upInput;
  const moveZ = -cosY * cosP * fwdInput - sinY * rightInput;
  const len = Math.hypot(moveX, moveY, moveZ);
  return len > 1e-4 ? [moveX / len, moveY / len, moveZ / len] : [0, 0, 0];
}

export class PhotoCameraController implements IPhotoCameraController {
  private state: IPhotoCameraState = createDefaultPhotoCameraState();
  private initialPose: IPhotoCameraState = this.state;

  public getState(): IPhotoCameraState {
    return this.state;
  }

  public initializeFromPose(
    x: number,
    y: number,
    z: number,
    yaw: number,
    pitch: number,
    fovDeg = DEFAULT_PHOTO_FOV_DEG,
  ): IPhotoCameraState {
    const clampedFov = clampPhotoScalar(Math.round(fovDeg), MIN_PHOTO_FOV_DEG, MAX_PHOTO_FOV_DEG);
    const next: IPhotoCameraState = {
      x,
      y,
      z,
      yaw,
      pitch: clampPhotoScalar(pitch, -1.4, 1.4),
      rollDeg: 0,
      fovDeg: clampedFov,
      focalLengthMm: fovDegToFocalLengthMm(clampedFov),
      exposureEv: this.state.exposureEv ?? 0,
      showWatermark: this.state.showWatermark ?? true,
      filter: normalizePhotoFilterId(this.state.filter),
    };
    this.state = next;
    this.initialPose = next;
    return next;
  }

  public resetToInitial(): IPhotoCameraState {
    this.state = { ...this.initialPose, exposureEv: 0, rollDeg: 0 };
    return this.state;
  }

  public stepMovement(input: IPhotoMoveInput, dtSec: number): IPhotoCameraState {
    const [dx, dy, dz] = computeCameraMoveDelta(input, this.state.yaw, this.state.pitch);
    if (dx === 0 && dy === 0 && dz === 0) return this.state;
    const stepM = (input.boost ? 22 : 9.5) * clampPhotoScalar(dtSec, 0, 0.1);
    this.state = {
      ...this.state,
      x: this.state.x + dx * stepM,
      y: clampPhotoScalar(this.state.y + dy * stepM, 0.35, 36),
      z: this.state.z + dz * stepM,
    };
    return this.state;
  }

  public applyLookDelta(deltaX: number, deltaY: number): IPhotoCameraState {
    const sensitivity = 0.0042;
    this.state = {
      ...this.state,
      yaw: this.state.yaw - deltaX * sensitivity,
      pitch: clampPhotoScalar(this.state.pitch - deltaY * sensitivity, -1.4, 1.4),
    };
    return this.state;
  }

  public applyWheelZoom(deltaY: number): IPhotoCameraState {
    const currentMm = this.state.focalLengthMm ?? fovDegToFocalLengthMm(this.state.fovDeg);
    return this.setFocalLength(currentMm + (deltaY > 0 ? -4 : 4));
  }

  public setFov(fovDeg: number): IPhotoCameraState {
    const clamped = clampPhotoScalar(Math.round(fovDeg), MIN_PHOTO_FOV_DEG, MAX_PHOTO_FOV_DEG);
    this.state = { ...this.state, fovDeg: clamped, focalLengthMm: fovDegToFocalLengthMm(clamped) };
    return this.state;
  }

  public setFocalLength(focalLengthMm: number): IPhotoCameraState {
    const mm = clampPhotoScalar(Math.round(focalLengthMm), MIN_PHOTO_FOCAL_MM, MAX_PHOTO_FOCAL_MM);
    this.state = { ...this.state, focalLengthMm: mm, fovDeg: focalLengthToFovDeg(mm) };
    return this.state;
  }

  public setTilt(rollDeg: number): IPhotoCameraState {
    const clamped = clampPhotoScalar(Math.round(rollDeg), MIN_PHOTO_TILT_DEG, MAX_PHOTO_TILT_DEG);
    this.state = { ...this.state, rollDeg: clamped };
    return this.state;
  }

  public setExposureEv(exposureEv: number): IPhotoCameraState {
    const clamped = Number(clampPhotoScalar(exposureEv, MIN_PHOTO_EXPOSURE_EV, MAX_PHOTO_EXPOSURE_EV).toFixed(2));
    this.state = { ...this.state, exposureEv: clamped };
    return this.state;
  }

  public setShowWatermark(showWatermark: boolean): IPhotoCameraState {
    this.state = { ...this.state, showWatermark };
    return this.state;
  }

  public setFilter(filter: PhotoFilterId): IPhotoCameraState {
    this.state = { ...this.state, filter: normalizePhotoFilterId(filter) };
    return this.state;
  }
}
