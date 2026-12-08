import { computeBogieJointPulseDelaysSec } from '../domain/audioSynthesisMath';

export function playTone(
  ctx: AudioContext | null,
  freq: number,
  durationSec: number,
  volume: number,
  type: OscillatorType,
  delaySec: number,
  destination: AudioNode | null,
): void {
  if (!ctx || !destination) return;
  const start = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + durationSec);
  osc.connect(gain);
  gain.connect(destination);
  osc.start(start);
  osc.stop(start + durationSec + 0.01);
}

export function playNoiseBurst(
  ctx: AudioContext | null,
  durationSec: number,
  cutoffHz: number,
  volume: number,
  delaySec: number,
  destination: AudioNode | null,
): void {
  if (!ctx || !destination) return;
  const count = Math.floor(ctx.sampleRate * durationSec);
  const buffer = ctx.createBuffer(1, count, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < count; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / count);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = cutoffHz;
  const gain = ctx.createGain();
  gain.gain.value = volume;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(destination);
  source.start(ctx.currentTime + delaySec);
}

export function playDoorCloseBeeps(
  ctx: AudioContext | null,
  sipBus: AudioNode | null,
  trainBus: AudioNode | null,
  trainModelId?: string,
): void {
  if (trainModelId === 'seria81') {
    // Seria 81: głośny brzęczyk elektromechaniczny + ciężkie syknięcie pneumatyki
    playTone(ctx, 620, 0.22, 0.19, 'sawtooth', 0.0, sipBus);
    playTone(ctx, 685, 0.22, 0.14, 'square', 0.0, sipBus);
    playTone(ctx, 620, 0.24, 0.19, 'sawtooth', 0.28, sipBus);
    playTone(ctx, 685, 0.24, 0.14, 'square', 0.28, sipBus);
    playNoiseBurst(ctx, 0.44, 1480, 0.16, 0.48, trainBus);
    playTone(ctx, 66, 0.11, 0.15, 'sine', 0.84, trainBus);
    return;
  }
  if (trainModelId === 'alstom') {
    // Alstom Metropolis 98B: charakterystyczny potrójny sygnał ostrzegawczy + płynne zasunięcie drzwi
    playTone(ctx, 1180, 0.12, 0.15, 'triangle', 0.0, sipBus);
    playTone(ctx, 1180, 0.12, 0.15, 'triangle', 0.21, sipBus);
    playTone(ctx, 1180, 0.15, 0.15, 'triangle', 0.42, sipBus);
    playNoiseBurst(ctx, 0.34, 1120, 0.12, 0.52, trainBus);
    playTone(ctx, 72, 0.09, 0.11, 'sine', 0.82, trainBus);
    return;
  }
  // Škoda Varsovia & Siemens Inspiro: nowoczesny rytmiczny sygnał harmoniczny
  playTone(ctx, 880, 0.095, 0.13, 'sine', 0.0, sipBus);
  playTone(ctx, 1046.5, 0.085, 0.11, 'triangle', 0.0, sipBus);
  playTone(ctx, 880, 0.095, 0.13, 'sine', 0.17, sipBus);
  playTone(ctx, 1046.5, 0.085, 0.11, 'triangle', 0.17, sipBus);
  playTone(ctx, 880, 0.11, 0.13, 'sine', 0.34, sipBus);
  playTone(ctx, 1046.5, 0.1, 0.11, 'triangle', 0.34, sipBus);
  playNoiseBurst(ctx, 0.28, 920, 0.09, 0.46, trainBus);
  playTone(ctx, 78, 0.08, 0.095, 'sine', 0.7, trainBus);
}

export function playContactorClick(ctx: AudioContext | null, bus: AudioNode | null): void {
  playNoiseBurst(ctx, 0.032, 2150, 0.12, 0, bus);
  playTone(ctx, 240, 0.035, 0.105, 'square', 0, bus);
  playTone(ctx, 132, 0.044, 0.085, 'triangle', 0.024, bus);
  playNoiseBurst(ctx, 0.02, 1480, 0.065, 0.03, bus);
}

export function playRailJointTaDam(ctx: AudioContext | null, speedKmh: number, bus: AudioNode | null): void {
  const speedRatio = Math.max(0.18, Math.min(1, speedKmh / 80));
  const delays = computeBogieJointPulseDelaysSec(speedKmh);
  const vol = 0.042 + speedRatio * 0.062;
  delays.forEach((delaySec, idx) => {
    const isSecondAxle = idx % 2 === 1;
    const isRearBogie = idx >= 2;
    const scale = isRearBogie ? 0.72 : 1.0;
    const cutoff = (isSecondAxle ? 275 : 345) + speedRatio * 180;
    playNoiseBurst(ctx, isSecondAxle ? 0.052 : 0.044, cutoff, vol * scale * (isSecondAxle ? 1.0 : 0.85), delaySec, bus);
    playTone(ctx, isSecondAxle ? 90 : 114, 0.046, vol * scale * 0.72, 'triangle', delaySec, bus);
  });
}

export function playTurnoutThud(ctx: AudioContext | null, speedKmh: number, bus: AudioNode | null): void {
  const vol = 0.09 + Math.max(0.25, Math.min(1, speedKmh / 75)) * 0.08;
  const gap = Math.max(0.065, Math.min(0.16, 2.7 / Math.max(16, speedKmh)));
  playNoiseBurst(ctx, 0.075, 240, vol, 0, bus);
  playTone(ctx, 74, 0.07, vol * 0.9, 'sine', 0, bus);
  playNoiseBurst(ctx, 0.085, 210, vol * 1.08, gap, bus);
  playTone(ctx, 64, 0.08, vol, 'sine', gap, bus);
}

export function playAtpAlarm(ctx: AudioContext | null, bus: AudioNode | null): void {
  playTone(ctx, 1120, 0.12, 0.18, 'sawtooth', 0.0, bus);
  playTone(ctx, 840, 0.12, 0.18, 'sawtooth', 0.14, bus);
  playTone(ctx, 1120, 0.18, 0.18, 'sawtooth', 0.28, bus);
  playNoiseBurst(ctx, 0.45, 1400, 0.11, 0.05, bus);
}

export function playRadioSquelch(ctx: AudioContext | null, bus: AudioNode | null): void {
  playNoiseBurst(ctx, 0.14, 2400, 0.14, 0.0, bus);
  playTone(ctx, 1750, 0.055, 0.09, 'sine', 0.06, bus);
  playNoiseBurst(ctx, 0.11, 1900, 0.11, 0.15, bus);
}

export function playRadioRogerBeep(ctx: AudioContext | null, bus: AudioNode | null): void {
  playTone(ctx, 1180, 0.065, 0.12, 'triangle', 0.0, bus);
  playTone(ctx, 1580, 0.095, 0.13, 'triangle', 0.075, bus);
  playNoiseBurst(ctx, 0.05, 2200, 0.06, 0.16, bus);
}

export function playPaChime(ctx: AudioContext | null, target: AudioNode | null): void {
  if (!ctx || !target) return;
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = 1480;
  band.Q.value = 1.25;
  const echo = ctx.createDelay(0.4);
  echo.delayTime.value = 0.14;
  const fb = ctx.createGain();
  fb.gain.value = 0.34;
  const out = ctx.createGain();
  out.gain.value = 0.95;
  band.connect(out);
  band.connect(echo);
  echo.connect(fb);
  fb.connect(echo);
  echo.connect(out);
  out.connect(target);
  playNoiseBurst(ctx, 0.04, 1800, 0.06, 0.0, out);
  playTone(ctx, 587.33, 0.13, 0.15, 'triangle', 0.02, band);
  playTone(ctx, 739.99, 0.14, 0.15, 'triangle', 0.15, band);
  playTone(ctx, 880.0, 0.24, 0.16, 'sine', 0.28, band);
}

export function playWarsawSipGong(ctx: AudioContext | null, target: AudioNode | null): void {
  if (!ctx || !target) return;
  // Characteristic Warsaw Metro SIP two-tone chime: warm G5 (783.99 Hz) -> E5 (659.25 Hz)
  playTone(ctx, 783.99, 0.22, 0.15, 'sine', 0.0, target);
  playTone(ctx, 1567.98, 0.11, 0.045, 'triangle', 0.0, target);
  playTone(ctx, 659.25, 0.34, 0.16, 'sine', 0.18, target);
  playTone(ctx, 1318.5, 0.16, 0.04, 'triangle', 0.18, target);
}

export function playPassengerBrakeHiss(ctx: AudioContext | null, trainBus: AudioNode | null, alertsBus: AudioNode | null): void {
  playNoiseBurst(ctx, 1.25, 2250, 0.24, 0, trainBus);
  playNoiseBurst(ctx, 0.85, 1180, 0.16, 0.14, trainBus);
  playTone(ctx, 1460, 0.16, 0.16, 'sawtooth', 0.04, alertsBus);
  playTone(ctx, 980, 0.22, 0.15, 'sawtooth', 0.24, alertsBus);
}

export function playPassengerBrakeResolved(ctx: AudioContext | null, trainBus: AudioNode | null, alertsBus: AudioNode | null): void {
  playNoiseBurst(ctx, 0.12, 960, 0.09, 0, trainBus);
  playTone(ctx, 587.33, 0.11, 0.13, 'triangle', 0.05, alertsBus);
  playTone(ctx, 783.99, 0.18, 0.14, 'sine', 0.16, alertsBus);
}

export function playSwitchMotorThrow(ctx: AudioContext | null, trainBus: AudioNode | null): void {
  playNoiseBurst(ctx, 0.09, 1380, 0.12, 0.0, trainBus);
  playTone(ctx, 215, 0.24, 0.09, 'sawtooth', 0.02, trainBus);
  playTone(ctx, 310, 0.2, 0.07, 'triangle', 0.05, trainBus);
  playNoiseBurst(ctx, 0.055, 1950, 0.15, 0.24, trainBus);
  playTone(ctx, 118, 0.06, 0.12, 'square', 0.25, trainBus);
}

export function playBogieTurnoutClack(
  ctx: AudioContext | null,
  speedKmh: number,
  isFrontBogie: boolean,
  bus: AudioNode | null,
): void {
  const speedMs = Math.max(2.5, speedKmh / 3.6);
  const axleGapSec = Math.max(0.055, Math.min(0.24, 2.2 / speedMs));
  const speedScale = Math.max(0.35, Math.min(1.15, speedKmh / 48));
  const vol = (isFrontBogie ? 0.115 : 0.082) * speedScale;
  const cutoff = isFrontBogie ? 330 : 215;
  const baseHz = isFrontBogie ? 96 : 68;
  playNoiseBurst(ctx, 0.048, cutoff, vol, 0, bus);
  playTone(ctx, baseHz, 0.052, vol * 0.88, 'triangle', 0, bus);
  playNoiseBurst(ctx, 0.056, cutoff * 0.85, vol * 1.05, axleGapSec, bus);
  playTone(ctx, baseHz * 0.88, 0.058, vol * 0.92, 'sine', axleGapSec, bus);
}
