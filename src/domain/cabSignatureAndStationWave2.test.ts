import test from 'node:test';
import assert from 'node:assert/strict';
import { CabLightSweepCalculator } from './cabLightSweepPhysics';
import { MetroSimulationEngine } from './metroSimulation';
import { applyReplayFrameToSnapshot, ReplayBufferSystem } from './replayBufferSystem';
import { MetroScoringRules } from './scoringRules';
import { computeSkylightDaylightState, resolveStationSignatureSpec } from './stationSignatureCatalog';
import { MetroTrainPhysics } from './trainPhysics';
import type { IControlInput } from './types';

const IDLE_INPUT: IControlInput = {
  throttleUp: false,
  throttleDown: false,
  serviceBrake: false,
  emergencyBrakePressed: false,
  toggleDoorsPressed: false,
  toggleHeadlightsPressed: false,
  toggleWipersPressed: false,
  acknowledgeCzuwakPressed: false,
  acknowledgeRadioPressed: false,
  cycleCameraPressed: false,
  hornActive: false,
};

test('CabLightSweepCalculator computes periodic tunnel sweeps, station washes, and sun visor attenuation', () => {
  const calc = new CabLightSweepCalculator();
  const darkOff = calc.compute({
    positionM: 14,
    speedKmh: 50,
    outdoorBlend: 0,
    stationDistanceDeltaM: 320,
    stationAccentHex: 0x2563eb,
    timeOfDayId: 'midday',
    weatherMode: 'clear',
    cabLightOn: false,
    sunVisorDown: false,
    powerOutageActive: false,
  });
  const darkLit = calc.compute({
    positionM: 14,
    speedKmh: 50,
    outdoorBlend: 0,
    stationDistanceDeltaM: 320,
    stationAccentHex: 0x2563eb,
    timeOfDayId: 'midday',
    weatherMode: 'clear',
    cabLightOn: true,
    sunVisorDown: false,
    powerOutageActive: false,
  });
  assert.ok(darkOff.tunnelSweepIntensity > 0.8);
  assert.ok(darkLit.windshieldReflectionOpacity > darkOff.windshieldReflectionOpacity + 0.15);

  const atStation = calc.compute({
    positionM: 2100,
    speedKmh: 0,
    outdoorBlend: 0,
    stationDistanceDeltaM: 0,
    stationAccentHex: 0xdc2626,
    timeOfDayId: 'midday',
    weatherMode: 'clear',
    cabLightOn: false,
    sunVisorDown: false,
    powerOutageActive: false,
  });
  assert.equal(atStation.stationWashHex, 0xdc2626);
  assert.ok(atStation.stationWashIntensity > 0.9);

  const sunnyOpen = calc.compute({
    positionM: 120,
    speedKmh: 20,
    outdoorBlend: 1,
    stationDistanceDeltaM: 500,
    stationAccentHex: 0x2563eb,
    timeOfDayId: 'rush',
    weatherMode: 'clear',
    cabLightOn: false,
    sunVisorDown: false,
    powerOutageActive: false,
  });
  const sunnyVisor = calc.compute({
    positionM: 120,
    speedKmh: 20,
    outdoorBlend: 1,
    stationDistanceDeltaM: 500,
    stationAccentHex: 0x2563eb,
    timeOfDayId: 'rush',
    weatherMode: 'clear',
    cabLightOn: false,
    sunVisorDown: true,
    powerOutageActive: false,
  });
  assert.ok(sunnyVisor.sunSweepIntensity < sunnyOpen.sunSweepIntensity * 0.4);
  assert.equal(sunnyVisor.visorGlareMultiplier, 0.32);
});

test('MetroSimulationEngine toggles sunVisorDown via method and control input and preserves in replay frames', () => {
  const sim = new MetroSimulationEngine(new MetroTrainPhysics(), new MetroScoringRules());
  sim.start();
  assert.equal(sim.getSnapshot().sunVisorDown, false);
  const toggled = sim.toggleSunVisor();
  assert.equal(toggled, true);
  assert.equal(sim.getSnapshot().sunVisorDown, true);
  sim.step({ ...IDLE_INPUT, toggleSunVisorPressed: true }, 0.1);
  assert.equal(sim.getSnapshot().sunVisorDown, false);
  const replay = new ReplayBufferSystem();
  sim.toggleSunVisor();
  replay.record(sim.getSnapshot());
  for (let i = 0; i < 6; i += 1) sim.step(IDLE_INPUT, 0.1);
  replay.record(sim.getSnapshot());
  assert.equal(replay.startReplay(), true);
  const sampled = replay.getState().activeFrame;
  assert.ok(sampled);
  assert.equal(sampled.sunVisorDown, true);
  const replayedSnap = applyReplayFrameToSnapshot(sim.getSnapshot(), sampled);
  assert.equal(replayedSnap.sunVisorDown, true);
});

test('Wave 2 station signature catalog classifies M1 north skylights, M2 east modern, Swietokrzyska, and skylight daylight', () => {
  for (const name of ['Słodowiec', 'Stare Bielany', 'Wawrzyszew', 'Młociny']) {
    assert.equal(resolveStationSignatureSpec(name, 'M1').kind, 'm1_north_skylight');
  }
  for (const name of ['Trocka', 'Zacisze', 'Kondratowicza', 'Bródno']) {
    assert.equal(resolveStationSignatureSpec(name, 'M2').kind, 'm2_east_modern');
  }
  assert.equal(resolveStationSignatureSpec('Świętokrzyska', 'M1').hasInterchangeM1M2Signs, true);
  assert.equal(resolveStationSignatureSpec('Świętokrzyska', 'M2').hasInterchangeM1M2Signs, true);
  assert.equal(resolveStationSignatureSpec('Świętokrzyska', 'M2').kind, 'm2_central');

  const day = computeSkylightDaylightState(12 * 3600, false, 'midday');
  const night = computeSkylightDaylightState(23 * 3600, true, 'night_service');
  assert.equal(day.isDaylight, true);
  assert.ok(day.beamOpacity > night.beamOpacity);
  assert.equal(night.isDaylight, false);
});
