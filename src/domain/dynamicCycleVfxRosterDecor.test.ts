import test from 'node:test';
import assert from 'node:assert/strict';
import { stepLanyardPendulum, INITIAL_LANYARD_PENDULUM_STATE } from './cabDecorPhysics';
import { CabDecorStorageService, computeCabDecorUnlockStatus } from './cabDecorStorage';
import { DEFAULT_CAB_DECOR_CONFIG } from './cabDecorTypes';
import { exportCareerBackupJson, importCareerBackupJson } from './careerBackupService';
import { buildDispatchMapModel } from './dispatchMapModel';
import {
  advanceDynamicClockSec,
  computeCityRhythmForClockSec,
  resolveDynamicSkyAtmosphere,
} from './dynamicCycleSystem';
import { MetroSimulationEngine } from './metroSimulation';
import { MetroScoringRules } from './scoringRules';
import { computeSkylightDaylightState } from './stationWave2Catalog';
import { TrailingTrafficQueueSystem } from './trailingTrafficQueueSystem';
import { MetroTrainPhysics } from './trainPhysics';
import {
  WEEKLY_ROSTER_BONUS_XP,
  WeeklyRosterService,
  computeCourseRatingPercent,
} from './weeklyRosterSystem';
import { computeAirflowDropStreak, stepWindshieldEvaporation } from './windshieldPhysicsMath';

class MemoryStorage implements Storage {
  private readonly map = new Map<string, string>();
  public get length(): number { return this.map.size; }
  public clear(): void { this.map.clear(); }
  public getItem(key: string): string | null { return this.map.get(key) ?? null; }
  public key(index: number): string | null { return [...this.map.keys()][index] ?? null; }
  public removeItem(key: string): void { this.map.delete(key); }
  public setItem(key: string, value: string): void { this.map.set(key, value); }
}

test('Dynamic 24h cycle advances clock, modulates city rhythm, sky and skylights', () => {
  const startClock = 7 * 3600;
  const advanced = advanceDynamicClockSec(startClock, 360, 10);
  assert.equal(advanced, 7 * 3600 + 3600);
  const rush = computeCityRhythmForClockSec(8 * 3600);
  const night = computeCityRhythmForClockSec(23.5 * 3600);
  assert.equal(rush.isRushHour, true);
  assert.ok(rush.passengerMultiplier > night.passengerMultiplier);
  assert.ok(rush.targetHeadwaySec < night.targetHeadwaySec);
  assert.ok(night.halogenFloodlightIntensity > rush.halogenFloodlightIntensity);

  const daySky = resolveDynamicSkyAtmosphere(12.5 * 3600, 'clear');
  const nightSky = resolveDynamicSkyAtmosphere(23.5 * 3600, 'clear');
  assert.ok(daySky.sunIntensity > nightSky.sunIntensity);
  assert.ok(nightSky.starOpacity > daySky.starOpacity);

  const skylightDay = computeSkylightDaylightState(12.5 * 3600, false, 'midday', true);
  const skylightNight = computeSkylightDaylightState(22 * 3600, false, 'midday', true);
  assert.equal(skylightDay.isDaylight, true);
  assert.equal(skylightNight.isDaylight, false);
});

test('Trailing AI queue brakes behind stalled player at S1 and triggers dispatcher urgency', () => {
  const queue = new TrailingTrafficQueueSystem();
  const signals = [
    { id: 1, distanceM: 300, aspect: 'green' as const, violated: false, waitRemainingSec: null },
    { id: 2, distanceM: 650, aspect: 'red' as const, violated: false, waitRemainingSec: null },
  ];
  let urged = false;
  for (let i = 0; i < 450; i += 1) {
    const res = queue.step({
      enabled: true,
      playerPositionM: 680,
      playerSpeedKmh: 0,
      signals,
      targetHeadwaySec: 160,
      dtSec: 0.1,
    });
    if (res.dispatcherUrgeTriggeredNow) urged = true;
  }
  const state = queue.getState();
  assert.equal(state.active, true);
  assert.ok(state.trains.length >= 2);
  assert.ok(state.queuedCount >= 1);
  assert.equal(urged, true);

  const sim = new MetroSimulationEngine(new MetroTrainPhysics(), new MetroScoringRules());
  sim.setDynamicTimeRate?.(30);
  sim.start();
  const snap = sim.getSnapshot();
  assert.equal(snap.dynamicCycle?.timeRate, 30);
  const mapModel = buildDispatchMapModel({
    ...snap,
    trailingTraffic: state,
  });
  assert.equal(mapModel.trailingMarkers.length, state.trains.length);
  assert.equal(mapModel.queuedTrailingCount, state.queuedCount);
});

test('AAA VFX 2.0 windshield streaks elongate >40 km/h and evaporate in dry tunnel', () => {
  const slow = computeAirflowDropStreak(25, 0.75, 0.4);
  const fast = computeAirflowDropStreak(78, 0.85, 0.4);
  assert.equal(slow.streakLengthMult, 1);
  assert.ok(fast.streakLengthMult > 2.0);
  assert.notEqual(fast.airflowAngleRad, 0);

  let wet = 0.9;
  let mist = 0.5;
  for (let i = 0; i < 160; i += 1) {
    const step = stepWindshieldEvaporation(wet, mist, true, false, 0, 65, 0.1);
    wet = step.wetness01;
    mist = step.mist01;
    assert.equal(step.shouldSpawnNewDrops, false);
  }
  assert.ok(wet < 0.05);
  assert.ok(mist < 0.05);
});

test('Weekly roster awards +1500 XP & unlocks WTP lanyard after 5 days >=85%, and backup roundtrips', () => {
  const storage = new MemoryStorage();
  const roster = new WeeklyRosterService(storage);
  for (const idx of [0, 1, 2, 3] as const) {
    const res = roster.recordDayCompletion(idx, 90);
    assert.equal(res.weeklyBonusAwardedNow, false);
  }
  const fifth = roster.recordDayCompletion(4, computeCourseRatingPercent('S', 550, 0));
  assert.equal(fifth.completedDaysCount, 5);
  assert.ok(fifth.averageRatingPct >= 85);
  assert.equal(fifth.weeklyBonusAwardedNow, true);
  assert.equal(fifth.bonusXp, WEEKLY_ROSTER_BONUS_XP);
  assert.equal(fifth.unlockedCabDecorNow, true);

  const unlocks = computeCabDecorUnlockStatus(fifth.state, [], 'duty');
  assert.equal(unlocks.wtpLanyardUnlocked, true);
  assert.equal(unlocks.miniTrainUnlocked, true);

  const decorSvc = new CabDecorStorageService(storage);
  decorSvc.save({ ...DEFAULT_CAB_DECOR_CONFIG, wtpLanyardEnabled: true, miniTrainModel: 'varsovia' });
  const json = exportCareerBackupJson(storage);
  const target = new MemoryStorage();
  const imported = importCareerBackupJson(json, target);
  assert.equal(imported.ok, true);
  const restoredRoster = new WeeklyRosterService(target).loadState();
  const restoredDecor = new CabDecorStorageService(target).load();
  assert.equal(restoredRoster.weeklyBonusClaimed, true);
  assert.equal(restoredDecor.wtpLanyardEnabled, true);
  assert.equal(restoredDecor.miniTrainModel, 'varsovia');

  let pend = INITIAL_LANYARD_PENDULUM_STATE;
  for (let i = 0; i < 20; i += 1) {
    pend = stepLanyardPendulum(pend, 1.8, -2.1, 0.02);
  }
  assert.ok(Math.abs(pend.rollRad) > 0.05);
  assert.ok(Math.abs(pend.pitchRad) > 0.05);
});
