import assert from 'node:assert/strict';
import test from 'node:test';
import { AudioManager, computeVehicleAudioParams } from '../audio/AudioManager';

test('computeVehicleAudioParams produces higher IGBT pitch for Siemens Inspiro and lower pitch for Bus N37', () => {
  const inspiro40 = computeVehicleAudioParams(40, 'siemens_inspiro', 0.6);
  const busN37_40 = computeVehicleAudioParams(40, 'bus_n37', 0.6);
  const tram40 = computeVehicleAudioParams(40, 'tram', 0.6);

  assert.ok(
    inspiro40.primaryFreqHz > busN37_40.primaryFreqHz * 2,
    `Expected Siemens Inspiro (${inspiro40.primaryFreqHz} Hz) to be significantly higher than Bus N37 (${busN37_40.primaryFreqHz} Hz)`,
  );
  assert.ok(
    inspiro40.harmonicFreqHz > busN37_40.harmonicFreqHz * 2,
    'Expected Inspiro harmonic to be higher than Bus N37 harmonic',
  );
  assert.ok(tram40.primaryFreqHz > busN37_40.primaryFreqHz);
});

test('computeVehicleAudioParams increases pitch, propulsion gain, and rolling noise smoothly with speed', () => {
  const speeds = [0, 15, 35, 65] as const;
  for (const profile of ['siemens_inspiro', 'bus_n37', 'tram'] as const) {
    const samples = speeds.map((s) => computeVehicleAudioParams(s, profile, 0.3));
    for (let i = 1; i < samples.length; i += 1) {
      assert.ok(
        samples[i].primaryFreqHz > samples[i - 1].primaryFreqHz,
        `${profile}: primaryFreqHz should increase monotonically with speed`,
      );
      assert.ok(
        samples[i].propulsionGain >= samples[i - 1].propulsionGain,
        `${profile}: propulsionGain should increase with speed`,
      );
      assert.ok(
        samples[i].noiseGain > samples[i - 1].noiseGain,
        `${profile}: rolling noiseGain should grow with speed`,
      );
    }
    assert.equal(samples[0].noiseGain, 0, `${profile}: rolling noise should be silent at 0 km/h`);
  }
});

test('AudioManager keeps AudioContext inactive prior to user gesture and manages mute subscriptions cleanly', () => {
  const manager = new AudioManager();
  assert.equal(manager.isUnlocked(), false);
  assert.equal(manager.isMuted(), false);

  // Calling updateDrive and door triggers before user gesture must never crash or unlock AudioContext
  manager.updateDrive(50, 'siemens_inspiro', 0.8);
  manager.triggerDoorSequence('open');
  manager.triggerDoorSequence('close');
  assert.equal(manager.isUnlocked(), false);

  const observed: boolean[] = [];
  const unsub = manager.subscribeMute((m) => observed.push(m));
  manager.setMuted(true);
  manager.setMuted(true); // no duplicate event
  manager.setMuted(false);
  unsub();
  manager.setMuted(true);

  assert.deepEqual(observed, [true, false]);
  assert.equal(manager.isMuted(), true);
  manager.dispose();
});
