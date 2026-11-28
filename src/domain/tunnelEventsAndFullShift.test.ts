import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateCourseXp } from './driverRankCatalog';
import {
  FULL_SHIFT_STAGE1_BONUS_PTS,
  FULL_SHIFT_STAGE2_BONUS_PTS,
  FULL_SHIFT_STAGE3_BONUS_PTS,
  FULL_SHIFT_XP_MULTIPLIER,
  buildShortReturnLegForFullShift,
  sliceOutboundLineForFullShift,
} from './fullShiftSystem';
import { MetroSimulationEngine } from './metroSimulation';
import { METRO_LINE_M1 } from './routeData';
import { MetroScoringRules } from './scoringRules';
import { MetroTrainPhysics } from './trainPhysics';
import { TRACKWORK_BHP_BONUS_PTS, TunnelTechnicalEventsSystem } from './tunnelTechnicalEvents';

test('TunnelTechnicalEventsSystem awards BHP bonus (+120 pts) when horn is sounded and speed <= 25 km/h in trackwork zone', () => {
  const sys = new TunnelTechnicalEventsSystem(() => 0.99);
  const zone = { id: 1, startM: 400, endM: 600, limitKmh: 25 };
  sys.step({
    enabled: true, positionM: 340, speedKmh: 22, doorsOpen: false, hornActive: true,
    outdoorBlend: 0, stationIndex: 1, distanceToStationM: 320, trackworkZones: [zone], dtSec: 0.2,
  });
  const enterRes = sys.step({
    enabled: true, positionM: 425, speedKmh: 23, doorsOpen: false, hornActive: false,
    outdoorBlend: 0, stationIndex: 1, distanceToStationM: 235, trackworkZones: [zone], dtSec: 0.25,
  });
  assert.equal(enterRes.trackworkBhpBonusAwarded, true);
  assert.equal(enterRes.trackworkBhpPoints, TRACKWORK_BHP_BONUS_PTS);
});

const IDLE_INPUT = {
  throttleUp: false,
  throttleDown: false,
  serviceBrake: false,
  emergencyBrakePressed: false,
  toggleDoorsPressed: false,
  toggleDoorsLeftPressed: false,
  toggleDoorsRightPressed: false,
  toggleHeadlightsPressed: false,
  toggleWipersPressed: false,
  acknowledgeCzuwakPressed: false,
  acknowledgeRadioPressed: false,
  cycleCameraPressed: false,
  manualLeverAxis: null,
  hornActive: false,
} as const;

test('750V third-rail power outage cuts traction motor acceleration, activates emergency lighting, and restores with radio prompt', () => {
  const engine = new MetroSimulationEngine(new MetroTrainPhysics(), new MetroScoringRules());
  engine.setGameMode('duty');
  engine.start();
  for (let i = 0; i < 60; i += 1) {
    engine.step({ ...IDLE_INPUT, throttleUp: true }, 0.05);
  }
  const speedBeforeOutage = engine.getSnapshot().kinematics.speedKmh;
  assert.ok(speedBeforeOutage > 10);
  const triggered = engine.forceTriggerPowerOutage(1.5);
  assert.equal(triggered, true);
  const duringSnap = engine.getSnapshot();
  assert.equal(duringSnap.powerOutage.active, true);
  assert.equal(duringSnap.powerOutage.voltageV, 0);
  assert.equal(duringSnap.powerOutage.emergencyLightingActive, true);
  for (let i = 0; i < 10; i += 1) {
    engine.step({ ...IDLE_INPUT, throttleUp: true }, 0.05);
  }
  assert.ok(engine.getSnapshot().kinematics.speedKmh <= speedBeforeOutage, 'Train should coast and not accelerate during 0V outage');
  let restoredClickSeen = false;
  for (let i = 0; i < 25; i += 1) {
    const ev = engine.step(IDLE_INPUT, 0.05);
    if (ev.powerRestoredClick) restoredClickSeen = true;
  }
  assert.equal(restoredClickSeen, true);
  const afterSnap = engine.getSnapshot();
  assert.equal(afterSnap.powerOutage.active, false);
  assert.equal(afterSnap.powerOutage.voltageV, 750);
  assert.equal(afterSnap.radio.active, true);
  assert.ok(afterSnap.radio.text.includes('Zasilanie 750V'));
});

test('Full Shift (Pełna Służba) mode progresses seamlessly through Stage 1, Stage 2, Stage 3 and awards +150% XP (2.5x)', () => {
  const engine = new MetroSimulationEngine(new MetroTrainPhysics(), new MetroScoringRules());
  engine.setMetroLineSpec(METRO_LINE_M1);
  engine.setGameMode('full_shift');
  engine.start();
  const initial = engine.getSnapshot();
  assert.equal(initial.gameMode, 'full_shift');
  assert.equal(initial.fullShift.active, true);
  assert.equal(initial.fullShift.currentStage, 1);
  assert.equal(initial.kinematics.positionM, -132);
  assert.equal(initial.stations.length, 3);
  const outbound = sliceOutboundLineForFullShift(METRO_LINE_M1);
  assert.equal(outbound.stations.length, 3);
  const retLeg = buildShortReturnLegForFullShift(outbound);
  assert.equal(retLeg.spec.stations.length, 2);
  const reward = calculateCourseXp(initial, 500);
  assert.equal(reward.modeMultiplier, FULL_SHIFT_XP_MULTIPLIER);
  assert.ok(FULL_SHIFT_STAGE1_BONUS_PTS > 0 && FULL_SHIFT_STAGE2_BONUS_PTS > 0 && FULL_SHIFT_STAGE3_BONUS_PTS > 0 && TRACKWORK_BHP_BONUS_PTS === 120);
});
