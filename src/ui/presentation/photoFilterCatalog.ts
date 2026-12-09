import type {
  IPhotoCameraState,
  IPhotoFilterSpec,
  PhotoFilterId,
} from '../../engine/types';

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

export function clampPhotoScalar(value: number, min: number, max: number): number {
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
  const mm = clampPhotoScalar(focalLengthMm, MIN_PHOTO_FOCAL_MM, MAX_PHOTO_FOCAL_MM);
  const rawDeg = (2 * Math.atan(36 / (2 * mm)) * 180) / Math.PI;
  return clampPhotoScalar(Math.round(rawDeg), MIN_PHOTO_FOV_DEG, MAX_PHOTO_FOV_DEG);
}

export function fovDegToFocalLengthMm(fovDeg: number): number {
  const deg = clampPhotoScalar(fovDeg, MIN_PHOTO_FOV_DEG, MAX_PHOTO_FOV_DEG);
  const rad = (deg * Math.PI) / 180;
  const mm = 36 / (2 * Math.tan(rad / 2));
  return clampPhotoScalar(Math.round(mm), MIN_PHOTO_FOCAL_MM, MAX_PHOTO_FOCAL_MM);
}

export function buildPhotoCssFilter(filterId: PhotoFilterId, exposureEv = 0): string {
  const base = getPhotoFilterSpec(filterId).cssFilter;
  const ev = clampPhotoScalar(exposureEv, MIN_PHOTO_EXPOSURE_EV, MAX_PHOTO_EXPOSURE_EV);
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
