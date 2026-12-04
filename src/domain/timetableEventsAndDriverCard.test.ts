import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildDriverRunReportCard } from './driverRunReportCard';
import { MetroIncidentSystem } from './incidentSystem';
import { MetroSimulationEngine } from './metroSimulation';
import { resolveOperationalEventScales } from './operationalEventsConfig';
import { LINE_M1_SPEED_ZONES, LINE_M1_STATIONS } from './routeData';
import { MetroScheduleController } from './scheduleSystem';
import { MetroScoringRules } from './scoringRules';
import { resolveSop2Target } from './sop2TargetResolver';
import { TcmsSystem } from './tcmsSystem';
import { MetroTrainPhysics } from './trainPhysics';
import { TerminusTurnaroundSystem, TURNAROUND_STOP_MIN_OFFSET_M } from './turnaroundSystem';

describe('Timetable, Operational Events, Technical Siding & Driver Card', () => {
  it('generates station-by-station planned arrival and departure entries and tracks early departures', () => {
    const schedule = new MetroScheduleController(LINE_M1_STATIONS);
    schedule.configure(8 * 3600, 7.5);
    const snap0 = schedule.getSnapshot(0, 0, 0);

    assert.equal(snap0.entries?.length, LINE_M1_STATIONS.length);
    const st1Entry = snap0.entries![1];
    assert.ok(st1Entry.plannedDepartureClockSec > st1Entry.plannedArrivalClockSec);

    schedule.recordStationArrival(1, 90);
    const earlyDep = schedule.recordStationDeparture(1, 95, false);
    assert.ok(earlyDep.earlySec > 5);

    const afterEarly = schedule.getSnapshot(2, st1Entry.distanceM + 50, 96);
    assert.equal(afterEarly.earlyDeparturesCount, 1);
    assert.equal(afterEarly.entries?.[1].status, 'departed_early');
  });

  it('scales operational events cleanly for off/low/realistic/frequent and sets dynamic TSR limits in SOP-2', () => {
    assert.equal(resolveOperationalEventScales('off').trackworkZoneCountScale, 0);
    assert.equal(resolveOperationalEventScales('off').tcmsFaultChanceScale, 0);
    assert.ok(resolveOperationalEventScales('frequent').tcmsFaultChanceScale > 1.5);

    const incidentsOff = new MetroIncidentSystem(LINE_M1_STATIONS, () => 0.5);
    incidentsOff.configureOverrides({ trackworkCountScale: 0 });
    assert.equal(incidentsOff.getTrackworkZones().length, 0);

    // rng returning 0.65 picks index 2 -> 40 km/h from [25, 30, 40, 50]
    const incidents40 = new MetroIncidentSystem(LINE_M1_STATIONS, () => 0.65);
    incidents40.configureOverrides({ trackworkCountScale: 1 });
    const zones = incidents40.getTrackworkZones();
    assert.ok(zones.length >= 1);
    assert.equal(zones[0].limitKmh, 40);

    const sopTarget = resolveSop2Target({
      positionM: zones[0].startM - 150,
      currentLimitKmh: 80,
      speedZones: LINE_M1_SPEED_ZONES,
      upcomingCurve: null,
      upcomingTrackworkDistanceM: 150,
      upcomingTrackworkLimitKmh: zones[0].limitKmh,
      nextSignal: null,
      currentStation: {
        stationIndex: 1,
        station: LINE_M1_STATIONS[1],
        distanceToTargetM: 900,
        inStopZone: false,
        boarded: false,
      },
      skipStations: false,
      stationPassLimitKmh: null,
    });
    assert.equal(sopTarget.targetReason, 'trackwork');
    assert.equal(sopTarget.targetLimitKmh, 40);
  });

  it('triggers and resolves aux_converter TCMS fault on Car #4 and respects 0 chance scale', () => {
    const tcms = new TcmsSystem(() => 0.99);
    const disabledStep = tcms.step({
      enabled: true,
      trainModelId: 'inspiro',
      speedKmh: 60,
      throttle: 0.7,
      serviceBrake: 0,
      emergencyBrake: false,
      doorState: 'closed',
      doorFaultActive: false,
      powerOutageActive: false,
      dtSec: 0.25,
      faultChanceMultiplier: 0,
    });
    assert.equal(disabledStep.faultTriggeredNow, false);

    assert.equal(tcms.forceTriggerFault('aux_converter'), true);
    const activeState = tcms.getState();
    assert.equal(activeState.activeFault, 'aux_converter');
    assert.equal(activeState.faultCarNumber, 4);
    assert.equal(activeState.cars[3].faultActive, true);
    assert.equal(activeState.tractionLimitMultiplier, 0.85);

    const res = tcms.resolveActiveFault('isolate');
    assert.equal(res.resolved, true);
    assert.equal(tcms.getState().activeFault, 'none');
    assert.equal(tcms.getState().resolvedFaultsCount, 1);
  });

  it('completes Technical Siding Finish shift when stopping inside terminus siding zone', () => {
    const turnaround = new TerminusTurnaroundSystem();
    const lastTwo = LINE_M1_STATIONS.slice(0, 2);
    turnaround.setStations(lastTwo);
    turnaround.setCanEnterSiding(true);

    assert.equal(turnaround.enterTechnicalSidingFinish(), true);
    const stopPosM = lastTwo[1].distanceM + TURNAROUND_STOP_MIN_OFFSET_M + 10;
    const step = turnaround.step(stopPosM, 0, 0.1);

    assert.equal(step.cabSwitchFinished, true);
    const state = turnaround.getState(stopPosM);
    assert.equal(state.phase, 'inactive');
    assert.equal(state.technicalDiversionCompleted, true);
  });

  it('computes enriched Driver Run Report Card metrics accurately', () => {
    const sim = new MetroSimulationEngine(new MetroTrainPhysics(), new MetroScoringRules());
    sim.setOperationalEventsMode('low');
    sim.start();
    const snap = sim.getSnapshot();
    const card = buildDriverRunReportCard({
      ...snap,
      schedule: {
        ...snap.schedule,
        punctualitySamples: 4,
        punctualArrivalsCount: 3,
        earlyDeparturesCount: 1,
        averageDeviationSec: 6.5,
      },
      comfort: {
        ...snap.comfort,
        averagePercent: 92,
        harshEventsCount: 1,
      },
      overspeedViolations: 1,
      redSignalViolations: 0,
      czuwakViolations: 0,
      sop2: { ...snap.sop2, interventionsCount: 1 },
      tcms: { ...snap.tcms, resolvedFaultsCount: 2, activeFault: 'none' },
      doorFaultsResolvedCount: 1,
      ecoDriving: {
        ...snap.ecoDriving,
        consumedKwh: 42.0,
        regeneratedKwh: 12.6,
      },
    });

    assert.equal(card.punctualArrivalsCount, 3);
    assert.equal(card.lateArrivalsCount, 1);
    assert.equal(card.earlyDeparturesCount, 1);
    assert.equal(card.operationalEventsResolvedCount, 3);
    assert.equal(card.signalingScorePercent, 78);
    assert.equal(card.ecoGrade, 'A+');
    assert.equal(card.netEnergyKwh, 29.4);
    assert.ok(card.overallScorePercent > 60 && card.overallScorePercent <= 100);
  });
});
