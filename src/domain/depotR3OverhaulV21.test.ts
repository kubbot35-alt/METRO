import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  DEPOT_R3_BAY_OFFSETS_X,
  DEPOT_R3_CONTACT_WIRE_Y_M,
  DEPOT_R3_HALF_GAUGE_M,
  DEPOT_R3_MESSENGER_WIRE_Y_M,
  findDepotTrackIntrusions,
  isWithinLine17DepotFootprint,
  sampleDepotTurnoutCurve,
  type IDepotClearanceBox,
} from '../modules/trams/scene/depotR3LayoutSpec';

describe('Depot R-3 Mokotów Overhaul v2.1', () => {
  it('aligns 600V overhead contact wire precisely with raised tram pantograph height (5.35m)', () => {
    assert.equal(DEPOT_R3_CONTACT_WIRE_Y_M, 5.35);
    assert.ok(DEPOT_R3_MESSENGER_WIRE_Y_M > DEPOT_R3_CONTACT_WIRE_Y_M + 0.5);
    assert.equal(DEPOT_R3_HALF_GAUGE_M, 0.7175);
    assert.deepEqual(DEPOT_R3_BAY_OFFSETS_X, [-5.2, 0, 5.2]);
  });

  it('guarantees zero static depot structures or props intrude into the active departure track', () => {
    const installedStructures: readonly IDepotClearanceBox[] = [
      { id: 'interbay-col-left', minX: -2.77, maxX: -2.53, minY: 0, maxY: 7.1, minZ: -22, maxZ: 22 },
      { id: 'interbay-col-right', minX: 2.53, maxX: 2.77, minY: 0, maxY: 7.1, minZ: -22, maxZ: 22 },
      { id: 'stabled-tram-bay1', minX: -6.36, maxX: -4.04, minY: 0, maxY: 3.1, minZ: 0.6, maxZ: 14.4 },
      { id: 'exit-sb-signal-gate', minX: 2.34, maxX: 2.76, minY: 0, maxY: 4.1, minZ: -23.6, maxZ: -23.2 },
      { id: 'exit-sb-signal-yard', minX: 2.64, maxX: 3.06, minY: 0, maxY: 4.1, minZ: -41.7, maxZ: -41.3 },
      { id: 'dir-sign-woronicza', minX: -4.22, maxX: -2.48, minY: 0, maxY: 3.0, minZ: -31.1, maxZ: -30.9 },
      { id: 'dir-sign-turnout', minX: 2.58, maxX: 4.32, minY: 0, maxY: 3.0, minZ: -47.1, maxZ: -46.9 },
      { id: 'point-machine-box', minX: 1.77, maxX: 2.33, minY: 0, maxY: 0.2, minZ: -41.9, maxZ: -41.1 },
      { id: 'wash-bay-bay3', minX: 3.05, maxX: 7.35, minY: 0, maxY: 5.3, minZ: -38.0, maxZ: -30.0 },
    ];
    assert.deepEqual(findDepotTrackIntrusions(installedStructures), []);

    // Verify detector catches any blocking wall/box accidentally placed across active track x = 0
    const badObstacle: IDepotClearanceBox = {
      id: 'blocking-yellow-box',
      minX: -0.9,
      maxX: 0.9,
      minY: 0.1,
      maxY: 2.4,
      minZ: -12,
      maxZ: -11,
    };
    assert.deepEqual(findDepotTrackIntrusions([...installedStructures, badObstacle]), ['blocking-yellow-box']);
  });

  it('converges Bay 1 and Bay 3 yard turnouts smoothly onto the main exit track x = 0', () => {
    const leftPts = sampleDepotTurnoutCurve(-5.2, -25, -44, 14);
    const rightPts = sampleDepotTurnoutCurve(5.2, -25, -44, 14);

    assert.equal(leftPts.length, 15);
    assert.equal(leftPts[0].x, -5.2);
    assert.equal(leftPts[0].z, -25);
    assert.equal(leftPts[leftPts.length - 1].x, 0);
    assert.equal(leftPts[leftPts.length - 1].z, -44);

    assert.equal(rightPts[0].x, 5.2);
    assert.equal(rightPts[rightPts.length - 1].x, 0);

    // Strictly monotonic lateral convergence
    for (let i = 1; i < leftPts.length; i += 1) {
      assert.ok(leftPts[i].x >= leftPts[i - 1].x, 'Left turnout must converge monotonically toward x = 0');
      assert.ok(rightPts[i].x <= rightPts[i - 1].x, 'Right turnout must converge monotonically toward x = 0');
    }
  });

  it('isolates Line 17 depot footprint from street masts, curbs, and buildings without affecting Line 9', () => {
    assert.equal(isWithinLine17DepotFootprint('17', 14), true);
    assert.equal(isWithinLine17DepotFootprint('17', 48), true);
    assert.equal(isWithinLine17DepotFootprint('17', 104), true);
    assert.equal(isWithinLine17DepotFootprint('17', 120), false);
    assert.equal(isWithinLine17DepotFootprint('9', 48), false);
  });
});
