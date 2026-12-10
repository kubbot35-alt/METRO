import assert from 'node:assert/strict';
import test from 'node:test';
import { SettingsStorageService, type ISettingsStorage } from '../game/persistence/settingsService';
import { CareerManager, type ICareerStorageAdapter } from '../systems/CareerManager';
import { IncidentManager } from '../systems/IncidentManager';

class MemoryStorage implements ICareerStorageAdapter, ISettingsStorage {
  private readonly store = new Map<string, string>();
  public getItem(key: string): string | null {
    return this.store.get(key) ?? null;
  }
  public setItem(key: string, value: string): void {
    this.store.set(key, value);
  }
  public removeItem(key: string): void {
    this.store.delete(key);
  }
}

test('SettingsStorageService defaults randomEventsEnabled to true and persists toggle', () => {
  const storage = new MemoryStorage();
  const svc = new SettingsStorageService(storage);
  const initial = svc.load();
  assert.equal(initial.randomEventsEnabled, true);

  svc.save({ ...initial, randomEventsEnabled: false });
  const reloaded = new SettingsStorageService(storage).load();
  assert.equal(reloaded.randomEventsEnabled, false);
});

test('IncidentManager never triggers incidents when disabled and caps rare runs at 1-2 per course', () => {
  const disabledMgr = new IncidentManager({
    minFirstDelaySec: 0,
    cooldownSec: 10,
    minDistanceKm: 0,
    randomFn: () => 0.01,
  });
  disabledMgr.beginCourse(false, 'M1');
  for (let i = 0; i < 120; i += 1) {
    disabledMgr.update({
      dtSec: 1,
      elapsedSec: i + 1,
      distanceKmDelta: 0.02,
      speedKmh: 45,
      anyDoorOpen: false,
      atStopOrStation: false,
      stopName: 'Centrum',
      lineCode: 'M1',
      enabled: false,
    });
  }
  assert.equal(disabledMgr.getSnapshot().triggeredCount, 0);
  assert.equal(disabledMgr.getSnapshot().activeIncident, null);

  const mgr = new IncidentManager({
    maxIncidentsPerCourse: 2,
    minFirstDelaySec: 5,
    cooldownSec: 10,
    minDistanceKm: 0.05,
    randomFn: () => 0.01,
  });
  mgr.beginCourse(true, '175');

  for (let t = 1; t <= 120; t += 1) {
    mgr.update({
      dtSec: 1,
      elapsedSec: t,
      distanceKmDelta: 0.01,
      speedKmh: 28,
      anyDoorOpen: false,
      atStopOrStation: false,
      stopName: 'Centrum',
      lineCode: '175',
      enabled: true,
    });
    const active = mgr.getSnapshot().activeIncident;
    if (active?.kind === 'sensor_fault') {
      mgr.resetSensorFault();
    }
  }

  const snap = mgr.getSnapshot();
  assert.ok(snap.triggeredCount >= 1 && snap.triggeredCount <= 2, `Expected 1-2 incidents, got ${snap.triggeredCount}`);
});

test('IncidentManager resolves blocked_doors only after full reopen-then-close cycle and awards Career XP', () => {
  const career = new CareerManager(new MemoryStorage());
  career.beginCourse();
  const mgr = new IncidentManager({
    onXpAwarded: (xp) => {
      career.recordIncidentResolved(xp);
    },
    nowClockLabelFn: () => '12:00:00',
  });
  mgr.beginCourse(true, 'N37');
  const inc = mgr.triggerIncident('blocked_doors', { lineCode: 'N37', stopName: 'Dw. Centralny', elapsedSec: 50 });
  assert.equal(inc.kind, 'blocked_doors');
  assert.equal(mgr.getSnapshot().activeIncident?.kind, 'blocked_doors');

  // Reopen doors -> stage advances to needs_close
  mgr.update({
    dtSec: 0.5,
    elapsedSec: 50.5,
    distanceKmDelta: 0,
    speedKmh: 0,
    anyDoorOpen: true,
    atStopOrStation: true,
    stopName: 'Dw. Centralny',
    lineCode: 'N37',
    enabled: true,
  });
  const mid = mgr.getSnapshot().activeIncident;
  assert.equal(mid?.kind, 'blocked_doors');
  if (mid?.kind === 'blocked_doors') {
    assert.equal(mid.stage, 'needs_close');
  }

  // Close doors cleanly -> resolves and grants +25 XP
  mgr.update({
    dtSec: 0.5,
    elapsedSec: 51,
    distanceKmDelta: 0,
    speedKmh: 0,
    anyDoorOpen: false,
    atStopOrStation: true,
    stopName: 'Dw. Centralny',
    lineCode: 'N37',
    enabled: true,
  });
  assert.equal(mgr.getSnapshot().activeIncident, null);
  assert.equal(mgr.getSnapshot().lastResolution?.success, true);
  assert.equal(career.getLiveStats().incidentBonusXp, 25);
  assert.equal(mgr.getOccLogs().length, 2);
  assert.equal(mgr.getOccLogs()[0]?.eventType, 'resolved');
});

test('IncidentManager tracks occ_speed_limit 30 km/h over 300 m with clean XP reward vs overspeed violation', () => {
  const cleanCareer = new CareerManager(new MemoryStorage());
  cleanCareer.beginCourse();
  const cleanMgr = new IncidentManager({
    onXpAwarded: (xp) => {
      cleanCareer.recordIncidentResolved(xp);
    },
    nowClockLabelFn: () => '14:15:00',
  });
  cleanMgr.beginCourse(true, 'M2');
  cleanMgr.triggerIncident('occ_speed_limit', { lineCode: 'M2', elapsedSec: 60 });

  for (let i = 0; i < 6; i += 1) {
    cleanMgr.update({
      dtSec: 1,
      elapsedSec: 61 + i,
      distanceKmDelta: 0.055,
      speedKmh: 28,
      anyDoorOpen: false,
      atStopOrStation: false,
      stopName: 'Świętokrzyska',
      lineCode: 'M2',
      enabled: true,
    });
  }
  assert.equal(cleanMgr.getSnapshot().activeIncident, null);
  assert.equal(cleanMgr.getSnapshot().lastResolution?.success, true);
  assert.equal(cleanCareer.getLiveStats().incidentBonusXp, 35);
  assert.equal(cleanMgr.getOccLogs()[0]?.eventType, 'resolved');

  // Violated run (> 32.5 km/h) yields 0 bonus XP and OCC violation entry
  const violatedCareer = new CareerManager(new MemoryStorage());
  violatedCareer.beginCourse();
  const violatedMgr = new IncidentManager({
    onXpAwarded: (xp) => {
      violatedCareer.recordIncidentResolved(xp);
    },
    nowClockLabelFn: () => '14:20:00',
  });
  violatedMgr.beginCourse(true, '9');
  violatedMgr.triggerIncident('occ_speed_limit', { lineCode: '9', elapsedSec: 60 });
  for (let i = 0; i < 6; i += 1) {
    violatedMgr.update({
      dtSec: 1,
      elapsedSec: 61 + i,
      distanceKmDelta: 0.055,
      speedKmh: 44,
      anyDoorOpen: false,
      atStopOrStation: false,
      stopName: 'Centrum',
      lineCode: '9',
      enabled: true,
    });
  }
  assert.equal(violatedMgr.getSnapshot().activeIncident, null);
  assert.equal(violatedMgr.getSnapshot().lastResolution?.success, false);
  assert.equal(violatedCareer.getLiveStats().incidentBonusXp, 0);
  assert.equal(violatedMgr.getOccLogs()[0]?.eventType, 'violated');
});

test('IncidentManager resets sensor_fault cleanly via resetSensorFault and adds XP into finalized Career score', () => {
  const career = new CareerManager(new MemoryStorage());
  career.beginCourse();
  const mgr = new IncidentManager({
    onXpAwarded: (xp) => {
      career.recordIncidentResolved(xp);
    },
    nowClockLabelFn: () => '16:05:12',
  });
  mgr.beginCourse(true, 'M1');
  mgr.triggerIncident('sensor_fault', { lineCode: 'M1', elapsedSec: 80 });

  assert.equal(mgr.hasPendingSensorReset(), true);
  assert.equal(mgr.resetSensorFault(), true);
  assert.equal(mgr.hasPendingSensorReset(), false);
  assert.equal(mgr.getSnapshot().activeIncident, null);
  assert.equal(career.getLiveStats().incidentBonusXp, 20);

  const evalWithoutBonus = career.finalizeCourse({ distanceKmOverride: 2 });
  assert.equal(evalWithoutBonus.evaluation.incidentBonusXp, 20);
  assert.ok(evalWithoutBonus.profile.totalXp >= 20);
});
