import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeDoorWarningLampVisual,
  computeEscalatorStepHeightY,
  computePsdEaseOutProgress,
  computeTunnelPortalImpulse,
  computeTurnoutBladeEaseCurve,
  computeTwoStagePlugDoorPose,
  computeWiperPendulumAngle,
  DOOR_CLOSING_WARNING_SEC,
  stepButtonTravel,
  stepSemaphoreLensIntensity,
  stepTurnoutBladeSmooth,
} from './metroAnimationsMath';

test('computeTwoStagePlugDoorPose pops outward first, then slides with ease-out deceleration', () => {
  const closed = computeTwoStagePlugDoorPose(0, -1, 0.095, 0.62);
  assert.equal(closed.popOutX, 0);
  assert.equal(closed.slideZ, 0);

  const stage1 = computeTwoStagePlugDoorPose(0.15, -1, 0.095, 0.62);
  assert.ok(stage1.popOutX < -0.05, 'Left door should pop outward along -X during Stage 1');
  assert.equal(stage1.slideZ, 0, 'Door should not slide along Z before Stage 1 completes');

  const mid = computeTwoStagePlugDoorPose(0.6, 1, 0.095, 0.62);
  assert.ok(Math.abs(mid.popOutX - 0.095) < 1e-6, 'Right door should be fully popped outward in Stage 2');
  assert.ok(mid.slideZ > 0.45 && mid.slideZ < 0.62, 'Ease-out curve should exceed linear mid-slide');

  const open = computeTwoStagePlugDoorPose(1, 1, 0.095, 0.62);
  assert.ok(Math.abs(open.popOutX - 0.095) < 1e-6);
  assert.ok(Math.abs(open.slideZ - 0.62) < 1e-6);
});

test('computeWiperPendulumAngle slows smoothly near extreme sweep positions', () => {
  const park = computeWiperPendulumAngle(0, 1.34, -1.08);
  const full = computeWiperPendulumAngle(1, 1.34, -1.08);
  const nearStart = computeWiperPendulumAngle(0.08, 1.34, -1.08);
  const center = computeWiperPendulumAngle(0.5, 1.34, -1.08);

  assert.equal(park, 1.34);
  assert.equal(full, -1.08);
  assert.ok(Math.abs(nearStart - 1.34) < 0.03, 'Wiper must decelerate/ease near park endpoint');
  assert.ok(Math.abs(center - (1.34 - 1.08) * 0.5) < 1e-6);
});

test('computeTunnelPortalImpulse triggers on tunnel entry/exit at speed and ignores steady state', () => {
  const steady = computeTunnelPortalImpulse(0.9, 0.85, 60);
  assert.equal(steady.triggered, false);

  const slowEntry = computeTunnelPortalImpulse(0.6, 0.4, 3);
  assert.equal(slowEntry.triggered, false);

  const entry = computeTunnelPortalImpulse(0.55, 0.45, 62);
  assert.equal(entry.triggered, true);
  assert.ok(entry.pitchKickRad < 0, 'Tunnel entry creates forward pitch jolt');
  assert.ok(entry.yKickM < 0);

  const exit = computeTunnelPortalImpulse(0.45, 0.55, 62);
  assert.equal(exit.triggered, true);
  assert.ok(exit.pitchKickRad > 0, 'Tunnel exit reverses pressure direction');
});

test('stepButtonTravel creates brief press impulse and smoothly settles to target depth', () => {
  const pressed = stepButtonTravel(0, true, 0.16, 0.0045, 0.05);
  assert.ok(pressed.depthM > 0.003, 'Button should physically depress during press pulse');
  assert.ok(pressed.nextPulseSec < 0.16);

  let depth = pressed.depthM;
  let pulse = pressed.nextPulseSec;
  for (let i = 0; i < 30; i += 1) {
    const next = stepButtonTravel(depth, false, pulse, 0.0045, 0.03);
    depth = next.depthM;
    pulse = next.nextPulseSec;
  }
  assert.ok(depth < 0.0005, 'Button should smoothly spring back when released');
});

test('computeDoorWarningLampVisual flashes red/amber during 1.5s pre-close warning', () => {
  assert.equal(DOOR_CLOSING_WARNING_SEC, 1.5);
  const flashHigh = computeDoorWarningLampVisual(1.2, 0.05, false);
  const flashLow = computeDoorWarningLampVisual(1.2, 0.16, false);
  assert.equal(flashHigh.active, true);
  assert.equal(flashHigh.flashOn, true);
  assert.equal(flashHigh.colorHex, 0xef4444);
  assert.equal(flashLow.flashOn, false);
  assert.equal(flashLow.colorHex, 0xf59e0b);

  const closingSteady = computeDoorWarningLampVisual(0, 1.0, true);
  assert.equal(closingSteady.active, true);
  assert.equal(closingSteady.colorHex, 0xf59e0b);

  const idle = computeDoorWarningLampVisual(0, 1.0, false);
  assert.equal(idle.active, false);
});

test('semaphore, turnout, PSD, and escalator helpers advance smoothly and deterministically', () => {
  const up = stepSemaphoreLensIntensity(0.05, 3.4, 0.05);
  const down = stepSemaphoreLensIntensity(3.4, 0.05, 0.05);
  assert.ok(up > 1.5 && up < 3.4, 'Semaphore bulb warms up smoothly');
  assert.ok(down < 2.5 && down > 0.05, 'Semaphore bulb cools down smoothly');

  const bladeMid = stepTurnoutBladeSmooth(0, 1, 0.1);
  assert.ok(bladeMid > 0.3 && bladeMid < 0.8);
  assert.equal(computeTurnoutBladeEaseCurve(0), 0);
  assert.equal(computeTurnoutBladeEaseCurve(1), 1);

  assert.ok(computePsdEaseOutProgress(0.5) > 0.65, 'PSD ease-out moves briskly then softens at end');
  assert.ok(computeEscalatorStepHeightY(0.0, 4.6) < 0.06);
  assert.ok(computeEscalatorStepHeightY(1.0, 4.6) > 4.55);
});
