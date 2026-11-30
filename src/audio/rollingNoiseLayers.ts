import type { ISimulationSnapshot } from '../domain/types';

export interface ISeria81CompressorNodes {
  readonly oscLow: OscillatorNode;
  readonly oscPulse: OscillatorNode;
  readonly filter: BiquadFilterNode;
  readonly gain: GainNode;
}

export interface INoiseLayerNodes {
  readonly source: AudioBufferSourceNode;
  readonly filter: BiquadFilterNode;
  readonly gain: GainNode;
}

function createLoopingWhiteNoiseSource(ctx: AudioContext, durationSec = 2.0): AudioBufferSourceNode {
  const frameCount = Math.floor(ctx.sampleRate * durationSec);
  const buffer = ctx.createBuffer(1, frameCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frameCount; i += 1) {
    data[i] = Math.random() * 2 - 1;
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  return source;
}

export function buildSeria81CompressorLayer(ctx: AudioContext, destination: AudioNode): ISeria81CompressorNodes {
  const oscLow = ctx.createOscillator();
  oscLow.type = 'sawtooth';
  oscLow.frequency.value = 46;
  const oscPulse = ctx.createOscillator();
  oscPulse.type = 'triangle';
  oscPulse.frequency.value = 92;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 180;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  oscLow.connect(filter);
  oscPulse.connect(filter);
  filter.connect(gain);
  gain.connect(destination);
  oscLow.start();
  oscPulse.start();
  return { oscLow, oscPulse, filter, gain };
}

export function updateSeria81Compressor(nodes: ISeria81CompressorNodes, snapshot: ISimulationSnapshot, now: number): void {
  const powered = snapshot.coldDark.thirdRail750vOn && !snapshot.powerOutage?.active;
  const isRetro = snapshot.trainModel.id === 'seria81' && powered;
  const atStandstill = snapshot.kinematics.speedKmh < 2.5;
  const cycleOn = atStandstill ? (Math.sin(now * 0.45) > -0.35 ? 1.0 : 0.32) : 0.45;
  const pulse = 0.74 + 0.26 * Math.sin(now * 19.5);
  const targetGain = isRetro ? (atStandstill ? 0.044 : 0.022) * cycleOn * pulse : 0;
  nodes.oscLow.frequency.setTargetAtTime(44 + Math.sin(now * 6.5) * 1.8, now, 0.08);
  nodes.gain.gain.setTargetAtTime(targetGain, now, 0.12);
}

export function buildRollingNoiseLayer(ctx: AudioContext, destination: AudioNode): INoiseLayerNodes {
  const source = createLoopingWhiteNoiseSource(ctx, 2.2);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 160;
  filter.Q.value = 1.2;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(destination);
  source.start();
  return { source, filter, gain };
}

export function updateRollingNoise(nodes: INoiseLayerNodes, snapshot: ISimulationSnapshot, now: number): void {
  const speedRatio = Math.min(1, snapshot.kinematics.speedKmh / 90);
  const bogieBoost = snapshot.cameraMode === 'bogie' ? 1.5 : snapshot.cameraMode === 'exterior' ? 1.2 : 1.0;
  const outdoor = snapshot.trackProfile.outdoorBlend;
  const freq = 95 + speedRatio * 340 + (1 - outdoor) * 45;
  const vol = Math.pow(speedRatio, 1.15) * 0.145 * bogieBoost * snapshot.trainModel.audio.gainScale;
  nodes.filter.frequency.setTargetAtTime(freq, now, 0.08);
  nodes.gain.gain.setTargetAtTime(vol, now, 0.08);
}

export function buildTunnelAirRushLayer(ctx: AudioContext, destination: AudioNode): INoiseLayerNodes {
  const source = createLoopingWhiteNoiseSource(ctx, 2.0);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 420;
  filter.Q.value = 0.9;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(destination);
  source.start();
  return { source, filter, gain };
}

export function updateTunnelAirRush(nodes: INoiseLayerNodes, snapshot: ISimulationSnapshot, now: number): void {
  const speedRatio = Math.min(1, snapshot.kinematics.speedKmh / 90);
  const sanderOn = snapshot.weather.sanderActive;
  const airVol = speedRatio > 0.1 ? Math.pow((speedRatio - 0.1) / 0.9, 1.45) * 0.085 : 0;
  const sanderHissVol = sanderOn ? 0.072 : 0;
  const targetFreq = sanderOn ? 1560 : 240 + speedRatio * 660;
  nodes.filter.frequency.setTargetAtTime(targetFreq, now, 0.06);
  nodes.gain.gain.setTargetAtTime(airVol + sanderHissVol, now, 0.06);
}

export function buildRainNoiseLayer(ctx: AudioContext, destination: AudioNode): INoiseLayerNodes {
  const source = createLoopingWhiteNoiseSource(ctx, 2.4);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 1150;
  filter.Q.value = 0.75;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(destination);
  source.start();
  return { source, filter, gain };
}

export function updateRainNoise(nodes: INoiseLayerNodes, snapshot: ISimulationSnapshot, now: number): void {
  const rain = snapshot.weather.rainIntensity;
  const snow = snapshot.weather.snowIntensity;
  const weatherVol = Math.min(0.11, rain * 0.095 + snow * 0.045);
  nodes.filter.frequency.setTargetAtTime(snow > rain ? 780 : 1240, now, 0.12);
  nodes.gain.gain.setTargetAtTime(weatherVol, now, 0.12);
}
