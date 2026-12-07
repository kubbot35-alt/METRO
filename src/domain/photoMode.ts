import type {
  IPhotoCameraState,
  IPhotoFilterSpec,
  IPhotoMoveInput,
  PhotoFilterId,
} from './types';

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

export const MIN_PHOTO_FOCAL_MM = 24;
export const MAX_PHOTO_FOCAL_MM = 120;
export const DEFAULT_PHOTO_FOCAL_MM = 35;
export const MIN_PHOTO_FOV_DEG = 20;
export const MAX_PHOTO_FOV_DEG = 88;
export const DEFAULT_PHOTO_FOV_DEG = 54;
export const MIN_PHOTO_TILT_DEG = -20;
export const MAX_PHOTO_TILT_DEG = 20;
export const MIN_PHOTO_EXPOSURE_EV = -1.0;
export const MAX_PHOTO_EXPOSURE_EV = 1.0;

export const PHOTO_FILTERS: readonly IPhotoFilterSpec[] = [
  {
    id: 'normal',
    label: 'Naturalny',
    shortDesc: 'Czyste barwy DSLR 3D',
    cssFilter: 'none',
  },
  {
    id: 'night_cinema',
    label: 'Kino Nocne',
    shortDesc: 'Kinowy kontrast i chłodne cienie',
    cssFilter: 'contrast(1.24) saturate(1.16) brightness(0.94) hue-rotate(-4deg)',
  },
  {
    id: 'analog_81',
    label: 'Analog Seria 81',
    shortDesc: 'Ciepła klisza retro 35 mm',
    cssFilter: 'sepia(0.32) contrast(1.14) saturate(1.22) hue-rotate(-8deg) brightness(1.02)',
  },
  {
    id: 'golden_hour',
    label: 'Złota Godzina',
    shortDesc: 'Ciepłe światło STP Kabaty',
    cssFilter: 'sepia(0.22) saturate(1.34) contrast(1.08) brightness(1.05) hue-rotate(-10deg)',
  },
  {
    id: 'mono',
    label: 'Monochromatyczny',
    shortDesc: 'Kontrastowa czerń i biel',
    cssFilter: 'grayscale(1) contrast(1.32) brightness(0.96)',
  },
];

const LEGACY_FILTER_ALIAS: Readonly<Partial<Record<PhotoFilterId, PhotoFilterId>>> = {
  cinematic: 'night_cinema',
  vhs: 'analog_81',
  noir: 'mono',
};

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function normalizePhotoFilterId(id: PhotoFilterId): PhotoFilterId {
  return LEGACY_FILTER_ALIAS[id] ?? id;
}

export function getPhotoFilterSpec(id: PhotoFilterId): IPhotoFilterSpec {
  const normalized = normalizePhotoFilterId(id);
  return PHOTO_FILTERS.find((f) => f.id === normalized) ?? PHOTO_FILTERS[0];
}

export function focalLengthToFovDeg(focalLengthMm: number): number {
  const mm = clamp(focalLengthMm, MIN_PHOTO_FOCAL_MM, MAX_PHOTO_FOCAL_MM);
  const rawDeg = (2 * Math.atan(36 / (2 * mm)) * 180) / Math.PI;
  return clamp(Math.round(rawDeg), MIN_PHOTO_FOV_DEG, MAX_PHOTO_FOV_DEG);
}

export function fovDegToFocalLengthMm(fovDeg: number): number {
  const deg = clamp(fovDeg, MIN_PHOTO_FOV_DEG, MAX_PHOTO_FOV_DEG);
  const rad = (deg * Math.PI) / 180;
  const mm = 36 / (2 * Math.tan(rad / 2));
  return clamp(Math.round(mm), MIN_PHOTO_FOCAL_MM, MAX_PHOTO_FOCAL_MM);
}

export function buildPhotoCssFilter(filterId: PhotoFilterId, exposureEv = 0): string {
  const base = getPhotoFilterSpec(filterId).cssFilter;
  const ev = clamp(exposureEv, MIN_PHOTO_EXPOSURE_EV, MAX_PHOTO_EXPOSURE_EV);
  const expGain = Number((1 + ev * 0.42).toFixed(2));
  if (Math.abs(expGain - 1) < 0.01) return base;
  return base === 'none' ? `brightness(${expGain})` : `${base} brightness(${expGain})`;
}

export function createDefaultPhotoCameraState(): IPhotoCameraState {
  return {
    x: 5.5,
    y: 3.1,
    z: -9.0,
    yaw: 0.55,
    pitch: -0.1,
    rollDeg: 0,
    fovDeg: focalLengthToFovDeg(DEFAULT_PHOTO_FOCAL_MM),
    focalLengthMm: DEFAULT_PHOTO_FOCAL_MM,
    exposureEv: 0,
    showWatermark: true,
    filter: 'normal',
  };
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

  public getState(): IPhotoCameraState { return this.state; }

  public initializeFromPose(
    x: number,
    y: number,
    z: number,
    yaw: number,
    pitch: number,
    fovDeg = DEFAULT_PHOTO_FOV_DEG,
  ): IPhotoCameraState {
    const clampedFov = clamp(Math.round(fovDeg), MIN_PHOTO_FOV_DEG, MAX_PHOTO_FOV_DEG);
    const next: IPhotoCameraState = {
      x,
      y,
      z,
      yaw,
      pitch: clamp(pitch, -1.4, 1.4),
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
    const stepM = (input.boost ? 22 : 9.5) * clamp(dtSec, 0, 0.1);
    this.state = {
      ...this.state,
      x: this.state.x + dx * stepM,
      y: clamp(this.state.y + dy * stepM, 0.35, 36),
      z: this.state.z + dz * stepM,
    };
    return this.state;
  }

  public applyLookDelta(deltaX: number, deltaY: number): IPhotoCameraState {
    const sensitivity = 0.0042;
    this.state = {
      ...this.state,
      yaw: this.state.yaw - deltaX * sensitivity,
      pitch: clamp(this.state.pitch - deltaY * sensitivity, -1.4, 1.4),
    };
    return this.state;
  }

  public applyWheelZoom(deltaY: number): IPhotoCameraState {
    const currentMm = this.state.focalLengthMm ?? fovDegToFocalLengthMm(this.state.fovDeg);
    return this.setFocalLength(currentMm + (deltaY > 0 ? -4 : 4));
  }

  public setFov(fovDeg: number): IPhotoCameraState {
    const clamped = clamp(Math.round(fovDeg), MIN_PHOTO_FOV_DEG, MAX_PHOTO_FOV_DEG);
    this.state = { ...this.state, fovDeg: clamped, focalLengthMm: fovDegToFocalLengthMm(clamped) };
    return this.state;
  }

  public setFocalLength(focalLengthMm: number): IPhotoCameraState {
    const mm = clamp(Math.round(focalLengthMm), MIN_PHOTO_FOCAL_MM, MAX_PHOTO_FOCAL_MM);
    this.state = { ...this.state, focalLengthMm: mm, fovDeg: focalLengthToFovDeg(mm) };
    return this.state;
  }

  public setTilt(rollDeg: number): IPhotoCameraState {
    const clamped = clamp(Math.round(rollDeg), MIN_PHOTO_TILT_DEG, MAX_PHOTO_TILT_DEG);
    this.state = { ...this.state, rollDeg: clamped };
    return this.state;
  }

  public setExposureEv(exposureEv: number): IPhotoCameraState {
    const clamped = Number(clamp(exposureEv, MIN_PHOTO_EXPOSURE_EV, MAX_PHOTO_EXPOSURE_EV).toFixed(2));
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
