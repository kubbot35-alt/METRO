import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  computeArticulatedSectionPoses,
  createInitialTramCameraDampingState,
  evaluateTramDriveCurve,
  formatTramNotchLabelPl,
  lerpAngleRad,
  stepTramCameraDamping,
  stepTramControllerDetent,
  TramSimulationEngine,
  wrapAngleRad,
} from '../modules/trams/physics';

describe('Tram Module Overhaul v2.1 — Controller Detents & Drive Physics', () => {
  it('steps cleanly across 25% master controller detents from -100% to +100%', () => {
    let notch = 0;
    const upSeq: number[] = [];
    for (let i = 0; i < 4; i += 1) {
      notch = stepTramControllerDetent(notch, 1);
      upSeq.push(notch);
    }
    assert.deepEqual(upSeq, [0.25, 0.5, 0.75, 1]);

    const downSeq: number[] = [];
    for (let i = 0; i < 8; i += 1) {
      notch = stepTramControllerDetent(notch, -1);
      downSeq.push(notch);
    }
    assert.deepEqual(downSeq, [0.75, 0.5, 0.25, 0, -0.25, -0.5, -0.75, -1]);
    assert.equal(formatTramNotchLabelPl(0.5, false), '+50% JAZDA');
    assert.equal(formatTramNotchLabelPl(-0.5, false), '-50% HAM. ED');
    assert.equal(formatTramNotchLabelPl(-0.75, false), '-75% ZASADNICZY');
    assert.equal(formatTramNotchLabelPl(-1, true), 'NAGŁY (SZYNOWY)');
  });

  it('produces zero false wheel slip on dry rails at 100% power and authentic slip + sand recovery on winter ice', () => {
    const dryRes = evaluateTramDriveCurve({
      vehicleId: 'pesa_120na_swing',
      targetNotch: 1,
      appliedNotch: 1,
      speedKmh: 20,
      has600v: true,
      trackBrakeActive: false,
      sandingActive: false,
      weather: 'clear',
      loadMassFactor: 1,
      dtSec: 0.016,
    });
    assert.equal(dryRes.wheelSlipActive, false);
    assert.ok(dryRes.accelerationMs2 > 1.25 && dryRes.accelerationMs2 < 1.55);

    const iceSlip = evaluateTramDriveCurve({
      vehicleId: 'pesa_120na_swing',
      targetNotch: 0.75,
      appliedNotch: 0.75,
      speedKmh: 15,
      has600v: true,
      trackBrakeActive: false,
      sandingActive: false,
      weather: 'winter_ice',
      loadMassFactor: 1,
      dtSec: 0.016,
    });
    assert.equal(iceSlip.wheelSlipActive, true);

    const iceWithSand = evaluateTramDriveCurve({
      vehicleId: 'pesa_120na_swing',
      targetNotch: 0.75,
      appliedNotch: 0.75,
      speedKmh: 15,
      has600v: true,
      trackBrakeActive: false,
      sandingActive: true,
      weather: 'winter_ice',
      loadMassFactor: 1,
      dtSec: 0.016,
    });
    assert.equal(iceWithSand.wheelSlipActive, false);
  });

  it('distinguishes electrodynamic braking (-25..-50%), service braking (-75..-100%), and emergency track brake', () => {
    const ed = evaluateTramDriveCurve({
      vehicleId: 'hyundai_140n_warsolino',
      targetNotch: -0.5,
      appliedNotch: -0.5,
      speedKmh: 38,
      has600v: true,
      trackBrakeActive: false,
      sandingActive: false,
      weather: 'clear',
      loadMassFactor: 1,
      dtSec: 0.016,
    });
    const service = evaluateTramDriveCurve({
      vehicleId: 'hyundai_140n_warsolino',
      targetNotch: -1,
      appliedNotch: -1,
      speedKmh: 38,
      has600v: true,
      trackBrakeActive: false,
      sandingActive: false,
      weather: 'clear',
      loadMassFactor: 1,
      dtSec: 0.016,
    });
    const emerg = evaluateTramDriveCurve({
      vehicleId: 'hyundai_140n_warsolino',
      targetNotch: -1,
      appliedNotch: -1,
      speedKmh: 38,
      has600v: true,
      trackBrakeActive: true,
      sandingActive: true,
      weather: 'clear',
      loadMassFactor: 1,
      dtSec: 0.016,
    });
    assert.equal(ed.brakeMode, 'electrodynamic');
    assert.equal(service.brakeMode, 'service');
    assert.equal(emerg.brakeMode, 'emergency');
    assert.ok(ed.accelerationMs2 > service.accelerationMs2);
    assert.ok(service.accelerationMs2 > emerg.accelerationMs2);
  });

  it('smoothly accelerates without jumpiness and engages/releases emergency brake cleanly in engine', () => {
    const eng = new TramSimulationEngine();
    eng.setLine('17');
    eng.setVehicle('pesa_120na_swing');
    eng.setStartMode('loop_quick');
    eng.setWeather('clear');
    eng.startCourse();

    eng.stepControllerDetent(1);
    eng.stepControllerDetent(1);
    let snap = eng.getSnapshot();
    assert.equal(snap.controllerNotch, 0.5);

    for (let i = 0; i < 90; i += 1) {
      snap = eng.step(0.05);
      assert.equal(snap.wheelSlipActive, false);
    }
    assert.ok(snap.speedKmh > 9.5, `Expected smooth +50% acceleration >9.5 km/h, got ${snap.speedKmh}`);

    eng.triggerEmergencyTrackBrake();
    snap = eng.step(0.05);
    assert.equal(snap.trackBrakeActive, true);
    assert.equal(snap.brakeMode, 'emergency');

    eng.releaseEmergencyTrackBrake();
    snap = eng.getSnapshot();
    assert.equal(snap.trackBrakeActive, false);
    assert.equal(snap.controllerNotch, 0);
  });
});

describe('Tram Module Overhaul v2.1 — Articulated Tracking & Camera Damping', () => {
  it('maintains chord-aligned articulated spacing on curves for Swing, Konstal 105Na, and Warsolino', () => {
    for (const vehicle of ['pesa_120na_swing', 'konstal_105na', 'hyundai_140n_warsolino'] as const) {
      const poses = computeArticulatedSectionPoses(460, vehicle, '17', 1);
      const is105 = vehicle === 'konstal_105na';
      assert.equal(poses.length, is105 ? 2 : 5);
      for (let i = 0; i < poses.length - 1; i += 1) {
        const a = poses[i];
        const b = poses[i + 1];
        const dist = Math.hypot(a.x - b.x, a.z - b.z);
        const minD = is105 ? 12.5 : 4.5;
        const maxD = is105 ? 15.0 : 8.5;
        assert.ok(dist > minD && dist < maxD, `${vehicle} joint ${i} spacing out of range: ${dist}`);
      }
    }
  });

  it('damps cab camera smoothly and handles ±pi yaw wrap without angle snap', () => {
    const wrapped = wrapAngleRad(Math.PI * 3.5);
    assert.ok(Math.abs(wrapped - -Math.PI * 0.5) < 1e-6);

    const mid = lerpAngleRad(Math.PI - 0.1, -Math.PI + 0.1, 0.5);
    assert.ok(Math.abs(Math.abs(mid) - Math.PI) < 0.05);

    let st = createInitialTramCameraDampingState();
    st = stepTramCameraDamping(st, {
      posX: 0,
      posY: 2,
      posZ: 0,
      yawRad: Math.PI - 0.05,
      pitchRad: -0.1,
      rollRad: 0,
      targetLookYawRad: 0,
      targetLookPitchRad: 0,
      dtSec: 0.016,
      snapImmediately: true,
    });
    const next = stepTramCameraDamping(st, {
      posX: 0.2,
      posY: 2.01,
      posZ: -0.5,
      yawRad: -Math.PI + 0.05,
      pitchRad: -0.1,
      rollRad: 0,
      targetLookYawRad: 0.4,
      targetLookPitchRad: 0.1,
      dtSec: 0.016,
    });
    assert.ok(next.posZ < 0 && next.posZ > -0.5);
    assert.ok(next.lookYawRad > 0 && next.lookYawRad < 0.4);
    assert.ok(Math.abs(Math.abs(next.yawRad) - Math.PI) < 0.1);
  });
});
