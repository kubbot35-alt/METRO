import assert from 'node:assert/strict';
import test from 'node:test';
import {
  evaluateAllRoadSignals,
  evaluateBusProjection,
  findActiveChargerZone,
  findActiveDieselStationZone,
  LINE_175_STOPS,
  LINE_179_STOPS,
  sampleBusRouteSpline,
  sampleLine175Spline,
} from '../modules/buses/routes';
import {
  buildBusDriverCardReport,
  BusSimulationEngine,
  createInitialBusAiPedestrians,
  createInitialBusAiVehicles,
  resolveZfAutomaticGearAndRpm,
  stepArticulatedTrailerKinematics,
  stepBusAiTrafficAndPedestrians,
  stepSolarisKinematicsAndBattery,
  type IBusKinematicState,
} from '../modules/buses/physics';

test('Line 175 and Line 179 splines cover Airport BUSPAS, Royal Route cobblestone, Ursynów roundabouts and R-1 Woronicza ON station', () => {
  assert.equal(LINE_175_STOPS.length, 10);
  assert.equal(LINE_179_STOPS.length, 9);
  assert.equal(LINE_179_STOPS[0].id, 'ursynow_pln');
  assert.equal(LINE_179_STOPS[1].id, 'bartoka_nz');
  assert.equal(LINE_179_STOPS[1].isOnDemand, true);
  assert.equal(LINE_179_STOPS[5].id, 'cynamonowa_nz');
  assert.equal(LINE_179_STOPS[5].isOnDemand, true);
  assert.equal(LINE_179_STOPS[8].id, 'os_kabaty');

  const zwirkiSample = sampleLine175Spline(720);
  assert.equal(zwirkiSample.hasBuspas, true);
  assert.equal(zwirkiSample.surfaceType, 'buspas_arterial');

  const roundaboutSample = sampleBusRouteSpline(1400, '179');
  assert.equal(roundaboutSample.surfaceType, 'ursynow_roundabout');
  assert.ok(roundaboutSample.curvature > 0.002, 'Ursynów roundabout must have elevated road curvature');

  const airportCharger = findActiveChargerZone(68, 3.15, '175');
  assert.ok(airportCharger !== null);
  assert.equal(airportCharger?.powerKw, 450);

  const r1DieselZone = findActiveDieselStationZone(34, 2.95);
  assert.ok(r1DieselZone !== null);
});

test('4-phase road traffic signals cycle through red, red_yellow, green, yellow and conditional S-2 arrow', () => {
  const sigsT0 = evaluateAllRoadSignals(0);
  assert.equal(sigsT0.length, 6);
  const phasesSeen = new Set<string>();
  let sawS2Arrow = false;
  for (let t = 0; t <= 48; t += 2) {
    for (const s of evaluateAllRoadSignals(t)) {
      phasesSeen.add(s.phase);
      if (s.s2ArrowActive) sawS2Arrow = true;
    }
  }
  assert.equal(phasesSeen.has('red'), true);
  assert.equal(phasesSeen.has('red_yellow'), true);
  assert.equal(phasesSeen.has('green'), true);
  assert.equal(phasesSeen.has('yellow'), true);
  assert.equal(sawS2Arrow, true);
});

test('Solaris 12m Ackermann kinematics, 3-stage retarder regen, ECAS 8cm kneeling and 450 kW charging work accurately', () => {
  let state: IBusKinematicState = {
    sM: 68,
    lateralOffsetM: 3.15,
    busYawRad: sampleLine175Spline(68).yawRad,
    trailerYawRad: sampleLine175Spline(68).yawRad,
    articulationAngleDeg: 0,
    antiJackknifeActive: false,
    speedKmh: 0,
    accelerationMs2: 0,
    absActive: false,
    absPulse: false,
    frontWheelAngleRad: 0,
    steeringWheelDeg: 0,
    wheelRotationRad: 0,
    rearAxleCutInM: 0,
    zfGear: 1,
    zfGearShiftPulse: false,
    engineRpm: 650,
    dieselFuelPct: 80.0,
    coolantTempC: 85.0,
    dieselRefuelingActive: false,
    batterySocPct: 72.0,
    powerKw: 8,
    ecoRegenKwh: 0,
    airPressureBar: 9.6,
    kneelingOffsetM: 0,
    fastChargingActive: false,
  };

  const closedDoors = {
    door1Open: false,
    door2Open: false,
    door3Open: false,
    door4Open: false,
    door1Ratio: 0,
    door2Ratio: 0,
    door3Ratio: 0,
    door4Ratio: 0,
    passengerPermit: true,
    stopBrakeEngaged: false,
  };

  for (let i = 0; i < 20; i += 1) {
    state = stepSolarisKinematicsAndBattery({
      prev: state,
      vehicleId: 'solaris_urbino_12_electric',
      lineId: '175',
      engineRunning: true,
      throttle: 0,
      brake: 0,
      steerInput: 0,
      retarderStage: 1,
      gear: 'N',
      parkingBrake: true,
      roofPantographUp: true,
      kneelingActive: true,
      doors: closedDoors,
      weather: 'clear',
      dtSec: 0.05,
    });
  }
  assert.equal(state.fastChargingActive, true);
  assert.ok(state.batterySocPct > 72.0, '450 kW pantograph charger should increase battery SoC');
  assert.equal(state.kneelingOffsetM, 0.08, 'ECAS kneeling should lower right side by 8 cm (0.08 m)');

  for (let i = 0; i < 80; i += 1) {
    state = stepSolarisKinematicsAndBattery({
      prev: state,
      vehicleId: 'solaris_urbino_12_electric',
      lineId: '175',
      engineRunning: true,
      throttle: 0.85,
      brake: 0,
      steerInput: 0.45,
      retarderStage: 2,
      gear: 'D',
      parkingBrake: false,
      roofPantographUp: false,
      kneelingActive: false,
      doors: closedDoors,
      weather: 'clear',
      dtSec: 0.05,
    });
  }
  assert.ok(state.speedKmh > 12);
  assert.ok(state.rearAxleCutInM > 0.08, '12m bus should exhibit inner rear axle corner-cutting');

  for (let i = 0; i < 30; i += 1) {
    state = stepSolarisKinematicsAndBattery({
      prev: state,
      vehicleId: 'solaris_urbino_12_electric',
      lineId: '175',
      engineRunning: true,
      throttle: 0,
      brake: 0,
      steerInput: 0,
      retarderStage: 3,
      gear: 'D',
      parkingBrake: false,
      roofPantographUp: false,
      kneelingActive: false,
      doors: closedDoors,
      weather: 'clear',
      dtSec: 0.05,
    });
  }
  assert.ok(state.ecoRegenKwh > 0, 'Retarder stage 3 should recover regenerative braking energy');
});

test('Solaris Urbino 18 Diesel articulated kinematics, Anti-Jackknife in R, 6-speed ZF shifts and R-1 Woronicza ON refueling work accurately', () => {
  const zf1 = resolveZfAutomaticGearAndRpm(8, 0.6, true, 1);
  const zf4 = resolveZfAutomaticGearAndRpm(38, 0.7, true, 3);
  assert.equal(zf1.zfGear, 1);
  assert.equal(zf4.zfGear, 4);
  assert.equal(zf4.shifted, true);
  assert.ok(zf4.engineRpm > 900);

  // Articulated trailer folding in Reverse (R) triggers Anti-Jackknife protection at >= 44 deg
  let artDeg = 32;
  let jackknifeTriggered = false;
  for (let i = 0; i < 30; i += 1) {
    const res = stepArticulatedTrailerKinematics(artDeg, 0, 0.45, 0.01, -2.5, 'R', true, 0.05);
    artDeg = res.articulationAngleDeg;
    if (res.antiJackknifeActive) jackknifeTriggered = true;
  }
  assert.equal(jackknifeTriggered, true, 'Reversing articulated Urbino 18 past 44° triggers Anti-Jackknife protection');

  // R-1 Woronicza Cold & Dark startup + ON diesel refueling + 4th door D4
  const engine = new BusSimulationEngine();
  engine.startCourse({
    vehicleId: 'solaris_urbino_18_diesel',
    lineId: '179',
    startMode: 'depot_r1_cold_dark',
  });
  const coldSnap = engine.getSnapshot();
  assert.equal(coldSnap.selectedVehicle, 'solaris_urbino_18_diesel');
  assert.equal(coldSnap.selectedLine, '179');
  assert.equal(coldSnap.engineRunning, false);
  assert.equal(coldSnap.depotBarrierOpenRatio, 0);

  // Toggle 4th door D4 while stopped
  engine.toggleDoor(4);
  assert.equal(engine.getSnapshot().doors.door4Open, true);
  engine.toggleDoor(4);

  // Start Euro 6 Diesel engine [G] and refuel ON at R-1 Woronicza station
  engine.toggleEngineAndBattery();
  for (let i = 0; i < 20; i += 1) {
    engine.step(0.05);
  }
  const refueledSnap = engine.getSnapshot();
  assert.equal(refueledSnap.engineRunning, true);
  assert.ok(refueledSnap.dieselFuelPct > coldSnap.dieselFuelPct, 'ON Diesel fuel level increases at R-1 Woronicza station');
  assert.ok(refueledSnap.depotBarrierOpenRatio > 0.5, 'R-1 Woronicza exit barrier opens when engine is started near gate');
});

test('AI road traffic yields when bus signals left blinker out of a stop bay (Art. 18 PoRD)', () => {
  const aiVehicles = createInitialBusAiVehicles();
  const aiPeds = createInitialBusAiPedestrians();
  const signals = evaluateAllRoadSignals(4);
  const targetCar = aiVehicles[0];
  const busAheadSM = targetCar.sM + 18;

  const res = stepBusAiTrafficAndPedestrians(
    aiVehicles,
    aiPeds,
    busAheadSM,
    4.6,
    'left',
    signals,
    0.05,
  );
  assert.equal(res.blinkerYieldTriggered, true);
  assert.equal(res.vehicles[0].yieldedToBusBlinker, true);
});

test('BusSimulationEngine and buildBusDriverCardReport score curb precision, NŻ discipline and ECAS bonuses', () => {
  const engine = new BusSimulationEngine();
  engine.startCourse({ weather: 'rain', timeOfDay: 'morning' });
  const snap0 = engine.getSnapshot();
  assert.equal(snap0.phase, 'playing');
  assert.equal(snap0.wipersOn, true);

  const report = buildBusDriverCardReport({
    curbDistanceSamplesM: [0.22, 0.28, 0.31],
    punctualStopsCount: 10,
    stopsServedCount: 10,
    kneelingAndRampBonusCount: 4,
    trafficLightViolations: 0,
    onDemandMistakes: 0,
    blinkerMergeBonuses: 3,
    ecoRegenKwh: 3.4,
    finalSocPct: 81,
    distanceKm: 3.1,
  });
  assert.equal(report.grade, 'S');
  assert.ok(report.xpEarned >= 450);
});
