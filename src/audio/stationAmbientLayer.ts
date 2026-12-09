import type { ISimulationSnapshot } from '../domain/types';

export interface IStationAmbientLayer {
  readonly ventSource: AudioBufferSourceNode;
  readonly ventGain: GainNode;
  readonly escalatorOsc: OscillatorNode;
  readonly escalatorGain: GainNode;
  readonly crowdSource: AudioBufferSourceNode;
  readonly crowdGain: GainNode;
}

function createNoiseLoopBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
  const len = Math.floor(ctx.sampleRate * durationSec);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i += 1) {
    const white = Math.random() * 2 - 1;
    last = last * 0.92 + white * 0.08;
    data[i] = last * 2.4;
  }
  return buffer;
}

export function buildStationAmbientLayer(ctx: AudioContext, destination: AudioNode): IStationAmbientLayer {
  const noiseBuf = createNoiseLoopBuffer(ctx, 2.5);

  const ventSource = ctx.createBufferSource();
  ventSource.buffer = noiseBuf;
  ventSource.loop = true;
  const ventFilter = ctx.createBiquadFilter();
  ventFilter.type = 'lowpass';
  ventFilter.frequency.value = 160;
  const ventGain = ctx.createGain();
  ventGain.gain.value = 0;
  ventSource.connect(ventFilter).connect(ventGain).connect(destination);
  ventSource.start();

  const escalatorOsc = ctx.createOscillator();
  escalatorOsc.type = 'sawtooth';
  escalatorOsc.frequency.value = 54;
  const escFilter = ctx.createBiquadFilter();
  escFilter.type = 'bandpass';
  escFilter.frequency.value = 260;
  escFilter.Q.value = 2.2;
  const escalatorGain = ctx.createGain();
  escalatorGain.gain.value = 0;
  escalatorOsc.connect(escFilter).connect(escalatorGain).connect(destination);
  escalatorOsc.start();

  const crowdSource = ctx.createBufferSource();
  crowdSource.buffer = noiseBuf;
  crowdSource.loop = true;
  const crowdFilter = ctx.createBiquadFilter();
  crowdFilter.type = 'bandpass';
  crowdFilter.frequency.value = 580;
  crowdFilter.Q.value = 1.4;
  const crowdGain = ctx.createGain();
  crowdGain.gain.value = 0;
  crowdSource.connect(crowdFilter).connect(crowdGain).connect(destination);
  crowdSource.start();

  return { ventSource, ventGain, escalatorOsc, escalatorGain, crowdSource, crowdGain };
}

export function updateStationAmbientLayer(layer: IStationAmbientLayer, snapshot: ISimulationSnapshot, now: number): void {
  const distToStation = Math.abs(snapshot.currentStation.distanceToTargetM);
  const proximity = Math.max(0, 1 - distToStation / 82);
  const waActive = Boolean(snapshot.walkAround?.active);
  const outsideExposure = waActive && !snapshot.walkAround?.inInteriorCorridor
    ? 1.0
    : snapshot.doorState === 'open'
      ? 0.85
      : snapshot.cameraMode === 'station' || snapshot.cameraMode === 'exterior' || snapshot.gameMode === 'trainspotting'
        ? 0.9
        : 0.24;
  const depotVent = waActive && snapshot.walkAround?.location === 'depot' ? 0.35 : 0;
  const stationPresence = snapshot.phase === 'playing' ? Math.max(proximity * outsideExposure, depotVent) : 0;

  const waiting = snapshot.effectiveWaitingPassengers ?? 18;
  const crowdFactor = Math.min(1, waiting / 65) * proximity * outsideExposure;
  const isNight = snapshot.timeOfDay.id === 'night_service';

  layer.ventGain.gain.setTargetAtTime(stationPresence * 0.048, now, 0.14);
  layer.escalatorGain.gain.setTargetAtTime(proximity * outsideExposure * (isNight ? 0.012 : 0.022), now, 0.16);
  layer.crowdGain.gain.setTargetAtTime(crowdFactor * (isNight ? 0.014 : 0.042), now, 0.18);
}

export function silenceStationAmbientLayer(layer: IStationAmbientLayer, now: number): void {
  layer.ventGain.gain.cancelScheduledValues(now);
  layer.ventGain.gain.setTargetAtTime(0, now, 0.05);
  layer.escalatorGain.gain.cancelScheduledValues(now);
  layer.escalatorGain.gain.setTargetAtTime(0, now, 0.05);
  layer.crowdGain.gain.cancelScheduledValues(now);
  layer.crowdGain.gain.setTargetAtTime(0, now, 0.05);
}

export function stopStationAmbientLayer(layer: IStationAmbientLayer): void {
  layer.ventSource.stop();
  layer.escalatorOsc.stop();
  layer.crowdSource.stop();
}
