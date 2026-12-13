import type { ITramSimulationSnapshot } from '../physics/tramPhysicsTypes';
import type { TramVehicleId } from '../routes/tramRouteTypes';

export interface ITramContinuousVoiceBank {
  update(snapshot: ITramSimulationSnapshot): void;
  silence(): void;
}

function createNoiseBuffer(audio: AudioContext): AudioBuffer {
  const len = Math.floor(audio.sampleRate * 1.5);
  const buffer = audio.createBuffer(1, len, audio.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}

/**
 * Synthesizes an authentic Warsaw tram warning bell strike.
 * Konstal 105Na uses a louder, heavier twin-bell mechanical clapper;
 * Pesa Swing & Hyundai Warsolino use a cleaner high-harmonic electromagnetic gong.
 */
export function playTramBellStrike(
  audio: AudioContext,
  dest: AudioNode,
  vehicleId: TramVehicleId,
  intensity = 1,
): void {
  const now = audio.currentTime;
  const is105 = vehicleId === 'konstal_105na';
  const partials = is105 ? [1180, 2490, 3810, 5120] : [1390, 2890, 4340];
  const baseAmp = (is105 ? 0.21 : 0.16) * intensity;
  const decay = is105 ? 0.42 : 0.34;

  for (let i = 0; i < partials.length; i += 1) {
    const osc = audio.createOscillator();
    const g = audio.createGain();
    osc.type = i === 0 ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(partials[i], now);
    g.gain.setValueAtTime(baseAmp / (i * 0.65 + 1), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + decay);
    osc.connect(g);
    g.connect(dest);
    osc.start(now);
    osc.stop(now + decay + 0.02);
  }
}

/** Heavy electromechanical contactor clack for Konstal 105Na resistor stepping. */
export function playHeavyContactorClack(audio: AudioContext, dest: AudioNode): void {
  const now = audio.currentTime;
  for (const [freq, dur, amp, offset] of [
    [290, 0.032, 0.24, 0],
    [125, 0.055, 0.22, 0.012],
  ] as const) {
    const osc = audio.createOscillator();
    const g = audio.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(freq, now + offset);
    osc.frequency.exponentialRampToValueAtTime(52, now + offset + dur);
    g.gain.setValueAtTime(amp, now + offset);
    g.gain.exponentialRampToValueAtTime(0.001, now + offset + dur + 0.006);
    osc.connect(g);
    g.connect(dest);
    osc.start(now + offset);
    osc.stop(now + offset + dur + 0.012);
  }
}

/** Mechanical wheel-slip chatter pulse when steel wheels break adhesion on grooved street rails. */
export function playWheelSlipChatter(audio: AudioContext, dest: AudioNode): void {
  const now = audio.currentTime;
  const osc = audio.createOscillator();
  const g = audio.createGain();
  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(140, now);
  osc.frequency.exponentialRampToValueAtTime(84, now + 0.07);
  g.gain.setValueAtTime(0.11, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
  osc.connect(g);
  g.connect(dest);
  osc.start(now);
  osc.stop(now + 0.09);
}

/**
 * Continuous procedural Web Audio voice bank for Warsaw trams:
 * IGBT/SiC inverter whine, Konstal 105Na gearbox howl & rotary converter hum,
 * flange squeal, sander hiss, magnetic track-brake grind, and defogger fan.
 */
export function createTramContinuousVoiceBank(
  audio: AudioContext,
  masterGain: GainNode,
): ITramContinuousVoiceBank {
  const igbtOsc = audio.createOscillator();
  igbtOsc.type = 'sawtooth';
  igbtOsc.frequency.value = 180;
  const igbtFilter = audio.createBiquadFilter();
  igbtFilter.type = 'bandpass';
  igbtFilter.frequency.value = 480;
  const igbtGain = audio.createGain();
  igbtGain.gain.value = 0;
  igbtOsc.connect(igbtFilter);
  igbtFilter.connect(igbtGain);
  igbtGain.connect(masterGain);
  igbtOsc.start();

  const harmonicOsc = audio.createOscillator();
  harmonicOsc.type = 'sine';
  harmonicOsc.frequency.value = 540;
  const harmonicGain = audio.createGain();
  harmonicGain.gain.value = 0;
  harmonicOsc.connect(harmonicGain);
  harmonicGain.connect(masterGain);
  harmonicOsc.start();

  const gearboxOsc = audio.createOscillator();
  gearboxOsc.type = 'triangle';
  gearboxOsc.frequency.value = 95;
  const gearboxGain = audio.createGain();
  gearboxGain.gain.value = 0;
  gearboxOsc.connect(gearboxGain);
  gearboxGain.connect(masterGain);
  gearboxOsc.start();

  const converterOsc = audio.createOscillator();
  converterOsc.type = 'triangle';
  converterOsc.frequency.value = 112;
  const converterGain = audio.createGain();
  converterGain.gain.value = 0;
  converterOsc.connect(converterGain);
  converterGain.connect(masterGain);
  converterOsc.start();

  const squealOsc = audio.createOscillator();
  squealOsc.type = 'sine';
  squealOsc.frequency.value = 2680;
  const squealGain = audio.createGain();
  squealGain.gain.value = 0;
  squealOsc.connect(squealGain);
  squealGain.connect(masterGain);
  squealOsc.start();

  const fanOsc = audio.createOscillator();
  fanOsc.type = 'sine';
  fanOsc.frequency.value = 148;
  const fanGain = audio.createGain();
  fanGain.gain.value = 0;
  fanOsc.connect(fanGain);
  fanGain.connect(masterGain);
  fanOsc.start();

  const noiseBuf = createNoiseBuffer(audio);
  const sanderSrc = audio.createBufferSource();
  sanderSrc.buffer = noiseBuf;
  sanderSrc.loop = true;
  const sanderFilter = audio.createBiquadFilter();
  sanderFilter.type = 'highpass';
  sanderFilter.frequency.value = 2600;
  const sanderGain = audio.createGain();
  sanderGain.gain.value = 0;
  sanderSrc.connect(sanderFilter);
  sanderFilter.connect(sanderGain);
  sanderGain.connect(masterGain);
  sanderSrc.start();

  const brakeSrc = audio.createBufferSource();
  brakeSrc.buffer = noiseBuf;
  brakeSrc.loop = true;
  const brakeFilter = audio.createBiquadFilter();
  brakeFilter.type = 'bandpass';
  brakeFilter.frequency.value = 640;
  brakeFilter.Q.value = 1.6;
  const brakeGain = audio.createGain();
  brakeGain.gain.value = 0;
  brakeSrc.connect(brakeFilter);
  brakeFilter.connect(brakeGain);
  brakeGain.connect(masterGain);
  brakeSrc.start();

  const allGains = [igbtGain, harmonicGain, gearboxGain, converterGain, squealGain, fanGain, sanderGain, brakeGain];

  return {
    silence(): void {
      for (const g of allGains) {
        g.gain.setTargetAtTime(0, audio.currentTime, 0.03);
      }
    },
    update(snapshot: ITramSimulationSnapshot): void {
      const ev = snapshot.audioEvents;
      const t = audio.currentTime;
      const is105 = snapshot.selectedVehicle === 'konstal_105na';
      const isWarsolino = snapshot.selectedVehicle === 'hyundai_140n_warsolino';
      const currentRatio = Math.min(1, Math.abs(snapshot.tractionCurrentA) / 540);
      const speedRatio = Math.min(1, snapshot.speedKmh / 65);
      const moving = snapshot.speedKmh > 0.5;

      const igbtFreq = is105
        ? 105 + speedRatio * 440
        : isWarsolino
          ? 360 + speedRatio * 680 + (snapshot.tractionCurrentA < 0 ? 110 : 0)
          : 185 + speedRatio * 460 + (snapshot.tractionCurrentA < 0 ? 80 : 0);
      const igbtTarget = moving ? currentRatio * (is105 ? 0.08 : isWarsolino ? 0.055 : 0.085) + speedRatio * 0.025 : 0;
      igbtOsc.frequency.setTargetAtTime(igbtFreq, t, 0.05);
      igbtFilter.frequency.setTargetAtTime(igbtFreq * 1.8, t, 0.06);
      igbtGain.gain.setTargetAtTime(igbtTarget, t, 0.05);

      // Pesa Swing & Warsolino PWM/SiC inverter upper harmonic whine
      const harmFreq = isWarsolino ? 1180 + speedRatio * 960 : 620 + speedRatio * 740;
      const harmTarget = !is105 && moving ? currentRatio * (isWarsolino ? 0.036 : 0.048) : 0;
      harmonicOsc.frequency.setTargetAtTime(harmFreq, t, 0.05);
      harmonicGain.gain.setTargetAtTime(harmTarget, t, 0.05);

      // Konstal 105Na spur-gearbox transmission whine
      const gbLevel = ev.gearboxWhineLevel ?? 0;
      gearboxOsc.frequency.setTargetAtTime(92 + gbLevel * 380, t, 0.06);
      gearboxGain.gain.setTargetAtTime(is105 && moving ? gbLevel * 0.085 : 0, t, 0.06);

      converterGain.gain.setTargetAtTime(ev.converterHumActive ? (is105 ? 0.042 : 0.016) : 0, t, 0.08);
      squealGain.gain.setTargetAtTime(ev.flangeSquealLevel * (is105 ? 0.095 : isWarsolino ? 0.055 : 0.075), t, 0.06);
      fanGain.gain.setTargetAtTime(ev.defoggerFanActive ? 0.018 : 0, t, 0.08);
      sanderGain.gain.setTargetAtTime(ev.sanderHissActive ? 0.055 : 0, t, 0.04);
      brakeGain.gain.setTargetAtTime(ev.trackBrakeGrindActive ? 0.14 : 0, t, 0.04);
    },
  };
}
