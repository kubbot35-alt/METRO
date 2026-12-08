import assert from 'node:assert/strict';
import test from 'node:test';
import { CAB_RADIO_CHANNELS, getCabRadioActionsForChannel } from './cabRadioCatalog';
import { CabRadioSystem } from './cabRadioSystem';
import { PassengerComfortSystem } from './comfortSystem';
import { calculateCourseXp } from './driverRankCatalog';
import { MetroSimulationEngine } from './metroSimulation';
import { MetroScoringRules } from './scoringRules';
import { MetroTrainPhysics } from './trainPhysics';
import { WALK_EYE_HEIGHT_M, WalkAroundSystem } from './walkAroundSystem';
import type { IWalkAroundContext } from './walkAroundTypes';

const IDLE_INPUT = { throttleUp: false, throttleDown: false, serviceBrake: false, emergencyBrakePressed: false, toggleDoorsPressed: false, hornActive: false };

function makeDepotCtx(overrides: Partial<IWalkAroundContext> = {}): IWalkAroundContext {
  return {
    phase: 'playing', gameMode: 'duty', trainModelId: 'varsovia', speedKmh: 0,
    positionM: -120, hasSurfaceStart: true, inDepotArea: true, distanceToStationM: 800,
    platformSide: 'left', doorState: 'closed', turnaroundPhase: 'inactive', coldDarkEnabled: true,
    ...overrides,
  };
}

test('WalkAroundSystem enters at 0 km/h in depot, enforces collisions, tracks 1.72m eye height and footsteps', () => {
  const sys = new WalkAroundSystem();
  const ctx = makeDepotCtx();
  assert.equal(sys.canEnter(ctx), true);
  assert.equal(sys.canEnter(makeDepotCtx({ speedKmh: 5 })), false);
  assert.equal(sys.enter(ctx), true);
  const start = sys.getState(ctx);
  assert.equal(start.active, true);
  assert.equal(start.eyeY, WALK_EYE_HEIGHT_M);
  assert.equal(start.surfaceType, 'concrete');

  let stepsHeard = 0;
  for (let i = 0; i < 40; i += 1) {
    const r = sys.step({ forward: true, backward: false, left: false, right: false, sprint: true }, ctx, 0.05);
    if (r.footstepTriggered) stepsHeard += 1;
  }
  assert.ok(stepsHeard >= 3, 'Should emit footsteps while walking');
  const afterWalk = sys.getState(ctx);
  assert.ok(afterWalk.localZ <= 8.5, 'Depot forward boundary enforced');
});

test('WalkAroundSystem blocks walking onto station track and allows interior corridor only on Varsovia/Inspiro', () => {
  const sys = new WalkAroundSystem();
  const s81Station = makeDepotCtx({ inDepotArea: false, hasSurfaceStart: false, distanceToStationM: 0, trainModelId: 'seria81', platformSide: 'left' });
  assert.equal(sys.enter(s81Station), true);
  assert.equal(sys.getState(s81Station).surfaceType, 'granite');
  assert.equal(sys.getState(s81Station).canUseInteriorCorridor, false);
  sys.setLookAngles(0, 0);
  for (let i = 0; i < 40; i += 1) {
    sys.step({ forward: false, backward: false, left: true, right: false, sprint: true }, s81Station, 0.05);
  }
  assert.ok(sys.getState(s81Station).localX <= -1.78, 'Must not fall onto tracks from left platform');

  const varsoviaCtx = makeDepotCtx({ trainModelId: 'varsovia', inDepotArea: false, hasSurfaceStart: false, distanceToStationM: 0 });
  assert.equal(sys.getState(varsoviaCtx).canUseInteriorCorridor, true);
});

test('Pre-shift 3-point inspection in Cold & Dark awards +25% XP bonus multiplier', () => {
  const engine = new MetroSimulationEngine(new MetroTrainPhysics(), new MetroScoringRules());
  engine.setColdDarkStart(true);
  engine.start();
  assert.equal(engine.toggleWalkAround(), true);
  assert.equal(engine.interactWalkAround('coupler').action, 'inspected');
  assert.equal(engine.interactWalkAround('shoe').action, 'inspected');
  const third = engine.interactWalkAround('lights_glass');
  assert.equal(third.action, 'inspected');
  assert.equal(third.allCompletedNow, true);
  const snap = engine.getSnapshot();
  assert.equal(snap.walkAround?.inspectionCompleted, true);
  assert.equal(snap.walkAround?.inspectionXpBonusPct, 25);

  const xpWithBonus = calculateCourseXp(snap, 0, 1);
  const baseSnap = { ...snap, walkAround: { ...snap.walkAround!, inspectionXpBonusPct: 0 } };
  const xpWithoutBonus = calculateCourseXp(baseSnap, 0, 1);
  assert.ok(xpWithBonus.modeMultiplier > xpWithoutBonus.modeMultiplier);
});

test('CabRadioSystem manages 4 channels, squelch pulses, and red-S1 comfort decay shield', () => {
  assert.equal(CAB_RADIO_CHANNELS.length, 4);
  assert.equal(getCabRadioActionsForChannel(4).length, 5);
  const radio = new CabRadioSystem();
  assert.equal(radio.setChannel(3), true);
  assert.equal(radio.getState().squelchPulseId, 1);
  const washRes = radio.transmit('ch3_report_wash', false);
  assert.equal(washRes.accepted, true);
  assert.equal(radio.getState().washReported, true);

  const paRes = radio.transmit('ch4_pa_technical_stop', false);
  assert.equal(paRes.paAnnouncementId, 'tunnel_stop_apology');
  assert.equal(radio.getState().comfortDecayShieldActive, true);

  const comfort = new PassengerComfortSystem();
  for (let i = 0; i < 200; i += 1) {
    comfort.step({
      dtSec: 0.1, speedKmh: 0, netAccelerationMs2: 0, leverTarget: 0, emergencyBrake: false,
      curvatureRadPerM: 0, curveLimitKmh: null, distanceToStationM: 400, doorsOpen: false,
      waitingAtRedS1: true, comfortDecayPaused: true,
    });
  }
  assert.equal(comfort.getState().currentPercent, 100, 'Shield should pause comfort decay at red S1');

  for (let i = 0; i < 200; i += 1) {
    comfort.step({
      dtSec: 0.1, speedKmh: 0, netAccelerationMs2: 0, leverTarget: 0, emergencyBrake: false,
      curvatureRadPerM: 0, curveLimitKmh: null, distanceToStationM: 400, doorsOpen: false,
      waitingAtRedS1: true, comfortDecayPaused: false,
    });
  }
  assert.ok(comfort.getState().currentPercent < 95, 'Without announcement, long red-S1 stop decays comfort');
});

test('MetroSimulationEngine integrates CabRadio squelch audio event and PA broadcasts', () => {
  const engine = new MetroSimulationEngine(new MetroTrainPhysics(), new MetroScoringRules());
  engine.start();
  assert.equal(engine.setCabRadioChannel(4), true);
  assert.equal(engine.transmitCabRadio('ch4_pa_terminus'), true);
  const events = engine.step(IDLE_INPUT, 0.05);
  assert.equal(events.radioSquelchClick, true);
  assert.equal(events.paAnnouncementTriggered, true);
  assert.equal(engine.getSnapshot().cabRadio?.activeChannel, 4);
  assert.equal(engine.getSnapshot().cabRadio?.transmissionCount, 1);
});
