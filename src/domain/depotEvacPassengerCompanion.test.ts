import assert from 'node:assert/strict';
import test from 'node:test';
import { DepotLatheAndWashSystem } from './depotLatheAndWashSystem';
import { PassengerIntercomAndEvacuationSystem } from './passengerIntercomAndEvacuationSystem';
import { PassengerFreeRoamSystem } from './passengerFreeRoamSystem';
import { CompanionBroadcastService } from './companionBroadcastService';
import { LINE_M1_STATIONS, LINE_M2_STATIONS } from './routeData';

test('DepotLatheAndWashSystem: segmented gates lift on Ch3/horn, 3D wash cleans at 2-5 km/h & aborts >8 km/h, lathe reprofiles to 100%', () => {
  const sys = new DepotLatheAndWashSystem();
  sys.reset(64);

  const initial = sys.getState();
  assert.equal(initial.hallGateOpen, false);
  assert.equal(initial.wheelConditionPct, 64);

  // Request opening segmented gates via Ch3 / Horn
  const opened = sys.requestOpenGatesViaRadio();
  assert.equal(opened, true);
  for (let i = 0; i < 60; i += 1) {
    sys.step({
      dtSec: 0.05,
      positionM: -65,
      speedKmh: 0,
      wheelSlideActive: false,
      wheelSlideIntensity: 0,
      wipersOn: false,
      hornActive: false,
      hasSurfaceStart: true,
      depotEnabled: true,
    });
  }
  assert.equal(sys.getState().hallGateProgress01, 1);
  assert.equal(sys.getState().washGateProgress01, 1);

  // Optimal 3D wash at 4.0 km/h inside wash zone (-48 m)
  let totalDirtReduced = 0;
  for (let i = 0; i < 20; i += 1) {
    const washStep = sys.step({
      dtSec: 0.05,
      positionM: -48,
      speedKmh: 4.0,
      wheelSlideActive: false,
      wheelSlideIntensity: 0,
      wipersOn: false,
      hornActive: false,
      hasSurfaceStart: true,
      depotEnabled: true,
    });
    totalDirtReduced += washStep.dirtReductionDeltaPct;
  }
  assert.equal(sys.getState().washCyclePhase, 'washing');
  assert.ok(sys.getState().brushContact01 > 0.5);
  assert.ok(totalDirtReduced > 0);
  assert.ok(sys.getState().windshieldFoamMist01 > 0);

  // Wipers clear windshield foam mist
  for (let i = 0; i < 40; i += 1) {
    sys.step({
      dtSec: 0.05,
      positionM: -20,
      speedKmh: 4.0,
      wheelSlideActive: false,
      wheelSlideIntensity: 0,
      wipersOn: true,
      hornActive: false,
      hasSurfaceStart: true,
      depotEnabled: true,
    });
  }
  assert.equal(sys.getState().windshieldFoamMist01, 0);

  // Exceeding 8 km/h inside wash zone aborts cycle
  const fastStep = sys.step({
    dtSec: 0.05,
    positionM: -48,
    speedKmh: 11.5,
    wheelSlideActive: false,
    wheelSlideIntensity: 0,
    wipersOn: false,
    hornActive: false,
    hasSurfaceStart: true,
    depotEnabled: true,
  });
  assert.equal(fastStep.washAbortedOverspeedNow, true);
  assert.equal(sys.getState().washCyclePhase, 'aborted_overspeed');

  // Align bogies on Underfloor Wheel Lathe at -94 m and reprofile wheels to 100%
  sys.step({
    dtSec: 0.05,
    positionM: -94,
    speedKmh: 0,
    wheelSlideActive: false,
    wheelSlideIntensity: 0,
    wipersOn: false,
    hornActive: false,
    hasSurfaceStart: true,
    depotEnabled: true,
  });
  assert.equal(sys.getState().inLatheAlignmentZone, true);

  const latheStart = sys.startWheelReprofiling(0, -94);
  assert.equal(latheStart.started, true);

  let completed = false;
  for (let i = 0; i < 120; i += 1) {
    const latheStep = sys.step({
      dtSec: 0.05,
      positionM: -94,
      speedKmh: 0,
      wheelSlideActive: false,
      wheelSlideIntensity: 0,
      wipersOn: false,
      hornActive: false,
      hasSurfaceStart: true,
      depotEnabled: true,
    });
    if (latheStep.latheCompletedNow) completed = true;
  }
  assert.equal(completed, true);
  assert.equal(sys.getState().wheelConditionPct, 100);
});

test('PassengerIntercomAndEvacuationSystem: 3-choice intercom dialogue and 3-step tunnel evacuation protocol', () => {
  const sys = new PassengerIntercomAndEvacuationSystem();

  assert.equal(sys.triggerIntercomCall('passenger_fainting', 4), true);
  assert.equal(sys.getIntercomState().ringing, true);
  assert.equal(sys.getIntercomState().carNumber, 4);

  const choiceRes = sys.selectIntercomChoice(0);
  assert.equal(choiceRes.accepted, true);
  assert.equal(choiceRes.pointsDelta, 100);

  // Tunnel evacuation 3-step safety protocol
  sys.startTunnelEvacuationCrisis();
  assert.equal(sys.getEvacuationState().active, true);
  assert.equal(sys.getEvacuationState().thirdRailDeenergized0V, false);

  // Deploying ramp BEFORE 750V cutoff is blocked
  const unsafeRamp = sys.deployEvacuationRamp();
  assert.equal(unsafeRamp.deployed, false);

  // Step 1: Stop train + Emergency lights + PA Ch4
  sys.step(0, true, 0.05);
  assert.equal(sys.toggleEmergencyTunnelLights(), true);
  sys.markEvacuationPaBroadcasted();
  sys.step(0, true, 0.05);

  // Step 2: OCC 750V 3rd-rail cutoff
  const cutoff = sys.requestOcc750vCutoff();
  assert.equal(cutoff.accepted, true);
  assert.equal(sys.getEvacuationState().thirdRailDeenergized0V, true);

  // Step 3: Deploy ramp safely & evacuate 48 passengers
  const safeRamp = sys.deployEvacuationRamp();
  assert.equal(safeRamp.deployed, true);

  let evacDone = false;
  for (let i = 0; i < 120; i += 1) {
    const stepRes = sys.step(0, true, 0.05);
    if (stepRes.completedNow) evacDone = true;
  }
  assert.equal(evacDone, true);
  assert.equal(sys.getEvacuationState().evacuatedCount, 48);
});

test('PassengerFreeRoamSystem: sit by window, board/alight, and Świętokrzyska M1<->M2 foot transfer', () => {
  const sys = new PassengerFreeRoamSystem();
  sys.reset('onboard_seated');
  sys.step({
    gameModeActive: true,
    lineId: 'M1',
    stationIndex: 0,
    stations: LINE_M1_STATIONS,
    distanceToTargetM: 320,
    speedKmh: 58,
    doorState: 'closed',
    oncomingDoorsOpen: false,
    leadingDoorsOpen: false,
    seatId: 'window_left',
    carIndex: 0,
    trainModelId: 'varsovia',
    dtSec: 0.05,
  });
  assert.equal(sys.toggleBoardOrAlight().changed, false);

  const swietIdx = LINE_M1_STATIONS.findIndex((s) => s.name.includes('Świętokrzyska'));
  sys.step({
    gameModeActive: true,
    lineId: 'M1',
    stationIndex: swietIdx,
    stations: LINE_M1_STATIONS,
    distanceToTargetM: 0,
    speedKmh: 0,
    doorState: 'open',
    oncomingDoorsOpen: false,
    leadingDoorsOpen: false,
    seatId: 'window_left',
    carIndex: 0,
    trainModelId: 'varsovia',
    dtSec: 0.05,
  });

  assert.equal(sys.getState().canTransferAtSwietokrzyska, true);
  assert.equal(sys.toggleSitByWindow().subMode, 'onboard_standing');

  const alight = sys.toggleBoardOrAlight();
  assert.equal(alight.changed, true);
  assert.equal(sys.getState().subMode, 'platform_roam');

  const transfer = sys.completeSwietokrzyskaFootTransfer(LINE_M1_STATIONS, LINE_M2_STATIONS);
  assert.equal(transfer.transferred, true);
  assert.equal(transfer.targetLineId, 'M2');
  assert.equal(sys.getState().transfersCompletedCount, 1);
});

test('CompanionBroadcastService: constructs cleanly in headless Node and closes safely', () => {
  const svc = new CompanionBroadcastService('metro_test_channel');
  assert.equal(svc.sendRemoteCommand({ kind: 'close_ws_breaker' }), false);
  svc.close();
});
