import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  computeStationarySafeSuspensionScale,
  createInitialTramCameraDampingState,
  stepTramCameraDamping,
} from '../modules/trams/physics/tramCameraDamping';
import { formatTramTopBarPowerAndDoors } from '../modules/trams/ui/tramHudVisibilityRules';
import { computeTramMirrorCameraPose } from '../modules/trams/vehicles/tramMirrorOpticsMath';

describe('Tram Cockpit & HUD Overhaul v2.1', () => {
  describe('computeStationarySafeSuspensionScale', () => {
    it('returns exact zero while stationary or creeping below 0.4 km/h', () => {
      assert.equal(computeStationarySafeSuspensionScale(0, 0.5), 0);
      assert.equal(computeStationarySafeSuspensionScale(0.35, 0.5), 0);
      assert.equal(computeStationarySafeSuspensionScale(-0.4, 0.5), 0);
      assert.equal(computeStationarySafeSuspensionScale(25, 0), 0);
    });

    it('ramps smoothly between 0.4 and 4.0 km/h and reaches full baseScale above 4.0 km/h', () => {
      const mid = computeStationarySafeSuspensionScale(2.2, 0.5);
      assert.ok(mid > 0.2 && mid < 0.3, `Expected ~0.25 at midpoint, got ${mid}`);
      assert.equal(computeStationarySafeSuspensionScale(4.0, 0.46), 0.46);
      assert.equal(computeStationarySafeSuspensionScale(38.0, 0.46), 0.46);
    });

    it('keeps damped camera completely motionless when target is stationary', () => {
      const s0 = stepTramCameraDamping(createInitialTramCameraDampingState(), {
        posX: 10,
        posY: 1.9,
        posZ: -20,
        yawRad: 0.2,
        pitchRad: -0.1,
        rollRad: 0,
        targetLookYawRad: 0,
        targetLookPitchRad: 0,
        dtSec: 0.016,
      });
      const s1 = stepTramCameraDamping(s0, {
        posX: 10,
        posY: 1.9,
        posZ: -20,
        yawRad: 0.2,
        pitchRad: -0.1,
        rollRad: 0,
        targetLookYawRad: 0,
        targetLookPitchRad: 0,
        dtSec: 0.016,
      });
      assert.equal(s1.posX, s0.posX);
      assert.equal(s1.posY, s0.posY);
      assert.equal(s1.posZ, s0.posZ);
      assert.equal(s1.pitchRad, s0.pitchRad);
      assert.equal(s1.rollRad, s0.rollRad);
    });
  });

  describe('computeTramMirrorCameraPose', () => {
    it('frames tram flank and platform backward along the consist at yaw = 0', () => {
      const left = computeTramMirrorCameraPose({ x: 0, y: 0, z: 0, yawRad: 0 }, -1);
      const right = computeTramMirrorCameraPose({ x: 0, y: 0, z: 0, yawRad: 0 }, 1);

      assert.ok(left.posX < -1.2 && left.posZ < -2.0);
      assert.ok(right.posX > 1.2 && right.posZ < -2.0);
      assert.ok(left.targetZ > left.posZ + 10, 'Left mirror must look backward along the consist');
      assert.ok(right.targetZ > right.posZ + 10, 'Right mirror must look backward along boarding doors');
      assert.ok(left.targetY < left.posY, 'Left mirror must tilt gently downward toward trackbed');
      assert.ok(right.targetY < right.posY, 'Right mirror must tilt gently downward toward platform');
    });

    it('rotates mount and look-at target consistently with lead section yaw', () => {
      const yaw = Math.PI / 2;
      const right = computeTramMirrorCameraPose({ x: 100, y: 2, z: -50, yawRad: yaw }, 1);
      // At yaw = +PI/2, local +Z maps to +X, so backward target must lie at greater X than mount
      assert.ok(right.targetX > right.posX + 10);
      assert.ok(Math.abs(right.posY - 4.18) < 0.01);
      assert.ok(right.targetY < right.posY);
    });
  });

  describe('formatTramTopBarPowerAndDoors', () => {
    it('guides cold-dark R-3 startup cleanly in the thin top bar without floating cards', () => {
      const batOff = formatTramTopBarPowerAndDoors({
        selectedVehicle: 'pesa_120na_swing',
        doorState: 'closed',
        leftDoorsOpen: false,
        rightDoorsOpen: false,
        batteryConverterOn: false,
        pantographUp: false,
        wsBreakerTripped: false,
        lineVoltageV: 0,
      });
      assert.equal(batOff.doorsLabelPl, 'DRZWI: ZAMK');
      assert.equal(batOff.powerLabelPl, 'BAT WYŁ [U]');
      assert.equal(batOff.powerTone, 'warn');

      const pantoDown = formatTramTopBarPowerAndDoors({
        selectedVehicle: 'pesa_120na_swing',
        doorState: 'closed',
        leftDoorsOpen: false,
        rightDoorsOpen: false,
        batteryConverterOn: true,
        pantographUp: false,
        wsBreakerTripped: false,
        lineVoltageV: 0,
      });
      assert.equal(pantoDown.powerLabelPl, 'PANTO DÓŁ [P]');

      const ready = formatTramTopBarPowerAndDoors({
        selectedVehicle: 'pesa_120na_swing',
        doorState: 'open',
        leftDoorsOpen: false,
        rightDoorsOpen: true,
        batteryConverterOn: true,
        pantographUp: true,
        wsBreakerTripped: false,
        lineVoltageV: 602,
      });
      assert.equal(ready.doorsLabelPl, 'DRZWI: OTW');
      assert.equal(ready.doorsOpen, true);
      assert.equal(ready.powerLabelPl, '602V OK');
      assert.equal(ready.powerTone, 'ok');
    });

    it('reports WS breaker trips and bi-directional Warsolino L/P door badges accurately', () => {
      const warsolinoLeft = formatTramTopBarPowerAndDoors({
        selectedVehicle: 'hyundai_140n_warsolino',
        doorState: 'open',
        leftDoorsOpen: true,
        rightDoorsOpen: false,
        batteryConverterOn: true,
        pantographUp: true,
        wsBreakerTripped: true,
        lineVoltageV: 0,
      });
      assert.equal(warsolinoLeft.doorsLabelPl, 'DRZWI L: OTW');
      assert.equal(warsolinoLeft.powerLabelPl, 'WS 600V WYŁ [G]');
      assert.equal(warsolinoLeft.powerTone, 'danger');
    });
  });
});
