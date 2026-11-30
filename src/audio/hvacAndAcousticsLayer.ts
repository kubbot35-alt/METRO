import { computeCabHvacGain } from '../domain/audioSynthesisMath';
import type { ISimulationSnapshot } from '../domain/types';
import { playNoiseBurst, playTone } from './oneShotMechanicalSounds';

export interface ICabHvacLayerNodes {
  readonly source: AudioBufferSourceNode;
  readonly filter: BiquadFilterNode;
  readonly gain: GainNode;
}

function createPinkishNoiseBuffer(ctx: AudioContext, durationSec = 2.6): AudioBuffer {
  const count = Math.floor(ctx.sampleRate * durationSec);
  const buffer = ctx.createBuffer(1, count, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  for (let i = 0; i < count; i += 1) {
    const white = Math.random() * 2 - 1;
    b0 = 0.997 * b0 + white * 0.029;
    b1 = 0.985 * b1 + white * 0.032;
    b2 = 0.95 * b2 + white * 0.048;
    data[i] = Math.max(-1, Math.min(1, (b0 + b1 + b2 + white * 0.06) * 0.65));
  }
  return buffer;
}

export function buildCabHvacLayer(ctx: AudioContext, destination: AudioNode): ICabHvacLayerNodes {
  const source = ctx.createBufferSource();
  source.buffer = createPinkishNoiseBuffer(ctx);
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 340;
  filter.Q.value = 0.68;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(destination);
  source.start();
  return { source, filter, gain };
}

export function updateCabHvacLayer(nodes: ICabHvacLayerNodes, snapshot: ISimulationSnapshot, now: number): void {
  const has750v = snapshot.coldDark.thirdRail750vOn && !snapshot.powerOutage?.active;
  const target = computeCabHvacGain(has750v, snapshot.cameraMode);
  const freq = snapshot.trainModel.id === 'seria81' ? 280 : snapshot.trainModel.id === 'varsovia' ? 385 : 340;
  nodes.filter.frequency.setTargetAtTime(freq, now, 0.25);
  nodes.gain.gain.setTargetAtTime(target, now, 0.35);
}

export function playColdDarkBatteryClick(ctx: AudioContext | null, bus: AudioNode | null): void {
  playNoiseBurst(ctx, 0.025, 2200, 0.09, 0, bus);
  playTone(ctx, 420, 0.045, 0.08, 'triangle', 0.015, bus);
  playTone(ctx, 640, 0.075, 0.06, 'sine', 0.065, bus);
}

export function playColdDarkBreakerThump(ctx: AudioContext | null, trainBus: AudioNode | null, alertsBus: AudioNode | null): void {
  playNoiseBurst(ctx, 0.09, 620, 0.19, 0, trainBus);
  playTone(ctx, 72, 0.14, 0.2, 'triangle', 0, trainBus);
  playTone(ctx, 185, 0.28, 0.085, 'sawtooth', 0.06, trainBus);
  playTone(ctx, 370, 0.32, 0.06, 'sine', 0.14, alertsBus);
}

export function playColdDarkBrakeTestHiss(ctx: AudioContext | null, trainBus: AudioNode | null): void {
  playNoiseBurst(ctx, 0.92, 1650, 0.17, 0, trainBus);
  playNoiseBurst(ctx, 0.55, 980, 0.11, 0.28, trainBus);
  playTone(ctx, 118, 0.09, 0.09, 'sine', 0.78, trainBus);
}

export function playColdDarkReadyChime(ctx: AudioContext | null, alertsBus: AudioNode | null): void {
  playTone(ctx, 523.25, 0.12, 0.12, 'triangle', 0, alertsBus);
  playTone(ctx, 659.25, 0.12, 0.12, 'triangle', 0.11, alertsBus);
  playTone(ctx, 783.99, 0.22, 0.14, 'sine', 0.22, alertsBus);
}
