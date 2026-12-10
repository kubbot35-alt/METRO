import test from 'node:test';
import assert from 'node:assert/strict';
import { computeStreetscapeCountsForDensity } from '../core/map/streetscapeBuilder';
import {
  resolveIkarusManualTransmission,
  stepSolarisKinematicsAndBattery,
  type IBusKinematicState,
} from '../modules/buses/physics/busKinematicsAndBattery';
import { buildBusDriverCardReport } from '../modules/buses/physics/busScoringAndCard';
import {
  evaluateCollisionAssistHazard,
  TramSimulationEngine,
} from '../modules/trams/physics/tramSimulationEngine';

test('computeStreetscapeCountsForDensity scales street furniture, MSI plates, and pedestrians cleanly', () => {
  const low = computeStreetscapeCountsForDensity('low', 3600);
  assert.equal(low.lampStepM, 58);
  assert.equal(low.includeBollards, false);
  assert.equal(low.includeSignsAndMsi, false);
  assert.equal(low.pedestrianCount, 0);

  const med = computeStreetscapeCountsForDensity('medium', 3600);
  assert.equal(med.lampStepM, 38);
  assert.equal(med.includeSignsAndMsi, true);
  assert.equal(med.includeCabinetsAndCars, false);
  assert.ok(med.pedestrianCount > 0 && med.pedestrianCount <= 28);

  const high = computeStreetscapeCountsForDensity('high', 3600);
  assert.equal(high.lampStepM, 28);
  assert.equal(high.includeCabinetsAndCars, true);
  assert.ok(high.pedestrianCount >= med.pedestrianCount);
});

test('Ikarus 280 manual transmission resolves RPM bands, lugging, over-rev, and semi-auto upshifts', () => {
  const overRev = resolveIkarusManualTransmission(36, 1.0, true, 1, 'manual');
  assert.equal(overRev.gear, 1);
  assert.equal(overRev.overRevLimited, true);
  assert.ok(overRev.torqueMultiplier < 0.25);

  const lugging = resolveIkarusManualTransmission(10, 1.0, true, 5, 'manual');
  assert.equal(lugging.lugging, true);
  assert.ok(lugging.torqueMultiplier < 0.7);

  const optimal = resolveIkarusManualTransmission(34, 0.7, true, 3, 'manual');
  assert.equal(optimal.overRevLimited, false);
  assert.equal(optimal.lugging, false);
  assert.ok(optimal.torqueMultiplier >= 1.0);

  const semiAuto = resolveIkarusManualTransmission(42, 0.6, true, 1, 'semi_auto');
  assert.equal(semiAuto.gear, 4);
});

test('Ikarus 280 stepBusKinematics detects raised +0.14m curb impact & scoring rewards smooth shifts', () => {
  const initial: IBusKinematicState = {
    sM: 320,
    lateralOffsetM: 6.9,
    busYawRad: 0,
    trailerYawRad: 0,
    articulationAngleDeg: 0,
    antiJackknifeActive: false,
    speedKmh: 28,
    accelerationMs2: 0,
    absActive: false,
    absPulse: false,
    curbImpactActive: false,
    curbImpactPulse: false,
    curbSuspensionOffsetM: 0,
    frontWheelAngleRad: 0,
    steeringWheelDeg: 0,
    wheelRotationRad: 0,
    rearAxleCutInM: 0,
    zfGear: 2,
    zfGearShiftPulse: false,
    ikarusGear: 2,
    engineRpm: 1550,
    dieselFuelPct: 86,
    coolantTempC: 84,
    dieselRefuelingActive: false,
    batterySocPct: 100,
    powerKw: 65,
    ecoRegenKwh: 0,
    airPressureBar: 9.2,
    kneelingOffsetM: 0,
    fastChargingActive: false,
  };

  const next = stepSolarisKinematicsAndBattery({
    prev: initial,
    vehicleId: 'ikarus_280',
    lineId: '175',
    engineRunning: true,
    throttle: 0.4,
    brake: 0,
    steerInput: 1,
    retarderStage: 0,
    gear: 'D',
    ikarusGear: 2,
    ikarusGearboxMode: 'manual',
    parkingBrake: false,
    roofPantographUp: false,
    kneelingActive: true, // High-floor Ikarus ignores kneeling
    doors: {
      door1Open: false,
      door2Open: false,
      door3Open: false,
      door4Open: false,
      door1Ratio: 0,
      door2Ratio: 0,
      door3Ratio: 0,
      door4Ratio: 0,
      passengerPermit: false,
      stopBrakeEngaged: false,
    },
    weather: 'clear',
    routeDirection: 1,
    dtSec: 0.1,
  });

  assert.equal(next.kneelingOffsetM, 0);
  assert.equal(next.curbImpactActive, true);
  assert.equal(next.curbImpactPulse, true);
  assert.ok((next.curbSuspensionOffsetM ?? 0) > 0);
  assert.equal(next.absActive, false);

  const cardGood = buildBusDriverCardReport({
    curbDistanceSamplesM: [0.22],
    punctualStopsCount: 6,
    stopsServedCount: 6,
    kneelingAndRampBonusCount: 0,
    trafficLightViolations: 0,
    onDemandMistakes: 0,
    blinkerMergeBonuses: 2,
    ecoRegenKwh: 0,
    finalSocPct: 85,
    distanceKm: 3.2,
    isHighFloorIkarus: true,
    smoothGearShiftsCount: 8,
    harshGearShiftsCount: 0,
  });
  const cardRough = buildBusDriverCardReport({
    curbDistanceSamplesM: [0.22],
    punctualStopsCount: 6,
    stopsServedCount: 6,
    kneelingAndRampBonusCount: 0,
    trafficLightViolations: 0,
    onDemandMistakes: 0,
    blinkerMergeBonuses: 2,
    ecoRegenKwh: 0,
    finalSocPct: 85,
    distanceKm: 3.2,
    isHighFloorIkarus: true,
    smoothGearShiftsCount: 0,
    harshGearShiftsCount: 5,
  });
  assert.ok(cardGood.totalScore > cardRough.totalScore);
});

test('Hyundai 140N Warsolino handles independent L/R doors, Cab A<->B crossover turnback, and FCA collision assist', () => {
  const engine = new TramSimulationEngine();
  engine.setVehicle('hyundai_140n_warsolino');
  engine.setLine('17');
  engine.startCourse();

  engine.toggleLeftDoors();
  for (let i = 0; i < 10; i += 1) engine.step(0.05);
  let snap = engine.getSnapshot();
  assert.equal(snap.leftDoorsOpen, true);
  assert.equal(snap.rightDoorsOpen, false);
  assert.ok((snap.leftDoorRatio ?? 0) > 0.1);
  assert.equal(snap.rightDoorRatio, 0);

  engine.toggleLeftDoors();
  engine.toggleRightDoors();
  for (let i = 0; i < 18; i += 1) engine.step(0.05);
  snap = engine.getSnapshot();
  assert.equal(snap.leftDoorsOpen, false);
  assert.equal(snap.rightDoorsOpen, true);
  assert.ok((snap.rightDoorRatio ?? 0) > 0.1);

  engine.toggleRightDoors();
  for (let i = 0; i < 20; i += 1) engine.step(0.05);

  const switched = engine.switchActiveCab();
  assert.equal(switched, true);
  snap = engine.getSnapshot();
  assert.equal(snap.activeCab, 'B');
  assert.equal(snap.endlessShift.routeDirection, -1);

  const hazardActive = evaluateCollisionAssistHazard(
    'hyundai_140n_warsolino',
    500,
    24,
    1,
    [
      {
        id: 'car-1',
        kind: 'car',
        sM: 515,
        laneOffsetM: 0,
        speedKmh: 0,
        direction: 1,
        colorHex: 0xd33a2c,
        yieldedToBell: false,
        blockingTrack: true,
      },
    ],
    [],
  );
  assert.equal(hazardActive, true);

  const hazardClear = evaluateCollisionAssistHazard(
    'hyundai_140n_warsolino',
    500,
    24,
    -1,
    [
      {
        id: 'car-1',
        kind: 'car',
        sM: 515,
        laneOffsetM: 0,
        speedKmh: 0,
        direction: 1,
        colorHex: 0xd33a2c,
        yieldedToBell: false,
        blockingTrack: true,
      },
    ],
    [],
  );
  assert.equal(hazardClear, false);
});
