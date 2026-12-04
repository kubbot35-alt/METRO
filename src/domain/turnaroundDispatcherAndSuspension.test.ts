import assert from 'node:assert/strict';
import test from 'node:test';
import { BogieTurnoutDetector } from './bogieTurnoutDetector';
import { computeCabSuspensionTargets } from './cabSuspensionMath';
import { LiveDispatcherOrderSystem } from './liveDispatcherOrders';
import { LINE_M1_STATIONS } from './routeData';
import { MetroScheduleController } from './scheduleSystem';
import { TunnelSignalSystem } from './signalSystem';
import { resolveSop2Target } from './sop2TargetResolver';
import { TerminusTurnaroundSystem } from './turnaroundSystem';
import { resolveWarsawSignalCode } from './warsawSignalingCatalog';
import { WalkAroundSystem } from './walkAroundSystem';

test('3-step turnaround procedure enforces step order, walk-around bonus, and direct terminus mode', () => {
  const turnaround = new TerminusTurnaroundSystem();
  turnaround.setStations(LINE_M1_STATIONS);
  turnaround.setCanEnterSiding(true);
  assert.equal(turnaround.enterDirectTerminusTurnaround(), true);

  let state = turnaround.getState(LINE_M1_STATIONS[LINE_M1_STATIONS.length - 1].distanceM);
  assert.equal(state.phase, 'ready_to_switch');
  assert.equal(state.directTerminusMode, true);
  assert.equal(state.procedure?.activeStep, 'secure_active_cab');

  // Cannot deactivate desk before neutral lever + parking brake
  assert.equal(turnaround.performProcedureAction('deactivate_desk').applied, false);
  turnaround.syncProcedureKinematics(0, 0);
  assert.equal(turnaround.performProcedureAction('apply_parking_brake').applied, true);
  assert.equal(turnaround.performProcedureAction('deactivate_desk').applied, true);

  state = turnaround.getState(state.sidingStartM);
  assert.equal(state.procedure?.step1Complete, true);
  assert.equal(state.procedure?.activeStep, 'move_to_opposite_cab');

  // Walk-Around transfer marks step 2 complete with walkAroundBonusEarned
  assert.equal(turnaround.markWalkAroundCabTransfer(), true);
  state = turnaround.getState(state.sidingStartM);
  assert.equal(state.procedure?.step2Complete, true);
  assert.equal(state.procedure?.walkAroundBonusEarned, true);
  assert.equal(state.procedure?.activeStep, 'activate_opposite_cab');

  // Step 3 activation + lights + SIP + optional radio report (+20 pts)
  assert.equal(turnaround.performProcedureAction('activate_opposite_desk').applied, true);
  assert.equal(turnaround.performProcedureAction('configure_lights').applied, true);
  assert.equal(turnaround.performProcedureAction('reverse_sip').applied, true);
  const radioRes = turnaround.performProcedureAction('report_radio_ready');
  assert.equal(radioRes.applied, true);
  assert.equal(radioRes.bonusPoints, 20);

  const switchRes = turnaround.performProcedureAction('start_cab_switch');
  assert.equal(switchRes.startedCabSwitch, true);
  assert.equal(turnaround.getState(state.sidingStartM).phase, 'switching_cab');
});

test('Walk-Around rear cab boarding requires secured step 1 during ready_to_switch', () => {
  const walk = new WalkAroundSystem();
  const baseCtx = {
    phase: 'playing' as const,
    gameMode: 'duty' as const,
    trainModelId: 'inspiro' as const,
    speedKmh: 0,
    positionM: 3200,
    hasSurfaceStart: false,
    inDepotArea: false,
    distanceToStationM: 180,
    platformSide: 'left' as const,
    doorState: 'closed' as const,
    turnaroundPhase: 'ready_to_switch' as const,
    turnaroundStep1Secured: false,
    coldDarkEnabled: false,
  };
  assert.equal(walk.enter(baseCtx), true);
  const blocked = walk.interact(baseCtx, 'rear_cab');
  assert.equal(blocked.action, 'none');

  const allowed = walk.interact({ ...baseCtx, turnaroundStep1Secured: true }, 'rear_cab');
  assert.equal(allowed.action, 'board_rear_cab');
  assert.equal(allowed.bonusPoints, 50);
});

test('LiveDispatcherOrderSystem station_hold credits schedule hold offset and penalizes early departure', () => {
  const disp = new LiveDispatcherOrderSystem();
  const schedule = new MetroScheduleController(LINE_M1_STATIONS);
  schedule.configure(28800, 5);
  assert.equal(disp.forceTriggerOrder('station_hold', 1, LINE_M1_STATIONS[1].name), true);

  const ack = disp.confirmActiveOrder();
  assert.equal(ack.confirmedNow, true);

  // Tick 10 seconds while stopped at station
  const st1 = LINE_M1_STATIONS[1];
  const step1 = disp.step({
    enabled: true, gameMode: 'duty', opMode: 'realistic', positionM: st1.distanceM, speedKmh: 0,
    stationIndex: 1, stations: LINE_M1_STATIONS, distanceToTargetM: 0, doorState: 'open',
    boardingCompleted: true, turnaroundPhase: 'inactive', turnaroundLegsCompleted: 0, nextSignal: null, dtSec: 10,
  });
  assert.equal(step1.holdTickSec, 10);
  schedule.addAuthorizedHoldSec(step1.holdTickSec);

  // Moving away early triggers violation
  const moved = disp.step({
    enabled: true, gameMode: 'duty', opMode: 'realistic', positionM: st1.distanceM + 20, speedKmh: 12,
    stationIndex: 1, stations: LINE_M1_STATIONS, distanceToTargetM: -20, doorState: 'closed',
    boardingCompleted: true, turnaroundPhase: 'inactive', turnaroundLegsCompleted: 0, nextSignal: null, dtSec: 0.5,
  });
  assert.equal(moved.violatedNow, true);
  assert.equal(moved.scoreDelta, -35);
});

test('Substitute signal Sz authorizes passage <= 20 km/h without red violation and updates SOP-2', () => {
  const signals = new TunnelSignalSystem([450], () => 0.99);
  signals.configureScriptedSignals([{ distanceM: 450, aspect: 'red', waitSec: 30 }]);
  const disp = new LiveDispatcherOrderSystem();
  const nextSig = { signal: signals.getSignals()[0], distanceAheadM: 50 };
  assert.equal(disp.forceTriggerOrder('substitute_sz', 0, LINE_M1_STATIONS[0].name, nextSig), true);

  const confirm = disp.confirmActiveOrder();
  assert.equal(confirm.confirmedNow, true);
  assert.equal(confirm.authorizeSignalId, 1);
  assert.equal(signals.authorizeSubstituteSignal(1), true);

  const szSig = signals.getSignals()[0];
  assert.equal(szSig.code, 'Sz');
  assert.equal(resolveWarsawSignalCode(szSig.aspect, { designation: 'S2', kind: 'tunnel', turnoutLimitKmh: null, directionArrow: null, isShunting: false }, true).code, 'Sz');

  const sop2Target = resolveSop2Target({
    positionM: 400, currentLimitKmh: 80, speedZones: [], upcomingCurve: null,
    upcomingTrackworkDistanceM: null, upcomingTrackworkLimitKmh: null,
    nextSignal: { signal: szSig, distanceAheadM: 50 },
    currentStation: { stationIndex: 0, station: LINE_M1_STATIONS[0], distanceToTargetM: 350, inStopZone: false, boarded: false },
    skipStations: false, stationPassLimitKmh: null, closedStationIndex: null, closedStationLimitKmh: 40,
  });
  assert.equal(sop2Target.targetLimitKmh, 20);

  // Passing at 18 km/h succeeds cleanly
  const sigRes = signals.step(449, 461, 18, 0.5);
  assert.equal(sigRes.redSignalViolated, false);
  const dispDone = disp.step({
    enabled: true, gameMode: 'duty', opMode: 'realistic', positionM: 461, speedKmh: 18,
    stationIndex: 0, stations: LINE_M1_STATIONS, distanceToTargetM: 100, doorState: 'closed',
    boardingCompleted: false, turnaroundPhase: 'inactive', turnaroundLegsCompleted: 0, nextSignal: null, dtSec: 0.5,
  });
  assert.equal(dispDone.completedNow, true);
  assert.equal(dispDone.scoreDelta, 40);
});

test('Short-turn dispatcher order primes pocket siding at intermediate station', () => {
  const disp = new LiveDispatcherOrderSystem();
  const turnaround = new TerminusTurnaroundSystem();
  turnaround.setStations(LINE_M1_STATIONS);
  const st = LINE_M1_STATIONS[2];
  assert.equal(disp.forceTriggerOrder('short_turn', 2, st.name), true);
  disp.step({
    enabled: true, gameMode: 'duty', opMode: 'realistic', positionM: st.distanceM, speedKmh: 0,
    stationIndex: 2, stations: LINE_M1_STATIONS, distanceToTargetM: 0, doorState: 'open',
    boardingCompleted: true, turnaroundPhase: 'inactive', turnaroundLegsCompleted: 0, nextSignal: null, dtSec: 0.2,
  });
  assert.equal(disp.getState().readyForShortTurnSiding, true);
  assert.equal(turnaround.enterShortTurnSiding(st.distanceM), true);
  assert.equal(turnaround.getState(st.distanceM).phase, 'entering_siding');
});

test('BogieTurnoutDetector emits front/rear clack pulses and pneumatic suspension responds to cant and impulses', () => {
  const detector = new BogieTurnoutDetector();
  const switches = [{
    id: 'sw1', startM: 500, endM: 550, frogM: 525, branchSide: 'right' as const,
    targetDirection: 'diverging' as const, bladeProgress: 1, lanternLabel: 'ZW1',
  }];

  // Front bogie sits at posM - 2.5 -> crosses frogM 525 when posM crosses 527.5
  const frontStep = detector.step(527.0, 528.2, 36, switches, 0.05);
  assert.equal(frontStep.pulse, 'front');
  assert.ok(frontStep.impulseY < 0);

  // Advance past cooldown & cross rear bogie (posM - 13.5 crosses 525 at posM = 538.5)
  detector.step(528.2, 530.0, 36, switches, 0.1);
  const rearStep = detector.step(538.0, 539.2, 36, switches, 0.05);
  assert.equal(rearStep.pulse, 'rear');

  const baseTargets = computeCabSuspensionTargets({
    speedKmh: 60, netAccelerationMs2: -1.4, cantRollRad: 0.04, curvatureRadPerM: 0.002,
    turnoutSwayFactor: 0.2, bobPhaseRad: 0, vibPhaseRad: 0, cabShakeEnabled: true,
    bogieTurnoutImpulseY: 0, bogieTurnoutImpulseRollRad: 0,
  });
  const joltTargets = computeCabSuspensionTargets({
    speedKmh: 60, netAccelerationMs2: -1.4, cantRollRad: 0.04, curvatureRadPerM: 0.002,
    turnoutSwayFactor: 0.2, bobPhaseRad: 0, vibPhaseRad: 0, cabShakeEnabled: true,
    bogieTurnoutImpulseY: -0.02, bogieTurnoutImpulseRollRad: 0.015,
  });
  assert.ok(baseTargets.targetPitchOffsetRad < 0);
  assert.ok(joltTargets.targetOffsetY < baseTargets.targetOffsetY);
  assert.ok(joltTargets.targetRollRad > baseTargets.targetRollRad);
});
