import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  computeBogieJointPulseDelaysSec,
  computeCabHvacGain,
  computeIgbtHarmonicProfile,
  computeSeria81DcMotorProfile,
} from './audioSynthesisMath';
import { COLD_DARK_BOOT_DURATION_SEC, COLD_DARK_XP_BONUS_MULTIPLIER, ColdDarkStartupSystem } from './coldDarkSystem';
import { calculateCourseXp } from './driverRankCatalog';
import { MetroSimulationEngine } from './metroSimulation';
import { MetroScoringRules } from './scoringRules';
import { computeSunDirectionVector, isNightOrEveningTime, resolveSkyAtmospherePreset } from './skyAtmosphereCatalog';
import { TIME_OF_DAY_CATALOG } from './timeOfDayCatalog';
import { MetroTrainPhysics } from './trainPhysics';
import type { IControlInput, TimeOfDayId, WeatherModeId } from './types';

const IDLE_INPUT: IControlInput = {
  throttleUp: false,
  throttleDown: false,
  serviceBrake: false,
  emergencyBrakePressed: false,
  toggleDoorsPressed: false,
  toggleDoorsLeftPressed: false,
  toggleDoorsRightPressed: false,
  toggleHeadlightsPressed: false,
  toggleCabLightPressed: false,
  toggleWipersPressed: false,
  toggleAtoPressed: false,
  acknowledgeCzuwakPressed: false,
  acknowledgeRadioPressed: false,
  cycleCameraPressed: false,
  hornActive: false,
};

describe('Sky Atmosphere Catalog (5 Times of Day × 3 Weather Modes)', () => {
  it('resolves valid presets for all 5 times of day and 3 weather modes', () => {
    const times: readonly TimeOfDayId[] = ['rush', 'midday', 'sunset', 'evening', 'night_service'];
    const weathers: readonly WeatherModeId[] = ['clear', 'rain', 'snow'];
    assert.equal(TIME_OF_DAY_CATALOG.length, 5);
    for (const tod of times) {
      for (const weather of weathers) {
        const preset = resolveSkyAtmospherePreset(tod, weather);
        assert.ok(preset.turbidity > 0 && preset.rayleigh > 0);
        assert.ok(preset.sunIntensity > 0 && preset.hemiIntensity > 0);
        assert.ok(preset.outdoorFogDensity > 0);
      }
    }
    assert.equal(isNightOrEveningTime('night_service'), true);
    assert.equal(isNightOrEveningTime('midday'), false);
    assert.ok(resolveSkyAtmospherePreset('night_service', 'clear').starOpacity > 0.8);
    assert.ok(resolveSkyAtmospherePreset('sunset', 'clear').rayleigh > resolveSkyAtmospherePreset('midday', 'clear').rayleigh);
    assert.equal(resolveSkyAtmospherePreset('midday', 'rain').showSunDisc, false);
  });

  it('computes normalized unit sun direction vectors', () => {
    const highSun = computeSunDirectionVector(52, 162);
    const lowSun = computeSunDirectionVector(4.5, 258);
    const nightSun = computeSunDirectionVector(-14, 310);
    const mag = Math.hypot(highSun.x, highSun.y, highSun.z);
    assert.ok(Math.abs(mag - 1) < 1e-6);
    assert.ok(highSun.y > lowSun.y && lowSun.y > 0 && nightSun.y < 0);
  });
});

describe('Cold & Dark Startup Procedure & +30% XP Bonus', () => {
  it('enforces sequential 4-step startup with 2s boot, 750V ramp, 5.0 bar air, and headlights unlock', () => {
    const cd = new ColdDarkStartupSystem();
    cd.setEnabled(true);
    assert.equal(cd.getState().tractionUnlocked, false);
    assert.equal(cd.getState().lineVoltageV, 0);
    assert.equal(cd.getState().brakePipeBar, 0);
    assert.equal(cd.triggerStep('third_rail', false).accepted, false);

    const bat = cd.triggerStep('battery', false);
    assert.equal(bat.accepted, true);
    assert.equal(bat.batteryClick, true);
    for (let i = 0; i < 45; i += 1) cd.step(0.05, false, false);
    assert.equal(cd.getState().bootComplete, true);
    assert.equal(COLD_DARK_BOOT_DURATION_SEC, 2.0);

    const rail = cd.triggerStep('third_rail', false);
    assert.equal(rail.accepted, true);
    assert.equal(rail.breakerThump, true);
    for (let i = 0; i < 30; i += 1) cd.step(0.05, false, false);
    assert.ok(cd.getState().lineVoltageV > 740);
    assert.equal(cd.getState().hvacActive, true);

    const brake = cd.triggerStep('brake_test', false);
    assert.equal(brake.accepted, true);
    assert.equal(brake.brakeTestHiss, true);
    for (let i = 0; i < 40; i += 1) cd.step(0.05, false, false);
    assert.ok(cd.getState().brakePipeBar > 4.9);

    const rev = cd.triggerStep('reverser_sip', false);
    assert.equal(rev.accepted, true);
    assert.equal(cd.getState().activeStep, 'lights');
    assert.equal(cd.getState().tractionUnlocked, false);

    const unlocked = cd.step(0.05, true, false);
    assert.equal(unlocked.readyChime, true);
    assert.equal(cd.getState().tractionUnlocked, true);
    assert.equal(cd.getState().completedWithBonus, true);
    assert.equal(cd.getState().xpBonusMultiplier, COLD_DARK_XP_BONUS_MULTIPLIER);
  });

  it('locks traction inside MetroSimulationEngine until Cold & Dark completes and awards +30% XP', () => {
    const engine = new MetroSimulationEngine(new MetroTrainPhysics(), new MetroScoringRules());
    engine.setGameMode('duty');
    engine.setColdDarkStart(true);
    engine.start();
    assert.equal(engine.getSnapshot().coldDark.tractionUnlocked, false);
    for (let i = 0; i < 15; i += 1) engine.step({ ...IDLE_INPUT, manualLeverAxis: 1.0 }, 0.05);
    assert.equal(engine.getSnapshot().kinematics.speedKmh, 0);

    engine.triggerColdDarkStep('battery');
    for (let i = 0; i < 45; i += 1) engine.step(IDLE_INPUT, 0.05);
    engine.triggerColdDarkStep('third_rail');
    engine.triggerColdDarkStep('brake_test');
    engine.triggerColdDarkStep('reverser_sip');
    engine.cycleHeadlightMode();
    engine.step(IDLE_INPUT, 0.05);
    const snapAfter = engine.getSnapshot();
    assert.equal(snapAfter.coldDark.tractionUnlocked, true);
    assert.equal(snapAfter.coldDark.completedWithBonus, true);
    for (let i = 0; i < 20; i += 1) engine.step({ ...IDLE_INPUT, manualLeverAxis: 1.0 }, 0.05);
    assert.ok(engine.getSnapshot().kinematics.speedKmh > 2);

    const baseSnap = { ...snapAfter, score: 1200, coldDark: { ...snapAfter.coldDark, completedWithBonus: false } };
    const bonusSnap = { ...snapAfter, score: 1200, coldDark: { ...snapAfter.coldDark, completedWithBonus: true } };
    const baseXp = calculateCourseXp(baseSnap, 0);
    const bonusXp = calculateCourseXp(bonusSnap, 0);
    assert.equal(baseXp.modeMultiplier, 1.0);
    assert.equal(bonusXp.modeMultiplier, 1.3);
    assert.ok(bonusXp.gainedXp > baseXp.gainedXp);
  });
});

describe('Audio Engine 3.0 Synthesis Math', () => {
  it('produces distinct Varsovia/Inspiro IGBT harmonic steps, regen singing, and Seria 81 DC rumble', () => {
    const varsoviaLow = computeIgbtHarmonicProfile('varsovia', 10, 0.8, 0);
    const inspiroLow = computeIgbtHarmonicProfile('inspiro', 10, 0.8, 0);
    assert.ok(varsoviaLow.fundamentalHz > inspiroLow.fundamentalHz);
    assert.ok(varsoviaLow.harmonicHz > inspiroLow.harmonicHz);

    const regen = computeIgbtHarmonicProfile('varsovia', 42, 0, 0.7);
    assert.ok(regen.regenSingingGain > 0.03);

    const s81 = computeSeria81DcMotorProfile(35, 0.8, 0);
    assert.ok(s81.rumbleHz > 60 && s81.rumbleHz < 160 && s81.growlGain > 0.05);
  });

  it('gates cab HVAC on 750V power and computes 4-beat bogie joint delays', () => {
    assert.equal(computeCabHvacGain(false, 'cab'), 0);
    assert.ok(computeCabHvacGain(true, 'cab') > computeCabHvacGain(true, 'exterior'));
    const slowDelays = computeBogieJointPulseDelaysSec(20);
    const fastDelays = computeBogieJointPulseDelaysSec(72);
    assert.equal(slowDelays.length, 4);
    assert.ok(slowDelays[1] > fastDelays[1] && slowDelays[2] > fastDelays[2]);
  });
});
