import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { StationAnnouncementTracker } from './announcementTracker';
import { CrewHandoverSystem, resolveHandoverStationIndex } from './crewHandoverSystem';
import { HermeticGatesSystem } from './hermeticGatesSystem';
import { buildLiveTimeOfDaySpec, resolveLiveWarsawClockSpec } from './liveWarsawClock';
import { MetroSimulationEngine } from './metroSimulation';
import { PlatformScreenDoorsSystem } from './platformScreenDoorsSystem';
import {
  RESCUE_SAFE_IMPACT_KMH,
  RESCUE_SWEET_SPOT_MAX_KMH,
  RESCUE_SWEET_SPOT_MIN_KMH,
  RescueTowingSystem,
} from './rescueTowingSystem';
import { LINE_M1_STATIONS, LINE_M2_STATIONS, METRO_LINE_MUSEUM_NIGHT, MUSEUM_NIGHT_LINE_ID } from './routeData';
import { MetroScoringRules } from './scoringRules';
import { TCMS_BRAKE_ISOLATED_LIMIT_KMH, TcmsSystem } from './tcmsSystem';
import { MetroTrainPhysics } from './trainPhysics';

describe('Live Crew Handover & Electronic Train Logbook', () => {
  it('resolves junction station on M1 and M2 and progresses smoothly through handover lifecycle', () => {
    const m1Idx = resolveHandoverStationIndex(LINE_M1_STATIONS);
    assert.ok(m1Idx > 0, 'M1 handover station should be an interior junction station');
    assert.match(LINE_M1_STATIONS[m1Idx].name, /Centrum|Świętokrzyska|Politechnika/);

    const m2Idx = resolveHandoverStationIndex(LINE_M2_STATIONS);
    assert.ok(m2Idx > 0, 'M2 handover station should be an interior junction station');
    assert.match(LINE_M2_STATIONS[m2Idx].name, /Świętokrzyska|Rondo Daszyńskiego|Stadion Narodowy/);

    const handover = new CrewHandoverSystem();
    handover.start({ enabled: true, trainModelId: 'inspiro', stationName: 'Centrum' });
    assert.equal(handover.getSnapshot().phase, 'waiting_platform');
    assert.equal(handover.isTractionLocked(), true);
    assert.equal(handover.isPlatformWaitCameraActive(), true);
    assert.equal(handover.getSnapshot().logbook.fleetNumber, '038');

    for (let i = 0; i < 55; i += 1) {
      handover.step(0.2);
    }
    const afterApproach = handover.getSnapshot();
    assert.equal(afterApproach.phase, 'driver_exiting');
    assert.equal(afterApproach.incomingTrainOffsetM, 0);
    assert.ok(afterApproach.npcExitProgress01 > 0.35);
    assert.equal(afterApproach.canBoardCab, true);

    assert.equal(handover.boardCab(), true);
    const logbookSnap = handover.getSnapshot();
    assert.equal(logbookSnap.phase, 'logbook_open');
    assert.equal(logbookSnap.logbookOpen, true);
    assert.equal(handover.isPlatformWaitCameraActive(), false);
    assert.equal(handover.isTractionLocked(), true);

    assert.equal(handover.signLogbook(), true);
    const completedSnap = handover.getSnapshot();
    assert.equal(completedSnap.phase, 'completed');
    assert.equal(completedSnap.logbook.signed, true);
    assert.equal(handover.isTractionLocked(), false);
  });
});

describe('TCMS 2.0 6-Car Individual Component Isolation', () => {
  it('supports isolating traction (5/6 power), doors (OUT OF ORDER), and bogie brake (45 km/h limit)', () => {
    const tcms = new TcmsSystem();
    const tracRes = tcms.toggleCarIsolation(2, 'traction');
    assert.equal(tracRes.changed, true);
    assert.equal(tracRes.nowIsolated, true);
    let state = tcms.getState();
    assert.equal(state.activeTractionCarsCount, 5);
    assert.ok(state.tractionLimitMultiplier > 0.8 && state.tractionLimitMultiplier < 0.85);

    const doorRes = tcms.toggleCarIsolation(4, 'doors');
    assert.equal(doorRes.changed, true);
    state = tcms.getState();
    assert.deepEqual(state.isolatedDoorCars, [4]);
    assert.equal(state.cars[3].doorStatus, 'isolated');

    const brakeRes = tcms.toggleCarIsolation(5, 'brake');
    assert.equal(brakeRes.changed, true);
    state = tcms.getState();
    assert.deepEqual(state.isolatedBrakeCars, [5]);
    assert.equal(state.brakeIsolationSpeedLimitKmh, TCMS_BRAKE_ISOLATED_LIMIT_KMH);
  });

  it('requires isolating persistent traction short rather than simple reset', () => {
    const tcms = new TcmsSystem();
    tcms.forceTriggerFault('persistent_traction_short', 3);
    const resetTry = tcms.resolveActiveFault('reset');
    assert.equal(resetTry.resolved, false);

    const isolateRes = tcms.toggleCarIsolation(3, 'traction');
    assert.equal(isolateRes.faultCleared, true);
    assert.equal(tcms.getState().activeFault, 'none');
    assert.equal(tcms.getState().activeTractionCarsCount, 5);
  });
});

describe('Holowanie 2.0 — Precision Scharfenberg Coupling & Vistula M2', () => {
  it('couples cleanly at 1-3 km/h, damages coupler >5 km/h, toggles coupler camera, and engages 12-car 2x mass', () => {
    const rescue = new RescueTowingSystem();
    rescue.configure(true, LINE_M2_STATIONS, 0, 'vistula_m2');
    const initial = rescue.getState(0);
    assert.equal(initial.active, true);
    assert.equal(initial.variant, 'vistula_m2');
    assert.equal(initial.sweetSpotMinKmh, RESCUE_SWEET_SPOT_MIN_KMH);
    assert.equal(initial.sweetSpotMaxKmh, RESCUE_SWEET_SPOT_MAX_KMH);
    assert.equal(initial.safeImpactMaxKmh, RESCUE_SAFE_IMPACT_KMH);

    assert.equal(rescue.toggleCouplerCamera(), true);
    assert.equal(rescue.getState(0).couplerCameraActive, true);

    const hardStep = rescue.step(initial.disabledRearPositionM - 0.5, 7.2);
    assert.equal(hardStep.couplerDamagedNow, true);
    assert.equal(rescue.getState(initial.disabledRearPositionM - 2).couplerDamaged, true);

    const coupled = rescue.coupleConsist(initial.disabledRearPositionM - 1.2, 2.2);
    assert.equal(coupled, true);
    const coupledState = rescue.getState(initial.disabledRearPositionM - 1.2);
    assert.equal(coupledState.coupled, true);
    assert.equal(coupledState.massMultiplier, 2.0);
    assert.equal(coupledState.totalConsistCars, 12);
    assert.equal(coupledState.pneumaticHoseConnected, true);
    assert.equal(coupledState.tcmsCouplingConfirmed, true);
  });
});

describe('M1 Hermetic Gates, Live Warsaw Clock & Museum Night Special Event', () => {
  it('runs M1 hermetic gate hydraulic test cycle open -> closing -> closed -> opening -> open', () => {
    const gates = new HermeticGatesSystem();
    gates.configureForRoute('M1', LINE_M1_STATIONS);
    const before = gates.getSnapshot();
    assert.equal(before.equippedOnLine, true);
    assert.ok(before.gates.length >= 2);

    assert.equal(gates.triggerTest(0), true);
    let snap = gates.getSnapshot();
    assert.equal(snap.testActive, true);
    const triggeredId = snap.activeGateId;
    assert.ok(triggeredId !== null);

    for (let i = 0; i < 65; i += 1) {
      gates.step(0.1, 0);
    }
    snap = gates.getSnapshot();
    const gate = snap.gates.find((g) => g.id === triggeredId)!;
    assert.equal(gate.phase, 'closed');
    assert.equal(gate.closure01, 1);

    for (let i = 0; i < 120; i += 1) {
      gates.step(0.1, 0);
    }
    snap = gates.getSnapshot();
    assert.equal(snap.activeGateId, null);
    assert.equal(snap.gates.find((g) => g.id === triggeredId)?.phase, 'open');
  });

  it('maps real device hours to Live Warsaw Clock lighting and headway specs', () => {
    const rushDate = new Date(2026, 4, 15, 8, 15, 0);
    const rushMorning = resolveLiveWarsawClockSpec(rushDate);
    assert.equal(rushMorning.mappedTimeOfDayId, 'rush');
    assert.equal(rushMorning.clockLabel, '08:15');
    assert.ok(rushMorning.passengerMultiplier >= 1.25);
    assert.equal(buildLiveTimeOfDaySpec(rushDate).timeOfDay.clockLabel, '08:15');

    const lateNight = resolveLiveWarsawClockSpec(new Date(2026, 4, 15, 2, 30, 0));
    assert.equal(lateNight.mappedTimeOfDayId, 'night_service');
    assert.ok(lateNight.sunElevationDeg < 0);
  });

  it('provides tri-line Museum Night route with M3 PSD finale and historical SIP announcements', () => {
    assert.equal(METRO_LINE_MUSEUM_NIGHT.id, MUSEUM_NIGHT_LINE_ID);
    assert.ok(METRO_LINE_MUSEUM_NIGHT.stations.length >= 8);
    assert.equal(METRO_LINE_MUSEUM_NIGHT.destinationLed, 'NOC MUZEÓW – PRZEJAZD SPECJALNY');

    const psd = new PlatformScreenDoorsSystem();
    const goclaw = METRO_LINE_MUSEUM_NIGHT.stations[METRO_LINE_MUSEUM_NIGHT.stations.length - 1];
    assert.equal(goclaw.name, 'Gocław');
    const psdState = psd.step({
      lineId: MUSEUM_NIGHT_LINE_ID,
      stationName: goclaw.name,
      inStopZone: true,
      distanceToTargetM: 0.2,
      speedKmh: 0,
      trainDoorState: 'open',
      dtSec: 0.1,
    });
    assert.equal(psdState.equippedOnLine, true);
    assert.equal(psdState.withinW4Window, true);

    const tracker = new StationAnnouncementTracker();
    tracker.update(1, METRO_LINE_MUSEUM_NIGHT.stations[1].name, 420, 22, 0.1, 'left', MUSEUM_NIGHT_LINE_ID);
    const msg = tracker.getCurrent();
    assert.ok(msg !== null);
    assert.match(msg!.spokenText ?? msg!.text, /Noc Muzeów|Serii 81|przejazd specjalny/i);

    const sim = new MetroSimulationEngine(new MetroTrainPhysics(), new MetroScoringRules());
    sim.setStartupMode('platform_handover');
    sim.start();
    assert.equal(sim.getSnapshot().crewHandover?.active, true);
    assert.equal(sim.getSnapshot().crewHandover?.phase, 'waiting_platform');

    sim.setGameMode('challenge');
    sim.setChallenge('museum_night');
    sim.start();
    const museumSnap = sim.getSnapshot();
    assert.equal(museumSnap.museumNightActive, true);
    assert.equal(museumSnap.line.id, MUSEUM_NIGHT_LINE_ID);
    assert.equal(museumSnap.trainModel.id, 'seria81');
  });
});
