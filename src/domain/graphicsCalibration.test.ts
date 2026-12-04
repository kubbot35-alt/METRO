import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  BLOOM_RADIUS,
  BLOOM_STRENGTH_HIGH,
  BLOOM_STRENGTH_ULTRA,
  BLOOM_THRESHOLD,
  CAMERA_FAR_PLANE_M,
  CAMERA_NEAR_PLANE_M,
  clampSimulationDeltaSec,
  computeAdaptedExposure,
  computeTargetExposure,
  computeTunnelFogDensity,
  detectDefaultGraphicsQuality,
  MAX_SIMULATION_DT_SEC,
  RAIL_CROWN_HEIGHT_M,
  RESOLUTION_SCALE_OPTIONS,
  resolveEffectivePixelRatio,
} from './graphicsCalibration';
import { DEFAULT_GAME_SETTINGS, sanitizeGameSettings } from './settingsService';

describe('graphicsCalibration constants & resolution scaling', () => {
  it('exposes calibrated camera, rail contact, and bloom constants', () => {
    assert.equal(CAMERA_NEAR_PLANE_M, 0.12);
    assert.equal(CAMERA_FAR_PLANE_M, 1400);
    assert.equal(RAIL_CROWN_HEIGHT_M, 0.22);
    assert.equal(BLOOM_THRESHOLD, 0.98);
    assert.ok(BLOOM_STRENGTH_HIGH >= 0.08 && BLOOM_STRENGTH_HIGH <= 0.16);
    assert.ok(BLOOM_STRENGTH_ULTRA >= 0.08 && BLOOM_STRENGTH_ULTRA <= 0.16);
    assert.equal(BLOOM_RADIUS, 0.2);
    assert.equal(RESOLUTION_SCALE_OPTIONS.length, 3);
  });

  it('resolves pixel ratio for 75%, 100%, native/4K, and software WebGL', () => {
    assert.equal(resolveEffectivePixelRatio('75', 2, 2.5, false), 0.75);
    assert.equal(resolveEffectivePixelRatio('100', 2, 2.5, false), 1.0);
    assert.equal(resolveEffectivePixelRatio('native', 1.5, 3.0, false), 3.0);
    assert.equal(resolveEffectivePixelRatio('native', 2, 5.0, false), 4.0);
    assert.equal(resolveEffectivePixelRatio('native', 2, 2.0, true), 1);
    assert.equal(resolveEffectivePixelRatio(undefined, 1.5, 2.5, false), 1.5);
  });

  it('auto-detects graphics quality based on viewport and pointer type', () => {
    assert.equal(
      detectDefaultGraphicsQuality({ viewportWidth: 1920, hasCoarsePointer: false }),
      'high',
    );
    assert.equal(
      detectDefaultGraphicsQuality({ viewportWidth: 390, hasCoarsePointer: true }),
      'low',
    );
    assert.equal(
      detectDefaultGraphicsQuality({ viewportWidth: 768, hasCoarsePointer: true, deviceMemoryGb: 8 }),
      'medium',
    );
    assert.equal(
      detectDefaultGraphicsQuality({ viewportWidth: 768, hasCoarsePointer: true, deviceMemoryGb: 4 }),
      'low',
    );
  });
});

describe('exposure adaptation, tunnel fog, and dt clamping', () => {
  it('clamps simulation delta time strictly to <= 0.05s and rejects invalid values', () => {
    assert.equal(clampSimulationDeltaSec(0.5), MAX_SIMULATION_DT_SEC);
    assert.equal(clampSimulationDeltaSec(0.016), 0.016);
    assert.equal(clampSimulationDeltaSec(-0.2), 0);
    assert.equal(clampSimulationDeltaSec(Number.NaN), 0);
    assert.equal(clampSimulationDeltaSec(Number.POSITIVE_INFINITY), 0);
  });

  it('smoothly adapts exposure between tunnel and bright daylight depot without overshoot', () => {
    const tunnelTarget = computeTargetExposure(0, 'rush', 'clear');
    const depotTarget = computeTargetExposure(1, 'rush', 'clear');
    assert.ok(tunnelTarget > depotTarget);

    let exposure = tunnelTarget;
    for (let i = 0; i < 40; i += 1) {
      exposure = computeAdaptedExposure(exposure, 1, 'rush', 'clear', 0.05);
    }
    assert.ok(exposure >= depotTarget);
    assert.ok(Math.abs(exposure - depotTarget) < 0.01);
  });

  it('reduces tunnel fog density slightly when high beams are active', () => {
    const lowBeam = computeTunnelFogDensity(0.012, 'high', false);
    const highBeam = computeTunnelFogDensity(0.012, 'high', true);
    const mobileLow = computeTunnelFogDensity(0.012, 'low', false);
    assert.ok(highBeam < lowBeam);
    assert.ok(mobileLow > lowBeam);
  });

  it('sanitizes resolutionScale settings with safe preset-capped fallback', () => {
    const valid = sanitizeGameSettings({ ...DEFAULT_GAME_SETTINGS, resolutionScale: '75' });
    assert.equal(valid.resolutionScale, '75');
    const invalid = sanitizeGameSettings({
      ...DEFAULT_GAME_SETTINGS,
      resolutionScale: '8k' as never,
    });
    assert.equal(invalid.resolutionScale, undefined);
  });
});
