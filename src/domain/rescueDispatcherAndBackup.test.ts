import assert from 'node:assert/strict';
import test from 'node:test';
import { ACHIEVEMENT_CATALOG, evaluateUnlockedAchievementIds } from './achievementCatalog';
import { exportCareerBackupJson, importCareerBackupJson } from './careerBackupService';
import { calculateCourseXp } from './driverRankCatalog';
import { MetroSimulationEngine } from './metroSimulation';
import { RescueTowingSystem } from './rescueTowingSystem';
import { LINE_M1_STATIONS, METRO_LINE_M1 } from './routeData';
import { MetroScoringRules } from './scoringRules';
import { TrafficDispatcherSystem } from './trafficDispatcherSystem';
import { MetroTrainPhysics } from './trainPhysics';
import type { IKeyValueStorage } from './persistence/jsonStorageRepository';

class InMemoryStorage implements IKeyValueStorage {
  private readonly map = new Map<string, string>();
  public getItem(key: string): string | null {
    return this.map.get(key) ?? null;
  }
  public setItem(key: string, value: string): void {
    this.map.set(key, value);
  }
  public removeItem(key: string): void {
    this.map.delete(key);
  }
}

test('RescueTowingSystem enforces 10 km/h and 5 km/h approach limits, coupler damage >6 km/h, 2x mass after coupling, and completion', () => {
  const sys = new RescueTowingSystem();
  sys.configure(true, LINE_M1_STATIONS, 0);
  const initial = sys.getState(0);
  assert.equal(initial.active, true);
  assert.equal(initial.massMultiplier, 1.0);

  const disabledRearM = initial.disabledRearPositionM;
  const at80m = sys.getState(disabledRearM - 80);
  assert.equal(at80m.activeSpeedLimitKmh, 10);

  const at10m = sys.getState(disabledRearM - 10);
  assert.equal(at10m.activeSpeedLimitKmh, 5);

  // Hard impact > 6 km/h damages coupler
  const impactStep = sys.step(disabledRearM + 0.5, 9.5);
  assert.equal(impactStep.couplerDamagedNow, true);
  assert.equal(sys.getState(disabledRearM).couplerDamaged, true);
  assert.equal(sys.getState(disabledRearM).damageCount, 1);

  // Smooth approach <= 6 km/h enables mechanical latch and coupling [G]
  sys.configure(true, LINE_M1_STATIONS, 0);
  const cleanRearM = sys.getState(0).disabledRearPositionM;
  const smoothStep = sys.step(cleanRearM - 0.8, 4.2);
  assert.equal(smoothStep.couplerDamagedNow, false);
  assert.equal(sys.getState(cleanRearM - 0.8).canCoupleNow, true);

  const coupledOk = sys.coupleConsist(cleanRearM - 0.8, 0.2);
  assert.equal(coupledOk, true);
  const coupledState = sys.getState(cleanRearM);
  assert.equal(coupledState.coupled, true);
  assert.equal(coupledState.massMultiplier, 2.0);
  assert.equal(coupledState.activeSpeedLimitKmh, 30);

  // Towing to target station and stopping completes the mission
  const finishStep = sys.step(coupledState.targetDistanceM, 0.3);
  assert.equal(finishStep.completedNow, true);
  assert.equal(sys.getState(coupledState.targetDistanceM).phase, 'completed');
});

test('MetroSimulationEngine runs rescue_towing challenge, doubles mass on [G], and unlocks technical_rescue achievement', () => {
  assert.equal(ACHIEVEMENT_CATALOG.some((a) => a.id === 'technical_rescue'), true);
  const sim = new MetroSimulationEngine(new MetroTrainPhysics(), new MetroScoringRules());
  sim.setMetroLine('M1');
  sim.setGameMode('challenge');
  sim.setChallenge('rescue_towing');
  sim.start();

  const startSnap = sim.getSnapshot();
  assert.equal(startSnap.rescueTowing.active, true);
  assert.equal(startSnap.challenge?.id, 'rescue_towing');

  const xpReward = calculateCourseXp(
    {
      ...startSnap,
      driverGrade: 'S',
      stationsServed: 4,
      challengeOutcome: { passed: true, reason: 'Odholowano uszkodzony skład.' },
    },
    1000,
  );
  assert.equal(xpReward.modeMultiplier, 2.0);
  assert.equal(xpReward.gainedXp > 0, true);

  const unlocked = evaluateUnlockedAchievementIds(
    {
      ...startSnap,
      phase: 'gameover',
      challengeOutcome: {
        passed: true,
        reason: 'Odholowano uszkodzony skład.',
      },
      rescueTowing: {
        ...startSnap.rescueTowing,
        phase: 'completed',
        coupled: true,
        damageCount: 0,
      },
    },
    new Set(),
  );
  assert.equal(unlocked.includes('technical_rescue'), true);
});

test('TrafficDispatcherSystem dispatches trains, toggles signals, holds trains, resolves incidents, and finishes shift', () => {
  const disp = new TrafficDispatcherSystem();
  disp.setActive(true, METRO_LINE_M1);

  const initial = disp.getState();
  assert.equal(initial.active, true);
  assert.equal(initial.trains.length >= 2, true);
  assert.equal(initial.signals.length >= 4, true);

  const firstSig = initial.signals[0]!;
  assert.equal(firstSig.aspect, 'green');
  disp.toggleSignalAspect(firstSig.id);
  assert.equal(disp.getState().signals[0]!.aspect, 'red');
  disp.toggleSignalAspect(firstSig.id);
  assert.equal(disp.getState().signals[0]!.aspect, 'green');

  const firstTrain = initial.trains[0]!;
  disp.toggleTrainHold(firstTrain.id);
  assert.equal(disp.getState().trains[0]!.heldByDispatcher, true);
  disp.toggleTrainHold(firstTrain.id);
  assert.equal(disp.getState().trains[0]!.heldByDispatcher, false);

  disp.setTimeScale(10);
  for (let i = 0; i < 30; i += 1) {
    disp.step(1.0);
  }
  const afterStep = disp.getState();
  assert.equal(afterStep.passengersCarried > 0, true);
  if (afterStep.activeIncident) {
    assert.equal(disp.resolveActiveIncident(), true);
    assert.equal(disp.getState().incidentsResolvedCount >= 1, true);
  }

  disp.finishShiftNow();
  assert.equal(disp.getState().shiftCompleted, true);
});

test('CareerBackupService exports and restores full career save JSON across storage keys', () => {
  const sourceStorage = new InMemoryStorage();
  sourceStorage.setItem('warsaw_metro_driver_profile_v1', JSON.stringify({ xp: 2650, completedCourses: 12 }));
  sourceStorage.setItem('metro_m1_achievements_v1', JSON.stringify([{ id: 'technical_rescue', unlockedAtIso: '2026-11-28T12:00:00.000Z' }]));
  sourceStorage.setItem('warsaw_metro_selected_liveries_v1', JSON.stringify({ inspiro: 'jubilee' }));

  const exportedJson = exportCareerBackupJson(sourceStorage, new Date('2026-11-28T12:00:00.000Z'));
  assert.equal(exportedJson.includes('"schemaVersion": 1'), true);

  const targetStorage = new InMemoryStorage();
  const importRes = importCareerBackupJson(exportedJson, targetStorage);
  assert.equal(importRes.ok, true);
  if (importRes.ok) {
    assert.equal(importRes.summary.xp, 2650);
    assert.equal(importRes.summary.achievementsCount, 1);
  }
  assert.equal(
    JSON.parse(targetStorage.getItem('warsaw_metro_driver_profile_v1') ?? '{}').xp,
    2650,
  );
  assert.equal(
    JSON.parse(targetStorage.getItem('warsaw_metro_selected_liveries_v1') ?? '{}').inspiro,
    'jubilee',
  );
});
