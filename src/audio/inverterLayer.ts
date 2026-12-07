import { computeIgbtHarmonicProfile, computeSeria81DcMotorProfile } from '../domain/audioSynthesisMath';
import type { ISimulationSnapshot, TrainModelId } from '../domain/types';

export interface IInverterNodes {
  oscMain: OscillatorNode;
  oscHarm: OscillatorNode;
  oscCarrier: OscillatorNode;
  harmGain: GainNode;
  carrierGain: GainNode;
  oscRegenWhine: OscillatorNode;
  regenWhineGain: GainNode;
  filter: BiquadFilterNode;
  gain: GainNode;
  lastModelId: TrainModelId | null;
}

function createInverterOscillators(ctx: AudioContext) {
  const oscMain = ctx.createOscillator();
  oscMain.type = 'triangle';
  oscMain.frequency.value = 90;
  const oscHarm = ctx.createOscillator();
  oscHarm.type = 'sine';
  oscHarm.frequency.value = 225;
  const oscCarrier = ctx.createOscillator();
  oscCarrier.type = 'sine';
  oscCarrier.frequency.value = 960;
  const oscRegenWhine = ctx.createOscillator();
  oscRegenWhine.type = 'sine';
  oscRegenWhine.frequency.value = 1480;
  return { oscMain, oscHarm, oscCarrier, oscRegenWhine };
}

export function buildInverterLayer(ctx: AudioContext, destination: AudioNode): IInverterNodes {
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 600;
  filter.Q.value = 1.6;
  const gain = ctx.createGain();
  gain.gain.value = 0;
  const harmGain = ctx.createGain();
  harmGain.gain.value = 0.28;
  const carrierGain = ctx.createGain();
  carrierGain.gain.value = 0;
  const regenWhineGain = ctx.createGain();
  regenWhineGain.gain.value = 0;
  const { oscMain, oscHarm, oscCarrier, oscRegenWhine } = createInverterOscillators(ctx);
  oscMain.connect(filter);
  oscHarm.connect(harmGain);
  harmGain.connect(filter);
  oscCarrier.connect(carrierGain);
  carrierGain.connect(filter);
  filter.connect(gain);
  gain.connect(destination);
  oscRegenWhine.connect(regenWhineGain);
  regenWhineGain.connect(destination);
  oscMain.start();
  oscHarm.start();
  oscCarrier.start();
  oscRegenWhine.start();
  return { oscMain, oscHarm, oscCarrier, harmGain, carrierGain, oscRegenWhine, regenWhineGain, filter, gain, lastModelId: null };
}

function updateSeria81Motor(nodes: IInverterNodes, snapshot: ISimulationSnapshot, now: number): void {
  const { speedKmh, throttle, serviceBrake } = snapshot.kinematics;
  const profile = computeSeria81DcMotorProfile(speedKmh, throttle, serviceBrake);
  const scale = snapshot.trainModel.audio.gainScale;
  nodes.oscMain.frequency.setTargetAtTime(profile.rumbleHz, now, 0.065);
  nodes.oscHarm.frequency.setTargetAtTime(profile.overtoneHz, now, 0.065);
  nodes.harmGain.gain.setTargetAtTime(0.42, now, 0.08);
  nodes.carrierGain.gain.setTargetAtTime(0, now, 0.05);
  nodes.filter.frequency.setTargetAtTime(profile.filterCutoffHz, now, 0.075);
  nodes.gain.gain.setTargetAtTime(profile.growlGain * scale, now, 0.07);
  nodes.regenWhineGain.gain.setTargetAtTime(0, now, 0.05);
}

function updateIgbtPropulsion(nodes: IInverterNodes, snapshot: ISimulationSnapshot, now: number): void {
  const { speedKmh, throttle, serviceBrake } = snapshot.kinematics;
  const igbt = computeIgbtHarmonicProfile(snapshot.trainModel.id, speedKmh, throttle, serviceBrake);
  const scale = snapshot.trainModel.audio.gainScale;
  const totalGain = Math.min(0.16, (igbt.fundamentalGain + igbt.harmonicGain * 0.45) * scale);
  nodes.oscMain.frequency.setTargetAtTime(igbt.fundamentalHz, now, 0.045);
  nodes.oscHarm.frequency.setTargetAtTime(igbt.harmonicHz, now, 0.025);
  nodes.oscCarrier.frequency.setTargetAtTime(igbt.carrierHz, now, 0.03);
  nodes.harmGain.gain.setTargetAtTime(igbt.harmonicGain > 0 ? Math.min(0.65, igbt.harmonicGain * 6.2) : 0.14, now, 0.04);
  nodes.carrierGain.gain.setTargetAtTime(igbt.carrierGain * 4.2, now, 0.045);
  nodes.filter.frequency.setTargetAtTime(igbt.filterCutoffHz, now, 0.07);
  nodes.gain.gain.setTargetAtTime(totalGain, now, 0.055);
  const speedRatio = Math.min(1, speedKmh / 85);
  const whineHz = snapshot.trainModel.id === 'varsovia'
    ? 1120 + speedRatio * 740
    : snapshot.trainModel.id === 'alstom'
      ? 640 + speedRatio * 680
      : 880 + speedRatio * 560;
  nodes.oscRegenWhine.frequency.setTargetAtTime(whineHz, now, 0.055);
  nodes.regenWhineGain.gain.setTargetAtTime(igbt.regenSingingGain * scale, now, 0.055);
}

export function updateInverter(nodes: IInverterNodes, snapshot: ISimulationSnapshot, now: number): void {
  const modelId = snapshot.trainModel.id;
  if (nodes.lastModelId !== modelId) {
    nodes.oscMain.type = snapshot.trainModel.audio.waveMain;
    nodes.oscHarm.type = snapshot.trainModel.audio.waveHarm;
    nodes.lastModelId = modelId;
  }
  const has750v = snapshot.coldDark.thirdRail750vOn && !snapshot.powerOutage?.active;
  if (!has750v) {
    nodes.oscMain.frequency.setTargetAtTime(48, now, 0.14);
    nodes.oscHarm.frequency.setTargetAtTime(96, now, 0.14);
    nodes.gain.gain.setTargetAtTime(0, now, 0.08);
    nodes.carrierGain.gain.setTargetAtTime(0, now, 0.06);
    nodes.regenWhineGain.gain.setTargetAtTime(0, now, 0.05);
    return;
  }
  if (modelId === 'seria81') updateSeria81Motor(nodes, snapshot, now);
  else updateIgbtPropulsion(nodes, snapshot, now);
}
