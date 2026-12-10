import {
  cancelBrowserSpeechSynthesis,
  playAbsModulatorPulse,
  playDopplerSirenPulse,
  playIkarusGearShiftClunk,
  playNightCentralAmbientPulse,
  playPassengerStopClick,
  playTireCurbBump,
  playZtmRadioSquelch,
  playZtmTicketValidatorBeep,
  sharedAudioBus,
  tryPlayHubSoundpackOneShot,
  type LanguageId,
} from '../../../core';
import type { IBusSimulationSnapshot } from '../physics/busPhysicsTypes';

export interface IBusAudioEngine {
  update(snapshot: IBusSimulationSnapshot, locale: LanguageId): void;
  triggerManualHorn(): void;
  triggerRadioSquelch(): void;
  setMuted(muted: boolean): void;
  isMuted(): boolean;
  dispose(): void;
}

function triggerTone(
  ctx: AudioContext,
  dest: AudioNode,
  freq: number,
  durSec: number,
  gainVal: number,
  type: OscillatorType = 'sine',
  delaySec = 0,
): void {
  const now = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  g.gain.setValueAtTime(gainVal, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + durSec);
  osc.connect(g);
  g.connect(dest);
  osc.start(now);
  osc.stop(now + durSec + 0.01);
}

export function createBusAudioEngine(): IBusAudioEngine {
  let ctx: AudioContext | null = null;
  let masterGain: GainNode | null = null;
  let inverterOsc: OscillatorNode | null = null;
  let inverterGain: GainNode | null = null;
  let turboOsc: OscillatorNode | null = null;
  let turboGain: GainNode | null = null;
  let cobbleOsc: OscillatorNode | null = null;
  let cobbleGain: GainNode | null = null;
  let fanOsc: OscillatorNode | null = null;
  let fanGain: GainNode | null = null;
  let muted = false;
  let lastBlinkerMs = 0;
  let lastReverseBeepMs = 0;
  let lastSirenMs = 0;
  let lastAbsMs = 0;
  let lastNightAmbientMs = 0;
  let sirenHigh = false;
  let lastPaId = 0;
  let blinkerToggle = false;

  function silenceAll(): void {
    if (inverterGain && ctx) inverterGain.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
    if (turboGain && ctx) turboGain.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
    if (cobbleGain && ctx) cobbleGain.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
    if (fanGain && ctx) fanGain.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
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

      inverterOsc = ctx.createOscillator();
      inverterOsc.type = 'triangle';
      inverterOsc.frequency.value = 140;
      inverterGain = ctx.createGain();
      inverterGain.gain.value = 0;
      inverterOsc.connect(inverterGain);
      inverterGain.connect(masterGain);
      inverterOsc.start();

      turboOsc = ctx.createOscillator();
      turboOsc.type = 'sine';
      turboOsc.frequency.value = 1450;
      turboGain = ctx.createGain();
      turboGain.gain.value = 0;
      turboOsc.connect(turboGain);
      turboGain.connect(masterGain);
      turboOsc.start();

      cobbleOsc = ctx.createOscillator();
      cobbleOsc.type = 'sawtooth';
      cobbleOsc.frequency.value = 62;
      cobbleGain = ctx.createGain();
      cobbleGain.gain.value = 0;
      cobbleOsc.connect(cobbleGain);
      cobbleGain.connect(masterGain);
      cobbleOsc.start();

      fanOsc = ctx.createOscillator();
      fanOsc.type = 'sine';
      fanOsc.frequency.value = 315;
      fanGain = ctx.createGain();
      fanGain.gain.value = 0;
      fanOsc.connect(fanGain);
      fanGain.connect(masterGain);
      fanOsc.start();

      sharedAudioBus.registerActiveEndpoint('buses', {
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

  function playTwoToneCityHorn(): void {
    const audio = ensureContext();
    if (!audio || !masterGain) return;
    triggerTone(audio, masterGain, 349.23, 0.28, 0.18, 'sawtooth', 0);
    triggerTone(audio, masterGain, 440.0, 0.28, 0.16, 'sawtooth', 0);
  }

  function speakPa(text: string, locale: LanguageId): void {
    const audio = ensureContext();
    if (audio && masterGain) {
      triggerTone(audio, masterGain, 587.33, 0.22, 0.13, 'sine', 0);
      triggerTone(audio, masterGain, 783.99, 0.28, 0.13, 'sine', 0.2);
    }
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
    update(snapshot: IBusSimulationSnapshot, locale: LanguageId): void {
      if (muted || snapshot.phase !== 'playing') {
        silenceAll();
        return;
      }
      const audio = ensureContext();
      const ev = snapshot.audioEvents;
      const nowMs = performance.now();
      const isUrbino18 = snapshot.selectedVehicle === 'solaris_urbino_18_diesel';
      const isIkarus = snapshot.selectedVehicle === 'ikarus_280';

      if (ev.hornPulse) playTwoToneCityHorn();
      if (ev.radioSquelchPulse && audio && masterGain) {
        playZtmRadioSquelch(audio, masterGain);
      }
      if (ev.absPulse && nowMs - lastAbsMs > 110 && audio && masterGain) {
        lastAbsMs = nowMs;
        playAbsModulatorPulse(audio, masterGain);
      }
      if (ev.curbBumpPulse && audio && masterGain) {
        playTireCurbBump(audio, masterGain);
      }
      if (ev.ikarusShiftPulse && audio && masterGain) {
        playIkarusGearShiftClunk(audio, masterGain, Boolean(ev.ikarusShiftGrind));
      }
      if (ev.ztmValidatorPulse && audio && masterGain) {
        void tryPlayHubSoundpackOneShot(audio, masterGain, 'wtp:passenger:ztm_ticket_validator').then((played) => {
          if (!played && audio && masterGain) playZtmTicketValidatorBeep(audio, masterGain);
        });
      }
      if (ev.passengerStopPulse && audio && masterGain) {
        void tryPlayHubSoundpackOneShot(audio, masterGain, 'wtp:passenger:stop_button_click').then((played) => {
          if (!played && audio && masterGain) playPassengerStopClick(audio, masterGain);
        });
      }
      if (ev.nightCentralAmbientActive && nowMs - lastNightAmbientMs > 6200 && audio && masterGain) {
        lastNightAmbientMs = nowMs;
        void tryPlayHubSoundpackOneShot(audio, masterGain, 'wtp:night:central_gathering_ambient').then((played) => {
          if (!played && audio && masterGain) playNightCentralAmbientPulse(audio, masterGain);
        });
      }
      if (ev.sirenAudioActive && nowMs - lastSirenMs > 390 && audio && masterGain) {
        lastSirenMs = nowMs;
        sirenHigh = !sirenHigh;
        const deltaS = snapshot.cityEvents.emergencyVehicleSM - snapshot.sM;
        const doppler = deltaS < 0 ? 1.08 : 0.94;
        playDopplerSirenPulse(audio, masterGain, ev.sirenKind ?? 'ambulance', sirenHigh, doppler);
      }
      if (ev.stopRequestBellPulse && audio && masterGain) {
        triggerTone(audio, masterGain, 1174.66, 0.25, 0.16, 'sine', 0);
      }
      if (ev.kneelingHissPulse && audio && masterGain) {
        if (isIkarus) {
          void tryPlayHubSoundpackOneShot(audio, masterGain, 'bus:ikarus_280:folding_door_hiss').then((played) => {
            if (!played && audio && masterGain) {
              triggerTone(audio, masterGain, 740, 0.28, 0.08, 'sawtooth', 0);
            }
          });
        } else {
          triggerTone(audio, masterGain, 920, 0.35, 0.08, 'sawtooth', 0);
        }
      }
      if (ev.zfGearShiftPulse && audio && masterGain) {
        void tryPlayHubSoundpackOneShot(audio, masterGain, 'bus:solaris_urbino_18:diesel_accel_loop').then(
          (played) => {
            if (!played && audio && masterGain) {
              triggerTone(audio, masterGain, 145, 0.09, 0.09, 'sawtooth', 0);
            }
          },
        );
      }
      if (ev.antiJackknifeAlarmActive && nowMs - lastReverseBeepMs > 320 && audio && masterGain) {
        lastReverseBeepMs = nowMs;
        triggerTone(audio, masterGain, 1840, 0.16, 0.15, 'square', 0);
      }
      if (ev.doorWarningBeepPulse && audio && masterGain) {
        if (isIkarus) {
          void tryPlayHubSoundpackOneShot(audio, masterGain, 'bus:ikarus_280:folding_door_hiss').then((played) => {
            if (!played && audio && masterGain) {
              triggerTone(audio, masterGain, 840, 0.16, 0.09, 'triangle', 0);
            }
          });
        } else {
          triggerTone(audio, masterGain, 1980, 0.18, 0.12, 'square', 0);
          triggerTone(audio, masterGain, 1980, 0.18, 0.12, 'square', 0.24);
        }
      }
      if (ev.blinkerTickActive && nowMs - lastBlinkerMs > 420 && audio && masterGain) {
        lastBlinkerMs = nowMs;
        blinkerToggle = !blinkerToggle;
        triggerTone(audio, masterGain, blinkerToggle ? 1420 : 1080, 0.03, 0.09, 'triangle', 0);
      }
      if (ev.reverseBeeperActive && nowMs - lastReverseBeepMs > 580 && audio && masterGain) {
        lastReverseBeepMs = nowMs;
        triggerTone(audio, masterGain, 1280, 0.22, 0.13, 'square', 0);
      }
      if (ev.paAnnouncementId !== lastPaId) {
        lastPaId = ev.paAnnouncementId;
        const msg = locale === 'en' ? ev.paAnnouncementTextEn : ev.paAnnouncementTextPl;
        if (msg) speakPa(msg, locale);
      }
      if (audio && inverterOsc && inverterGain && turboOsc && turboGain && cobbleOsc && cobbleGain && fanGain) {
        if (isIkarus) {
          inverterOsc.type = 'sawtooth';
          const rpmNorm = Math.max(0, (snapshot.engineRpm - 600) / 1850);
          const dieselFreq = snapshot.engineRunning ? 42 + rpmNorm * 92 : 24;
          const dieselGain = snapshot.engineRunning ? 0.048 + rpmNorm * 0.068 : 0;
          inverterOsc.frequency.setTargetAtTime(dieselFreq, audio.currentTime, 0.05);
          inverterGain.gain.setTargetAtTime(dieselGain, audio.currentTime, 0.05);

          // Iconic howling Rába planetary rear axle whine proportional to vehicle speed
          const speedNorm = Math.min(1, Math.abs(snapshot.speedKmh) / 68);
          turboOsc.type = 'triangle';
          const axleFreq = 290 + speedNorm * 1380;
          const axleGain = snapshot.engineRunning && Math.abs(snapshot.speedKmh) > 4 ? speedNorm * 0.042 : 0;
          turboOsc.frequency.setTargetAtTime(axleFreq, audio.currentTime, 0.05);
          turboGain.gain.setTargetAtTime(axleGain, audio.currentTime, 0.05);
        } else if (isUrbino18) {
          inverterOsc.type = 'sawtooth';
          const rpmNorm = Math.max(0, (snapshot.engineRpm - 600) / 1600);
          const dieselFreq = snapshot.engineRunning ? 54 + rpmNorm * 115 : 30;
          const dieselGain = snapshot.engineRunning ? 0.032 + rpmNorm * 0.055 : 0;
          inverterOsc.frequency.setTargetAtTime(dieselFreq, audio.currentTime, 0.05);
          inverterGain.gain.setTargetAtTime(dieselGain, audio.currentTime, 0.05);

          turboOsc.type = 'sine';
          const turboFreq = 1150 + rpmNorm * 1650;
          const turboVol = snapshot.engineRunning && snapshot.throttleInput > 0.15 ? rpmNorm * 0.035 : 0;
          turboOsc.frequency.setTargetAtTime(turboFreq, audio.currentTime, 0.05);
          turboGain.gain.setTargetAtTime(turboVol, audio.currentTime, 0.05);
        } else {
          inverterOsc.type = 'triangle';
          const speedNorm = Math.min(1, Math.abs(snapshot.speedKmh) / 65);
          const powerNorm = Math.min(1, Math.abs(snapshot.powerKw) / 240);
          const freq = ev.chargerFanActive ? 220 : 125 + speedNorm * 410 + (snapshot.powerKw < 0 ? 55 : 0);
          const gain = ev.chargerFanActive
            ? 0.045
            : Math.abs(snapshot.speedKmh) > 0.5
              ? powerNorm * 0.075 + speedNorm * 0.03
              : 0;
          inverterOsc.frequency.setTargetAtTime(freq, audio.currentTime, 0.05);
          inverterGain.gain.setTargetAtTime(gain, audio.currentTime, 0.05);
          turboGain.gain.setTargetAtTime(0, audio.currentTime, 0.05);
        }
        cobbleGain.gain.setTargetAtTime(ev.cobbleRumbleLevel * 0.065, audio.currentTime, 0.06);
        fanGain.gain.setTargetAtTime(ev.defoggerFanActive ? 0.015 : 0, audio.currentTime, 0.08);
      }
    },
    triggerManualHorn: playTwoToneCityHorn,
    triggerRadioSquelch(): void {
      const audio = ensureContext();
      if (audio && masterGain) playZtmRadioSquelch(audio, masterGain);
    },
    setMuted(nextMuted: boolean): void {
      muted = nextMuted;
      if (ctx && masterGain) masterGain.gain.setValueAtTime(muted ? 0 : 0.28, ctx.currentTime);
    },
    isMuted: () => muted,
    dispose(): void {
      sharedAudioBus.unregisterActiveEndpoint('buses');
      silenceAll();
      if (ctx) {
        void ctx.close().catch(() => undefined);
        ctx = null;
      }
    },
  };
}
