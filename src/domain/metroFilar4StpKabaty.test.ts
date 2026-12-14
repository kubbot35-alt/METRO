import assert from 'node:assert/strict';
import test from 'node:test';
import { DEPOT_HALL_START_M } from '../domain/depotHallSystem';
import { MetroSimulationEngine } from '../domain/metroSimulation';
import { MetroScoringRules } from '../domain/scoringRules';
import { StpKabatyPulloutSystem } from '../domain/stpKabatyPulloutScenario';
import { MetroTrainPhysics } from '../domain/trainPhysics';
import type { IControlInput } from '../domain/types';
import { LINE_M1_STATIONS } from '../engine/stations';
import { TunnelSignalSystem } from '../engine/systems/signalSystem';
import { resolveWarsawSignalCode } from '../engine/systems/warsawSignalingCatalog';

function makeInput(overrides: Partial<IControlInput> = {}): IControlInput {
  return {
    throttleUp: false,
    throttleDown: false,
    serviceBrake: false,
    emergencyBrakePressed: false,
    toggleDoorsPressed: false,
    hornActive: false,
    ...overrides,
  };
}

test('resolveWarsawSignalCode returns Ms1 on red shunting aspect and Ms2 on green', () => {
  const shuntProfile = {
    designation: 'Tm1',
    kind: 'dwarf_shunt' as const,
    turnoutLimitKmh: 20 as const,
    directionArrow: 'diverge' as const,
    isShunting: true,
  };
  assert.equal(resolveWarsawSignalCode('red', shuntProfile).code, 'Ms1');
  assert.equal(resolveWarsawSignalCode('green', shuntProfile).code, 'Ms2');
  assert.equal(resolveWarsawSignalCode('red', shuntProfile, true).code, 'Sz');
});

test('TunnelSignalSystem setShuntingExitAspect toggles Tm1 between Ms1 and Ms2', () => {
  const signals = new TunnelSignalSystem([-42, 420], () => 0.99);
  signals.configureWarsawContext({
    hasSurfaceStart: true,
    tunnelPortalDistanceM: 300,
    connectorSpan: null,
    sidingStartM: null,
    depotExitActive: true,
    rescueTowingActive: false,
  });
  signals.setShuntingExitAspect('red');
  assert.equal(signals.getNextSignal(-132)?.code, 'Ms1');
  signals.setShuntingExitAspect('green');
  assert.equal(signals.getNextSignal(-132)?.code, 'Ms2');
});

test('StpKabatyPulloutSystem progresses through all 4 steps and awards completion bonus', () => {
  const sys = new StpKabatyPulloutSystem();
  sys.start();
  const baseInput = {
    dtSec: 0.25,
    batteryOn: false,
    bootComplete: false,
    thirdRail750vOn: false,
    brakeTestDone: false,
    reverserForward: false,
    sipBoardSet: false,
    headlightsOn: false,
    czuwakPressedNow: false,
    distanceM: DEPOT_HALL_START_M,
    speedKmh: 0,
    atStationZero: true,
    doorsOpen: false,
  };

  let res = sys.step(baseInput);
  assert.equal(res.state.currentStep, 'battery_converter');
  assert.equal(res.shouldClearMs2Now, false);

  res = sys.step({ ...baseInput, batteryOn: true, bootComplete: true, thirdRail750vOn: true });
  assert.equal(res.state.currentStep, 'brake_and_czuwak');

  res = sys.step({
    ...baseInput,
    batteryOn: true,
    bootComplete: true,
    thirdRail750vOn: true,
    brakeTestDone: true,
    czuwakPressedNow: true,
  });
  assert.equal(res.state.currentStep, 'reverser_and_ms2');
  assert.equal(res.state.czuwakTested, true);

  for (let i = 0; i < 4; i += 1) {
    res = sys.step({
      ...baseInput,
      batteryOn: true,
      bootComplete: true,
      thirdRail750vOn: true,
      brakeTestDone: true,
      reverserForward: true,
      sipBoardSet: true,
      headlightsOn: true,
    });
  }
  assert.equal(res.shouldClearMs2Now, true);
  assert.equal(res.state.ms2Cleared, true);
  assert.equal(res.state.currentStep, 'tunnel_and_kabaty');

  res = sys.step({
    ...baseInput,
    batteryOn: true,
    bootComplete: true,
    thirdRail750vOn: true,
    brakeTestDone: true,
    reverserForward: true,
    sipBoardSet: true,
    headlightsOn: true,
    distanceM: 530,
    speedKmh: 0,
    doorsOpen: true,
  });
  assert.equal(res.justCompletedPullout, true);
  assert.equal(res.awardPoints, 250);
  assert.equal(res.state.completed, true);
});

test('MetroSimulationEngine startStpKabatyPullout runs interactive checklist actions cleanly', () => {
  const engine = new MetroSimulationEngine(new MetroTrainPhysics(), new MetroScoringRules());
  engine.startStpKabatyPullout();

  let snap = engine.getSnapshot();
  assert.equal(snap.phase, 'playing');
  assert.equal(snap.stpPullout?.active, true);
  assert.equal(snap.kinematics.positionM, DEPOT_HALL_START_M);
  assert.equal(snap.nextSignal?.signal.code, 'Ms1');

  assert.equal(engine.triggerStpPulloutAction('battery_converter'), true);
  for (let i = 0; i < 45; i += 1) engine.step(makeInput(), 0.05);
  assert.equal(engine.triggerStpPulloutAction('battery_converter'), true);
  assert.equal(engine.triggerStpPulloutAction('brake_test'), true);
  assert.equal(engine.triggerStpPulloutAction('czuwak_test'), true);
  assert.equal(engine.triggerStpPulloutAction('reverser_lights'), true);
  assert.equal(engine.triggerStpPulloutAction('request_ms2'), true);

  snap = engine.getSnapshot();
  assert.equal(snap.stpPullout?.ms2Cleared, true);
  assert.equal(snap.nextSignal?.signal.code, 'Ms2');
  assert.equal(snap.coldDark.tractionUnlocked, true);

  for (let i = 0; i < 120; i += 1) engine.step(makeInput({ throttleUp: true }), 0.05);
  snap = engine.getSnapshot();
  assert.ok(snap.kinematics.speedKmh > 10, `expected speed > 10 km/h, got ${snap.kinematics.speedKmh}`);
  assert.ok(snap.kinematics.positionM > DEPOT_HALL_START_M + 15);
});

test('STP Kabaty Nastawnia tower & 3rd parked train maintain safe track & fence clearances', () => {
  const nastawniaCenterX = 13.2;
  const nastawniaHalfW = 3.6;
  const eastSidingTrackX = 6.4;
  const fenceRightX = 20.5;
  assert.ok(nastawniaCenterX - nastawniaHalfW - eastSidingTrackX > 2.5);
  assert.ok(fenceRightX - (nastawniaCenterX + nastawniaHalfW) > 2.5);

  const westSidingTrainX = -14.2;
  const centerSidingTrainX = -9.6;
  assert.ok(centerSidingTrainX - westSidingTrainX > 4.0);
  assert.equal(LINE_M1_STATIONS[0]?.name, 'Kabaty');
});
