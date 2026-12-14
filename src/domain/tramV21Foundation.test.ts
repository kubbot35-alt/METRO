import test from 'node:test';
import assert from 'node:assert/strict';
import { isModuleLocked } from '../config/releaseConfig';
import {
  TramSimulationEngine,
  acknowledgeCzuwakState,
  advanceR3StartupState,
  createInitialCzuwakState,
  createInitialR3StartupState,
  stepCzuwakState,
  R3_WORONICZA_EXIT_M,
} from '../modules/trams/physics';

test('v2.1 releaseConfig unlocks Metro and Trams while keeping Buses locked', () => {
  assert.equal(isModuleLocked('metro'), false);
  assert.equal(isModuleLocked('trams'), false);
  assert.equal(isModuleLocked('buses'), true);
});

test('R-3 Mokotów startup state machine progresses through all 5 pull-out steps cleanly', () => {
  let state = createInitialR3StartupState(true);
  assert.equal(state.active, true);
  assert.equal(state.completedCount, 0);
  assert.equal(state.readyForExitSignal, false);

  state = advanceR3StartupState(state, {
    batteryConverterOn: true,
    pantographUp: false,
    brakeApplied: false,
    bellRung: false,
    positionM: 28,
  }).state;
  assert.equal(state.completedCount, 1);
  assert.equal(state.batteryConverterOn, true);

  state = advanceR3StartupState(state, {
    batteryConverterOn: true,
    pantographUp: true,
    brakeApplied: true,
    bellRung: true,
    positionM: 32,
  }).state;
  assert.equal(state.completedCount, 4);
  assert.equal(state.readyForExitSignal, true);
  assert.equal(state.active, true);

  const exitRes = advanceR3StartupState(state, {
    batteryConverterOn: true,
    pantographUp: true,
    brakeApplied: false,
    bellRung: false,
    positionM: R3_WORONICZA_EXIT_M + 2,
  });
  assert.equal(exitRes.justCompletedExit, true);
  assert.equal(exitRes.state.completedCount, 5);
  assert.equal(exitRes.state.exitedToWoronicza, true);
  assert.equal(exitRes.state.active, false);
});

test('TramSimulationEngine completes full Zajezdnia R-3 Mokotów pull-out onto ul. Woronicza', () => {
  const engine = new TramSimulationEngine();
  engine.startCourse({
    lineId: '17',
    vehicleId: 'pesa_120na_swing',
    startMode: 'depot_r3_cold_dark',
    weather: 'clear',
  });

  let snap = engine.getSnapshot();
  assert.equal(snap.batteryConverterOn, false);
  assert.equal(snap.pantographUp, false);
  assert.equal(snap.r3Startup.active, true);

  engine.toggleBatteryConverter();
  engine.togglePantograph();
  engine.setControllerNotch(-0.4);
  engine.setBellActive(true);
  snap = engine.step(0.05);
  engine.setBellActive(false);

  assert.equal(snap.r3Startup.readyForExitSignal, true);
  assert.equal(snap.r3Startup.completedCount, 4);

  engine.setControllerNotch(0.65);
  for (let i = 0; i < 320; i += 1) {
    snap = engine.step(0.05);
  }
  assert.ok(snap.depotGateOpenRatio > 0.8, `Expected R-3 gate open, got ${snap.depotGateOpenRatio}`);
  assert.ok(snap.positionM >= R3_WORONICZA_EXIT_M, `Expected exit past ${R3_WORONICZA_EXIT_M}m, got ${snap.positionM}`);
  assert.equal(snap.r3Startup.exitedToWoronicza, true);
  assert.equal(snap.r3Startup.active, false);
});

test('Street-rail wheel slip, sander adhesion recovery, magnetic track brake, and 105Na gearbox audio', () => {
  const engine = new TramSimulationEngine();
  engine.startCourse({
    lineId: '17',
    vehicleId: 'konstal_105na',
    startMode: 'loop_quick',
    weather: 'winter_ice',
  });

  // Harsh full throttle on icy street rails triggers wheel slip
  engine.setControllerNotch(1.0);
  let snap = engine.step(0.05);
  for (let i = 0; i < 15; i += 1) snap = engine.step(0.05);
  assert.equal(snap.wheelSlipActive, true);
  assert.ok((snap.audioEvents.gearboxWhineLevel ?? 0) > 0);

  // Sander restores adhesion, stops wheel slip, and activates sander hiss audio flag
  engine.setSandingActive(true);
  engine.setControllerNotch(0.6);
  for (let i = 0; i < 105; i += 1) snap = engine.step(0.05);
  assert.equal(snap.wheelSlipActive, false);
  assert.equal(snap.audioEvents.sanderHissActive, true);
  assert.ok(snap.speedKmh > 12, `Expected speed > 12 km/h with sand, got ${snap.speedKmh}`);

  // Magnetic track brake produces strong deceleration independent of icy rail adhesion
  engine.triggerEmergencyTrackBrake();
  snap = engine.step(0.05);
  assert.equal(snap.trackBrakeActive, true);
  assert.equal(snap.audioEvents.trackBrakeGrindActive, true);
  assert.ok(snap.accelerationMs2 <= -2.8, `Expected strong magnetic track brake decel, got ${snap.accelerationMs2}`);
});

test('Motorman vigilance (Czuwak) alerts after sustained motion without input and resets cleanly', () => {
  let cz = createInitialCzuwakState();
  for (let i = 0; i < 30; i += 1) {
    cz = stepCzuwakState(cz, 35, false, 1.0);
  }
  assert.equal(cz.alertActive, true);
  assert.equal(cz.emergencyTriggered, false);
  cz = acknowledgeCzuwakState();
  assert.equal(cz.alertActive, false);
  assert.equal(cz.elapsedMovingSec, 0);
});
