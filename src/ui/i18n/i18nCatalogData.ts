import type {
  AcademyStepNumber,
  CameraMode,
  DriverGrade,
  DriverRankId,
  GraphicsQualityId,
  PhotoFilterId,
  TimeOfDayId,
} from '../../engine/types';
import type { ILocalizedTitleDesc } from './i18nAchievementData';
import {
  CHALLENGE_EN,
  TRAIN_EN,
  type ILocalizedChallengeSpec,
  type ILocalizedTrainSpec,
} from './i18nTrainAndChallengeData';

export { CHALLENGE_EN, TRAIN_EN, type ILocalizedChallengeSpec, type ILocalizedTrainSpec };

export const RANK_EN: Record<DriverRankId, ILocalizedTitleDesc> = {
  trainee: { title: 'Trainee', description: 'First kilometers in the Warsaw Metro cab.' },
  junior: { title: 'Junior Driver', description: 'Confident driving and clean platform stops.' },
  driver: { title: 'Metro Driver', description: 'Reliable passenger service on lines M1 and M2.' },
  senior: { title: 'Senior Driver', description: 'Precision handling in rush hour and faults.' },
  instructor: { title: 'Chief Instructor', description: 'Master of timetables, signals, and all consists.' },
  legend: { title: 'Warsaw Metro Legend', description: 'Elite career mastery across the entire network.' },
};

export const QUALITY_EN: Record<GraphicsQualityId, { readonly label: string; readonly description: string }> = {
  low: {
    label: 'Low (Mobile)',
    description: 'Bloom, IBL & shadows off, simpler shading and short draw range (max mobile FPS).',
  },
  medium: {
    label: 'Medium',
    description: 'PBR textures & IBL reflections, live mirrors ~15 FPS, without heavy Bloom.',
  },
  high: {
    label: 'High',
    description: 'WebGL2 MSAA 4× + SMAA, full PBR + IBL, Bloom, Color Grading, headlight cones & shadows.',
  },
  ultra: {
    label: 'Ultra 4K',
    description: 'Native 4K, MSAA 4× + SMAA + GTAO, clearcoat paint, cinematic Color Grading & ~60 FPS mirrors.',
  },
};

export const PHOTO_FILTER_EN: Record<PhotoFilterId, { readonly label: string; readonly shortDesc: string }> = {
  normal: { label: 'Natural', shortDesc: 'Natural calibrated colors' },
  cinematic: { label: 'Cinematic', shortDesc: 'Warm contrast' },
  vhs: { label: 'Retro VHS', shortDesc: 'Warm 90s film' },
  noir: { label: 'Noir B&W', shortDesc: 'Monochrome' },
  night_cinema: { label: 'Night Cinema', shortDesc: 'Cool tungsten & teal shadows' },
  analog_81: { label: 'Analog Seria 81', shortDesc: '90s film grain & warm highlights' },
  golden_hour: { label: 'Golden Hour', shortDesc: 'Amber sunlight & rich contrast' },
  mono: { label: 'Monochrome', shortDesc: 'High-contrast silver B&W' },
};

export const GRADE_TITLES_EN: Record<DriverGrade, string> = {
  S: 'Metro Master',
  A: 'Model Driver',
  B: 'Solid Run',
  C: 'Needs Improvement',
  D: 'Safety Hazard',
};

export const CAMERA_LABEL_EN: Record<CameraMode, string> = {
  cab: 'Camera 1: Cab View (FPP)',
  mirror: 'Camera 2: Platform Mirror',
  exterior: 'Camera 3: Exterior Chase',
  interior: 'Camera 4: Passenger Interior',
  bogie: 'Camera 5: Bogie / Track Cam',
  station: 'Camera 6: Station Platform Cam',
  cinematic: 'Camera 7: Cinematic Trackside Cam',
  railfan: 'Camera 9: Railfan / Replay Director Cam',
};

export const ACADEMY_STEP_EN: Record<
  AcademyStepNumber,
  { readonly title: string; readonly instruction: string; readonly gamepadHint: string }
> = {
  1: {
    title: 'Cab Preparation',
    instruction: 'Switch on headlights [L] and sound the horn [H].',
    gamepadHint: 'Controller: D-Pad Up (Headlights) · B / Circle (Horn)',
  },
  2: {
    title: 'Smooth Departure',
    instruction: 'Accelerate smoothly [W] above 20 km/h while staying under 60 km/h.',
    gamepadHint: 'Controller: RT / R2 or Left Stick Up (Throttle)',
  },
  3: {
    title: 'Yellow & Red Semaphores',
    instruction: 'Slow down for yellow (≤ 30 km/h), stop before red, and wait for green.',
    gamepadHint: 'Controller: LT / L2 or Left Stick Down (Brake)',
  },
  4: {
    title: 'Czuwak Vigilance & Dispatch Radio',
    instruction: 'Acknowledge the Czuwak alarm [C] and confirm the dispatcher radio call [R].',
    gamepadHint: 'Controller: Y / Triangle (Czuwak) · X / Square (Radio)',
  },
  5: {
    title: 'Precision Station Stop & Doors',
    instruction: 'Brake inside the STOP zone, open platform doors [Q], wait for boarding, and close [Q].',
    gamepadHint: 'Controller: LB / L1 (Left Doors) · RB / R1 (Right Doors)',
  },
};

export const TIME_OF_DAY_EN: Record<TimeOfDayId, { readonly name: string; readonly description: string }> = {
  rush: { name: 'Golden Hour / Rush', description: 'Low warm morning sun at STP Kabaty, crowded platforms, frequent trains, and longer boarding (7 s).' },
  midday: { name: 'Midday', description: 'Bright zenith sunlight at STP Kabaty, moderate passenger flow, and brisk 5 s station stops.' },
  sunset: { name: 'Sunset', description: 'Orange-violet dusk sky over STP Kabaty, long hangar shadows, and evening commute traffic.' },
  evening: { name: 'Late Evening', description: 'Dimmed warm station lighting, sparse passengers on platforms, quieter traffic, and calmer tunnel signals.' },
  night_service: { name: 'Night Service', description: '02:30 maintenance window: starry sky, halogen depot floodlights, dimmed stations, and track crews.' },
};
