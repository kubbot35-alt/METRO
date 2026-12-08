export interface IPrebuiltNoiseBuffers {
  readonly pink: AudioBuffer;
  readonly brown: AudioBuffer;
  readonly stationReverbIr: AudioBuffer;
}

export interface IPaLoudspeakerDspChain {
  readonly input: GainNode;
  readonly output: GainNode;
}

export interface ICabRadioDspChain {
  readonly input: GainNode;
  readonly output: GainNode;
  readonly carrierGain: GainNode;
  readonly carrierSource: AudioBufferSourceNode;
}

function buildPinkNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * durationSec);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
  for (let i = 0; i < len; i += 1) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
    b6 = white * 0.115926;
  }
  return buffer;
}

function buildBrownNoiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * durationSec);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i += 1) {
    const white = Math.random() * 2 - 1;
    last = (last + 0.02 * white) / 1.02;
    data[i] = Math.max(-1, Math.min(1, last * 3.4));
  }
  return buffer;
}

function buildStationHallImpulseResponse(ctx: AudioContext, durationSec = 1.65): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * durationSec);
  const buffer = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch += 1) {
    const data = buffer.getChannelData(ch);
    for (let i = 0; i < len; i += 1) {
      const t = i / len;
      const decay = Math.pow(1 - t, 2.65);
      const earlyTap = i === Math.floor(ctx.sampleRate * 0.032) || i === Math.floor(ctx.sampleRate * 0.071) ? 0.45 : 0;
      data[i] = ((Math.random() * 2 - 1) * decay * 0.55) + earlyTap * (ch === 0 ? 1 : -0.8);
    }
  }
  return buffer;
}

function createSubtleSaturationCurve(amount = 6): Float32Array<ArrayBuffer> {
  const samples = 256;
  const curve = new Float32Array(new ArrayBuffer(samples * 4));
  for (let i = 0; i < samples; i += 1) {
    const x = (i * 2) / samples - 1;
    curve[i] = ((3 + amount) * x * 20 * (Math.PI / 180)) / (Math.PI + amount * Math.abs(x));
  }
  return curve;
}

export function createPrebuiltNoiseBuffers(ctx: AudioContext): IPrebuiltNoiseBuffers {
  return {
    pink: buildPinkNoiseBuffer(ctx, 2.4),
    brown: buildBrownNoiseBuffer(ctx, 2.4),
    stationReverbIr: buildStationHallImpulseResponse(ctx, 1.55),
  };
}

export function buildStationPaDspChain(
  ctx: AudioContext,
  destination: AudioNode,
  stationReverbIr: AudioBuffer,
): IPaLoudspeakerDspChain {
  const input = ctx.createGain();
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 350;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 3200;
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -16;
  comp.ratio.value = 4;
  const shaper = ctx.createWaveShaper();
  shaper.curve = createSubtleSaturationCurve(5);
  const convolver = ctx.createConvolver();
  convolver.buffer = stationReverbIr;
  const dry = ctx.createGain();
  dry.gain.value = 0.78;
  const wet = ctx.createGain();
  wet.gain.value = 0.36;
  const output = ctx.createGain();
  input.connect(hp);
  hp.connect(lp);
  lp.connect(comp);
  comp.connect(shaper);
  shaper.connect(dry);
  shaper.connect(convolver);
  convolver.connect(wet);
  dry.connect(output);
  wet.connect(output);
  output.connect(destination);
  return { input, output };
}

export function buildCabRadioDspChain(
  ctx: AudioContext,
  destination: AudioNode,
  pinkBuffer: AudioBuffer,
): ICabRadioDspChain {
  const input = ctx.createGain();
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 500;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 2600;
  const output = ctx.createGain();
  input.connect(hp);
  hp.connect(lp);
  lp.connect(output);
  output.connect(destination);
  const carrierSource = ctx.createBufferSource();
  carrierSource.buffer = pinkBuffer;
  carrierSource.loop = true;
  const carrierGain = ctx.createGain();
  carrierGain.gain.value = 0;
  carrierSource.connect(carrierGain);
  carrierGain.connect(hp);
  carrierSource.start();
  return { input, output, carrierGain, carrierSource };
}

export function playAirDryerPurgeHiss(
  ctx: AudioContext | null,
  destination: AudioNode | null,
  pinkBuffer: AudioBuffer | null,
): void {
  if (!ctx || !destination || !pinkBuffer) return;
  const now = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = pinkBuffer;
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(2800, now);
  bp.frequency.exponentialRampToValueAtTime(1100, now + 0.32);
  bp.Q.value = 1.4;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.001, now);
  g.gain.linearRampToValueAtTime(0.32, now + 0.015);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
  src.connect(bp);
  bp.connect(g);
  g.connect(destination);
  src.start(now);
  src.stop(now + 0.36);
}

export function playSeria81CamshaftClack(ctx: AudioContext | null, destination: AudioNode | null): void {
  if (!ctx || !destination) return;
  const now = ctx.currentTime;
  for (let i = 0; i < 2; i += 1) {
    const t = now + i * 0.055;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(i === 0 ? 195 : 155, t);
    osc.frequency.exponentialRampToValueAtTime(62, t + 0.042);
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.048);
    osc.connect(g);
    g.connect(destination);
    osc.start(t);
    osc.stop(t + 0.052);
  }
}

export function playSpringBrakeLockClank(ctx: AudioContext | null, destination: AudioNode | null): void {
  if (!ctx || !destination) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(140, now);
  osc.frequency.exponentialRampToValueAtTime(42, now + 0.16);
  g.gain.setValueAtTime(0.24, now);
  g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
  osc.connect(g);
  g.connect(destination);
  osc.start(now);
  osc.stop(now + 0.2);
}

export function playRadioDoubleSquelch(ctx: AudioContext | null, radioChain: ICabRadioDspChain | null): void {
  if (!ctx || !radioChain) return;
  const now = ctx.currentTime;
  radioChain.carrierGain.gain.setValueAtTime(0.032, now);
  radioChain.carrierGain.gain.setValueAtTime(0, now + 0.42);
  [0, 0.36].forEach((offset, idx) => {
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = idx === 0 ? 1420 : 1180;
    g.gain.setValueAtTime(0.11, now + offset);
    g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.055);
    osc.connect(g);
    g.connect(radioChain.input);
    osc.start(now + offset);
    osc.stop(now + offset + 0.06);
  });
}

export function playGeometryRailJointClatter(
  ctx: AudioContext | null,
  speedKmh: number,
  loudness: number,
  destination: AudioNode | null,
): void {
  if (!ctx || !destination || loudness <= 0.02) return;
  const speedMs = Math.max(1.5, speedKmh / 3.6);
  const axleDelay = Math.max(0.055, Math.min(0.45, 2.1 / speedMs));
  const now = ctx.currentTime;
  [0, axleDelay].forEach((offset, idx) => {
    const t = now + offset;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(idx === 0 ? 128 : 108, t);
    osc.frequency.exponentialRampToValueAtTime(44, t + 0.065);
    g.gain.setValueAtTime(Math.min(0.22, loudness * 0.19), t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.075);
    osc.connect(g);
    g.connect(destination);
    osc.start(t);
    osc.stop(t + 0.08);
  });
}
