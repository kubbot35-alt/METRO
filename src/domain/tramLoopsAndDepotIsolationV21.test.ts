import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  createInitialAiPedestrians,
  createInitialAiVehicles,
  stepAiTrafficAndPedestrians,
} from '../modules/trams/physics/aiTrafficAndPedestrians';
import { evaluateAllSbSignals } from '../modules/trams/routes/sbSignalSystem';
import {
  getTramIsolatedClearZones,
  getTramStreetCorridorBounds,
  getTramStreetscapeSkipZones,
  getTramTerminalLoopDescriptors,
  isAiRoadTrafficAllowedAtS,
  isInIsolatedTramZone,
  R3_DEPOT_COMPOUND_END_S_M,
  R3_DEPOT_GATE_PORTAL_S_M,
  sampleBalloonLoopTrackPoints,
  sampleLoopSidingTrackPoints,
  wrapAiRoadVehiclePositionM,
} from '../modules/trams/scene/tramZoneIsolationSpec';

describe('Tram Loops & R-3 Mokotów Depot Spatial Isolation Fix (v2.1)', () => {
  it('strictly isolates R-3 Mokotów depot and all terminal loops from ordinary street corridors', () => {
    const b9 = getTramStreetCorridorBounds('9');
    const b17 = getTramStreetCorridorBounds('17');

    assert.ok(b9.streetStartM >= 140 && b9.streetEndM <= 3500);
    assert.ok(b17.streetStartM === R3_DEPOT_COMPOUND_END_S_M && b17.streetEndM <= 3560);
    assert.ok(R3_DEPOT_GATE_PORTAL_S_M < R3_DEPOT_COMPOUND_END_S_M);

    // Pl. Narutowicza (80m) & Wiatraczna (3540m) isolated on Line 9
    assert.equal(isInIsolatedTramZone('9', 80), true);
    assert.equal(isInIsolatedTramZone('9', 3540), true);
    assert.equal(isInIsolatedTramZone('9', 1140), false);

    // R-3 Mokotów hall (28m), gate (108m), turnout throat (175m) & PKP Służewiec loop (3640m) isolated on Line 17
    assert.equal(isInIsolatedTramZone('17', 28), true);
    assert.equal(isInIsolatedTramZone('17', 175), true);
    assert.equal(isInIsolatedTramZone('17', R3_DEPOT_GATE_PORTAL_S_M), true);
    assert.equal(isInIsolatedTramZone('17', 3640), true);
    assert.equal(isInIsolatedTramZone('17', 1180), false);
  });

  it('provides full cityscape clearZones and streetscape skipZones covering every loop and R-3 depot', () => {
    const clear9 = getTramIsolatedClearZones('9');
    const clear17 = getTramIsolatedClearZones('17');
    const skip9 = getTramStreetscapeSkipZones('9');
    const skip17 = getTramStreetscapeSkipZones('17');

    assert.equal(clear9.length, 3); // Pl. Narutowicza, Wiatraczna, Most Poniatowskiego
    assert.equal(clear17.length, 2); // R-3 Mokotów compound, PKP Służewiec terminal loop
    assert.equal(skip9.length, 2);
    assert.equal(skip17.length, 2);
    assert.ok(skip17[0].fromM === 0 && skip17[0].toM >= R3_DEPOT_COMPOUND_END_S_M);
  });

  it('guarantees AI cars and MZA buses NEVER enter any terminal loop or R-3 depot over 400 simulation steps', () => {
    for (const lineId of ['9', '17'] as const) {
      let vehicles = createInitialAiVehicles(lineId);
      let peds = createInitialAiPedestrians();
      const signals = evaluateAllSbSignals(12, lineId);
      const bounds = getTramStreetCorridorBounds(lineId);

      for (const v of vehicles) {
        assert.equal(isAiRoadTrafficAllowedAtS(lineId, v.sM), true, `Initial ${v.id} on L${lineId} at s=${v.sM}`);
      }

      for (let step = 0; step < 400; step += 1) {
        const res = stepAiTrafficAndPedestrians(vehicles, peds, 600, false, signals, 0.05, 1.0, lineId);
        vehicles = res.vehicles;
        peds = res.pedestrians;
        for (const v of vehicles) {
          assert.ok(
            v.sM > bounds.streetStartM && v.sM < bounds.streetEndM,
            `AI vehicle ${v.id} intruded outside street corridor on L${lineId}: s=${v.sM}`,
          );
          assert.equal(isInIsolatedTramZone(lineId, v.sM), false);
        }
      }

      // Direct boundary wrap verification
      assert.ok(wrapAiRoadVehiclePositionM(15, -1, lineId) > bounds.streetStartM);
      assert.ok(wrapAiRoadVehiclePositionM(3810, 1, lineId) < bounds.streetEndM);
    }
  });

  it('defines smooth continuous 180-degree balloon turnaround loops and stabling sidings for dedicated terminal hubs', () => {
    const loops9 = getTramTerminalLoopDescriptors('9');
    const loops17 = getTramTerminalLoopDescriptors('17');
    assert.equal(loops9.length, 2);
    assert.equal(loops17.length, 1);
    assert.equal(loops17[0].id, 'sluzewiec');

    const arc = sampleBalloonLoopTrackPoints(11.5, 18, -3.2, 24);
    assert.ok(arc.length >= 30);
    assert.ok(Math.abs(arc[0].x - -3.2) < 0.05 && Math.abs(arc[0].z) < 0.05);
    assert.ok(Math.abs(arc[arc.length - 1].x) < 0.05 && Math.abs(arc[arc.length - 1].z) < 0.05);

    const siding = sampleLoopSidingTrackPoints(-8.6, 4, 24, 12);
    assert.equal(siding.length, 13);
    assert.ok(Math.abs(siding[siding.length - 1].x - -8.6) < 0.05);
  });
});
