import type { ITrainPhysicsConfig } from './physicsTypes';

export type TrainModelId = 'seria81' | 'alstom' | 'inspiro' | 'varsovia';

export type TrainVisualTheme = 'retro' | 'alstom' | 'modern' | 'varsovia';

export type CameraMode =
  | 'cab'
  | 'mirror'
  | 'exterior'
  | 'interior'
  | 'bogie'
  | 'station'
  | 'cinematic'
  | 'railfan';

export type ColdDarkStepId = 'battery' | 'third_rail' | 'brake_test' | 'reverser_sip';

export type HeadlightMode = 'off' | 'low' | 'high';

export type WeatherModeId = 'clear' | 'rain' | 'snow' | 'fog' | 'dynamic';

export type WheelSlipKind = 'none' | 'slip' | 'slide';

export type DriverRankId =
  | 'trainee'
  | 'junior'
  | 'driver'
  | 'senior'
  | 'instructor'
  | 'legend';

export type ChallengeId =
  | 'inverter_fault'
  | 'technical_run'
  | 'black_series'
  | 'night_service'
  | 'rescue_towing'
  | 'rescue_vistula_m2'
  | 'stadium_match'
  | 'homologation_test'
  | 'museum_night'
  | 'depot_shunting'
  | 'tunnel_evacuation';

export type TrainLiveryId =
  | 'default'
  | 'retro_1995'
  | 'jubilee'
  | 'stealth_night'
  | 'golden_legend'
  | 'holiday_festive'
  | 'depot_classic_81'
  | 'depot_alstom_onix'
  | 'depot_metro_inspiro'
  | 'depot_varsovia_pro'
  | 'custom_1'
  | 'custom_2'
  | 'custom_3';

export interface ITrainAudioProfile {
  readonly baseFreqHz: number;
  readonly maxFreqSpanHz: number;
  readonly harmonicRatio: number;
  readonly gainScale: number;
  readonly waveMain: 'triangle' | 'sawtooth' | 'sine';
  readonly waveHarm: 'sawtooth' | 'sine';
  readonly regenerativeHum?: boolean;
  readonly brakeSquealScale?: number;
  readonly onixMultistage?: boolean;
}

export interface ITrainVisualProfile {
  readonly bodyHex: number;
  readonly stripeHex: number;
  readonly roofHex: number;
  readonly noseHex: number;
  readonly cabAccentHex: number;
  readonly theme: TrainVisualTheme;
  readonly liveryId?: TrainLiveryId;
  readonly paintFinish?: 'gloss' | 'matte' | 'metallic';
  readonly customFleetNumber?: string;
  readonly customSideText?: string;
  readonly dirtRatio?: number;
}

export interface ITrainLiverySpec {
  readonly id: TrainLiveryId;
  readonly name: string;
  readonly nameEn: string;
  readonly subtitle: string;
  readonly subtitleEn: string;
  readonly swatchColors: readonly [string, string, string];
  readonly requiredRankId: DriverRankId;
  readonly requiredLicenseTrain?: TrainModelId;
  readonly supportedTrains: readonly TrainModelId[];
  readonly visualOverrides: Partial<Record<TrainModelId, Partial<ITrainVisualProfile>>>;
}

export interface ITrainModelSpec {
  readonly id: TrainModelId;
  readonly name: string;
  readonly subtitle: string;
  readonly description: string;
  readonly massLabel: string;
  readonly accelLabel: string;
  readonly brakeLabel: string;
  readonly physics: ITrainPhysicsConfig;
  readonly audio: ITrainAudioProfile;
  readonly visual: ITrainVisualProfile;
}
