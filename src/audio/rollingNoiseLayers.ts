import { computeTunnelAeroNoiseProfile } from '../domain/audio4PhysicsMath';
import type { ISimulationSnapshot } from '../domain/types';
import type { IPrebuiltNoiseBuffers } from './audio4DspChains';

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

export interface IDualTunnelAeroNodes {
  readonly pinkSource: AudioBufferSourceNode;
  readonly pinkFilter: BiquadFilterNode;
  readonly pinkGain: GainNode;
  readonly brownSource: AudioBufferSourceNode;
  readonly brownFilter: BiquadFilterNode;
  readonly brownGain: GainNode;
}

function createLoopingBufferSource(ctx: AudioContext, buffer: AudioBuffer): AudioBufferSourceNode {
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
  filter.frequency.value = 185;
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
  const pneu = snapshot.pneumatics;
  if (!pneu || !pneu.compressorActive) {
    nodes.gain.gain.setTargetAtTime(0, now, 0.11);
    return;
  }
  const isPiston = pneu.compressorType === 'piston';
  const pistonPulse = isPiston ? (0.62 + 0.38 * Math.sin(now * 26.5)) : 0.92;
  const baseGain = isPiston ? 0.082 : 0.028;
  nodes.oscLow.frequency.setTargetAtTime(isPiston ? 42 + Math.sin(now * 8.5) * 2.4 : 68, now, 0.06);
  nodes.oscPulse.frequency.setTargetAtTime(isPiston ? 84 : 136, now, 0.06);
  nodes.filter.frequency.setTargetAtTime(isPiston ? 230 : 150, now, 0.08);
  nodes.gain.gain.setTargetAtTime(baseGain * pistonPulse, now, 0.08);
}

export function buildRollingNoiseLayer(
  ctx: AudioContext,
  destination: AudioNode,
  buffers: IPrebuiltNoiseBuffers,
): INoiseLayerNodes {
  const source = createLoopingBufferSource(ctx, buffers.brown);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 160;
  filter.Q.value = 1.15;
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
  const camBoost = snapshot.cameraMode === 'bogie' ? 1.55 : snapshot.cameraMode === 'railfan' ? 1.45 : snapshot.cameraMode === 'exterior' ? 1.25 : 1.0;
  const outdoor = snapshot.trackProfile.outdoorBlend;
  const freq = 95 + speedRatio * 340 + (1 - outdoor) * 45;
  const vol = Math.pow(speedRatio, 1.15) * 0.14 * camBoost * snapshot.trainModel.audio.gainScale;
  nodes.filter.frequency.setTargetAtTime(freq, now, 0.08);
  nodes.gain.gain.setTargetAtTime(vol, now, 0.08);
}

export function buildTunnelAirRushLayer(
  ctx: AudioContext,
  destination: AudioNode,
  buffers: IPrebuiltNoiseBuffers,
): IDualTunnelAeroNodes {
  const pinkSource = createLoopingBufferSource(ctx, buffers.pink);
  const pinkFilter = ctx.createBiquadFilter();
  pinkFilter.type = 'bandpass';
  pinkFilter.frequency.value = 420;
  pinkFilter.Q.value = 0.85;
  const pinkGain = ctx.createGain();
  pinkGain.gain.value = 0;
  pinkSource.connect(pinkFilter);
  pinkFilter.connect(pinkGain);
  pinkGain.connect(destination);
  pinkSource.start();

  const brownSource = createLoopingBufferSource(ctx, buffers.brown);
  const brownFilter = ctx.createBiquadFilter();
  brownFilter.type = 'lowpass';
  brownFilter.frequency.value = 240;
  const brownGain = ctx.createGain();
  brownGain.gain.value = 0;
  brownSource.connect(brownFilter);
  brownFilter.connect(brownGain);
  brownGain.connect(destination);
  brownSource.start();

  return { pinkSource, pinkFilter, pinkGain, brownSource, brownFilter, brownGain };
}

export function updateTunnelAirRush(
  nodes: IDualTunnelAeroNodes,
  snapshot: ISimulationSnapshot,
  now: number,
  customTunnelActive = false,
): void {
  const inStation = Math.abs(snapshot.currentStation.distanceToTargetM) < 72;
  const aero = computeTunnelAeroNoiseProfile(snapshot.kinematics.speedKmh, snapshot.trackProfile.outdoorBlend, inStation);
  const scale = customTunnelActive ? 0.35 : 1.0;
  const sanderOn = snapshot.weather.sanderActive;
  const sanderVol = sanderOn ? 0.075 : 0;
  nodes.pinkFilter.frequency.setTargetAtTime(sanderOn ? 1620 : aero.pinkFilterHz, now, 0.07);
  nodes.pinkGain.gain.setTargetAtTime(aero.pinkGain * scale + sanderVol, now, 0.07);
  nodes.brownFilter.frequency.setTargetAtTime(aero.brownFilterHz, now, 0.07);
  nodes.brownGain.gain.setTargetAtTime(aero.brownGain * scale, now, 0.07);
}

export function buildRainNoiseLayer(
  ctx: AudioContext,
  destination: AudioNode,
  buffers: IPrebuiltNoiseBuffers,
): INoiseLayerNodes {
  const source = createLoopingBufferSource(ctx, buffers.pink);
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
