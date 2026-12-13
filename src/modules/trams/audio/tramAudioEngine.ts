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
import type { TramVehicleId } from '../routes/tramRouteTypes';
import {
  createTramContinuousVoiceBank,
  playHeavyContactorClack,
  playTramBellStrike,
  playWheelSlipChatter,
  type ITramContinuousVoiceBank,
} from './tramSynthVoices';

export interface ITramAudioEngine {
  update(snapshot: ITramSimulationSnapshot, locale: LanguageId): void;
  triggerManualBellTap(vehicleId?: TramVehicleId): void;
  triggerRadioSquelch(): void;
  setMuted(muted: boolean): void;
  isMuted(): boolean;
  dispose(): void;
}

export function createTramAudioEngine(): ITramAudioEngine {
  let ctx: AudioContext | null = null;
  let masterGain: GainNode | null = null;
  let voiceBank: ITramContinuousVoiceBank | null = null;
  let activeVehicle: TramVehicleId = 'pesa_120na_swing';
  let muted = false;
  let lastBellClapperMs = 0;
  let lastSlipPulseMs = 0;
  let lastSirenPulseMs = 0;
  let sirenHighTone = true;
  let lastPaId = 0;

  function silenceAll(): void {
    voiceBank?.silence();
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
      masterGain.gain.value = 0.30;
      masterGain.connect(ctx.destination);
      voiceBank = createTramContinuousVoiceBank(ctx, masterGain);

      sharedAudioBus.registerActiveEndpoint('trams', {
        silence: silenceAll,
        dispose: () => {
          silenceAll();
          if (ctx) {
            void ctx.close().catch(() => undefined);
            ctx = null;
            voiceBank = null;
          }
        },
      });
    }
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => undefined);
    }
    return ctx;
  }

  function play105NaDoorBuzzerAndAccordion(): void {
    const audio = ensureContext();
    if (!audio || !masterGain) return;
    const dest = masterGain;
    void tryPlayHubSoundpackOneShot(audio, dest, 'tram:konstal_105na:door_buzzer').then((played) => {
      if (played) return;
      const now = audio.currentTime;
      const osc = audio.createOscillator();
      const g = audio.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(880, now);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      osc.connect(g);
      g.connect(dest);
      osc.start(now);
      osc.stop(now + 0.5);
    });
  }

  function playWarsolinoDoorChime(): void {
    const audio = ensureContext();
    if (!audio || !masterGain) return;
    const dest = masterGain;
    const now = audio.currentTime;
    [1174.66, 1567.98].forEach((freq, idx) => {
      const startAt = now + idx * 0.11;
      const osc = audio.createOscillator();
      const g = audio.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startAt);
      g.gain.setValueAtTime(0.14, startAt);
      g.gain.exponentialRampToValueAtTime(0.001, startAt + 0.24);
      osc.connect(g);
      g.connect(dest);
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
      activeVehicle = snapshot.selectedVehicle;
      if (muted || snapshot.phase !== 'playing') {
        silenceAll();
        return;
      }
      const audio = ensureContext();
      const dest = masterGain;
      const ev = snapshot.audioEvents;
      const nowMs = performance.now();

      if (audio && dest) {
        if (ev.bellPulse) {
          playTramBellStrike(audio, dest, activeVehicle, 1.0);
          lastBellClapperMs = nowMs;
        } else if (ev.bellContinuous && nowMs - lastBellClapperMs > 78) {
          playTramBellStrike(audio, dest, activeVehicle, 0.78);
          lastBellClapperMs = nowMs;
        }
        if (ev.contactorClackPulse) {
          void tryPlayHubSoundpackOneShot(audio, dest, 'tram:konstal_105na:contactor_clack').then((played) => {
            if (!played) playHeavyContactorClack(audio, dest);
          });
        }
        if (ev.wheelSlipChatterActive && nowMs - lastSlipPulseMs > 165) {
          lastSlipPulseMs = nowMs;
          playWheelSlipChatter(audio, dest);
        }
        if (ev.doorBuzzerPulse) play105NaDoorBuzzerAndAccordion();
        if (ev.warsolinoDoorChimePulse) playWarsolinoDoorChime();
        if (ev.collisionAssistPulse) playCollisionAssistAlert(audio, dest);
        if (ev.frogClatterPulse) playFrogClatter();
        if (ev.radioSquelchPulse) playZtmRadioSquelch(audio, dest);
        if (ev.ironScrapePulse) playIronTurnoutScrape(audio, dest);
        if (ev.ztmValidatorPulse) {
          void tryPlayHubSoundpackOneShot(audio, dest, 'wtp:passenger:ztm_ticket_validator').then((played) => {
            if (!played) playZtmTicketValidatorBeep(audio, dest);
          });
        }
        if (ev.passengerStopPulse) {
          void tryPlayHubSoundpackOneShot(audio, dest, 'wtp:passenger:stop_button_click').then((played) => {
            if (!played) playPassengerStopClick(audio, dest);
          });
        }
        if (ev.sirenAudioActive && nowMs - lastSirenPulseMs > 420) {
          lastSirenPulseMs = nowMs;
          sirenHighTone = !sirenHighTone;
          const doppler = snapshot.cityEvents.eventRouteSM - snapshot.positionM > 0 ? 1.06 : 0.94;
          playDopplerSirenPulse(audio, dest, ev.sirenKind ?? 'ambulance', sirenHighTone, doppler);
        }
        voiceBank?.update(snapshot);
      }

      if (ev.paAnnouncementId !== lastPaId) {
        lastPaId = ev.paAnnouncementId;
        const msg = locale === 'en' ? ev.paAnnouncementTextEn : ev.paAnnouncementTextPl;
        if (msg) speakPaAnnouncement(msg, locale);
      }
    },
    triggerManualBellTap(vehicleId?: TramVehicleId): void {
      const audio = ensureContext();
      if (audio && masterGain) {
        playTramBellStrike(audio, masterGain, vehicleId ?? activeVehicle, 1.0);
      }
    },
    triggerRadioSquelch(): void {
      const audio = ensureContext();
      if (audio && masterGain) playZtmRadioSquelch(audio, masterGain);
    },
    setMuted(nextMuted: boolean): void {
      muted = nextMuted;
      if (ctx && masterGain) masterGain.gain.setValueAtTime(muted ? 0 : 0.30, ctx.currentTime);
    },
    isMuted: () => muted,
    dispose(): void {
      sharedAudioBus.unregisterActiveEndpoint('trams');
      silenceAll();
      if (ctx) {
        void ctx.close().catch(() => undefined);
        ctx = null;
        voiceBank = null;
      }
    },
  };
}
