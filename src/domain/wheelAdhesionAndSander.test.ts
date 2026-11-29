import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { computeCabLampStates, formatCabControlLabel, getCabControlSpec } from './cabControlsCatalog';
import { MetroSimulationEngine } from './metroSimulation';
import { MetroScoringRules } from './scoringRules';
import { MetroTrainPhysics } from './trainPhysics';
import { MetroWeatherSystem } from './weatherSystem';

describe('Realistic Wheel Adhesion, Slip/Slide, and Sander [P]', () => {
  it('triggers traction wheel slip when applying high throttle on wet or snowy surface rails', () => {
    const weather = new MetroWeatherSystem();
    weather.setMode('rain');

    const stepRes = weather.step(true, 120, 1.0, 18, 0, false, false, 0.05, 0.78, 0, false, false);
    assert.equal(stepRes.state.wetRailsActive, true);
    assert.equal(stepRes.state.wheelSlipActive, true);
    assert.equal(stepRes.state.wheelSlipKind, 'slip');
    assert.ok(stepRes.tractionGripMultiplier < 0.7, 'Traction grip should drop during wheel spin');
  });

  it('triggers braking wheel slide when applying harsh braking on snowy rails or steep downhill grades', () => {
    const weather = new MetroWeatherSystem();
    weather.setMode('snow');

    const slideRes = weather.step(true, 90, 1.0, 42, 0.55, false, false, 0.05, 0, -1.2, false, false);
    assert.equal(slideRes.state.wheelSlipActive, true);
    assert.equal(slideRes.state.wheelSlipKind, 'slide');
    assert.equal(slideRes.brakeGripMultiplier, 0.76);
  });

  it('immediately restores rail adhesion and cancels wheel slip/slide when Sander [P] is active', () => {
    const weather = new MetroWeatherSystem();
    weather.setMode('snow');

    const unsandedSpin = weather.step(true, 100, 1.0, 22, 0, false, false, 0.05, 0.85, 1.5, false, false);
    assert.equal(unsandedSpin.state.wheelSlipActive, true);

    const sandedSpin = weather.step(true, 100, 1.0, 22, 0, false, false, 0.05, 0.85, 1.5, true, false);
    assert.equal(sandedSpin.state.sanderActive, true);
    assert.equal(sandedSpin.state.wheelSlipActive, false);
    assert.equal(sandedSpin.state.wheelSlipKind, 'none');
    assert.equal(sandedSpin.tractionGripMultiplier, 1.0);
    assert.ok(sandedSpin.state.adhesionCoeff > unsandedSpin.state.adhesionCoeff);

    const sandedBrake = weather.step(true, 100, 1.0, 38, 0.65, false, false, 0.05, 0, 0, true, false);
    assert.equal(sandedBrake.state.wheelSlipActive, false);
    assert.ok(sandedBrake.brakeGripMultiplier >= 0.93, 'Sander should shorten braking distance on snowy rails');
  });

  it('propagates sanderActive through MetroSimulationEngine step and updates 3D cab lamp states', () => {
    const sim = new MetroSimulationEngine(new MetroTrainPhysics(), new MetroScoringRules());
    sim.setWeatherMode('rain');
    sim.start();

    const spec = getCabControlSpec('sander');
    assert.equal(spec.keyHint, 'P');
    assert.equal(formatCabControlLabel('sander', 'pl'), 'Piasecznica (przyczepność) [P]');
    assert.equal(formatCabControlLabel('sander', 'en'), 'Sander (wheel adhesion) [P]');

    sim.step(
      {
        throttleUp: true,
        throttleDown: false,
        serviceBrake: false,
        emergencyBrakePressed: false,
        toggleDoorsPressed: false,
        sanderActive: true,
        hornActive: false,
      },
      0.05,
    );
    const snap = sim.getSnapshot();
    assert.equal(snap.weather.sanderActive, true);
    const lamps = computeCabLampStates(snap, 1.0);
    assert.equal(lamps.sander.active, true);
    assert.ok(lamps.sander.intensity > 2.0);
  });
});
