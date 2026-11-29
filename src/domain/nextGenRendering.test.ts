import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  computeLensGlareIntensity,
  resolvePostProcessingFeatures,
} from './graphicsCalibration';

describe('resolvePostProcessingFeatures', () => {
  it('enables WebGL2 MSAA 4x, Bloom, SMAA, and Color Grading on High preset without GTAO', () => {
    const flags = resolvePostProcessingFeatures('high', false, true);
    assert.equal(flags.useComposer, true);
    assert.equal(flags.msaaSamples, 4);
    assert.equal(flags.enableBloom, true);
    assert.equal(flags.enableSmaa, true);
    assert.equal(flags.enableGtao, false);
    assert.equal(flags.enableColorGrade, true);
    assert.ok(flags.chromaticAmount > 0);
  });

  it('enables GTAO in addition to MSAA 4x and SMAA on Ultra 4K preset', () => {
    const flags = resolvePostProcessingFeatures('ultra', false, true);
    assert.equal(flags.useComposer, true);
    assert.equal(flags.msaaSamples, 4);
    assert.equal(flags.enableSmaa, true);
    assert.equal(flags.enableGtao, true);
    assert.ok(flags.chromaticAmount > resolvePostProcessingFeatures('high', false, true).chromaticAmount);
  });

  it('disables composer passes on Low, Medium, or software WebGL renderers', () => {
    for (const flags of [
      resolvePostProcessingFeatures('low', false, true),
      resolvePostProcessingFeatures('medium', false, true),
      resolvePostProcessingFeatures('ultra', true, true),
    ]) {
      assert.equal(flags.useComposer, false);
      assert.equal(flags.msaaSamples, 0);
      assert.equal(flags.enableSmaa, false);
      assert.equal(flags.enableGtao, false);
      assert.equal(flags.enableColorGrade, false);
      assert.equal(flags.chromaticAmount, 0);
    }
  });

  it('falls back to msaaSamples=0 on WebGL1 while keeping SMAA active on High/Ultra', () => {
    const flags = resolvePostProcessingFeatures('high', false, false);
    assert.equal(flags.useComposer, true);
    assert.equal(flags.msaaSamples, 0);
    assert.equal(flags.enableSmaa, true);
  });
});

describe('computeLensGlareIntensity', () => {
  it('scales glare brightness and size up as distance closes in dark tunnels', () => {
    const far = computeLensGlareIntensity(220, 0, true);
    const mid = computeLensGlareIntensity(90, 0, true);
    const close = computeLensGlareIntensity(22, 0, true);
    assert.ok(far.opacity > 0 && mid.opacity > far.opacity && close.opacity > mid.opacity);
    assert.ok(close.scaleM > mid.scaleM && mid.scaleM > far.scaleM);
  });

  it('attenuates glare outdoors and turns off when headlights are off or out of range', () => {
    const tunnel = computeLensGlareIntensity(40, 0, true);
    const outdoor = computeLensGlareIntensity(40, 1, true);
    assert.ok(outdoor.opacity < tunnel.opacity);
    assert.equal(computeLensGlareIntensity(40, 0, false).opacity, 0);
    assert.equal(computeLensGlareIntensity(450, 0, true).opacity, 0);
  });
});
