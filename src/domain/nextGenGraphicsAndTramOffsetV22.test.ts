import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeMetroRealisticExposure,
  computeSurfaceToneMappingExposure,
  NEXT_GEN_BLOOM_THRESHOLD,
  resolveNextGenGraphicsProfile,
  resolveShadowMapSize,
} from './nextGenGraphicsProfile';
import { computeArticulatedSectionPoses } from '../modules/trams/physics/articulatedConsistMath';
import {
  createInitialOncomingTramFleet,
  sampleOncomingTramSectionPoses,
  stepOncomingTramFleet,
} from '../modules/trams/physics/oncomingTramFleetLogic';
import { sampleTramRouteSpline } from '../modules/trams/routes/line9SplineMath';
import {
  computePassingLateralClearanceM,
  computeRailHeadOffsetsM,
  evaluateOncomingTrackLateralOffsetM,
  evaluatePlayerTrackLateralOffsetM,
  sampleTramTrackPose,
  TRAM_HALF_GAUGE_M,
  TRAM_LEFT_TRACK_OFFSET_M,
  TRAM_RIGHT_TRACK_OFFSET_M,
} from '../modules/trams/routes/tramTrackOffsetMath';
import { getTramStreetCorridorBounds } from '../modules/trams/scene/tramZoneIsolationSpec';

test('Part 1: Player track aligns to right-hand track (+1.60m) and transitions smoothly from R-3 Mokotów Bay 2', () => {
  // Line 9 public street stays strictly on +1.60m right-hand track
  assert.equal(evaluatePlayerTrackLateralOffsetM(500, '9'), TRAM_RIGHT_TRACK_OFFSET_M);
  assert.equal(evaluateOncomingTrackLateralOffsetM(500, '9'), TRAM_LEFT_TRACK_OFFSET_M);

  // Line 17 inside Zajezdnia R-3 Mokotów stays centered on Bay 2 (0.0m) then smoothly merges onto +1.60m
  assert.equal(evaluatePlayerTrackLateralOffsetM(32, '17'), 0);
  assert.equal(evaluatePlayerTrackLateralOffsetM(108, '17'), 0);
  const midMerge = evaluatePlayerTrackLateralOffsetM(158, '17');
  assert.ok(midMerge > 0.7 && midMerge < 0.9, `Mid-merge offset expected ~0.80m, got ${midMerge}`);
  assert.equal(evaluatePlayerTrackLateralOffsetM(208, '17'), TRAM_RIGHT_TRACK_OFFSET_M);
  assert.equal(evaluatePlayerTrackLateralOffsetM(1200, '17'), TRAM_RIGHT_TRACK_OFFSET_M);

  // Rail gauge around right-hand track center is exact 1435mm (±0.7175m)
  const [leftRail, rightRail] = computeRailHeadOffsetsM(800, '9', 'player');
  assert.equal(Number((rightRail - leftRail).toFixed(4)), TRAM_HALF_GAUGE_M * 2);
  assert.ok(leftRail > 0.85 && rightRail < 2.35);

  // Body-to-body passing clearance between 2.40m trams on +1.60m and -1.60m is 0.80m
  assert.equal(computePassingLateralClearanceM(), 0.8);
});

test('Part 1: All 3 player tram models roll centered on right-hand track on street and Bay 2 in depot', () => {
  for (const veh of ['pesa_120na_swing', 'konstal_105na', 'hyundai_140n_warsolino'] as const) {
    const streetPoses = computeArticulatedSectionPoses(900, veh, '9', 1);
    const streetCorridor = sampleTramRouteSpline(900, '9');
    const streetRight = sampleTramTrackPose(900, '9', 'player');
    const dxFromRight = Math.hypot(streetPoses[0].x - streetRight.x, streetPoses[0].z - streetRight.z);
    const dxFromMedian = Math.hypot(streetPoses[0].x - streetCorridor.x, streetPoses[0].z - streetCorridor.z);
    assert.ok(dxFromRight < 0.12, `${veh} should sit centered on right track, got drift ${dxFromRight}`);
    assert.ok(dxFromMedian > 1.45, `${veh} must not ride along X=0 median, got dist ${dxFromMedian}`);

    // Inside R-3 Mokotów Bay 2 (Line 17, s = 34m) must remain aligned on depot bay axis (0.0m)
    const depotPoses = computeArticulatedSectionPoses(34, veh, '17', 1);
    const depotAxis = sampleTramRouteSpline(34, '17');
    const depotDrift = Math.hypot(depotPoses[0].x - depotAxis.x, depotPoses[0].z - depotAxis.z);
    assert.ok(depotDrift < 0.08, `${veh} inside R-3 Bay 2 must stay centered on bay axis, got ${depotDrift}`);
  }
});

test('Part 1: Oncoming AI fleet mixes Swing, 105Na, and Warsolino strictly on left track (-1.60m) outside depot/loops', () => {
  for (const lineId of ['9', '17'] as const) {
    const bounds = getTramStreetCorridorBounds(lineId);
    const initial = createInitialOncomingTramFleet(lineId);
    const vehicleTypes = new Set(initial.map((u) => u.vehicleId));
    assert.equal(vehicleTypes.has('pesa_120na_swing'), true);
    assert.equal(vehicleTypes.has('konstal_105na'), true);
    assert.equal(vehicleTypes.has('hyundai_140n_warsolino'), true);

    let current = initial;
    for (let step = 0; step < 80; step += 1) {
      current = stepOncomingTramFleet(current, lineId, 0.1);
    }

    for (const unit of current) {
      assert.equal(unit.lateralOffsetM, TRAM_LEFT_TRACK_OFFSET_M);
      assert.ok(
        unit.sM >= bounds.streetStartM && unit.sM <= bounds.streetEndM,
        `Oncoming tram ${unit.id} on line ${lineId} escaped public corridor: s=${unit.sM}`,
      );
      const secPoses = sampleOncomingTramSectionPoses(unit, lineId);
      const playerAtSameS = sampleTramTrackPose(unit.sM, lineId, 'player');
      const sepM = Math.hypot(secPoses[0].x - playerAtSameS.x, secPoses[0].z - playerAtSameS.z);
      assert.ok(sepM >= 3.05, `Oncoming tram must keep >= 3.05m centerline separation, got ${sepM}`);
    }
  }
});

test('Part 2: Unified Next-Gen Graphics Engine profiles scale shadows (0/1K/2K/4K), Bloom, SMAA, GTAO & software WebGL', () => {
  assert.equal(resolveShadowMapSize('low', false), 0);
  assert.equal(resolveShadowMapSize('medium', false), 1024);
  assert.equal(resolveShadowMapSize('high', false), 2048);
  assert.equal(resolveShadowMapSize('ultra', false), 4096);
  assert.equal(resolveShadowMapSize('ultra', true), 0);

  // Default High profile on GPU: 2K soft shadows, selective Bloom, SMAA, MSAA 4x, no GTAO
  const highGpu = resolveNextGenGraphicsProfile('high', false, true, 8);
  assert.equal(highGpu.shadowMapSize, 2048);
  assert.equal(highGpu.enableSoftShadows, true);
  assert.equal(highGpu.postProcessing.useComposer, true);
  assert.equal(highGpu.postProcessing.enableBloom, true);
  assert.equal(highGpu.postProcessing.enableSmaa, true);
  assert.equal(highGpu.postProcessing.msaaSamples, 4);
  assert.equal(highGpu.postProcessing.enableGtao, false);
  assert.ok(highGpu.bloomThreshold >= NEXT_GEN_BLOOM_THRESHOLD);

  // Ultra profile on GPU: 4K soft shadows + GTAO
  const ultraGpu = resolveNextGenGraphicsProfile('ultra', false, true, 16);
  assert.equal(ultraGpu.shadowMapSize, 4096);
  assert.equal(ultraGpu.postProcessing.enableGtao, true);
  assert.equal(ultraGpu.maxAnisotropy, 16);

  // Software WebGL bypasses shadows & composer while preserving IBL
  const highSw = resolveNextGenGraphicsProfile('high', true, true, 8);
  assert.equal(highSw.shadowMapSize, 0);
  assert.equal(highSw.postProcessing.useComposer, false);
  assert.equal(highSw.enableIbl, true);

  // Realistic ACES Filmic exposure: Metro dark tunnels stay punchy while surface daylight avoids washout
  const tunnelExp = computeMetroRealisticExposure(0, false, true);
  const surfaceNoonExp = computeSurfaceToneMappingExposure('noon', false, false);
  assert.ok(tunnelExp > surfaceNoonExp, `Tunnel exposure (${tunnelExp}) should exceed bright noon surface (${surfaceNoonExp})`);
});
