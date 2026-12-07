import assert from 'node:assert/strict';
import test from 'node:test';
import { LastTachographService } from './lastTachographStorage';
import { MetroSimulationEngine } from './metroSimulation';
import { NightInspectionSystem, NIGHT_WORK_TRAIN_MAX_SPEED_KMH } from './nightInspectionSystem';
import { LINE_M1_STATIONS } from './routeData';
import { MetroScoringRules } from './scoringRules';
import { TachographRecorder } from './tachographSystem';
import { TcmsSystem } from './tcmsSystem';
import { MetroTrainPhysics } from './trainPhysics';
import { MetroWeatherSystem } from './weatherSystem';
import type { IControlInput } from './types';

function createIdleInput(overrides: Partial<IControlInput> = {}): IControlInput {
  return {
    throttleUp: false, throttleDown: false, serviceBrake: false, emergencyBrakePressed: false,
    toggleDoorsPressed: false, toggleDoorsLeftPressed: false, toggleDoorsRightPressed: false,
    toggleHeadlightsPressed: false, toggleCabLightPressed: false, toggleWipersPressed: false,
    toggleAtoPressed: false, acknowledgeCzuwakPressed: false, acknowledgeRadioPressed: false,
    cycleCameraPressed: false, hornActive: false, sanderActive: false, manualLeverAxis: null,
    ...overrides,
  };
}

test('Adhesion physics: dry tunnel mu (~0.32) vs slippery rain/snow STP Kabaty (~0.14-0.17), WSP hiss & finite sand reserve', () => {
  const weather = new MetroWeatherSystem();
  weather.setMode('clear');
  const dryTunnel = weather.step(true, 1800, 0.0, 50, 0, false, false, 0.05, 0.6, 0, false, false);
  assert.equal(dryTunnel.state.frictionMu, 0.32);
  assert.equal(dryTunnel.state.wheelSlipActive, false);
  assert.equal(dryTunnel.state.wspActive, false);

  weather.setMode('snow');
  const snowSlip = weather.step(true, 110, 1.0, 22, 0, false, false, 0.05, 0.85, 0, false, false);
  assert.ok((snowSlip.state.frictionMu ?? 1) <= 0.16, 'snow open-air frictionMu should drop to ~0.14-0.15');
  assert.equal(snowSlip.state.wheelSlipKind, 'slip');
  assert.ok(snowSlip.tractionGripMultiplier < 0.7);

  const snowSlide = weather.step(true, 110, 1.0, 38, 0.65, false, false, 0.05, 0, 0, false, false);
  assert.equal(snowSlide.state.wheelSlipKind, 'slide');
  assert.equal(snowSlide.state.wspActive, true);
  assert.equal(snowSlide.wspValveHiss, true, 'WSP dump valve should hiss on wheel slide');

  const sanded = weather.step(true, 110, 1.0, 22, 0, false, false, 0.05, 0.85, 0, true, false);
  assert.equal(sanded.state.wheelSlipActive, false);
  assert.ok((sanded.state.frictionMu ?? 0) > (snowSlip.state.frictionMu ?? 0));
  assert.ok((sanded.state.sandLevelPercent ?? 100) < 100, 'sander should deplete finite sand reserve');

  for (let i = 0; i < 420; i += 1) {
    weather.step(true, 110, 1.0, 22, 0, false, false, 0.05, 0.85, 0, true, false);
  }
  const emptyRes = weather.step(true, 110, 1.0, 22, 0, false, false, 0.05, 0.85, 0, true, false);
  assert.equal(emptyRes.state.sandEmpty, true);
  assert.equal(emptyRes.state.sanderActive, false, 'empty sand tank cannot activate sander');
  assert.equal(emptyRes.state.wheelSlipKind, 'slip', 'wheel slip returns when sand tank is empty');

  weather.refillSand();
  const refilled = weather.step(true, 110, 1.0, 22, 0, false, false, 0.05, 0.85, 0, true, false);
  assert.equal(refilled.state.sandEmpty, false);
  assert.equal(refilled.state.sanderActive, true);
});

test('TCMS reports motor traction current and RPM spike during drive-axle wheel slip', () => {
  const tcms = new TcmsSystem(() => 0.99);
  const normal = tcms.step({
    enabled: true, trainModelId: 'inspiro', speedKmh: 28, throttle: 0.8, serviceBrake: 0,
    emergencyBrake: false, doorState: 'closed', doorFaultActive: false, powerOutageActive: false,
    dtSec: 0.05, wheelSlipKind: 'none', wheelSlipIntensity: 0,
  });
  const slipping = tcms.step({
    enabled: true, trainModelId: 'inspiro', speedKmh: 28, throttle: 0.8, serviceBrake: 0,
    emergencyBrake: false, doorState: 'closed', doorFaultActive: false, powerOutageActive: false,
    dtSec: 0.05, wheelSlipKind: 'slip', wheelSlipIntensity: 0.9,
  });
  assert.equal(normal.state.axleSlipActive, false);
  assert.equal(slipping.state.axleSlipActive, true);
  assert.ok((slipping.state.motorCurrentA ?? 0) > (normal.state.motorCurrentA ?? 0) + 250);
  assert.ok((slipping.state.motorRpmSpikePct ?? 0) >= 40);
});

test('Night Service enforces 40 km/h work-train cap, adjacent 3rd rail 0V, and rail grinding zone progress/completion', () => {
  const night = new NightInspectionSystem(LINE_M1_STATIONS, () => 0.5);
  night.setActive(true);
  const init = night.getState();
  assert.equal(init.active, true);
  assert.equal(init.adjacentThirdRailDeenergized, true);
  assert.equal(init.maxWorkSpeedKmh, NIGHT_WORK_TRAIN_MAX_SPEED_KMH);
  assert.ok((init.grindingZones?.length ?? 0) >= 2, 'should generate worn rail grinding zones');

  const zone = init.grindingZones![0];
  assert.equal(night.toggleGrinder(), true);
  let completed = false;
  let pos = zone.startM + 1;
  for (let i = 0; i < 600 && !completed; i += 1) {
    const res = night.step(pos, 20, false, 0.05);
    pos += (20 / 3.6) * 0.05;
    if (res.completedGrindingZone) {
      completed = true;
      assert.ok(res.pointsDelta >= 150);
    }
  }
  assert.equal(completed, true, 'traversing grinding zone at 20 km/h with grinder on completes zone');
  assert.equal(night.getState().grindingZonesCompletedCount, 1);

  const sim = new MetroSimulationEngine(new MetroTrainPhysics(), new MetroScoringRules());
  sim.setTimeOfDay('night_service');
  sim.start();
  const snap = sim.getSnapshot();
  assert.ok(snap.speedLimitKmh <= NIGHT_WORK_TRAIN_MAX_SPEED_KMH);
  assert.equal(snap.nightInspection.adjacentThirdRailDeenergized, true);
  assert.equal(sim.toggleNightGrinder(), true);
  assert.equal(sim.getSnapshot().nightInspection.grinderEnabled, true);
});

test('Tachograph records 1 Hz samples, debounced rich event markers, and persists cleanly', () => {
  const tacho = new TachographRecorder();
  tacho.recordStep(0, 0, 0, 60);
  tacho.recordStep(1.0, 12, 35, 60);
  tacho.recordEvent(1.0, 12, 35, 'wheel_slip', 'Poślizg osi', 'Axle Slip');
  tacho.recordEvent(2.0, 25, 42, 'wheel_slip', 'Poślizg osi', 'Axle Slip');
  tacho.recordEvent(5.0, 65, 48, 'wheel_slip', 'Poślizg osi', 'Axle Slip');
  tacho.recordEvent(6.0, 82, 30, 'regen_brake', 'Rekuperacja', 'Regen');
  tacho.recordEvent(12.0, 140, 0, 'perfect_stop', 'Idealny W4', 'Perfect W4');
  const snap = tacho.getSnapshot();
  const slips = (snap.eventMarks ?? []).filter((e) => e.kind === 'wheel_slip');
  assert.equal(slips.length, 2, 'wheel_slip events should debounce rapid repeats');
  assert.ok((snap.eventMarks ?? []).some((e) => e.kind === 'perfect_stop'));
  assert.ok((snap.eventMarks ?? []).some((e) => e.kind === 'regen_brake'));

  const sim = new MetroSimulationEngine(new MetroTrainPhysics(), new MetroScoringRules());
  sim.start();
  sim.step(createIdleInput({ throttleUp: true, hornActive: true }), 0.05);
  const store = new Map<string, string>();
  const storage = new LastTachographService({
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => { store.set(k, v); },
  });
  const saved = storage.saveFromSnapshot(sim.getSnapshot());
  assert.ok(saved !== null);
  assert.ok(saved.tachograph.samples.length >= 1);
  assert.deepEqual(storage.load()?.tachograph.samples.length, saved.tachograph.samples.length);
});
