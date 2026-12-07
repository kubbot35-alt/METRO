import assert from 'node:assert/strict';
import test from 'node:test';
import { CaShpVigilanceController } from './caShpVigilance';
import { exportCareerBackupJson, importCareerBackupJson } from './careerBackupService';
import { DriverProfileService } from './driverProfile';
import { EXAM_PASS_THRESHOLD_PTS, LICENSE_EXAM_CATALOG } from './examCatalog';
import { LicenseExamSystem } from './examSystem';
import { MetroSimulationEngine } from './metroSimulation';
import { MetroScoringRules } from './scoringRules';
import { TunnelSignalSystem } from './signalSystem';
import { resolveSop2Target } from './sop2TargetResolver';
import { isLiverySelectable } from './trainLiveryCatalog';
import { MetroTrainPhysics } from './trainPhysics';
import type { IControlInput } from './types';
import { buildWarsawSemaphoreProfile, resolveWarsawSignalCode } from './warsawSignalingCatalog';

function makeInput(overrides: Partial<IControlInput> = {}): IControlInput {
  return {
    throttleUp: false,
    throttleDown: false,
    serviceBrake: false,
    emergencyBrakePressed: false,
    toggleDoorsPressed: false,
    hornActive: false,
    ...overrides,
  };
}

function createMemoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => { map.set(k, v); },
  };
}

test('Warsaw signaling assigns authentic S1/S2/S5/S10/S13/Ms2 codes, plates, speed strips and SOP-2 targets', () => {
  const sys = new TunnelSignalSystem([180, 495, 760], () => 0.9);
  sys.configureWarsawContext({
    hasSurfaceStart: true,
    tunnelPortalDistanceM: 300,
    connectorSpan: { startM: 650, endM: 880 },
    sidingStartM: null,
    depotExitActive: true,
    rescueTowingActive: false,
  });
  const signals = sys.getSignals();
  assert.equal(signals[0].code, 'Ms2');
  assert.equal(signals[0].kind, 'dwarf_shunt');
  assert.equal(signals[0].designation, 'Tm1');
  const connectorSig = signals.find((s) => s.distanceM === 760);
  assert.equal(connectorSig?.code, 'S13');
  assert.equal(connectorSig?.speedStripKmh, 20);
  assert.equal(connectorSig?.directionArrow, 'diverge');

  const s10Profile = buildWarsawSemaphoreProfile(0, 120, {
    hasSurfaceStart: true, tunnelPortalDistanceM: 300, connectorSpan: null,
    sidingStartM: null, depotExitActive: false, rescueTowingActive: false,
  });
  assert.equal(resolveWarsawSignalCode('green', s10Profile).code, 'S10');
  assert.equal(resolveWarsawSignalCode('yellow', s10Profile).code, 'S5');
  assert.equal(resolveWarsawSignalCode('red', s10Profile).code, 'S1');

  const sop2S13 = resolveSop2Target({
    positionM: 600, currentLimitKmh: 70, speedZones: [], upcomingCurve: null,
    upcomingTrackworkDistanceM: null,
    nextSignal: { signal: connectorSig!, distanceAheadM: 160 },
    currentStation: {
      stationIndex: 0, distanceToTargetM: 400, inStopZone: false, boarded: false,
      station: { id: 1, name: 'Test', code: 'M1-01', distanceM: 1000, stopZoneHalfWidthM: 14, platformLengthM: 138, accentHex: 0, waitingPassengers: 10 },
    },
    skipStations: false, stationPassLimitKmh: null,
  });
  assert.equal(sop2S13.targetLimitKmh, 20);
  assert.equal(sop2S13.targetReason, 'signal');
});

test('CA/SHP vigilance resets on lever change, triggers 4s lamp + 3s intermittent buzzer, and locks TCMS on timeout', () => {
  const ctrl = new CaShpVigilanceController(() => 0.0, {
    enabled: true, minIntervalSec: 35, maxIntervalSec: 45,
    activeSpeedKmh: 15, lampDurationSec: 4.0, buzzerDurationSec: 3.0,
  });
  // Below 15 km/h should never trigger
  for (let i = 0; i < 800; i += 1) ctrl.step(12, false, false, false, 0.05);
  assert.equal(ctrl.getState().phase, 'idle');

  // Changing lever resets inactivity countdown
  for (let i = 0; i < 600; i += 1) ctrl.step(50, false, false, false, 0.05);
  ctrl.step(50, false, false, true, 0.05);
  assert.equal(ctrl.getState().inactivitySec, 0);

  // 35s of inactivity > 15 km/h triggers Phase 1 (lamp, silent)
  let alerted = false;
  for (let i = 0; i < 710; i += 1) {
    if (ctrl.step(55, false, false, false, 0.05).alertedNow) { alerted = true; break; }
  }
  assert.equal(alerted, true);
  assert.equal(ctrl.getState().phase, 'lamp');
  assert.equal(ctrl.getState().buzzerActive, false);

  // Next 4.1s enters Phase 2 (buzzer with intermittent pulses)
  let buzzerPulses = 0;
  for (let i = 0; i < 100; i += 1) {
    if (ctrl.step(55, false, false, false, 0.05).buzzerPulseNow) buzzerPulses += 1;
  }
  assert.equal(ctrl.getState().phase, 'buzzer');
  assert.ok(buzzerPulses >= 2, 'should emit intermittent buzzer pulses');

  // Timeout triggers TCMS lockout
  let timedOut = false;
  for (let i = 0; i < 60; i += 1) {
    if (ctrl.step(55, false, false, false, 0.05).timedOutNow) { timedOut = true; break; }
  }
  assert.equal(timedOut, true);
  assert.equal(ctrl.getState().phase, 'lockout');
  assert.equal(ctrl.getState().tcmsResetRequired, true);
  ctrl.clearLockout();
  assert.equal(ctrl.getState().phase, 'idle');
});

test('CA/SHP timeout in MetroSimulationEngine locks traction until TCMS Reset and S1 violation aborts course after emergency stop', () => {
  const greenSignals = {
    reset: () => {},
    step: () => ({ redSignalViolated: false, clearedToGreen: false, activeCautionLimitKmh: null, waitingAtRedRemainingSec: null }),
    getSignals: () => [],
    getNextSignal: () => null,
  };
  const sim = new MetroSimulationEngine(new MetroTrainPhysics(), new MetroScoringRules(), undefined, undefined, undefined, greenSignals);
  sim.setCaShpEnabled(true);
  sim.setSop2InterventionEnabled(false);
  sim.setGameMode('duty');
  sim.start();
  let lockedOut = false;
  for (let i = 0; i < 1200; i += 1) {
    sim.step(makeInput({ manualLeverAxis: 0.28 }), 0.05);
    if (sim.getSnapshot().tcms.activeFault === 'ca_shp_lockout') { lockedOut = true; break; }
  }
  assert.equal(lockedOut, true);
  assert.equal(sim.getSnapshot().tcms.tractionLimitMultiplier, 0);
  assert.equal(sim.getSnapshot().czuwak.tcmsResetRequired, true);
  assert.equal(sim.resolveTcmsFault('reset'), true);
  assert.equal(sim.getSnapshot().tcms.activeFault, 'none');
  assert.equal(sim.getSnapshot().czuwak.tcmsResetRequired, false);

  // S1 red violation stops train and aborts course
  const redSignals = {
    reset: () => {},
    step: (_p: number, nextPos: number) => ({ redSignalViolated: nextPos > 5, clearedToGreen: false, activeCautionLimitKmh: null, waitingAtRedRemainingSec: null }),
    getSignals: () => [{ id: 1, distanceM: 5, aspect: 'red' as const, code: 'S1' as const, violated: false, waitRemainingSec: null }],
    getNextSignal: () => ({ id: 1, distanceM: 5, aspect: 'red' as const, code: 'S1' as const, violated: false, waitRemainingSec: null }),
  };
  const s1Sim = new MetroSimulationEngine(new MetroTrainPhysics(), new MetroScoringRules(), undefined, undefined, undefined, redSignals);
  s1Sim.start();
  for (let i = 0; i < 200 && s1Sim.getSnapshot().phase === 'playing'; i += 1) {
    s1Sim.step(makeInput({ throttleUp: true }), 0.05);
  }
  assert.equal(s1Sim.getSnapshot().phase, 'gameover');
  assert.equal(s1Sim.getSnapshot().s1Aborted, true);
});

test('License Exam system configures all 4 train exams, grades >= 85/100, awards profile license, unlocks depot livery, and backs up JSON', () => {
  assert.equal(LICENSE_EXAM_CATALOG.length, 4);
  const examSys = new LicenseExamSystem();
  examSys.configure(true, 'exam_seria81');
  examSys.step({
    positionM: 12, speedKmh: 16, coldDarkReady: true, tcmsResolvedCount: 1, bestStopErrorM: 0.45,
    stationsServed: 3, totalStations: 3, czuwakAcksCount: 1, czuwakViolations: 0,
    overspeedViolations: 0, sop2Interventions: 0, redSignalViolations: 0,
    ecoScorePercent: 80, comfortAveragePercent: 90, inConnectorZone: false, passedConnectorZone: false,
  });
  const passedReport = examSys.finalize({
    positionM: 1800, speedKmh: 0, coldDarkReady: true, tcmsResolvedCount: 1, bestStopErrorM: 0.45,
    stationsServed: 3, totalStations: 3, czuwakAcksCount: 1, czuwakViolations: 0,
    overspeedViolations: 0, sop2Interventions: 0, redSignalViolations: 0,
    ecoScorePercent: 80, comfortAveragePercent: 90, inConnectorZone: false, passedConnectorZone: false,
  }, false);
  assert.equal(passedReport.passed, true);
  assert.ok(passedReport.totalScore >= EXAM_PASS_THRESHOLD_PTS);

  // Exam 1 configures Seria 81 Cold & Dark in STP Kabaty hall with Ms2
  const sim = new MetroSimulationEngine(new MetroTrainPhysics(), new MetroScoringRules());
  sim.setExam('exam_seria81');
  sim.setGameMode('exam');
  sim.start();
  const s81 = sim.getSnapshot();
  assert.equal(s81.trainModel.id, 'seria81');
  assert.equal(s81.coldDark.enabled, true);
  assert.equal(s81.signals[0]?.code, 'Ms2');

  // Exam 3 configures Varsovia on M1->M2 connector with S13 20 km/h
  sim.setExam('exam_varsovia');
  sim.reset();
  const vSnap = sim.getSnapshot();
  assert.equal(vSnap.trainModel.id, 'varsovia');
  assert.equal(vSnap.exam?.spec.forceMinimalHud, true);
  assert.ok(vSnap.signals.some((s) => s.code === 'S13' && s.speedStripKmh === 20), 'Exam 3 includes S13 20 km/h turnout signal');

  // DriverProfileService awards train license & unlocks exclusive depot livery + persists through JSON backup
  const storage = createMemoryStorage();
  const profileSvc = new DriverProfileService(storage);
  assert.equal(isLiverySelectable('depot_classic_81', 'seria81', 'trainee', 'duty', []), false);
  const saved = profileSvc.recordCompletedCourse({
    ...s81,
    phase: 'gameover',
    exam: { ...s81.exam!, report: passedReport },
  });
  assert.deepEqual(saved.profile.licensedTrains, ['seria81']);
  assert.equal(saved.profile.examBestScores?.exam_seria81, passedReport.totalScore);
  assert.equal(isLiverySelectable('depot_classic_81', 'seria81', 'trainee', 'duty', saved.profile.licensedTrains), true);

  const json = exportCareerBackupJson(storage);
  const freshStorage = createMemoryStorage();
  const imported = importCareerBackupJson(json, freshStorage);
  assert.equal(imported.ok, true);
  if (imported.ok) {
    assert.deepEqual(imported.payload.driverProfile.licensedTrains, ['seria81']);
    assert.ok(imported.payload.unlockedLiveries.includes('depot_classic_81'));
  }
});
