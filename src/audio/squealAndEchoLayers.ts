import type { ISimulationSnapshot } from '../domain/types';
import {
  buildSpatialReverbBus,
  updateSpatialReverbBus,
  type ISpatialReverbBus,
} from './reverbAndDopplerAudio';

export type ITunnelEchoBus = ISpatialReverbBus;

export interface ICurveFlangeSquealNodes {
  readonly oscA: OscillatorNode;
  readonly oscB: OscillatorNode;
  readonly filter: BiquadFilterNode;
  readonly gain: GainNode;
}

export interface IBrakeSquealNodes {
  readonly osc: OscillatorNode;
  readonly filter: BiquadFilterNode;
  readonly gain: GainNode;
}

export function buildTunnelEchoBus(ctx: AudioContext, destination: AudioNode): ITunnelEchoBus {
  return buildSpatialReverbBus(ctx, destination);
}

export function updateTunnelEcho(bus: ITunnelEchoBus, snapshot: ISimulationSnapshot, now: number): void {
  updateSpatialReverbBus(bus, snapshot, now);
}

export function buildCurveFlangeSquealLayer(ctx: AudioContext, destination: AudioNode): ICurveFlangeSquealNodes {
  const oscA = ctx.createOscillator();
  oscA.type = 'sawtooth';
  oscA.frequency.value = 3240;
  const oscB = ctx.createOscillator();
  oscB.type = 'triangle';
  oscB.frequency.value = 3495;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 3350;
  filter.Q.value = 11.5;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  oscA.connect(filter);
  oscB.connect(filter);
  filter.connect(gain);
  gain.connect(destination);
  oscA.start();
  oscB.start();
  return { oscA, oscB, filter, gain };
}

export function updateCurveFlangeSqueal(nodes: ICurveFlangeSquealNodes, snapshot: ISimulationSnapshot, now: number): void {
  const speedKmh = snapshot.kinematics.speedKmh;
  const absCurv = Math.abs(snapshot.trackProfile.curvatureRadPerM);
  const turnout = snapshot.trackProfile.turnoutSwayFactor;
  const effectiveCurv = Math.max(absCurv, turnout * 0.0028);
  const isTightCurve = effectiveCurv >= 0.0022;
  const minSpeedKmh = isTightCurve ? 8 : 32;
  if (speedKmh <= minSpeedKmh || effectiveCurv < 0.00065) {
    nodes.gain.gain.setTargetAtTime(0, now, 0.08);
    return;
  }
  const speedSpan = isTightCurve ? 16 : 36;
  const speedFactor = Math.min(1, (speedKmh - minSpeedKmh) / speedSpan);
  const curvFactor = Math.min(1.5, (effectiveCurv - 0.00065) / 0.0017);
  const shimmer = Math.sin(now * 14.5) * 52;
  nodes.oscA.frequency.setTargetAtTime(3240 + speedFactor * 260 + shimmer, now, 0.05);
  nodes.oscB.frequency.setTargetAtTime(3510 + speedFactor * 220 - shimmer * 0.7, now, 0.05);
  nodes.filter.frequency.setTargetAtTime(3360 + speedFactor * 240, now, 0.06);
  const gainScale = isTightCurve ? 0.062 : 0.044;
  nodes.gain.gain.setTargetAtTime(speedFactor * curvFactor * gainScale, now, 0.07);
}

export function buildBrakeSquealLayer(ctx: AudioContext, destination: AudioNode): IBrakeSquealNodes {
  const osc = ctx.createOscillator();
  osc.type = 'sawtooth';
  osc.frequency.value = 2680;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 2720;
  filter.Q.value = 14;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  osc.connect(filter);
  filter.connect(gain);
  gain.connect(destination);
  osc.start();
  return { osc, filter, gain };
}

export function updateBrakeSqueal(nodes: IBrakeSquealNodes, snapshot: ISimulationSnapshot, now: number): void {
  const { speedKmh, serviceBrake, emergencyBrake } = snapshot.kinematics;
  if (snapshot.nightInspection.grinderSparkingNow && speedKmh > 2.5) {
    const grit = 0.78 + 0.22 * Math.sin(now * 54);
    const grindFreq = 1680 + speedKmh * 18 + Math.sin(now * 41) * 140;
    nodes.osc.frequency.setTargetAtTime(grindFreq, now, 0.03);
    nodes.filter.frequency.setTargetAtTime(grindFreq + 320, now, 0.04);
    nodes.gain.gain.setTargetAtTime(0.068 * grit, now, 0.04);
    return;
  }
  if (snapshot.weather.wheelSlipActive && speedKmh > 1.0) {
    const chatter = 0.72 + 0.28 * Math.sin(now * 36);
    const slipFreq = snapshot.weather.wheelSlipKind === 'slip' ? 1420 + speedKmh * 14 : 1960 + Math.sin(now * 28) * 220;
    nodes.osc.frequency.setTargetAtTime(slipFreq, now, 0.04);
    nodes.filter.frequency.setTargetAtTime(slipFreq, now, 0.04);
    nodes.gain.gain.setTargetAtTime(0.056 * chatter, now, 0.04);
    return;
  }
  const braking = serviceBrake > 0.12 || emergencyBrake;
  const inBand = braking && speedKmh > 0.6 && speedKmh < 24;
  const brakesPct = snapshot.fleetMaintenance?.activeTrain.brakesPct ?? 100;
  const wearBoost = brakesPct < 35 ? 1 + ((35 - brakesPct) / 35) * 0.95 : 1.0;
  const vol = inBand
    ? Math.sin((speedKmh / 24) * Math.PI) * (emergencyBrake ? 1 : serviceBrake) * 0.045 * (snapshot.trainModel.audio.brakeSquealScale ?? 1.0) * wearBoost
    : 0;
  nodes.osc.frequency.setTargetAtTime(2520 + speedKmh * 18 + (wearBoost > 1 ? 190 : 0), now, 0.06);
  nodes.filter.frequency.setTargetAtTime(wearBoost > 1 ? 2920 : 2720, now, 0.06);
  nodes.gain.gain.setTargetAtTime(vol, now, 0.05);
}

function playWhooshNoiseBurst(ctx: AudioContext, destination: AudioNode, durationSec: number, now: number): void {
  const count = Math.floor(ctx.sampleRate * durationSec);
  const buffer = ctx.createBuffer(1, count, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < count; i += 1) data[i] = (Math.random() * 2 - 1) * Math.sin((i / count) * Math.PI);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = 1.6;
  filter.frequency.setValueAtTime(240, now);
  filter.frequency.exponentialRampToValueAtTime(1260, now + 0.32);
  filter.frequency.exponentialRampToValueAtTime(125, now + durationSec);
  const noiseGain = ctx.createGain();
  noiseGain.gain.setValueAtTime(0.01, now);
  noiseGain.gain.linearRampToValueAtTime(0.38, now + 0.32);
  noiseGain.gain.exponentialRampToValueAtTime(0.002, now + durationSec);
  source.connect(filter);
  filter.connect(noiseGain);
  noiseGain.connect(destination);
  source.start(now);
}

export function playPassingTrainWhoosh(ctx: AudioContext, destination: AudioNode): void {
  const now = ctx.currentTime;
  playWhooshNoiseBurst(ctx, destination, 1.08, now);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(345, now + 0.04);
  osc.frequency.setValueAtTime(312, now + 0.29);
  osc.frequency.exponentialRampToValueAtTime(162, now + 0.64);
  osc.frequency.exponentialRampToValueAtTime(118, now + 0.98);
  gain.gain.setValueAtTime(0.001, now + 0.04);
  gain.gain.linearRampToValueAtTime(0.21, now + 0.31);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.98);
  osc.connect(gain);
  gain.connect(destination);
  osc.start(now + 0.04);
  osc.stop(now + 1.0);
}
