import type { LanguageId } from '../domain/types';

export type SpeechStyle = 'standard' | 'pa';

export interface ISpeechQueueItem {
  readonly key: string;
  readonly text: string;
  readonly volume: number;
  readonly language: LanguageId;
  readonly style: SpeechStyle;
}

export interface ISpeechAnnouncer {
  announce(
    id: number,
    text: string,
    muted: boolean,
    volume?: number,
    language?: LanguageId,
    style?: SpeechStyle,
  ): boolean;
  getQueueLength?(): number;
  isPolishVoiceAvailable(): boolean;
  isVoiceAvailable?(language: LanguageId): boolean;
  stop(): void;
  dispose(): void;
}

const SIP_GONG_LEAD_DELAY_MS = 340;

export class WebSpeechAnnouncer implements ISpeechAnnouncer {
  private readonly synth: SpeechSynthesis | null;
  private polishVoice: SpeechSynthesisVoice | null = null;
  private englishVoice: SpeechSynthesisVoice | null = null;
  private lastSpokenKey = '';
  private readonly pendingQueue: ISpeechQueueItem[] = [];
  private speakingNow = false;
  private gongTimerId: ReturnType<typeof setTimeout> | null = null;

  public constructor() {
    this.synth = typeof window !== 'undefined' && 'speechSynthesis' in window
      ? window.speechSynthesis
      : null;
    if (this.synth) {
      this.refreshVoices();
      try {
        this.synth.addEventListener?.('voiceschanged', this.handleVoicesChanged);
      } catch {
        // Ignore unsupported listener registration in restricted runtimes
      }
    }
  }

  public getQueueLength(): number {
    return this.pendingQueue.length;
  }

  public isPolishVoiceAvailable(): boolean {
    if (!this.polishVoice && this.synth) {
      this.refreshVoices();
    }
    return this.polishVoice !== null;
  }

  public isVoiceAvailable(language: LanguageId): boolean {
    if (this.synth && (!this.polishVoice || !this.englishVoice)) {
      this.refreshVoices();
    }
    return language === 'en' ? this.englishVoice !== null : this.polishVoice !== null;
  }

  public announce(
    id: number,
    text: string,
    muted: boolean,
    volume = 0.92,
    language: LanguageId = 'pl',
    style: SpeechStyle = 'standard',
  ): boolean {
    const key = `${id}:${language}:${style}`;
    if (key === this.lastSpokenKey || this.pendingQueue.some((item) => item.key === key)) {
      return Boolean(this.synth) && !muted && volume > 0.01;
    }
    this.lastSpokenKey = key;
    const clampedVol = Math.max(0, Math.min(1, volume));
    if (muted || clampedVol <= 0.01) {
      return false;
    }
    this.pendingQueue.push({ key, text, volume: clampedVol, language, style });
    if (!this.synth) {
      return true;
    }
    this.drainNextIfIdle();
    return true;
  }

  private drainNextIfIdle(): void {
    if (this.speakingNow || this.gongTimerId !== null || this.pendingQueue.length === 0) {
      return;
    }
    const next = this.pendingQueue.shift()!;
    this.speakingNow = true;
    this.gongTimerId = setTimeout(() => {
      this.gongTimerId = null;
      const started = this.speakWithVoice(this.resolveVoice(next.language), next);
      if (!started) {
        this.speakingNow = false;
        this.drainNextIfIdle();
      }
    }, SIP_GONG_LEAD_DELAY_MS);
  }

  private resolveVoice(language: LanguageId): SpeechSynthesisVoice | null {
    if (!this.polishVoice || !this.englishVoice) {
      this.refreshVoices();
    }
    return language === 'en' ? this.englishVoice : this.polishVoice;
  }

  private speakWithVoice(voice: SpeechSynthesisVoice | null, item: ISpeechQueueItem): boolean {
    if (!this.synth || typeof SpeechSynthesisUtterance === 'undefined') {
      return false;
    }
    try {
      const utterance = new SpeechSynthesisUtterance(item.text);
      utterance.lang = item.language === 'en' ? (voice?.lang || 'en-US') : (voice?.lang || 'pl-PL');
      if (voice) utterance.voice = voice;
      utterance.rate = item.style === 'pa' ? 0.92 : item.language === 'en' ? 0.96 : 0.95;
      utterance.pitch = item.style === 'pa' ? 0.94 : item.language === 'pl' ? 0.97 : 1.0;
      utterance.volume = item.volume;
      const onFinish = (): void => {
        this.speakingNow = false;
        this.drainNextIfIdle();
      };
      utterance.onend = onFinish;
      utterance.onerror = onFinish;
      this.synth.speak(utterance);
      return true;
    } catch {
      return false;
    }
  }

  public stop(): void {
    this.pendingQueue.length = 0;
    this.speakingNow = false;
    if (this.gongTimerId !== null) {
      clearTimeout(this.gongTimerId);
      this.gongTimerId = null;
    }
    if (!this.synth) return;
    try {
      this.synth.cancel();
    } catch {
      // Ignore synthesis errors in headless environments
    }
  }

  public dispose(): void {
    if (this.synth) {
      try {
        this.synth.removeEventListener?.('voiceschanged', this.handleVoicesChanged);
      } catch {
        // Ignore cleanup errors in restricted runtimes
      }
    }
    this.stop();
  }

  private readonly handleVoicesChanged = (): void => {
    this.refreshVoices();
  };

  private refreshVoices(): void {
    if (!this.synth) return;
    let voices: SpeechSynthesisVoice[] = [];
    try {
      voices = this.synth.getVoices?.() ?? [];
    } catch {
      return;
    }
    const exactPl = voices.find((v) => v.lang.toLowerCase() === 'pl-pl');
    const anyPl = voices.find((v) => v.lang.toLowerCase().startsWith('pl'));
    this.polishVoice = exactPl ?? anyPl ?? null;
    const exactEnGb = voices.find((v) => v.lang.toLowerCase() === 'en-gb');
    const exactEnUs = voices.find((v) => v.lang.toLowerCase() === 'en-us');
    const anyEn = voices.find((v) => v.lang.toLowerCase().startsWith('en'));
    this.englishVoice = exactEnUs ?? exactEnGb ?? anyEn ?? null;
  }
}
