import type { ISimulationSnapshot } from '../domain/types';
import type { IPrebuiltNoiseBuffers } from './audio4DspChains';
import { buildCabHvacLayer, updateCabHvacLayer } from './hvacAndAcousticsLayer';
import { buildInverterLayer, updateInverter } from './inverterLayer';
import {
  buildRainNoiseLayer,
  buildRollingNoiseLayer,
  buildSeria81CompressorLayer,
  buildTunnelAirRushLayer,
  updateRainNoise,
  updateRollingNoise,
  updateSeria81Compressor,
  updateTunnelAirRush,
} from './rollingNoiseLayers';
import {
  buildBrakeSquealLayer,
  buildCurveFlangeSquealLayer,
  buildTunnelEchoBus,
  playPassingTrainWhoosh,
  updateBrakeSqueal,
  updateCurveFlangeSqueal,
  updateTunnelEcho,
} from './squealAndEchoLayers';
import {
  buildStationAmbientLayer,
  silenceStationAmbientLayer,
  stopStationAmbientLayer,
  updateStationAmbientLayer,
} from './stationAmbientLayer';

export { playPassingTrainWhoosh };

export interface IContinuousLayerDestinations {
  readonly propulsionBus: AudioNode;
  readonly trackEnvBus: AudioNode;
  readonly pneumaticsCabBus: AudioNode;
}

export interface IContinuousSoundLayers {
  update(
    snapshot: ISimulationSnapshot,
    now: number,
    dopplerRatio?: number,
    customPropulsionActive?: boolean,
    customTunnelActive?: boolean,
  ): void;
  silence(now: number): void;
  stop(): void;
}

function buildLayerBundle(
  ctx: AudioContext,
  dest: IContinuousLayerDestinations,
  buffers: IPrebuiltNoiseBuffers,
) {
  const propulsionEcho = buildTunnelEchoBus(ctx, dest.propulsionBus);
  const trackEcho = buildTunnelEchoBus(ctx, dest.trackEnvBus);
  return {
    propulsionEcho,
    trackEcho,
    inverter: buildInverterLayer(ctx, propulsionEcho.input),
    compressor: buildSeria81CompressorLayer(ctx, dest.pneumaticsCabBus),
    railNoise: buildRollingNoiseLayer(ctx, trackEcho.input, buffers),
    tunnelAirRush: buildTunnelAirRushLayer(ctx, trackEcho.input, buffers),
    curveFlangeSqueal: buildCurveFlangeSquealLayer(ctx, trackEcho.input),
    brakeSqueal: buildBrakeSquealLayer(ctx, trackEcho.input),
    rainNoise: buildRainNoiseLayer(ctx, dest.trackEnvBus, buffers),
    hvac: buildCabHvacLayer(ctx, dest.pneumaticsCabBus),
    stationAmbient: buildStationAmbientLayer(ctx, dest.trackEnvBus),
  };
}

type LayerBundle = ReturnType<typeof buildLayerBundle>;

function updateLayerBundle(
  b: LayerBundle,
  snapshot: ISimulationSnapshot,
  now: number,
  dopplerRatio: number,
  customPropulsionActive: boolean,
  customTunnelActive: boolean,
): void {
  updateTunnelEcho(b.propulsionEcho, snapshot, now);
  updateTunnelEcho(b.trackEcho, snapshot, now);
  updateInverter(b.inverter, snapshot, now, dopplerRatio, customPropulsionActive);
  updateSeria81Compressor(b.compressor, snapshot, now);
  updateRollingNoise(b.railNoise, snapshot, now);
  updateTunnelAirRush(b.tunnelAirRush, snapshot, now, customTunnelActive);
  updateCurveFlangeSqueal(b.curveFlangeSqueal, snapshot, now);
  updateBrakeSqueal(b.brakeSqueal, snapshot, now);
  updateRainNoise(b.rainNoise, snapshot, now);
  updateCabHvacLayer(b.hvac, snapshot, now);
  updateStationAmbientLayer(b.stationAmbient, snapshot, now);
}

function silenceLayerBundle(b: LayerBundle, now: number): void {
  b.inverter.gain.gain.setTargetAtTime(0, now, 0.07);
  b.inverter.gearBassGain.gain.setTargetAtTime(0, now, 0.06);
  b.inverter.regenWhineGain.gain.setTargetAtTime(0, now, 0.06);
  b.compressor.gain.gain.setTargetAtTime(0, now, 0.08);
  b.railNoise.gain.gain.setTargetAtTime(0, now, 0.07);
  b.tunnelAirRush.pinkGain.gain.setTargetAtTime(0, now, 0.07);
  b.tunnelAirRush.brownGain.gain.setTargetAtTime(0, now, 0.07);
  b.curveFlangeSqueal.gain.gain.setTargetAtTime(0, now, 0.05);
  b.brakeSqueal.gain.gain.setTargetAtTime(0, now, 0.05);
  b.rainNoise.gain.gain.setTargetAtTime(0, now, 0.08);
  b.hvac.gain.gain.setTargetAtTime(0, now, 0.08);
  silenceStationAmbientLayer(b.stationAmbient, now);
}

function stopLayerBundle(b: LayerBundle): void {
  b.inverter.oscMain.stop();
  b.inverter.oscHarm.stop();
  b.inverter.oscHarm3.stop();
  b.inverter.oscGearBass.stop();
  b.inverter.oscRegenWhine.stop();
  b.compressor.oscLow.stop();
  b.compressor.oscPulse.stop();
  b.railNoise.source.stop();
  b.tunnelAirRush.pinkSource.stop();
  b.tunnelAirRush.brownSource.stop();
  b.curveFlangeSqueal.oscA.stop();
  b.curveFlangeSqueal.oscB.stop();
  b.brakeSqueal.osc.stop();
  b.rainNoise.source.stop();
  b.hvac.source.stop();
  stopStationAmbientLayer(b.stationAmbient);
}

export function createContinuousSoundLayers(
  ctx: AudioContext,
  destinations: IContinuousLayerDestinations,
  buffers: IPrebuiltNoiseBuffers,
): IContinuousSoundLayers {
  const bundle = buildLayerBundle(ctx, destinations, buffers);
  return {
    update: (snapshot, now, dopplerRatio = 1, customProp = false, customTunnel = false) =>
      updateLayerBundle(bundle, snapshot, now, dopplerRatio, customProp, customTunnel),
    silence: (now) => silenceLayerBundle(bundle, now),
    stop: () => stopLayerBundle(bundle),
  };
}
