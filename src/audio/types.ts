import type { IAudioEvents, IGameSettings, ISimulationSnapshot } from '../domain/types';

export interface IAudioEngine {
  unlock(): void;
  setMuted(muted: boolean): void;
  isMuted(): boolean;
  setAudioSettings?(
    masterVolume: number,
    trainVolume: number,
    voiceVolume: number,
    alertsVolume?: number,
  ): void;
  setAudio4MixerSettings?(settings: IGameSettings): void;
  refreshSoundpack?(): Promise<void>;
  playStationPaIfCustom?(stationName: string): boolean;
  previewSoundpackSlot?(key: string): Promise<boolean>;
  update(snapshot: ISimulationSnapshot, events: IAudioEvents): void;
  playAchievementChime(): void;
  silence(): void;
  dispose(): void;
}
