import assert from 'node:assert/strict';
import test from 'node:test';
import { getCabControlSpec } from './cabControlsCatalog';
import {
  computeBrakeReleaseReboundOffset,
  computeCabPbrMaterialProfile,
  computeCabSuspensionProfile,
  computeCabTelemetryPodState,
  formatCabClockHms,
  pressureBarToGaugeRad,
} from './cabNextGenProfile';
import type { TrainVisualTheme } from './types';

test('computeCabPbrMaterialProfile provides calibrated semi-matte plastics, brushed metal trims, and clearcoat glass for all cab themes', () => {
  const themes: readonly TrainVisualTheme[] = ['modern', 'varsovia', 'retro', 'alstom'];
  for (const theme of themes) {
    const pbr = computeCabPbrMaterialProfile(theme);
    assert.equal(pbr.theme, theme);
    assert.ok(pbr.deskRoughness >= 0.6 && pbr.deskRoughness <= 0.8, `${theme} desk should be semi-matte`);
    assert.ok(pbr.metalTrimMetalness >= 0.85 && pbr.metalTrimRoughness <= 0.26, `${theme} metal trim must be brushed metal`);
    assert.ok(pbr.windshieldClearcoat >= 0.85 && pbr.windshieldClearcoat <= 1.0, `${theme} windshield must use high clearcoat`);
    assert.ok(pbr.windshieldBaseOpacity > 0.04 && pbr.windshieldBaseOpacity < 0.12);
  }
});

test('computeCabSuspensionProfile differentiates air-spring modern cabs from firmer coil-spring Seria 81', () => {
  const inspiro = computeCabSuspensionProfile('modern');
  const varsovia = computeCabSuspensionProfile('varsovia');
  const retro = computeCabSuspensionProfile('retro');

  assert.equal(inspiro.suspensionType, 'air_spring');
  assert.equal(varsovia.suspensionType, 'air_spring');
  assert.equal(retro.suspensionType, 'coil_spring');
  assert.ok(retro.turnoutRollGain > inspiro.turnoutRollGain);
  assert.ok(retro.brakeDiveGain > varsovia.brakeDiveGain);
  assert.ok(retro.verticalStiffness > inspiro.verticalStiffness);
});

test('computeBrakeReleaseReboundOffset triggers smooth pitch rebound on low-speed brake release only', () => {
  const stoppedRelease = computeBrakeReleaseReboundOffset(0.85, 0.0, 0);
  const slowRelease = computeBrakeReleaseReboundOffset(0.8, 0.1, 10);
  const fastRelease = computeBrakeReleaseReboundOffset(0.85, 0.0, 55);
  const tinyRelease = computeBrakeReleaseReboundOffset(0.2, 0.15, 0);

  assert.ok(stoppedRelease > 0.008 && stoppedRelease <= 0.018);
  assert.ok(slowRelease > 0 && slowRelease < stoppedRelease);
  assert.equal(fastRelease, 0);
  assert.equal(tinyRelease, 0);
});

test('computeCabTelemetryPodState formats Warsaw clock and calculates dual pneumatic manometer needle angles', () => {
  assert.equal(formatCabClockHms(8 * 3600 + 5 * 60 + 9), '08:05:09');
  assert.equal(formatCabClockHms(23 * 3600 + 59 * 60 + 59), '23:59:59');

  const releaseState = computeCabTelemetryPodState({
    clockSec: 8 * 3600 + 15 * 60 + 30,
    brakePipeBar: 5.0,
    brakeCylinderBar: 0.0,
    wipersOn: true,
    highBeamOn: true,
    emergencyActive: false,
    powered: true,
  });
  assert.equal(releaseState.clockText, '08:15:30');
  assert.equal(releaseState.wipersOn, true);
  assert.equal(releaseState.highBeamOn, true);
  assert.equal(releaseState.pipeNeedleRad, pressureBarToGaugeRad(5.0, 8));
  assert.equal(releaseState.cylinderNeedleRad, pressureBarToGaugeRad(0.0, 8));

  const emergencyState = computeCabTelemetryPodState({
    clockSec: 8 * 3600 + 16 * 60,
    brakePipeBar: 0.0,
    brakeCylinderBar: 3.8,
    wipersOn: false,
    highBeamOn: false,
    emergencyActive: true,
    powered: true,
  });
  assert.ok(emergencyState.pipeNeedleRad > releaseState.pipeNeedleRad, 'Drop in main pipe pressure must rotate PG needle counter-clockwise');
  assert.ok(emergencyState.cylinderNeedleRad < releaseState.cylinderNeedleRad, 'Rise in brake cylinder pressure must rotate CH needle clockwise');
});

test('wipers cab control preserves [X] shortcut binding per user decision', () => {
  const wiperSpec = getCabControlSpec('wipers');
  assert.ok(wiperSpec.keyHint.toUpperCase().includes('X'));
});
