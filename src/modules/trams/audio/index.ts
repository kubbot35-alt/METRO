export * from './tramAudioEngine';

export interface ITramAudioProfile {
  readonly tramBellFrequencyHz: number;
  readonly pesaIgbtInverterHarmonics: boolean;
  readonly curveFlangeSquealEnabled: boolean;
  readonly frogCrossingClatterEnabled: boolean;
}

export const DEFAULT_TRAM_AUDIO_PROFILE: ITramAudioProfile = {
  tramBellFrequencyHz: 1365,
  pesaIgbtInverterHarmonics: true,
  curveFlangeSquealEnabled: true,
  frogCrossingClatterEnabled: true,
};
