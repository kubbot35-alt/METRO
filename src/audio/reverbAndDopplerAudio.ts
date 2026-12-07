import { isInsideConnectorTunnel } from '../domain/connectorRouteSpec';
import {
  computeEnvironmentReverbMix,
  computeProceduralImpulseResponse,
  type IPassingAiDopplerParams,
} from '../domain/spatialAcousticsMath';
import type { ISimulationSnapshot } from '../domain/types';
import { playNoiseBurst, playTone } from './oneShotMechanicalSounds';

export interface ISpatialReverbBus {
  readonly input: GainNode;
  readonly dryGain: GainNode;
  readonly tunnelWetGain: GainNode;
  readonly stationWetGain: GainNode;
  readonly wetGain: GainNode;
  readonly feedbackGain: GainNode;
}

function createImpulseBuffer(ctx: AudioContext, profile: 'tunnel' | 'station'): AudioBuffer {
  const ir = computeProceduralImpulseResponse(ctx.sampleRate, profile);
  const buffer = ctx.createBuffer(2, ir.length, ctx.sampleRate);
  buffer.getChannelData(0).set(ir);
  const right = buffer.getChannelData(1);
  for (let i = 0; i < ir.length; i += 1) {
    right[i] = ir[Math.max(0, i - 17)] * (i % 2 === 0 ? 0.94 : -0.94);
  }
  return buffer;
}

export function buildSpatialReverbBus(ctx: AudioContext, destination: AudioNode): ISpatialReverbBus {
  const input = ctx.createGain();
  input.gain.value = 1.0;

  const dryGain = ctx.createGain();
  dryGain.gain.value = 0.92;
  input.connect(dryGain);
  dryGain.connect(destination);

  const tunnelWetGain = ctx.createGain();
  tunnelWetGain.gain.value = 0.24;
  const stationWetGain = ctx.createGain();
  stationWetGain.gain.value = 0.08;
  const feedbackGain = ctx.createGain();
  feedbackGain.gain.value = 0.22;

  try {
    const tunnelConv = ctx.createConvolver();
    tunnelConv.buffer = createImpulseBuffer(ctx, 'tunnel');
    const tunnelTone = ctx.createBiquadFilter();
    tunnelTone.type = 'lowpass';
    tunnelTone.frequency.value = 2200;

    const stationConv = ctx.createConvolver();
    stationConv.buffer = createImpulseBuffer(ctx, 'station');
    const stationTone = ctx.createBiquadFilter();
    stationTone.type = 'bandpass';
    stationTone.frequency.value = 1450;
    stationTone.Q.value = 0.55;

    input.connect(tunnelConv);
    tunnelConv.connect(tunnelTone);
    tunnelTone.connect(tunnelWetGain);
    tunnelWetGain.connect(destination);

    input.connect(stationConv);
    stationConv.connect(stationTone);
    stationTone.connect(stationWetGain);
    stationWetGain.connect(destination);
  } catch {
    // Fallback gracefully if ConvolverNode is unavailable in a minimal audio context
  }

  return {
    input,
    dryGain,
    tunnelWetGain,
    stationWetGain,
    wetGain: tunnelWetGain,
    feedbackGain,
  };
}

export function updateSpatialReverbBus(
  bus: ISpatialReverbBus,
  snapshot: ISimulationSnapshot,
  now: number,
): void {
  const inConnector = isInsideConnectorTunnel(
    snapshot.line.id,
    snapshot.stations,
    snapshot.kinematics.positionM,
  );
  const distToStation = Math.abs(snapshot.currentStation.distanceToTargetM);
  const mix = computeEnvironmentReverbMix(
    snapshot.trackProfile.outdoorBlend,
    distToStation,
    inConnector,
  );
  const viewScale = snapshot.cameraMode === 'interior' ? 1.15 : 1.0;
  bus.dryGain.gain.setTargetAtTime(mix.dryGain, now, 0.14);
  bus.tunnelWetGain.gain.setTargetAtTime(mix.tunnelWet * viewScale, now, 0.14);
  bus.stationWetGain.gain.setTargetAtTime(mix.stationWet * viewScale, now, 0.14);
}

function playAerodynamicPressureThump(
  ctx: AudioContext,
  destination: AudioNode,
  now: number,
  gainScale: number,
): void {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(72, now);
  osc.frequency.exponentialRampToValueAtTime(34, now + 0.26);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.36 * gainScale, now + 0.032);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
  osc.connect(gain);
  gain.connect(destination);
  osc.start(now);
  osc.stop(now + 0.32);
}

export function playPassingAiDopplerAndThump(
  ctx: AudioContext,
  destination: AudioNode,
  params: IPassingAiDopplerParams,
): void {
  const now = ctx.currentTime;
  const dur = params.passDurationSec;
  const outNode: AudioNode = typeof ctx.createStereoPanner === 'function'
    ? (() => {
        const panner = ctx.createStereoPanner();
        panner.pan.setValueAtTime(params.panStart, now);
        panner.pan.linearRampToValueAtTime(params.panEnd, now + dur);
        panner.connect(destination);
        return panner;
      })()
    : destination;

  const whooshGain = Math.min(1.25, 0.55 + params.combinedSpeedKmh / 140);
  const thumpGain = Math.min(1.2, 0.65 + Math.max(0, params.combinedSpeedKmh - 60) / 110);
  if (params.pressureThumpEligible) {
    playAerodynamicPressureThump(ctx, outNode, now + 0.02, thumpGain);
  }

  const count = Math.max(1024, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, count, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < count; i += 1) {
    const t = i / count;
    const carRipples = 0.84 + 0.16 * Math.sin(t * Math.PI * 12);
    data[i] = (Math.random() * 2 - 1) * Math.sin(t * Math.PI) * carRipples;
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = 1.45;
  filter.frequency.setValueAtTime(260, now);
  filter.frequency.exponentialRampToValueAtTime(1320, now + dur * 0.24);
  filter.frequency.exponentialRampToValueAtTime(145, now + dur);
  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.01, now);
  noiseGain.gain.linearRampToValueAtTime(0.36 * whooshGain, now + dur * 0.22);
  noiseGain.gain.linearRampToValueAtTime(0.24 * whooshGain, now + dur * 0.72);
  noiseGain.gain.exponentialRampToValueAtTime(0.002, now + dur);
  source.connect(filter);
  filter.connect(noiseGain);
  noiseGain.connect(outNode);
  source.start(now);

  const osc = ctx.createOscillator();
  const toneGain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(params.dopplerStartHz, now + 0.02);
  osc.frequency.exponentialRampToValueAtTime(params.dopplerEndHz, now + dur * 0.94);
  toneGain.gain.setValueAtTime(0.001, now + 0.02);
  toneGain.gain.linearRampToValueAtTime(0.18 * whooshGain, now + dur * 0.22);
  toneGain.gain.exponentialRampToValueAtTime(0.001, now + dur * 0.96);
  osc.connect(toneGain);
  toneGain.connect(outNode);
  osc.start(now + 0.02);
  osc.stop(now + dur);
}

export function playWsArcTripSound(
  ctx: AudioContext | null,
  trainBus: AudioNode | null,
  alertsBus: AudioNode | null,
): void {
  playNoiseBurst(ctx, 0.14, 4600, 0.26, 0.0, trainBus);
  playNoiseBurst(ctx, 0.18, 2200, 0.22, 0.04, trainBus);
  playTone(ctx, 165, 0.12, 0.24, 'sawtooth', 0.0, trainBus);
  playTone(ctx, 78, 0.16, 0.26, 'square', 0.05, trainBus);
  playTone(ctx, 1320, 0.11, 0.16, 'sawtooth', 0.08, alertsBus);
  playTone(ctx, 880, 0.16, 0.15, 'sawtooth', 0.21, alertsBus);
}

export function playWsBreakerCloseClunk(
  ctx: AudioContext | null,
  trainBus: AudioNode | null,
): void {
  playNoiseBurst(ctx, 0.075, 1180, 0.24, 0.0, trainBus);
  playTone(ctx, 110, 0.095, 0.28, 'triangle', 0.0, trainBus);
  playTone(ctx, 64, 0.14, 0.24, 'sine', 0.025, trainBus);
  playNoiseBurst(ctx, 0.04, 2400, 0.14, 0.055, trainBus);
}
