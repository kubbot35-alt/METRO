import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  createInitialSurfaceSuspensionState,
  loadSurfaceGlbMod,
  removeSurfaceGlbMod,
  sanitizeGlbModTransform,
  saveSurfaceGlbMod,
  stepSurfaceSuspension,
  updateSurfaceGlbModTransform,
  validateGlbFileName,
} from '../core';
import {
  createInitialBusAiPedestrians,
  stepBusAiTrafficAndPedestrians,
} from '../modules/buses/physics/busAiTrafficAndOnDemand';
import type { IBusAiVehicleState } from '../modules/buses/physics/busPhysicsTypes';
import {
  createInitialAiPedestrians,
  stepAiTrafficAndPedestrians,
} from '../modules/trams/physics/aiTrafficAndPedestrians';
import type { IAiRoadVehicleState } from '../modules/trams/physics/tramPhysicsTypes';

describe('KROK 8 — Suspension Physics, Smart AI Traffic & .GLB Mod Store', () => {
  it('simulates braking dive, acceleration squat, cornering roll, bump heave, and 0% motion scale', () => {
    let st = createInitialSurfaceSuspensionState();
    let res = stepSurfaceSuspension(st, {
      dtSec: 0.032,
      speedKmh: 45,
      accelerationMs2: -3.4,
      lateralAccelMs2: 0,
      surfaceRoughness01: 0.2,
      profile: 'bus_pneumatic',
    });
    for (let i = 0; i < 8; i += 1) {
      res = stepSurfaceSuspension(res.state, {
        dtSec: 0.032,
        speedKmh: 38,
        accelerationMs2: -3.4,
        lateralAccelMs2: 0,
        surfaceRoughness01: 0.2,
        profile: 'bus_pneumatic',
      });
    }
    assert.ok(res.camPitchRad < -0.015, `expected nose dive on braking, got ${res.camPitchRad}`);

    // Strong acceleration squat
    st = createInitialSurfaceSuspensionState();
    for (let i = 0; i < 10; i += 1) {
      res = stepSurfaceSuspension(st, {
        dtSec: 0.032,
        speedKmh: 25,
        accelerationMs2: 2.2,
        lateralAccelMs2: 2.0,
        surfaceRoughness01: 0.25,
        profile: 'bus_pneumatic',
      });
      st = res.state;
    }
    assert.ok(res.camPitchRad > 0.01, `expected squat pitch > 0 on accel, got ${res.camPitchRad}`);
    assert.ok(res.camRollRad < -0.01, `expected outward body roll on right turn, got ${res.camRollRad}`);

    // Bump impulse heave spike (e.g. turnout frog or curb strike)
    const bumpRes = stepSurfaceSuspension(createInitialSurfaceSuspensionState(), {
      dtSec: 0.025,
      speedKmh: 35,
      accelerationMs2: 0,
      lateralAccelMs2: 0,
      surfaceRoughness01: 0.4,
      bumpImpulseMs: 0.35,
      profile: 'tram_bogie',
    });
    assert.ok(bumpRes.camHeaveM > 0.004, `expected positive heave jolt, got ${bumpRes.camHeaveM}`);

    // Motion scale 0 disables all camera offsets cleanly
    const disabledRes = stepSurfaceSuspension(st, {
      dtSec: 0.032,
      speedKmh: 50,
      accelerationMs2: -3.5,
      lateralAccelMs2: 3.0,
      surfaceRoughness01: 0.9,
      bumpImpulseMs: 0.4,
      motionScale: 0,
      profile: 'bus_pneumatic',
    });
    assert.equal(disabledRes.camPitchRad, 0);
    assert.equal(disabledRes.camRollRad, 0);
    assert.equal(disabledRes.camHeaveM, 0);
  });

  it('brakes bus AI vehicles safely behind player bus and yields when pulling out with left blinker', () => {
    const vehicles: IBusAiVehicleState[] = [
      {
        id: 'car_following_player',
        kind: 'car',
        sM: 386,
        laneOffsetM: 0.4,
        direction: 1,
        speedKmh: 44,
        colorHex: 0x38bdf8,
        braking: false,
        yieldedToBusBlinker: false,
      },
      {
        id: 'car_yielding_bay',
        kind: 'car',
        sM: 375,
        laneOffsetM: 0.4,
        direction: 1,
        speedKmh: 42,
        colorHex: 0x94a3b8,
        braking: false,
        yieldedToBusBlinker: false,
      },
    ];
    const peds = createInitialBusAiPedestrians();

    // Case 1: Player in same lane at sM = 400 -> car behind at 386 must brake
    const r1 = stepBusAiTrafficAndPedestrians(vehicles, peds, 400, 0.5, 'off', [], 0.25, '175', 1.0);
    assert.equal(r1.vehicles[0].braking, true);
    assert.ok(r1.vehicles[0].speedKmh < 44, 'expected following car to decelerate');

    // Case 2: Player pulling out from stop bay (lateral > 1.8) with left blinker -> yields & triggers bonus
    const r2 = stepBusAiTrafficAndPedestrians(vehicles, peds, 400, 2.35, 'left', [], 0.25, '175', 1.0);
    assert.equal(r2.blinkerYieldTriggered, true);
    assert.equal(r2.vehicles[1].yieldedToBusBlinker, true);
    assert.equal(r2.vehicles[1].braking, true);
  });

  it('sets tram AI vehicle braking flag smoothly when stopping at red junction', () => {
    const vehicles: IAiRoadVehicleState[] = [
      {
        id: 'tram_ai_car',
        kind: 'car',
        sM: 490,
        laneOffsetM: 5.4,
        direction: 1,
        speedKmh: 48,
        colorHex: 0x38bdf8,
        blockingTrack: false,
        yieldedToBell: false,
        braking: false,
      },
    ];
    const peds = createInitialAiPedestrians();
    const redSignal = [
      {
        spec: {
          id: 'sig_1',
          distanceM: 500,
          junctionNamePl: 'Test',
          junctionNameEn: 'Test',
          cyclePeriodSec: 40,
          greenOffsetSec: 0,
          greenDurationSec: 20,
        },
        aspect: 'go_straight' as const,
        roadTrafficRed: true,
        remainingPhaseSec: 5,
      },
    ];
    const res = stepAiTrafficAndPedestrians(vehicles, peds, 100, false, redSignal, 0.2, 1.0);
    assert.equal(res.vehicles[0].braking, true);
    assert.ok(res.vehicles[0].speedKmh < 48);
  });

  it('validates, clamps, persists, updates, and restores .GLB mod records cleanly', async () => {
    assert.equal(validateGlbFileName('solaris_custom.glb'), true);
    assert.equal(validateGlbFileName('MUG_GADGET.GLTF'), true);
    assert.equal(validateGlbFileName('malicious.exe'), false);

    const sanitized = sanitizeGlbModTransform({
      scale: 99,
      rotYDeg: 95 as unknown as 90,
      offsetY: -99,
      offsetZ: 12,
    });
    assert.equal(sanitized.scale, 5);
    assert.equal(sanitized.rotYDeg, 90);
    assert.equal(sanitized.offsetY, -3);
    assert.equal(sanitized.offsetZ, 3);

    const payload = new Uint8Array([0x67, 0x6c, 0x54, 0x46]).buffer;
    const saved = await saveSurfaceGlbMod('pesa_120na_swing', 'exterior', 'custom_swing.glb', payload, {
      scale: 1.25,
      rotYDeg: 180,
      offsetY: 0.1,
      offsetZ: -0.2,
    });
    assert.equal(saved.fileName, 'custom_swing.glb');
    assert.equal(saved.transform.rotYDeg, 180);

    const loaded = await loadSurfaceGlbMod('pesa_120na_swing', 'exterior');
    assert.ok(loaded);
    assert.equal(loaded.bytes.byteLength, 4);

    const updated = await updateSurfaceGlbModTransform('pesa_120na_swing', 'exterior', { scale: 2.0 });
    assert.equal(updated?.transform.scale, 2);

    await removeSurfaceGlbMod('pesa_120na_swing', 'exterior');
    const afterRemove = await loadSurfaceGlbMod('pesa_120na_swing', 'exterior');
    assert.equal(afterRemove, null);
  });
});
