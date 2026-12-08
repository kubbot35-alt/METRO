import { computeAudio4PropulsionSignature } from '../domain/audio4PhysicsMath';
import type { ISimulationSnapshot, TrainModelId } from '../domain/types';

export interface IInverterNodes {
  oscMain: OscillatorNode;
  oscHarm: OscillatorNode;
  oscHarm3: OscillatorNode;
  oscGearBass: OscillatorNode;
  harmGain: GainNode;
  harm3Gain: GainNode;
  gearBassGain: GainNode;
  oscRegenWhine: OscillatorNode;
  regenWhineGain: GainNode;
  filter: BiquadFilterNode;
  gain: GainNode;
  lastModelId: TrainModelId | null;
}

function createPropulsionOscillators(ctx: AudioContext) {
  const oscMain = ctx.createOscillator();
  oscMain.type = 'triangle';
  oscMain.frequency.value = 120;
  const oscHarm = ctx.createOscillator();
  oscHarm.type = 'sine';
  oscHarm.frequency.value = 240;
  const oscHarm3 = ctx.createOscillator();
  oscHarm3.type = 'sine';
  oscHarm3.frequency.value = 360;
  const oscGearBass = ctx.createOscillator();
  oscGearBass.type = 'triangle';
  oscGearBass.frequency.value = 54;
  const oscRegenWhine = ctx.createOscillator();
  oscRegenWhine.type = 'sine';
  oscRegenWhine.frequency.value = 1120;
  return { oscMain, oscHarm, oscHarm3, oscGearBass, oscRegenWhine };
}

export function buildInverterLayer(ctx: AudioContext, destination: AudioNode): IInverterNodes {
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 620;
  filter.Q.value = 1.6;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  const harmGain = ctx.createGain();
  harmGain.gain.value = 0.5;
  const harm3Gain = ctx.createGain();
  harm3Gain.gain.value = 0.3;
  const gearBassGain = ctx.createGain();
  gearBassGain.gain.value = 0;
  const regenWhineGain = ctx.createGain();
  regenWhineGain.gain.value = 0;
  const osc = createPropulsionOscillators(ctx);
  osc.oscMain.connect(filter);
  osc.oscHarm.connect(harmGain);
  harmGain.connect(filter);
  osc.oscHarm3.connect(harm3Gain);
  harm3Gain.connect(filter);
  filter.connect(gain);
  gain.connect(destination);
  osc.oscGearBass.connect(gearBassGain);
  gearBassGain.connect(destination);
  osc.oscRegenWhine.connect(regenWhineGain);
  regenWhineGain.connect(destination);
  osc.oscMain.start();
  osc.oscHarm.start();
  osc.oscHarm3.start();
  osc.oscGearBass.start();
  osc.oscRegenWhine.start();
  return {
    ...osc,
    harmGain,
    harm3Gain,
    gearBassGain,
    regenWhineGain,
    filter,
    gain,
    lastModelId: null,
  };
}

export function updateInverter(
  nodes: IInverterNodes,
  snapshot: ISimulationSnapshot,
  now: number,
  dopplerRatio = 1,
  customLoopActive = false,
): void {
  const modelId = snapshot.trainModel.id;
  if (nodes.lastModelId !== modelId) {
    nodes.oscMain.type = modelId === 'seria81' ? 'sawtooth' : snapshot.trainModel.audio.waveMain;
    nodes.oscHarm.type = modelId === 'seria81' ? 'sawtooth' : snapshot.trainModel.audio.waveHarm;
    nodes.oscHarm3.type = modelId === 'seria81' ? 'triangle' : 'sine';
    nodes.filter.type = modelId === 'alstom' ? 'bandpass' : 'lowpass';
    nodes.lastModelId = modelId;
  }
  const has750v = snapshot.coldDark.thirdRail750vOn && !snapshot.powerOutage?.active;
  if (!has750v || customLoopActive) {
    nodes.gain.gain.setTargetAtTime(0, now, 0.07);
    nodes.gearBassGain.gain.setTargetAtTime(0, now, 0.07);
    nodes.regenWhineGain.gain.setTargetAtTime(0, now, 0.05);
    return;
  }
  const { speedKmh, throttle, serviceBrake } = snapshot.kinematics;
  const sig = computeAudio4PropulsionSignature(
    modelId,
    speedKmh,
    throttle,
    serviceBrake,
    snapshot.ecoDriving.currentPowerKw,
  );
  const d = Math.max(0.75, Math.min(1.28, dopplerRatio));
  nodes.oscMain.frequency.setTargetAtTime(sig.fundamentalHz * d, now, 0.04);
  nodes.oscHarm.frequency.setTargetAtTime(sig.harmonic2Hz * d, now, 0.035);
  nodes.oscHarm3.frequency.setTargetAtTime(sig.harmonic3Hz * d, now, 0.035);
  nodes.oscGearBass.frequency.setTargetAtTime(sig.gearBassHz * d, now, 0.05);
  nodes.filter.frequency.setTargetAtTime(sig.filterCutoffHz, now, 0.06);
  nodes.filter.Q.setTargetAtTime(sig.filterQ, now, 0.06);
  nodes.gain.gain.setTargetAtTime(sig.fundamentalGain, now, 0.05);
  nodes.harmGain.gain.setTargetAtTime(sig.fundamentalGain > 0 ? sig.harmonic2Gain / Math.max(0.01, sig.fundamentalGain) : 0, now, 0.05);
  nodes.harm3Gain.gain.setTargetAtTime(sig.fundamentalGain > 0 ? sig.harmonic3Gain / Math.max(0.01, sig.fundamentalGain) : 0, now, 0.05);
  nodes.gearBassGain.gain.setTargetAtTime(sig.gearBassGain, now, 0.055);
  nodes.oscRegenWhine.frequency.setTargetAtTime((820 + speedKmh * 10.5) * d, now, 0.05);
  nodes.regenWhineGain.gain.setTargetAtTime(sig.regenHumGain, now, 0.055);
}
