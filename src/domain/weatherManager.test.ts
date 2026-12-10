import assert from 'node:assert/strict';
import test from 'node:test';
import { WeatherManager } from '../systems/WeatherManager';

test('WeatherManager initializes correctly with clear and transitions between modes', () => {
  const manager = new WeatherManager('clear');
  assert.equal(manager.getWeatherMode(), 'clear');
  assert.equal(manager.getState().rainIntensity, 0);
  assert.equal(manager.getState().adhesionMultiplier, 1.0);

  manager.setWeatherMode('rain');
  assert.equal(manager.getWeatherMode(), 'rain');
  assert.equal(manager.getState().rainIntensity, 1.0);
  assert.equal(manager.getState().adhesionMultiplier, 0.87);

  manager.setWeatherMode('fog');
  assert.equal(manager.getWeatherMode(), 'fog');
  assert.ok(manager.getState().fogDensity > 0.003);

  manager.setWeatherMode('dynamic');
  assert.equal(manager.getWeatherMode(), 'dynamic');
});

test('WeatherManager cycles wipers cleanly and tracks state', () => {
  const manager = new WeatherManager('clear');
  assert.equal(manager.getWiperMode(), 'off');

  assert.equal(manager.cycleWiperMode(), 'slow');
  assert.equal(manager.getWiperMode(), 'slow');

  assert.equal(manager.cycleWiperMode(), 'fast');
  assert.equal(manager.getWiperMode(), 'fast');

  assert.equal(manager.cycleWiperMode(), 'off');
  assert.equal(manager.getWiperMode(), 'off');

  manager.setWiperMode('fast');
  assert.equal(manager.getWiperMode(), 'fast');
});
