import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { WebSpeechAnnouncer } from '../audio/speechAnnouncer';
import { StationAnnouncementTracker } from './announcementTracker';
import { CHALLENGE_CATALOG, evaluateChallengeOutcome, getChallengeSpec } from './challengeCatalog';
import {
  CruiseControlSystem,
  computeCruiseControlAxis,
  evaluateEcoCoastAdvisor,
  isCruiseControlSupported,
} from './cruiseAndEcoCoastSystem';
import { calculateCourseXp } from './driverRankCatalog';
import { HomologationTestSystem } from './homologationTestSystem';
import { MetroSimulationEngine } from './metroSimulation';
import { LINE_M2_STATIONS, METRO_LINE_M1, METRO_LINE_M2 } from './routeData';
import { compileRouteVariant } from './routeVariant';
import { MetroScoringRules } from './scoringRules';
import { SPECIAL_MODE_CARDS } from './specialModesCatalog';
import { resolveStationSignatureSpec } from './stationSignatureCatalog';
import { getLiveriesForTrain, getLiverySpec } from './trainLiveryCatalog';
import { MetroTrainPhysics } from './trainPhysics';

describe('Pillar 1: M2 Western Extension (Lazurowa – Chrzanów – Karolin) & STP Karolin Depot', () => {
  it('extends M2 to 21 stations ending at Lazurowa, Chrzanów, Karolin with STP Karolin surface/hall depot', () => {
    assert.equal(LINE_M2_STATIONS.length, 21);
    const tailNames = LINE_M2_STATIONS.slice(-4).map((s) => s.name);
    assert.deepEqual(tailNames, ['Bemowo', 'Lazurowa', 'Chrzanów', 'Karolin']);
    assert.equal(METRO_LINE_M1.depotId, 'stp_kabaty');
    assert.equal(METRO_LINE_M2.depotId, 'stp_karolin');
    assert.equal(METRO_LINE_M2.hasSurfaceStart, true);

    const reversedM2 = compileRouteVariant(METRO_LINE_M2, 'reverse', 0);
    assert.equal(reversedM2.stations[0].name, 'Karolin');
    assert.equal(reversedM2.hasSurfaceStart, true);

    for (const stName of ['Lazurowa', 'Chrzanów', 'Karolin']) {
      const sig = resolveStationSignatureSpec(stName, 'M2');
      assert.equal(sig.kind, 'm2_west_karolin');
    }
  });
});

describe('Pillar 2: Supervised ATO, V-SET Speed Selector (Cruise Control) & Eco-Coast Advisor', () => {
  it('supports V-SET Cruise Control (15–80 km/h in 5 km/h steps) on Varsovia, Inspiro, and Alstom and modulates regen braking on -38‰ descent', () => {
    assert.equal(isCruiseControlSupported('varsovia'), true);
    assert.equal(isCruiseControlSupported('inspiro'), true);
    assert.equal(isCruiseControlSupported('alstom'), true);
    assert.equal(isCruiseControlSupported('seria81'), false);

    const cc = new CruiseControlSystem();
    assert.equal(cc.adjustTarget(5, 'varsovia', 0).targetKmh, 15);
    assert.equal(cc.adjustTarget(5, 'varsovia', 0).targetKmh, 20);
    assert.equal(cc.setTarget(95, 'varsovia', 0).targetKmh, 80);

    const climbRes = computeCruiseControlAxis(60, {
      trainModelId: 'varsovia',
      speedKmh: 42,
      gradeFraction: 0.028,
      sop2CeilingKmh: 75,
      doorState: 'closed',
      emergencyBrakeActive: false,
      inDeadZone: false,
      atoEnabled: false,
    });
    assert.ok(climbRes.axis > 0.25, 'Expected positive traction on uphill climb below V-SET');

    const vistulaDescentRes = computeCruiseControlAxis(60, {
      trainModelId: 'varsovia',
      speedKmh: 64,
      gradeFraction: -0.038,
      sop2CeilingKmh: 75,
      doorState: 'closed',
      emergencyBrakeActive: false,
      inDeadZone: false,
      atoEnabled: false,
    });
    assert.ok(vistulaDescentRes.axis < -0.15, 'Expected regenerative braking on -38‰ Vistula descent above V-SET');
    assert.equal(vistulaDescentRes.mode, 'regen_brake');

    const deadZoneRes = computeCruiseControlAxis(60, {
      trainModelId: 'varsovia',
      speedKmh: 50,
      gradeFraction: 0,
      sop2CeilingKmh: 75,
      doorState: 'closed',
      emergencyBrakeActive: false,
      inDeadZone: true,
      atoEnabled: false,
    });
    assert.equal(deadZoneRes.axis, 0, 'Expected zero power when coasting through 750V dead zone');
  });

  it('engages Supervised ATO in duty mode on Varsovia/Inspiro when doors are closed and disengages immediately on manual lever input', () => {
    const sim = new MetroSimulationEngine(new MetroTrainPhysics(), new MetroScoringRules());
    sim.setTrainModel('varsovia');
    sim.setGameMode('duty');
    sim.start();

    assert.equal(sim.toggleAto(), true);
    assert.equal(sim.getSnapshot().atoEnabled, true);

    // Moving master controller lever immediately disengages ATO
    sim.step(
      {
        throttleUp: true,
        throttleDown: false,
        serviceBrake: false,
        emergencyBrakePressed: false,
        toggleDoorsPressed: false,
        hornActive: false,
      },
      0.1,
    );
    assert.equal(sim.getSnapshot().atoEnabled, false);
  });

  it('activates Eco-Coast Advisor (WYBIEG / COAST) when train has sufficient kinetic energy to coast to next station', () => {
    const active = evaluateEcoCoastAdvisor({
      speedKmh: 64,
      distanceToStationM: 280,
      gradeFraction: -0.012,
      consistMassTons: 195,
      powerNotch: 0,
      brakeNotch: 0,
      inStopZone: false,
      boarded: false,
    });
    assert.equal(active.coastRecommended, true);
    assert.equal(active.coastingActiveNow, true);

    const tooFar = evaluateEcoCoastAdvisor({
      speedKmh: 32,
      distanceToStationM: 900,
      gradeFraction: 0.015,
      consistMassTons: 195,
      powerNotch: 2,
      brakeNotch: 0,
      inStopZone: false,
      boarded: false,
    });
    assert.equal(tooFar.coastRecommended, false);
  });
});

describe('Pillar 3: SIP 2.0 Warsaw Gong & Queue, Homologation Test Run & Holiday Festive Train', () => {
  it('triggers SIP 2.0 two-tone gong event on station announcements and queues speech without overlap', () => {
    const tracker = new StationAnnouncementTracker();
    tracker.update(3, 'Świętokrzyska', 500, 35, 0.2, 'right', 'M2');
    const ann = tracker.getCurrent();
    assert.ok(ann !== null);
    assert.ok(ann.text.includes('Przesiadka na linię M1'));
    assert.ok(ann.spokenText?.includes('Transfer to line M1'));

    const announcer = new WebSpeechAnnouncer();
    announcer.announce(1, 'Stacja: Rondo Daszyńskiego', false, 0.9, 'pl');
    announcer.announce(2, 'Następna stacja: Rondo ONZ', false, 0.9, 'pl');
    assert.ok(announcer.getQueueLength() >= 1);
    announcer.stop();
    assert.equal(announcer.getQueueLength(), 0);
  });

  it('tracks 3-stage Homologation Test Run telemetry and awards +350 XP with CERT-MW-2026 certificate', () => {
    assert.ok(CHALLENGE_CATALOG.some((c) => c.id === 'homologation_test'));
    assert.ok(SPECIAL_MODE_CARDS.some((c) => c.id === 'homologation_test'));

    const hSys = new HomologationTestSystem();
    hSys.reset(true, 'varsovia');
    let state = hSys.step({
      active: true,
      trainModelId: 'varsovia',
      speedKmh: 25,
      positionM: 120,
      tractionCurrentA: 1450,
      powerNotch: 4,
      brakeNotch: 0,
      emergencyBrakeActive: false,
      inDeadZone: false,
      deadZonesPassedCleanCount: 0,
      discTempC: 36,
      dtSec: 5.0,
    });
    state = hSys.step({
      active: true,
      trainModelId: 'varsovia',
      speedKmh: 80.5,
      positionM: 460,
      tractionCurrentA: 1920,
      powerNotch: 4,
      brakeNotch: 0,
      emergencyBrakeActive: false,
      inDeadZone: false,
      deadZonesPassedCleanCount: 0,
      discTempC: 42,
      dtSec: 14.5,
    });
    assert.equal(state.stage1Done, true);
    assert.ok(state.accel0To80Sec > 0);
    assert.ok(state.peakStartCurrentA >= 1850);

    state = hSys.step({
      active: true,
      trainModelId: 'varsovia',
      speedKmh: 78,
      positionM: 500,
      tractionCurrentA: 0,
      powerNotch: 0,
      brakeNotch: 4,
      emergencyBrakeActive: false,
      inDeadZone: false,
      deadZonesPassedCleanCount: 0,
      discTempC: 112,
      dtSec: 2.0,
    });
    state = hSys.step({
      active: true,
      trainModelId: 'varsovia',
      speedKmh: 0.4,
      positionM: 642,
      tractionCurrentA: 0,
      powerNotch: 0,
      brakeNotch: 4,
      emergencyBrakeActive: false,
      inDeadZone: false,
      deadZonesPassedCleanCount: 0,
      discTempC: 168,
      dtSec: 6.5,
    });
    assert.equal(state.stage2Done, true);
    assert.ok(state.brakingDistanceM > 50);

    state = hSys.step({
      active: true,
      trainModelId: 'varsovia',
      speedKmh: 45,
      positionM: 820,
      tractionCurrentA: 0,
      powerNotch: 0,
      brakeNotch: 0,
      emergencyBrakeActive: false,
      inDeadZone: true,
      deadZonesPassedCleanCount: 1,
      discTempC: 154,
      dtSec: 2.0,
    });
    assert.equal(state.stage3Done, true);
    assert.equal(state.stage, 'completed');
    assert.ok(state.certificateCode.startsWith('CERT-MW-2026-VARS'));
    assert.equal(state.bonusXp, 350);

    const outcome = evaluateChallengeOutcome({
      challenge: getChallengeSpec('homologation_test'),
      stationsServed: 0,
      stationsMissed: 0,
      totalStations: 21,
      averageDeviationSec: 0,
      finalDeviationSec: 0,
      redSignalViolations: 0,
      overspeedViolations: 0,
      czuwakViolations: 0,
    });
    assert.equal(outcome.passed, true);

    const sim = new MetroSimulationEngine(new MetroTrainPhysics(), new MetroScoringRules());
    sim.setGameMode('challenge');
    sim.setChallenge('homologation_test');
    sim.start();
    sim.step({ throttleUp: false, throttleDown: false, serviceBrake: false, emergencyBrakePressed: false, toggleDoorsPressed: false, hornActive: false }, 0.1);
    const xpReward = calculateCourseXp(sim.getSnapshot(), 0);
    assert.ok(xpReward.baseXp >= 430, 'Expected base XP to include +350 XP Homologation Certificate bonus');
  });

  it('registers Holiday Festive Train (holiday_festive) livery for Varsovia, Inspiro, and Alstom', () => {
    const spec = getLiverySpec('holiday_festive');
    assert.equal(spec.id, 'holiday_festive');
    assert.equal(spec.requiredRankId, 'trainee');
    assert.deepEqual(spec.supportedTrains, ['varsovia', 'inspiro', 'alstom']);
    assert.ok(getLiveriesForTrain('varsovia').some((l) => l.id === 'holiday_festive'));
    assert.ok(getLiveriesForTrain('inspiro').some((l) => l.id === 'holiday_festive'));
    assert.ok(getLiveriesForTrain('alstom').some((l) => l.id === 'holiday_festive'));
  });
});
