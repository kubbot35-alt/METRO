import type { ILocalizedTitleDesc } from './i18nAchievementData';
import type {
  AcademyStepNumber,
  CameraMode,
  ChallengeId,
  DriverGrade,
  DriverRankId,
  GraphicsQualityId,
  PhotoFilterId,
  TimeOfDayId,
  TrainModelId,
} from './types';

export interface ILocalizedTrainSpec {
  readonly subtitle: string;
  readonly description: string;
  readonly accelLabel: string;
  readonly brakeLabel: string;
}

export interface ILocalizedChallengeSpec {
  readonly title: string;
  readonly shortLabel: string;
  readonly badge: string;
  readonly description: string;
  readonly objectiveSummary: string;
}

export const TRAIN_EN: Record<TrainModelId, ILocalizedTrainSpec> = {
  seria81: {
    subtitle: 'Classic · 1989',
    description:
      'Heavy steel classic consist. Slower acceleration, longer braking distance, deep motor roar, and an analog cab gauge.',
    accelLabel: 'Moderate',
    brakeLabel: 'Longer distance',
  },
  inspiro: {
    subtitle: 'Modern · 2013',
    description:
      'Lightweight aluminum consist. Dynamic acceleration, crisp brakes, smooth IGBT inverter hum, and digital LED/LCD cockpit.',
    accelLabel: 'Dynamic',
    brakeLabel: 'Very responsive',
  },
  alstom: {
    subtitle: 'Iconic ONIX · 2000',
    description:
      'Warsaw Line M1 legend with a curved composite front mask, iconic multi-stage ONIX inverter sound, and ergonomic cab with analog reserve gauge.',
    accelLabel: 'ONIX Stepped',
    brakeLabel: 'Electrodynamic',
  },
  varsovia: {
    subtitle: 'Flagship · 2022',
    description:
      'Newest open-gangway Warsaw train. Ultra-smooth launch, quiet regenerative braking, futuristic inverter, and 3-screen glass cab.',
    accelLabel: 'Ultra-smooth',
    brakeLabel: 'Regenerative',
  },
};

export const CHALLENGE_EN: Record<ChallengeId, ILocalizedChallengeSpec> = {
  inverter_fault: {
    title: 'Inverter Failure',
    shortLabel: '60% Power · On Time',
    badge: '60% POWER',
    description:
      'Reduced traction power (60% max) on M1. Reach the terminus with average delay under 15 seconds.',
    objectiveSummary: 'Power capped at 60% · Target: avg. delay ≤ 15 s',
  },
  technical_run: {
    title: 'Technical Non-Stop Run',
    shortLabel: 'No Stops · ≤ 40 km/h',
    badge: 'NON-STOP',
    description:
      'Empty technical transfer across the line. Pass every station without stopping at ≤ 40 km/h.',
    objectiveSummary: 'No boarding · Pass platforms ≤ 40 km/h',
  },
  black_series: {
    title: 'Black Series',
    shortLabel: 'Rush Hour · Faults',
    badge: 'EXTREME',
    description:
      'Peak rush hour, frequent red signals, double door-fault chance, and faster Czuwak vigilance checks.',
    objectiveSummary: 'Rush hour · Frequent red signals, door faults & Czuwak',
  },
  night_service: {
    title: 'Night Service (Inspection)',
    shortLabel: '02:30 · Crews ≤20 km/h + Horn',
    badge: '02:30 SERVICE',
    description:
      'Overnight maintenance window with no passengers, dimmed stations with warning beacons, and track crews. Pass every crew at ≤ 20 km/h after sounding the horn [H].',
    objectiveSummary: '02:30 · No passengers · Track crews: ≤ 20 km/h + Horn [H]',
  },
  rescue_towing: {
    title: 'Rescue Towing (Technical Assist)',
    shortLabel: 'Tunnel 10→5 km/h · Couple [G] · 2x Mass',
    badge: 'COUPLE [G] · 30 KM/H',
    description:
      'Technical rescue train without passengers. Approach the disabled consist in the tunnel (10 km/h from 100 m, ≤ 5 km/h on the last 15 m), lock the Scharfenberg coupler [G], and push both trains (2x mass, max 30 km/h) to the target station.',
    objectiveSummary: 'Approach ≤ 5 km/h · Scharfenberg Coupler [G] · Tow 2x mass ≤ 30 km/h',
  },
  stadium_match: {
    title: 'Match at Narodowy (M2)',
    shortLabel: '23:30 · 100% Load (280 t) · Tight Headway',
    badge: 'STADIUM · 280 T',
    description:
      'Post-match evening crowd dispersal on Line M2. A huge fan surge boards at Stadion Narodowy (train mass climbs to 280 t!), extending braking distances behind a tight leading train.',
    objectiveSummary: 'Line M2 · Full Crush Load (280 t) · Delay ≤ 25 s & Comfort ≥ 70%',
  },
  homologation_test: {
    title: 'Homologation & Braking Test Run',
    shortLabel: '0→80 km/h · 80→0 Brake Test · 750V Zone',
    badge: 'HOMOLOGATION +350 XP',
    description:
      'Depart from STP Karolin or STP Kabaty in an instrumented empty consist loaded with water ballast tanks. Complete 3 dynamic acceptance stages: 0→80 km/h traction sprint, 80→0 km/h braking distance test, and 750V dead-zone thermal check.',
    objectiveSummary: 'Stage 1: 0→80 km/h · Stage 2: 80→0 km/h Brake Test · Stage 3: 750V Zone & Discs ≤ 295°C',
  },
  rescue_vistula_m2: {
    title: 'Vistula Sub-River Rescue Towing (M2)',
    shortLabel: 'Under Vistula · Coupler Cam [8] · 12 Cars',
    badge: 'TOWING 2.0 · M2',
    description:
      'Haul a disabled consist out of the steep sub-river tunnel beneath the Vistula on Line M2. Use Coupler Cam [8] to close at 1–3 km/h, lock the Scharfenberg coupler [G], and climb the grade with 12 cars (2× mass).',
    objectiveSummary: 'Coupler Cam [8] · 1–3 km/h Couple [G] · Haul 12 Cars ≤ 30 km/h',
  },
  museum_night: {
    title: 'Museum Night in the Metro',
    shortLabel: 'Vintage Seria 81 · M1 → M2 → M3 PSD',
    badge: 'MUSEUM NIGHT',
    description:
      'Late-evening heritage special run in vintage Seria 81 from STP Kabaty across M1, through the Świętokrzyska connector onto M2 under the Vistula, and via Stadion Narodowy onto future Line M3 with PSD.',
    objectiveSummary: 'Seria 81 · Tri-Line Heritage Route (M1 → M2 → M3 PSD)',
  },
  depot_shunting: {
    title: 'Depot Shunting Duty (Wash 3D & Wheel Lathe)',
    shortLabel: 'STP Kabaty/Karolin · Wash ≤5 km/h · Lathe',
    badge: 'SHUNTING 2.0',
    description:
      'Complete depot shunting duty at STP Kabaty or STP Karolin: stop on the Underfloor Wheel Lathe (-94 m) to reprofile wheel flats to 100%, open the segmented overhead gates via Radio Ch.3 [R] or Horn [H], and crawl through the 3D Automatic Train Wash at ≤ 5 km/h with wipers [X] on.',
    objectiveSummary: 'Underfloor Wheel Lathe (-94 m) · Overhead Gates [R/H] · 3D Train Wash ≤ 5 km/h',
  },
  tunnel_evacuation: {
    title: 'Tunnel Passenger Evacuation Protocol',
    shortLabel: 'Stop 0 km/h · PA Ch.4 · OCC 0V · Ramp [E]',
    badge: 'EVACUATION 3D',
    description:
      'Emergency tunnel crisis requiring full 3-step passenger evacuation: (1) Stop the train (0 km/h), switch on emergency lighting, and broadcast the PA evacuation announcement on Radio Ch.4; (2) Request OCC 750V 3rd-rail cutoff on Ch.1/2 and wait for 0V confirmation; (3) Deploy the 3D evacuation ramp [E] and evacuate 48 passengers onto the tunnel walkway.',
    objectiveSummary: 'Step 1: Stop + Emergency Lights + PA Ch.4 · Step 2: OCC 0V · Step 3: Ramp [E] (48 pax)',
  },
};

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
