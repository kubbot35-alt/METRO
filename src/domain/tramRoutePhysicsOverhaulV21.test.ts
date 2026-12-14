import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  computeArticulatedSectionPoses,
  TramSimulationEngine,
} from '../modules/trams/physics';
import {
  evaluateSplineArcScale,
  getTramRouteCatalog,
  resolveParallelRoadSignalAspect,
  sampleTramRouteSpline,
} from '../modules/trams/routes';

function wrapAngleDelta(a: number, b: number): number {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

describe('Tram Route & Physics Overhaul v2.1', () => {
  it('maintains smooth C2 yaw and pitch continuity along the entire Line 9 and Line 17 splines', () => {
    for (const lineId of ['9', '17'] as const) {
      const totalM = getTramRouteCatalog(lineId).totalDistanceM;
      let prev = sampleTramRouteSpline(0, lineId);
      let maxYawStep = 0;
      let maxPitchStep = 0;
      let sawCurvedArcScale = false;

      for (let s = 1; s <= totalM; s += 1) {
        const cur = sampleTramRouteSpline(s, lineId);
        assert.ok(Number.isFinite(cur.x) && Number.isFinite(cur.y) && Number.isFinite(cur.z), `line ${lineId} finite xyz at ${s}`);
        assert.ok(Number.isFinite(cur.yawRad) && Number.isFinite(cur.pitchRad), `line ${lineId} finite angles at ${s}`);

        const dYaw = Math.abs(wrapAngleDelta(cur.yawRad, prev.yawRad));
        const dPitch = Math.abs(cur.pitchRad - prev.pitchRad);
        if (dYaw > maxYawStep) maxYawStep = dYaw;
        if (dPitch > maxPitchStep) maxPitchStep = dPitch;

        const arcScale = evaluateSplineArcScale(s, lineId);
        assert.ok(arcScale >= 1.0, `line ${lineId} arcScale >= 1 at ${s}`);
        if (arcScale > 1.01) sawCurvedArcScale = true;
        prev = cur;
      }

      assert.ok(maxYawStep < 0.025, `line ${lineId} maxYawStep ${maxYawStep} should stay smooth (< 0.025 rad/m)`);
      assert.ok(maxPitchStep < 0.008, `line ${lineId} maxPitchStep ${maxPitchStep} should stay smooth (< 0.008 rad/m)`);
      assert.ok(sawCurvedArcScale, `line ${lineId} should report arcScale > 1.01 on curved corridors`);
    }
  });

  it('keeps Line 17 dead-straight inside the R-3 Mokotow depot hall and yard, then merges smoothly onto ul. Woronicza', () => {
    const baseX = sampleTramRouteSpline(12, '17').x;
    for (let s = 12; s <= 106; s += 2) {
      const sample = sampleTramRouteSpline(s, '17');
      assert.ok(Math.abs(sample.x - baseX) < 1e-4, `Line 17 inside depot hall/yard must remain straight at s=${s}`);
    }
    const midMerge = sampleTramRouteSpline(158, '17');
    const woroniczaMerged = sampleTramRouteSpline(208, '17');
    assert.ok(midMerge.x > baseX + 8 && midMerge.x < -4, `Mid-turnout should curve steadily toward ul. Woronicza (got x=${midMerge.x})`);
    assert.ok(Math.abs(woroniczaMerged.x) < 0.1, `Line 17 should cleanly join ul. Woronicza centerline at s=208m (got x=${woroniczaMerged.x})`);
  });

  it('preserves physical articulated section chord spacing on curved stretches via arc-scale normalization', () => {
    // Sample on a distinctly curved portion of Line 9 (Pl. Narutowicza / Al. Jerozolimskie bend)
    const poses = computeArticulatedSectionPoses(480, 'pesa_120na_swing', '9');
    assert.equal(poses.length, 5);
    const expectedChords = [6.0, 5.6, 5.6, 6.0];
    for (let i = 0; i < expectedChords.length; i += 1) {
      const a = poses[i];
      const b = poses[i + 1];
      const chord = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z);
      assert.ok(
        Math.abs(chord - expectedChords[i]) < 0.25,
        `articulated chord ${i} (${chord.toFixed(2)}m) should closely match physical length ${expectedChords[i]}m`,
      );
    }
  });

  it('provides distinct progressive acceleration, smooth 0% coasting, service braking, and emergency braking', () => {
    const engine = new TramSimulationEngine();
    engine.setLine('9');
    engine.setVehicle('pesa_120na_swing');
    engine.setStartMode('loop_quick');
    engine.setWeather('clear');
    engine.startCourse();

    // 1. Progressive power notch (+75%) accelerates smoothly without snapping
    engine.setControllerNotch(0.75);
    for (let i = 0; i < 140; i += 1) engine.step(0.05);
    const cruiseSnap = engine.getSnapshot();
    assert.ok(cruiseSnap.speedKmh > 18 && cruiseSnap.speedKmh < 55, `expected realistic cruise speed, got ${cruiseSnap.speedKmh}`);
    assert.ok(cruiseSnap.accelerationMs2 > 0.2, 'tram should be accelerating under +75% power');

    // 2. Coasting (0% WYBIEG) glides smoothly with gentle rolling resistance
    engine.setControllerNotch(0);
    for (let i = 0; i < 10; i += 1) engine.step(0.05);
    const coastStart = engine.getSnapshot();
    for (let i = 0; i < 60; i += 1) engine.step(0.05);
    const coastAfter3s = engine.getSnapshot();
    const coastDropKmh = coastStart.speedKmh - coastAfter3s.speedKmh;
    assert.ok(
      coastDropKmh > 0.2 && coastDropKmh < 5.5,
      `0% WYBIEG should coast smoothly with gentle drag (dropped ${coastDropKmh.toFixed(2)} km/h over 3s)`,
    );

    // 3. Service braking (-75%) decelerates significantly faster than coasting
    engine.setControllerNotch(-0.75);
    for (let i = 0; i < 20; i += 1) engine.step(0.05);
    const brakeSnap = engine.getSnapshot();
    const brakeDropKmh = coastAfter3s.speedKmh - brakeSnap.speedKmh;
    assert.ok(brakeDropKmh > 3.5, `service braking should decelerate decisively (dropped ${brakeDropKmh.toFixed(2)} km/h in 1s)`);

    // 4. Emergency track brake (Space) triggers immediate high deceleration
    engine.triggerEmergencyTrackBrake();
    for (let i = 0; i < 10; i += 1) engine.step(0.05);
    const emerSnap = engine.getSnapshot();
    assert.equal(emerSnap.trackBrakeActive, true);
    assert.ok(emerSnap.speedKmh < brakeSnap.speedKmh - 2.0, 'emergency track brake should shed speed rapidly');
  });

  it('synchronizes parallel roadway R/Y/G traffic signals cleanly with Polish SB tram aspects', () => {
    assert.equal(resolveParallelRoadSignalAspect('go_straight'), 'green');
    assert.equal(resolveParallelRoadSignalAspect('go_left'), 'green');
    assert.equal(resolveParallelRoadSignalAspect('go_right'), 'green');
    assert.equal(resolveParallelRoadSignalAspect('attention_blinking'), 'amber');
    assert.equal(resolveParallelRoadSignalAspect('stop'), 'red');
  });
});
