import { defaultSoundpackStorage, type ISoundpackRepository } from '../../domain/soundpackStorageService';

export interface IManagedAudioEndpoint {
  silence(): void;
  dispose(): void;
}

export interface ISharedAudioBus {
  registerActiveEndpoint(id: string, endpoint: IManagedAudioEndpoint): void;
  unregisterActiveEndpoint(id: string): void;
  stopAllAudioAndSpeech(): void;
  getActiveEndpointCount(): number;
  getSoundpackRepository(): ISoundpackRepository;
}

export function cancelBrowserSpeechSynthesis(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore restricted synthesis environments
  }
}

export class SharedAudioBus implements ISharedAudioBus {
  private readonly endpoints = new Map<string, IManagedAudioEndpoint>();
  private readonly soundpackRepo: ISoundpackRepository;

  public constructor(soundpackRepo: ISoundpackRepository = defaultSoundpackStorage) {
    this.soundpackRepo = soundpackRepo;
  }

  public registerActiveEndpoint(id: string, endpoint: IManagedAudioEndpoint): void {
    const prev = this.endpoints.get(id);
    if (prev && prev !== endpoint) {
      try { prev.silence(); prev.dispose(); } catch { /* ignore */ }
    }
    this.endpoints.set(id, endpoint);
  }

  public unregisterActiveEndpoint(id: string): void {
    this.endpoints.delete(id);
  }

  public stopAllAudioAndSpeech(): void {
    cancelBrowserSpeechSynthesis();
    for (const endpoint of this.endpoints.values()) {
      try {
        endpoint.silence();
        endpoint.dispose();
      } catch {
        // Ignore already-closed audio context errors
      }
    }
    this.endpoints.clear();
  }

  public getActiveEndpointCount(): number {
    return this.endpoints.size;
  }

  public getSoundpackRepository(): ISoundpackRepository {
    return this.soundpackRepo;
  }
}

export const sharedAudioBus: ISharedAudioBus = new SharedAudioBus();
