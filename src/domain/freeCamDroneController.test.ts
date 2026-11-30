import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { FreeCamDroneController } from './freeCamDroneController';

describe('FreeCamDroneController (F8)', () => {
  it('flies smoothly with WASD + QE + Shift boost and respects bounds', () => {
    const drone = new FreeCamDroneController();
    drone.enter(0, 3, 0, 0, 0);
    assert.equal(drone.getState().active, true);
    const s1 = drone.stepMovement({ forward: true, backward: false, left: false, right: false, up: true, down: false, boost: true }, 0.1, -10);
    assert.ok(s1.z < -1.0);
    assert.ok(s1.y > 4.0);
    assert.equal(s1.boostActive, true);
    drone.applyLookDelta(100, -50);
    assert.ok(drone.getState().yaw < 0);
    drone.exit();
    assert.equal(drone.getState().active, false);
  });
});
