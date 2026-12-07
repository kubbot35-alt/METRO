import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cycleCctvChannel,
  getMirrorPerformancePolicy,
  getMirrorUpdateInterval,
  resolveCctvChannel,
  resolveStationCameraMode,
  shouldUpdateMirrorsOnFrame,
} from './mirrorCctvSystem';
import { LINE_M1_STATIONS } from './routeData';
import {
  DEFAULT_GAME_SETTINGS,
  getDefaultLiveMirrorsForQuality,
  getGraphicsQualityPreset,
  GRAPHICS_QUALITY_PRESETS,
  sanitizeGameSettings,
  SettingsStorageService,
} from './settingsService';

test('mirror frame-skip intervals match Ultra (1), High (2), Medium (4), Low (0), and disabled toggle (0)', () => {
  assert.equal(getMirrorUpdateInterval('ultra', true), 1);
  assert.equal(getMirrorUpdateInterval('high', true), 2);
  assert.equal(getMirrorUpdateInterval('medium', true), 4);
  assert.equal(getMirrorUpdateInterval('low', true), 0);
  assert.equal(getMirrorUpdateInterval('ultra', false), 0);
  assert.equal(getMirrorUpdateInterval('high', false), 0);
  assert.equal(getMirrorUpdateInterval('medium', false), 0);

  assert.equal(getMirrorPerformancePolicy('ultra', true).approxFpsLabel, '~12 FPS (<25 km/h)');
  assert.equal(getMirrorPerformancePolicy('high', true).approxFpsLabel, '~12 FPS (<25 km/h)');
  assert.equal(getMirrorPerformancePolicy('medium', true).approxFpsLabel, '~10 FPS (<25 km/h)');
  assert.equal(getMirrorPerformancePolicy('low', true).enabled, false);
  assert.equal(getMirrorPerformancePolicy('high', false).enabled, false);
});

test('shouldUpdateMirrorsOnFrame throttles updates accurately per frame index', () => {
  const ultraHits = [0, 1, 2, 3].map((f) => shouldUpdateMirrorsOnFrame(f, 'ultra', true));
  assert.deepEqual(ultraHits, [true, true, true, true]);

  const highHits = [0, 1, 2, 3, 4, 5].map((f) => shouldUpdateMirrorsOnFrame(f, 'high', true));
  assert.deepEqual(highHits, [true, false, true, false, true, false]);

  const medHits = [0, 1, 2, 3, 4, 5, 6, 7, 8].map((f) =>
    shouldUpdateMirrorsOnFrame(f, 'medium', true),
  );
  assert.deepEqual(medHits, [true, false, false, false, true, false, false, false, true]);

  assert.equal(shouldUpdateMirrorsOnFrame(0, 'low', true), false);
  assert.equal(shouldUpdateMirrorsOnFrame(0, 'high', false), false);
});

test('resolveCctvChannel maps auto to station platform side and cycles cleanly', () => {
  assert.equal(resolveCctvChannel('auto', 'left'), 'left');
  assert.equal(resolveCctvChannel('auto', 'right'), 'right');
  assert.equal(resolveCctvChannel('left', 'right'), 'left');
  assert.equal(resolveCctvChannel('right', 'left'), 'right');
  assert.equal(resolveCctvChannel('interior', 'left'), 'interior');

  assert.equal(cycleCctvChannel('auto'), 'left');
  assert.equal(cycleCctvChannel('left'), 'right');
  assert.equal(cycleCctvChannel('right'), 'interior');
  assert.equal(cycleCctvChannel('interior'), 'auto');
});

test('resolveStationCameraMode mounts ceiling camera near stations and falls back to tunnel roof camera far away', () => {
  const kabaty = LINE_M1_STATIONS[0];
  const nearStation = resolveStationCameraMode(LINE_M1_STATIONS, kabaty.distanceM - 25);
  assert.equal(nearStation.mode, 'station-ceiling');
  assert.equal(nearStation.station?.id, kabaty.id);

  const farFromStation = resolveStationCameraMode(LINE_M1_STATIONS, 0);
  assert.equal(farFromStation.mode, 'tunnel-roof');
  assert.equal(farFromStation.station, null);

  const midTunnel = resolveStationCameraMode(LINE_M1_STATIONS, kabaty.distanceM + 400);
  assert.equal(midTunnel.mode, 'tunnel-roof');
});

test('4-tier graphics presets scale bloom, IBL, volumetrics, cab optics, and dust cleanly for mobile vs desktop', () => {
  assert.equal(GRAPHICS_QUALITY_PRESETS.length, 4);
  const low = getGraphicsQualityPreset('low');
  const med = getGraphicsQualityPreset('medium');
  const high = getGraphicsQualityPreset('high');
  const ultra = getGraphicsQualityPreset('ultra');

  assert.equal(low.enableIbl, false);
  assert.equal(low.enableBloom, false);
  assert.equal(low.enableVolumetricLights, false);
  assert.equal(low.enableWindshieldOptics, false);
  assert.equal(low.dustParticleCount, 0);

  assert.equal(med.enableIbl, true);
  assert.equal(med.enableBloom, false);
  assert.equal(med.enableVolumetricLights, false);
  assert.equal(med.enableWindshieldOptics, false);

  assert.equal(high.enableIbl, true);
  assert.equal(high.enableBloom, true);
  assert.ok(high.bloomStrength > 0 && high.bloomStrength <= 0.15);
  assert.equal(high.enableVolumetricLights, true);
  assert.equal(high.enableWindshieldOptics, true);
  assert.ok(high.dustParticleCount > 0);

  assert.equal(ultra.enableBloom, true);
  assert.ok(ultra.bloomStrength >= high.bloomStrength && ultra.bloomStrength <= 0.15);
  assert.ok(ultra.dustParticleCount > high.dustParticleCount);
  assert.ok(ultra.drawDistanceM > high.drawDistanceM);
});

test('SettingsStorageService persists liveMirrorsEnabled and Ultra graphics quality preset', () => {
  const store = new Map<string, string>();
  const service = new SettingsStorageService({
    getItem: (k) => store.get(k) ?? null,
    setItem: (k, v) => {
      store.set(k, v);
    },
  });

  assert.equal(getDefaultLiveMirrorsForQuality('ultra'), true);
  assert.equal(getDefaultLiveMirrorsForQuality('high'), true);
  assert.equal(getDefaultLiveMirrorsForQuality('medium'), true);
  assert.equal(getDefaultLiveMirrorsForQuality('low'), false);
  assert.equal(sanitizeGameSettings({ graphicsQuality: 'ultra' }).graphicsQuality, 'ultra');
  assert.equal(sanitizeGameSettings({ graphicsQuality: 'ultra' }).liveMirrorsEnabled, true);
  assert.equal(sanitizeGameSettings({ graphicsQuality: 'low' }).liveMirrorsEnabled, false);
  assert.equal(service.load().liveMirrorsEnabled, true);
  service.save({ ...DEFAULT_GAME_SETTINGS, liveMirrorsEnabled: false, graphicsQuality: 'ultra' });
  const loaded = service.load();
  assert.equal(loaded.liveMirrorsEnabled, false);
  assert.equal(loaded.graphicsQuality, 'ultra');
});
