import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeAudio4BusGains,
  computeAudio4PropulsionSignature,
  computeRailJointGeometryProfile,
  computeTunnelAeroNoiseProfile,
} from './audio4PhysicsMath';
import { MetroSimulationEngine } from './metroSimulation';
import { PneumaticBrakeSystem } from './pneumaticBrakeSystem';
import { computeRailfanDopplerFactor, RailfanCameraDirector } from './railfanCameraDirector';
import { LINE_M1_STATIONS } from './routeData';
import { MetroScoringRules } from './scoringRules';
import { DEFAULT_GAME_SETTINGS } from './settingsPresets';
import { MemorySoundpackBlobStore, SoundpackStorageService } from './soundpackStorageService';
import { makeGlobalSlotKey, makeStationPaSlotKey, makeTrainSlotKey } from './soundpackTypes';
import { MetroTrainPhysics } from './trainPhysics';
import type { IControlInput } from './types';

function createIdleInput(overrides: Partial<IControlInput> = {}): IControlInput {
  return {
    throttleUp: false,
    throttleDown: false,
    serviceBrake: false,
    emergencyBrakePressed: false,
    manualLeverAxis: null,
    toggleDoorsPressed: false,
    toggleDoorsLeftPressed: false,
    toggleDoorsRightPressed: false,
    toggleHeadlightsPressed: false,
    toggleCabLightPressed: false,
    toggleWipersPressed: false,
    toggleAtoPressed: false,
    acknowledgeCzuwakPressed: false,
    acknowledgeRadioPressed: false,
    cycleCameraPressed: false,
    toggleRailfanCameraPressed: false,
    hornActive: false,
    sanderActive: false,
    ...overrides,
  };
}

test('PneumaticBrakeSystem cycles compressor, purges air dryer, and enforces MCB-3 fail-safe spring brake lock', () => {
  const sys = new PneumaticBrakeSystem();
  const initial = sys.reset('seria81');
  assert.equal(initial.compressorType, 'piston');
  assert.equal(initial.mainReservoirBar, 9.2);
  assert.equal(initial.springBrakeLocked, false);

  // Drop reservoir below cut-in (8.2 bar) -> compressor should kick in and eventually purge at 10.0 bar
  sys.setReservoirBar(8.0);
  let purged = false;
  let compressorRan = false;
  for (let i = 0; i < 60; i += 1) {
    const res = sys.step({
      dt: 0.2,
      modelId: 'seria81',
      serviceBrake: 0,
      emergencyBrake: false,
      doorStateChanged: false,
      mcbCompressorOn: true,
      highVoltageAvailable: true,
      speedKmh: 0,
    });
    if (res.state.compressorActive) compressorRan = true;
    if (res.airDryerPurgeNow) {
      purged = true;
      break;
    }
  }
  assert.equal(compressorRan, true);
  assert.equal(purged, true);
  assert.ok(sys.getState().mainReservoirBar >= 9.95);

  // Turn MCB-3 OFF and drain below 5.5 bar -> spring brake locks
  sys.setReservoirBar(5.2);
  const lockedRes = sys.step({
    dt: 0.1,
    modelId: 'inspiro',
    serviceBrake: 0,
    emergencyBrake: false,
    doorStateChanged: true,
    mcbCompressorOn: false,
    highVoltageAvailable: true,
    speedKmh: 0,
  });
  assert.equal(lockedRes.state.compressorType, 'screw');
  assert.equal(lockedRes.state.springBrakeLocked, true);
  assert.equal(lockedRes.state.compressorActive, false);

  // Turn MCB-3 back ON and recharge >= 7.0 bar -> spring brake unlocks
  let unlocked = false;
  for (let i = 0; i < 60; i += 1) {
    const res = sys.step({
      dt: 0.2,
      modelId: 'inspiro',
      serviceBrake: 0,
      emergencyBrake: false,
      doorStateChanged: false,
      mcbCompressorOn: true,
      highVoltageAvailable: true,
      speedKmh: 0,
    });
    if (!res.state.springBrakeLocked) {
      unlocked = true;
      break;
    }
  }
  assert.equal(unlocked, true);
  assert.ok(sys.getState().mainReservoirBar >= 7.0);
});

test('RailfanCameraDirector snaps to platforms, leapfrogs after 150 m pass, and computes Doppler shift', () => {
  const dir = new RailfanCameraDirector();
  const st0 = LINE_M1_STATIONS[0]; // Kabaty at 600 m
  const activated = dir.activate({
    trainNoseZ: st0.distanceM - 105,
    travelDirection: 1,
    speedMs: 18,
    stations: LINE_M1_STATIONS,
    consistLengthM: 118,
  });
  assert.equal(activated.active, true);
  assert.equal(activated.vantageKind, 'station_platform');
  assert.equal(activated.vantageLabel, st0.name);
  assert.ok(activated.dopplerPitchRatio > 1.0, 'approaching train should raise Doppler pitch');

  // Train passes > 150 m past anchor -> automatic leapfrog
  const prevAnchor = activated.anchorZ;
  const leapfrogged = dir.update({
    trainNoseZ: prevAnchor + 118 + 165,
    travelDirection: 1,
    speedMs: 20,
    stations: LINE_M1_STATIONS,
    consistLengthM: 118,
  });
  assert.ok(leapfrogged.anchorZ > prevAnchor + 150);

  // Verify direct Doppler math: approaching (>1) vs receding (<1)
  const approaching = computeRailfanDopplerFactor(500, 4, 440, 22);
  const receding = computeRailfanDopplerFactor(500, 4, 560, 22);
  assert.ok(approaching.dopplerPitchRatio > 1.02);
  assert.ok(receding.dopplerPitchRatio < 0.98);
});

test('Audio 4.0 physics math distinguishes all 4 train signatures, v^2 tunnel damping, rail joints, and 4-bus mixer', () => {
  const alstomLow = computeAudio4PropulsionSignature('alstom', 10, 0.8, 0, 900);
  const alstomHigh = computeAudio4PropulsionSignature('alstom', 45, 0.8, 0, 900);
  const inspiro = computeAudio4PropulsionSignature('inspiro', 40, 0.7, 0.5, 800);
  const varsovia = computeAudio4PropulsionSignature('varsovia', 40, 0.7, 0, 800);
  const seria81 = computeAudio4PropulsionSignature('seria81', 40, 0.7, 0.5, 800);

  assert.ok(alstomHigh.fundamentalHz > alstomLow.fundamentalHz);
  assert.equal(seria81.isDcMotorOnly, true);
  assert.equal(seria81.regenHumGain, 0);
  assert.ok(inspiro.regenHumGain > 0);
  assert.ok(varsovia.fundamentalGain < inspiro.fundamentalGain, 'Varsovia should be quieter than Inspiro');

  const tunnelFull = computeTunnelAeroNoiseProfile(75, 0, false);
  const stationDamped = computeTunnelAeroNoiseProfile(75, 0, true);
  const outdoorDamped = computeTunnelAeroNoiseProfile(75, 1, false);
  assert.ok(stationDamped.pinkGain < tunnelFull.pinkGain);
  assert.ok(outdoorDamped.brownGain < tunnelFull.brownGain);

  const m1Joint = computeRailJointGeometryProfile('M1', 50, false);
  const m2Welded = computeRailJointGeometryProfile('M2', 50, false);
  assert.equal(m1Joint.bogieWheelbaseM, 2.1);
  assert.equal(m1Joint.railSegmentM, 25);
  assert.ok(m1Joint.jointLoudness > m2Welded.jointLoudness);

  const buses = computeAudio4BusGains({
    ...DEFAULT_GAME_SETTINGS,
    propulsionVolume: 0.65,
    trackEnvVolume: 0.75,
    pneumaticsCabVolume: 0.85,
    paRadioVolume: 0.95,
  });
  assert.equal(buses.propulsion, 0.65);
  assert.equal(buses.trackEnv, 0.75);
  assert.equal(buses.pneumaticsCab, 0.85);
  assert.equal(buses.paRadio, 0.95);
});

test('SoundpackStorageService saves, adjusts volume, exports/imports JSON base64 bundle, and clears slots', async () => {
  const store = new MemorySoundpackBlobStore();
  const svc = new SoundpackStorageService(store);
  const sampleBytes = new Uint8Array([1, 2, 3, 4, 250, 255]).buffer;
  const keyTrain = makeTrainSlotKey('alstom', 'horn_rp1');
  const keyStation = makeStationPaSlotKey('Centrum');
  const keyGlobal = makeGlobalSlotKey('pa_gong');

  await svc.saveSlot(keyTrain, 'alstom_rp1.wav', 'audio/wav', sampleBytes, 1.4);
  await svc.saveSlot(keyStation, 'centrum_pa.mp3', 'audio/mpeg', sampleBytes, 1.2);
  await svc.saveSlot(keyGlobal, 'gong.ogg', 'audio/ogg', sampleBytes, 0.9);

  const updated = await svc.setVolume(keyTrain, 1.85);
  assert.equal(updated?.volume, 1.85);

  const exportedJson = await svc.exportBundleJson();
  await svc.clearAll();
  assert.equal((await svc.listMeta()).length, 0);

  const importedCount = await svc.importBundleJson(exportedJson);
  assert.equal(importedCount, 3);
  const restored = await svc.getEntry(keyTrain);
  assert.ok(restored);
  assert.equal(restored.volume, 1.85);
  assert.deepEqual(Array.from(new Uint8Array(restored.data)), [1, 2, 3, 4, 250, 255]);
});

test('MetroSimulationEngine wires key 9 Railfan camera and pneumatics snapshot end-to-end', () => {
  const sim = new MetroSimulationEngine(new MetroTrainPhysics(), new MetroScoringRules());
  sim.start();
  const initialSnap = sim.getSnapshot();
  assert.ok(initialSnap.pneumatics);
  assert.equal(initialSnap.cameraMode, 'cab');

  // Toggle Railfan camera via input (key 9)
  sim.step(createIdleInput({ toggleRailfanCameraPressed: true }), 0.05);
  const railfanSnap = sim.getSnapshot();
  assert.equal(railfanSnap.cameraMode, 'railfan');
  assert.equal(railfanSnap.railfanCamera?.active, true);

  // Toggle Railfan camera off -> returns to cab
  sim.step(createIdleInput({ toggleRailfanCameraPressed: true }), 0.05);
  const cabSnap = sim.getSnapshot();
  assert.equal(cabSnap.cameraMode, 'cab');
  assert.equal(cabSnap.railfanCamera?.active, false);
});
