import { sharedWebAudioManager } from './AudioManager';

export type AnnouncementMode = 'metro' | 'bus' | 'tram';

export interface ISpeechSynthesisVoiceLike {
  readonly lang: string;
  readonly name: string;
  readonly default?: boolean;
}

export interface ISpeechSynthesisUtteranceLike {
  text: string;
  lang: string;
  rate: number;
  pitch: number;
  volume: number;
  voice: ISpeechSynthesisVoiceLike | null;
}

export interface ISpeechSynthesisAdapter {
  getVoices(): readonly ISpeechSynthesisVoiceLike[];
  cancel(): void;
  speak(utterance: ISpeechSynthesisUtteranceLike): void;
  createUtterance(text: string): ISpeechSynthesisUtteranceLike;
}

export interface IAnnouncementOptions {
  readonly mode: AnnouncementMode;
  readonly stopName: string;
  readonly isApproachingTransfer?: boolean;
}

const TRANSFER_HUB_PATTERNS: readonly RegExp[] = [
  /świętokrzyska/i,
  /swietokrzyska/i,
  /dworzec\s+centralny/i,
  /dw\.\s*centralny/i,
  /\bcentralny\b/i,
  /\bcentrum\b/i,
];

/**
 * Pure helper that removes technical parenthetical suffixes (e.g. "(NŻ)", "(Pętla)", "01")
 * so the spoken Polish station/stop name sounds natural.
 */
export function normalizeSpokenStopName(rawName: string): string {
  const cleaned = rawName
    .replace(/\((?:NŻ|REQ|Pętla|Loop|Terminus|BUSPAS|Zlot)[^)]*\)/gi, '')
    .replace(/\bDw\.\s*/gi, 'Dworzec ')
    .replace(/\bAl\.\s*/gi, 'Aleja ')
    .replace(/\bPl\.\s*/gi, 'Plac ')
    .replace(/\bOs\.\s*/gi, 'Osiedle ')
    .replace(/\s+\d{2}$/, '')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned.length > 0 ? cleaned : rawName.trim();
}

/**
 * Pure helper that detects whether a Warsaw stop or station is a major transfer hub
 * (Świętokrzyska or Dworzec Centralny / Centrum).
 */
export function isWarsawTransferHub(stopName: string): boolean {
  return TRANSFER_HUB_PATTERNS.some((pattern) => pattern.test(stopName));
}

/**
 * Pure text builder for Warsaw public transport announcements in Polish (`pl-PL`).
 * - Metro (M1/M2): "Następna stacja: [Nazwa]"
 * - Bus (N37/175/179) / Tram: "Następny przystanek: [Nazwa]"
 * - Transfer hub suffix: "Możliwość przesiadki."
 */
export function buildPolishAnnouncementText(options: IAnnouncementOptions): string {
  const cleanName = normalizeSpokenStopName(options.stopName);
  const prefix = options.mode === 'metro' ? 'Następna stacja' : 'Następny przystanek';
  const transferNeeded =
    Boolean(options.isApproachingTransfer) || isWarsawTransferHub(options.stopName);
  const transferSuffix = transferNeeded ? '. Możliwość przesiadki.' : '.';
  return `${prefix}: ${cleanName}${transferSuffix}`;
}

function createBrowserSpeechAdapter(): ISpeechSynthesisAdapter | null {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return null;
  }
  const synth = window.speechSynthesis;
  if (!synth || typeof synth.speak !== 'function') {
    return null;
  }
  return {
    getVoices: () => {
      try {
        return synth.getVoices() ?? [];
      } catch {
        return [];
      }
    },
    cancel: () => {
      try {
        synth.cancel();
      } catch {
        // Ignore browser speech cancel errors
      }
    },
    speak: (utterance: ISpeechSynthesisUtteranceLike) => {
      try {
        synth.speak(utterance as unknown as SpeechSynthesisUtterance);
      } catch {
        // Ignore browser speech playback errors
      }
    },
    createUtterance: (text: string): ISpeechSynthesisUtteranceLike => {
      if (typeof SpeechSynthesisUtterance !== 'undefined') {
        return new SpeechSynthesisUtterance(text) as unknown as ISpeechSynthesisUtteranceLike;
      }
      return {
        text,
        lang: 'pl-PL',
        rate: 0.96,
        pitch: 1.0,
        volume: 0.9,
        voice: null,
      };
    },
  };
}

function pickPolishVoice(
  voices: readonly ISpeechSynthesisVoiceLike[],
): ISpeechSynthesisVoiceLike | null {
  if (!voices || voices.length === 0) {
    return null;
  }
  const exactPl = voices.find((v) => v.lang && v.lang.toLowerCase() === 'pl-pl');
  if (exactPl) return exactPl;
  const prefixPl = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('pl'));
  return prefixPl ?? null;
}

/**
 * Isolated Web Speech API (`window.speechSynthesis`, `pl-PL`) announcement module
 * for Warsaw Metro (M1/M2), Bus (N37), and Trams.
 */
export class AnnouncementSystem {
  private readonly adapter: ISpeechSynthesisAdapter | null;
  private muted = false;
  private lastAnnouncementText = '';
  private lastOptions: IAnnouncementOptions | null = null;
  private lastAnnouncedStopKey = '';

  public constructor(adapter?: ISpeechSynthesisAdapter | null) {
    this.adapter = adapter !== undefined ? adapter : createBrowserSpeechAdapter();
  }

  public isSupported(): boolean {
    return this.adapter !== null;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (muted) {
      this.cancel();
    }
  }

  public getLastAnnouncementText(): string {
    return this.lastAnnouncementText;
  }

  public setCurrentTarget(options: IAnnouncementOptions): void {
    this.lastOptions = options;
    this.lastAnnouncementText = buildPolishAnnouncementText(options);
  }

  /**
   * Speaks the next station/stop announcement immediately after doors close and vehicle departs.
   * Deduplicates by stop key so automatic departure only announces once per stop.
   */
  public announceDepartureIfNew(options: IAnnouncementOptions, stopKey?: string): boolean {
    this.setCurrentTarget(options);
    const dedupeKey = stopKey ?? `${options.mode}:${normalizeSpokenStopName(options.stopName)}`;
    if (dedupeKey === this.lastAnnouncedStopKey) {
      return false;
    }
    this.lastAnnouncedStopKey = dedupeKey;
    return this.speakText(this.lastAnnouncementText);
  }

  /**
   * Repeats the current (or provided) announcement on manual HUD button click or shortcut `[G]`.
   */
  public repeatCurrentAnnouncement(fallbackOptions?: IAnnouncementOptions): boolean {
    if (fallbackOptions) {
      this.setCurrentTarget(fallbackOptions);
    }
    if (!this.lastAnnouncementText && this.lastOptions) {
      this.lastAnnouncementText = buildPolishAnnouncementText(this.lastOptions);
    }
    if (!this.lastAnnouncementText) {
      return false;
    }
    return this.speakText(this.lastAnnouncementText);
  }

  public speakText(text: string): boolean {
    const trimmed = text.trim();
    if (!trimmed) return false;
    this.lastAnnouncementText = trimmed;
    if (this.muted || !this.adapter) {
      return false;
    }
    try {
      const voices = this.adapter.getVoices();
      const utterance = this.adapter.createUtterance(trimmed);
      utterance.lang = 'pl-PL';
      utterance.rate = 0.96;
      utterance.pitch = 1.0;
      utterance.volume = 0.92;
      const polishVoice = pickPolishVoice(voices);
      if (polishVoice) {
        utterance.voice = polishVoice;
      }
      if ('onstart' in utterance || typeof utterance === 'object') {
        const synthUtterance = utterance as unknown as SpeechSynthesisUtterance;
        synthUtterance.onstart = () => {
          sharedWebAudioManager.setDuckActive(true);
        };
        synthUtterance.onend = synthUtterance.onerror = () => {
          sharedWebAudioManager.setDuckActive(false);
        };
      }
      this.adapter.cancel();
      this.adapter.speak(utterance);
      return true;
    } catch {
      return false;
    }
  }

  public resetRouteMemory(): void {
    this.lastAnnouncedStopKey = '';
  }

  public cancel(): void {
    this.adapter?.cancel();
  }
}

export const sharedAnnouncementSystem = new AnnouncementSystem();
