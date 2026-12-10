import {
  cancelBrowserSpeechSynthesis,
  playCollisionAssistAlert,
  playDopplerSirenPulse,
  playIronTurnoutScrape,
  playPassengerStopClick,
  playZtmRadioSquelch,
  playZtmTicketValidatorBeep,
  sharedAudioBus,
  tryPlayHubSoundpackOneShot,
  type LanguageId,
} from '../../../core';
import type { ITramSimulationSnapshot } from '../physics/tramPhysicsTypes';

export interface ITramAudioEngine {
  update(snapshot: ITramSimulationSnapshot, locale: LanguageId): void;
  triggerManualBellTap(): void;
  triggerRadioSquelch(): void;
  setMuted(muted: boolean): void;
  isMuted(): boolean;
  dispose(): void;
}

export function createTramAudioEngine(): ITramAudioEngine {
  let ctx: AudioContext | null = null;
  let masterGain: GainNode | null = null;
  let igbtOsc: OscillatorNode | null = null;
  let igbtGain: GainNode | null = null;
  let converterOsc: OscillatorNode | null = null;
  let converterGain: GainNode | null = null;
  let squealOsc: OscillatorNode | null = null;
  let squealGain: GainNode | null = null;
  let fanOsc: OscillatorNode | null = null;
  let fanGain: GainNode | null = null;
  let muted = false;
  let lastBellClapperMs = 0;
  let lastSirenPulseMs = 0;
  let sirenHighTone = true;
  let lastPaId = 0;

  function silenceAll(): void {
    if (igbtGain && ctx) igbtGain.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
    if (converterGain && ctx) converterGain.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
    if (squealGain && ctx) squealGain.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
    if (fanGain && ctx) fanGain.gain.setTargetAtTime(0, ctx.currentTime, 0.04);
    cancelBrowserSpeechSynthesis();
  }

  function ensureContext(): AudioContext | null {
    if (muted) return null;
    if (!ctx && typeof window !== 'undefined') {
      const AudioCtor =
        window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtor) return null;
      ctx = new AudioCtor();
      masterGain = ctx.createGain();
      masterGain.gain.value = 0.28;
      masterGain.connect(ctx.destination);

      igbtOsc = ctx.createOscillator();
      igbtOsc.type = 'sawtooth';
      igbtOsc.frequency.value = 180;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 420;
      igbtGain = ctx.createGain();
      igbtGain.gain.value = 0;
      igbtOsc.connect(filter);
      filter.connect(igbtGain);
      igbtGain.connect(masterGain);
      igbtOsc.start();

      // Konstal 105Na under-floor rotary converter (przetwornica wirowa) hum
      converterOsc = ctx.createOscillator();
      converterOsc.type = 'triangle';
      converterOsc.frequency.value = 112;
      converterGain = ctx.createGain();
      converterGain.gain.value = 0;
      converterOsc.connect(converterGain);
      converterGain.connect(masterGain);
      converterOsc.start();

      squealOsc = ctx.createOscillator();
      squealOsc.type = 'sine';
      squealOsc.frequency.value = 2680;
      squealGain = ctx.createGain();
      squealGain.gain.value = 0;
      squealOsc.connect(squealGain);
      squealGain.connect(masterGain);
      squealOsc.start();

      // Subtle cab defogger blower fan hum
      fanOsc = ctx.createOscillator();
      fanOsc.type = 'sine';
      fanOsc.frequency.value = 148;
      fanGain = ctx.createGain();
      fanGain.gain.value = 0;
      fanOsc.connect(fanGain);
      fanGain.connect(masterGain);
      fanOsc.start();

      sharedAudioBus.registerActiveEndpoint('trams', {
        silence: silenceAll,
        dispose: () => {
          silenceAll();
          if (ctx) {
            void ctx.close().catch(() => undefined);
            ctx = null;
          }
        },
      });
    }
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
    }
    return ctx;
  }

  function playMetallicBellStrike(intensity = 1): void {
    const audio = ensureContext();
    if (!audio || !masterGain) return;
    const now = audio.currentTime;
    for (const freq of [1365, 2840, 4190]) {
      const osc = audio.createOscillator();
      const g = audio.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.16 * intensity, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.35);
    }
  }

  function playContactorClack(): void {
    const audio = ensureContext();
    if (!audio || !masterGain) return;
    void tryPlayHubSoundpackOneShot(audio, masterGain, 'tram:konstal_105na:contactor_clack').then((played) => {
      if (played || !audio || !masterGain) return;
      const now = audio.currentTime;
      const osc = audio.createOscillator();
      const g = audio.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(68, now + 0.045);
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.055);
    });
  }

  function play105NaDoorBuzzerAndAccordion(): void {
    const audio = ensureContext();
    if (!audio || !masterGain) return;
    void tryPlayHubSoundpackOneShot(audio, masterGain, 'tram:konstal_105na:door_buzzer').then((played) => {
      if (played || !audio || !masterGain) return;
      const now = audio.currentTime;
      const osc = audio.createOscillator();
      const g = audio.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(880, now);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(now);
      osc.stop(now + 0.5);
    });
  }

  function playWarsolinoDoorChime(): void {
    const audio = ensureContext();
    const targetGain = masterGain;
    if (!audio || !targetGain) return;
    const now = audio.currentTime;
    const notes = [1174.66, 1567.98];
    notes.forEach((freq, idx) => {
      const startAt = now + idx * 0.11;
      const osc = audio.createOscillator();
      const g = audio.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startAt);
      g.gain.setValueAtTime(0.14, startAt);
      g.gain.exponentialRampToValueAtTime(0.001, startAt + 0.24);
      osc.connect(g);
      g.connect(targetGain);
      osc.start(startAt);
      osc.stop(startAt + 0.25);
    });
  }

  function playFrogClatter(): void {
    const audio = ensureContext();
    if (!audio || !masterGain) return;
    const now = audio.currentTime;
    for (const offset of [0, 0.09]) {
      const osc = audio.createOscillator();
      const g = audio.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(115, now + offset);
      osc.frequency.exponentialRampToValueAtTime(48, now + offset + 0.07);
      g.gain.setValueAtTime(0.22, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.08);
      osc.connect(g);
      g.connect(masterGain);
      osc.start(now + offset);
      osc.stop(now + offset + 0.085);
    }
  }

  function speakPaAnnouncement(text: string, locale: LanguageId): void {
    if (muted || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = locale === 'en' ? 'en-US' : 'pl-PL';
      utter.rate = 1.02;
      window.speechSynthesis.speak(utter);
    } catch {
      // Optional in headless browsers
    }
  }

  return {
    update(snapshot: ITramSimulationSnapshot, locale: LanguageId): void {
      if (muted || snapshot.phase !== 'playing') {
        silenceAll();
        return;
      }
      const audio = ensureContext();
      const ev = snapshot.audioEvents;
      const nowMs = performance.now();

      if (ev.bellPulse) {
        playMetallicBellStrike(1.0);
        lastBellClapperMs = nowMs;
      } else if (ev.bellContinuous && nowMs - lastBellClapperMs > 78) {
        playMetallicBellStrike(0.75);
        lastBellClapperMs = nowMs;
      }
      if (ev.contactorClackPulse) playContactorClack();
      if (ev.doorBuzzerPulse) play105NaDoorBuzzerAndAccordion();
      if (ev.warsolinoDoorChimePulse) playWarsolinoDoorChime();
      if (ev.collisionAssistPulse && audio && masterGain) playCollisionAssistAlert(audio, masterGain);
      if (ev.frogClatterPulse) playFrogClatter();
      if (ev.radioSquelchPulse && audio && masterGain) playZtmRadioSquelch(audio, masterGain);
      if (ev.ironScrapePulse && audio && masterGain) playIronTurnoutScrape(audio, masterGain);
      if (ev.ztmValidatorPulse && audio && masterGain) {
        const a = audio;
        const g = masterGain;
        void tryPlayHubSoundpackOneShot(a, g, 'wtp:passenger:ztm_ticket_validator').then((played) => {
          if (!played) playZtmTicketValidatorBeep(a, g);
        });
      }
      if (ev.passengerStopPulse && audio && masterGain) {
        const a = audio;
        const g = masterGain;
        void tryPlayHubSoundpackOneShot(a, g, 'wtp:passenger:stop_button_click').then((played) => {
          if (!played) playPassengerStopClick(a, g);
        });
      }
      if (ev.sirenAudioActive && audio && masterGain && nowMs - lastSirenPulseMs > 420) {
        lastSirenPulseMs = nowMs;
        sirenHighTone = !sirenHighTone;
        const dist = snapshot.cityEvents.eventRouteSM - snapshot.positionM;
        const doppler = dist > 0 ? 1.06 : 0.94;
        playDopplerSirenPulse(audio, masterGain, ev.sirenKind ?? 'ambulance', sirenHighTone, doppler);
      }

      if (ev.paAnnouncementId !== lastPaId) {
        lastPaId = ev.paAnnouncementId;
        const msg = locale === 'en' ? ev.paAnnouncementTextEn : ev.paAnnouncementTextPl;
        if (msg) speakPaAnnouncement(msg, locale);
      }

      if (audio && igbtOsc && igbtGain && converterGain && squealGain && fanGain) {
        const is105 = snapshot.selectedVehicle === 'konstal_105na';
        const isWarsolino = snapshot.selectedVehicle === 'hyundai_140n_warsolino';
        const currentRatio = Math.min(1, Math.abs(snapshot.tractionCurrentA) / 550);
        const speedRatio = Math.min(1, snapshot.speedKmh / 65);
        const targetFreq = is105
          ? 110 + speedRatio * 520
          : isWarsolino
            ? 320 + speedRatio * 580 + (snapshot.tractionCurrentA < 0 ? 90 : 0)
            : 165 + speedRatio * 390 + (snapshot.tractionCurrentA < 0 ? 65 : 0);
        const gainScale = is105 ? 0.11 : isWarsolino ? 0.055 : 0.085;
        const targetGain = snapshot.speedKmh > 0.6 ? currentRatio * gainScale + speedRatio * (isWarsolino ? 0.022 : 0.035) : 0;
        igbtOsc.frequency.setTargetAtTime(targetFreq, audio.currentTime, 0.05);
        igbtGain.gain.setTargetAtTime(targetGain, audio.currentTime, 0.05);
        converterGain.gain.setTargetAtTime(ev.converterHumActive ? 0.032 : 0, audio.currentTime, 0.08);
        squealGain.gain.setTargetAtTime(ev.flangeSquealLevel * (is105 ? 0.095 : isWarsolino ? 0.055 : 0.075), audio.currentTime, 0.06);
        fanGain.gain.setTargetAtTime(ev.defoggerFanActive ? 0.018 : 0, audio.currentTime, 0.08);
      }
    },
    triggerManualBellTap: () => playMetallicBellStrike(1.0),
    triggerRadioSquelch: () => {
      const audio = ensureContext();
      if (audio && masterGain) playZtmRadioSquelch(audio, masterGain);
    },
    setMuted(nextMuted: boolean): void {
      muted = nextMuted;
      if (ctx && masterGain) masterGain.gain.setValueAtTime(muted ? 0 : 0.28, ctx.currentTime);
    },
    isMuted: () => muted,
    dispose(): void {
      sharedAudioBus.unregisterActiveEndpoint('trams');
      silenceAll();
      if (ctx) {
        void ctx.close().catch(() => undefined);
        ctx = null;
      }
    },
  };
}
