import assert from 'node:assert/strict';
import test from 'node:test';
import {
  activateOccSbGreenWave,
  alightPassengerAtHub,
  boardPassengerVehicle,
  buildOccJumpInPreset,
  computePassengerAiAutopilot,
  createAcademyRuntimeState,
  createInitialSurfaceOccState,
  createPassengerModeState,
  cyclePassengerSeat,
  dispatchOccNadzorRuchu,
  dispatchOccReserveVehicle,
  evaluateBusAcademyStep,
  evaluateTramAcademyStep,
  HubSaveManager,
  pressPassengerStopButton,
  stepSurfaceOccState,
  SURFACE_ACADEMY_TRIALS,
  validateZtmTicket,
  WARSAW_PASSENGER_TRANSFER_HUBS,
} from '../core';
import {
  createInitialNightGatheringState,
  DW_CENTRALNY_ZLOT_CENTER_S,
  getBusRouteCatalog,
  LINE_N37_STOPS,
  stepNightGatheringState,
} from '../modules/buses/routes';

test('Line N37 catalog has 100% On-Demand (NŻ) intermediate stops and regular termini', () => {
  const catalog = getBusRouteCatalog('N37');
  assert.ok(catalog.totalDistanceM >= 3400);
  assert.ok(catalog.stops.length >= 7);
  assert.equal(catalog.stops[0]?.isOnDemand, false);
  assert.equal(catalog.stops[catalog.stops.length - 1]?.isOnDemand, false);

  const intermediate = catalog.stops.slice(1, -1);
  assert.ok(intermediate.length >= 5);
  for (const stop of intermediate) {
    assert.equal(stop.isOnDemand, true, `Expected intermediate stop ${stop.id} to be NŻ`);
  }
  assert.equal(LINE_N37_STOPS[LINE_N37_STOPS.length - 1]?.distanceM, DW_CENTRALNY_ZLOT_CENTER_S);
});

test('Dw. Centralny Night Gathering (Zlot :15/:45) transitions from boarding to synchronized convoy departure', () => {
  let state = createInitialNightGatheringState(true);
  assert.equal(state.aiBuses.length, 5);
  assert.deepEqual(
    state.aiBuses.map((b) => b.lineCode),
    ['N31', 'N34', 'N35', 'N42', 'N88'],
  );

  // Move player into Dw. Centralny gathering bay and advance until pre-departure warning
  state = { ...state, countdownSec: 4.0 };
  state = stepNightGatheringState(state, 0.25, DW_CENTRALNY_ZLOT_CENTER_S, 0);
  assert.equal(state.playerInGatheringBay, true);
  assert.equal(state.arrivedOnTime, true);
  assert.equal(state.phase, 'boarding_zlot');
  assert.ok(state.aiBuses.every((b) => !b.doorsOpen && b.leftBlinkerOn));

  // Cross 0s -> synchronized convoy departure
  state = { ...state, countdownSec: 0.1 };
  for (let i = 0; i < 16; i += 1) {
    state = stepNightGatheringState(state, 0.25, DW_CENTRALNY_ZLOT_CENTER_S, 0);
  }
  assert.equal(state.phase, 'departing_convoy');
  assert.ok(state.aiBuses[0]!.departureProgressM > 1.5);
  assert.ok(state.aiBuses.every((b) => !b.doorsOpen));
});

test('Surface OCC 2.0 radar moves live fleet, triggers SB Green Wave, NR dispatch, Reserves & Jump-In', () => {
  let occ = createInitialSurfaceOccState();
  assert.ok(occ.vehicles.length >= 8);
  assert.ok(occ.vehicles.some((v) => v.lineId === 'N37'));
  assert.ok(occ.vehicles.some((v) => v.moduleId === 'trams' && v.vehicleId === 'pesa_120na_swing'));
  assert.ok(occ.vehicles.some((v) => v.moduleId === 'trams' && v.vehicleId === 'hyundai_140n_warsolino'));

  const initialS = occ.vehicles[0]!.sM;
  occ = stepSurfaceOccState(occ, 2.0);
  assert.notEqual(occ.vehicles[0]!.sM, initialS);

  // Activate SB Green Wave
  const firstJunctionId = occ.junctions[0]!.id;
  occ = activateOccSbGreenWave(occ, firstJunctionId);
  assert.equal(occ.junctions[0]!.greenWaveActive, true);
  assert.ok(occ.junctions[0]!.greenWaveRemainingSec > 20);

  // Dispatch Nadzór Ruchu (NR) to active incident
  const firstIncidentId = occ.incidents[0]!.id;
  occ = dispatchOccNadzorRuchu(occ, firstIncidentId);
  assert.equal(occ.incidents[0]!.nrDispatched, true);

  // Dispatch Reserves from R-3 Mokotów and R-1 Woronicza
  const prevCount = occ.vehicles.length;
  occ = dispatchOccReserveVehicle(occ, 'r3_mokotow');
  occ = dispatchOccReserveVehicle(occ, 'r1_woronicza');
  assert.equal(occ.vehicles.length, prevCount + 2);
  assert.ok(occ.vehicles.some((v) => v.isReserve && v.moduleId === 'trams' && v.vehicleId === 'hyundai_140n_warsolino'));
  assert.ok(occ.vehicles.some((v) => v.isReserve && v.moduleId === 'buses'));

  // Build Jump-In preset for N37 bus
  const n37 = occ.vehicles.find((v) => v.lineId === 'N37')!;
  const jumpTarget = buildOccJumpInPreset(n37);
  assert.equal(jumpTarget.moduleId, 'buses');
  assert.equal(jumpTarget.lineId, 'N37');
  assert.equal(jumpTarget.jumpInS, Math.round(n37.sM));
  assert.equal(jumpTarget.jumpInSpeedKmh, Math.round(n37.speedKmh));
});

test('WTP Academy catalogs all 7 MZA & TW maneuvering yard trials and evaluates passing conditions', () => {
  assert.equal(SURFACE_ACADEMY_TRIALS.length, 7);
  const mzaTrials = SURFACE_ACADEMY_TRIALS.filter((t) => t.moduleId === 'buses');
  const twTrials = SURFACE_ACADEMY_TRIALS.filter((t) => t.moduleId === 'trams');
  assert.equal(mzaTrials.length, 4);
  assert.equal(twTrials.length, 3);

  // 1) MZA Trial 1: Curb & Kneel
  let busState = createAcademyRuntimeState('mza_curb_kneel', 'buses');
  busState = evaluateBusAcademyStep(
    busState,
    {
      sM: 140,
      lateralOffsetM: 2.5,
      speedKmh: 0,
      distanceToCurbM: 0.22,
      kneelingActive: true,
      doorsOpen: true,
      absActive: false,
      articulationAngleRad: 0,
      onDemandHandledCount: 0,
      arrivedAtZlotOnTime: false,
    },
    0.5,
  );
  assert.equal(busState.status, 'passed');
  assert.equal(busState.scorePct, 100);

  // 2) TW Trial 1: Konstal 105Na smooth stop without magnetic track brake
  let tramState = createAcademyRuntimeState('tw_konstal_no_track_brake', 'trams');
  tramState = evaluateTramAcademyStep(
    tramState,
    {
      sM: 150,
      speedKmh: 28,
      trackBrakeActive: false,
      doorsOpen: false,
      inDeadZone600V: false,
      tractionNotch: 4,
      manualPointSwitched: false,
      activeCabEnd: 'A',
    },
    0.5,
  );
  assert.equal(tramState.reachedTestSpeed, true);
  tramState = evaluateTramAcademyStep(
    tramState,
    {
      sM: 210,
      speedKmh: 0,
      trackBrakeActive: false,
      doorsOpen: true,
      inDeadZone600V: false,
      tractionNotch: 0,
      manualPointSwitched: false,
      activeCabEnd: 'A',
    },
    0.5,
  );
  assert.equal(tramState.status, 'passed');

  // 3) License persistence in HubSaveManager
  const memoryStorage = new Map<string, string>();
  const mockStorage: Storage = {
    get length() {
      return memoryStorage.size;
    },
    clear() {
      memoryStorage.clear();
    },
    getItem(k: string) {
      return memoryStorage.get(k) ?? null;
    },
    key(i: number) {
      return Array.from(memoryStorage.keys())[i] ?? null;
    },
    removeItem(k: string) {
      memoryStorage.delete(k);
    },
    setItem(k: string, v: string) {
      memoryStorage.set(k, v);
    },
  };
  const manager = new HubSaveManager(mockStorage);
  const updated = manager.recordSurfaceLicense('buses', 'mza_curb_kneel', 450);
  assert.ok(updated.surfaceLicenses.includes('mza_curb_kneel'));
  assert.ok(updated.buses.xp >= 450);
  // Idempotent duplicate claim does not duplicate license entry
  const repeated = manager.recordSurfaceLicense('buses', 'mza_curb_kneel', 450);
  assert.equal(repeated.surfaceLicenses.filter((id) => id === 'mza_curb_kneel').length, 1);
});

test('Passenger Mode state machine validates ZTM ticket, cycles seats, & AI obeys STOP button on NŻ stops', () => {
  assert.ok(WARSAW_PASSENGER_TRANSFER_HUBS.length >= 4);
  let pax = createPassengerModeState(true, 'Centrum 01', 'Centrum 01');
  assert.equal(pax.phase, 'waiting_at_stop');
  assert.equal(pax.ticketValidated, false);

  pax = boardPassengerVehicle(pax);
  assert.equal(pax.phase, 'onboard');

  pax = validateZtmTicket(pax, 12.5);
  assert.equal(pax.ticketValidated, true);
  assert.equal(pax.ticketValidatedAtSec, 12.5);

  pax = cyclePassengerSeat(pax);
  assert.equal(pax.seatIndex, 1);

  // Without STOP pressed, AI skips an On-Demand (NŻ) stop
  const skipCmd = computePassengerAiAutopilot({
    phase: 'onboard',
    speedLimitKmh: 50,
    distToNextStopM: 3.0,
    nextStopIsOnDemand: true,
    stopButtonPressed: false,
    redSignalAheadDistM: null,
    dwellRemainingSec: 0,
  });
  assert.ok(skipCmd.targetSpeedKmh > 20);
  assert.equal(skipCmd.shouldOpenDoors, false);

  // Once passenger presses red STOP button, AI stops and opens doors
  pax = pressPassengerStopButton(pax);
  assert.equal(pax.stopButtonPressed, true);
  const stopCmd = computePassengerAiAutopilot({
    phase: 'onboard',
    speedLimitKmh: 50,
    distToNextStopM: 3.0,
    nextStopIsOnDemand: true,
    stopButtonPressed: pax.stopButtonPressed,
    redSignalAheadDistM: null,
    dwellRemainingSec: 0,
  });
  assert.equal(stopCmd.targetSpeedKmh, 0);
  assert.equal(stopCmd.shouldOpenDoors, true);

  pax = alightPassengerAtHub(pax, 'Dw. Centralny', 'Central Station');
  assert.equal(pax.phase, 'alighted_at_hub');
});
