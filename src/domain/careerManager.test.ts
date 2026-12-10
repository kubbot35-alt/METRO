import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CAREER_STORAGE_KEY,
  CareerManager,
  computeCourseEvaluation,
  resolveCareerRank,
  type ICareerStorageAdapter,
} from '../systems/CareerManager';

function createMemoryCareerStorage(): ICareerStorageAdapter {
  const store = new Map<string, string>();
  return {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => {
      store.set(key, value);
    },
    removeItem: (key) => {
      store.delete(key);
    },
  };
}

test('resolveCareerRank promotes cleanly through all 4 ranks', () => {
  assert.equal(resolveCareerRank(0), 'Praktykant');
  assert.equal(resolveCareerRank(499), 'Praktykant');
  assert.equal(resolveCareerRank(500), 'Maszynista / Kierowca');
  assert.equal(resolveCareerRank(1999), 'Maszynista / Kierowca');
  assert.equal(resolveCareerRank(2000), 'Starszy Maszynista');
  assert.equal(resolveCareerRank(5000), 'Instruktor ZTM');
});

test('computeCourseEvaluation scores punctuality, safety, comfort, and overall percentage', () => {
  const cleanRun = computeCourseEvaluation(
    {
      overspeedCount: 0,
      emergencyBrakeCount: 0,
      stopErrorsM: [0.2, 0.3],
      arrivalDeviationsSec: [4, -6],
      distanceKm: 8.5,
      maxSpeedKmh: 58,
    },
    0,
  );
  assert.equal(cleanRun.overallPct, 100);
  assert.equal(cleanRun.punctualityPct, 100);
  assert.equal(cleanRun.safetyPct, 100);
  assert.equal(cleanRun.comfortPct, 100);
  assert.ok(cleanRun.xpEarned >= 240);

  const roughRun = computeCourseEvaluation(
    {
      overspeedCount: 3,
      emergencyBrakeCount: 2,
      stopErrorsM: [3.4, 2.8],
      arrivalDeviationsSec: [55, -40],
      distanceKm: 4.0,
      maxSpeedKmh: 85,
    },
    0,
  );
  assert.ok(roughRun.safetyPct < 50);
  assert.ok(roughRun.comfortPct < 60);
  assert.ok(roughRun.punctualityPct < 75);
  assert.ok(roughRun.overallPct < 65);
});

test('CareerManager collects live stats, persists to localStorage, and resets cleanly', () => {
  const storage = createMemoryCareerStorage();
  const manager = new CareerManager(storage);
  manager.beginCourse();

  // Rising-edge overspeed and emergency brake debounce
  manager.recordFrame({
    speedKmh: 62,
    speedLimitKmh: 50,
    emergencyBraking: false,
    distanceKmDelta: 0.4,
  });
  manager.recordFrame({
    speedKmh: 63,
    speedLimitKmh: 50,
    emergencyBraking: true,
    distanceKmDelta: 0.2,
  });
  manager.recordFrame({
    speedKmh: 20,
    speedLimitKmh: 50,
    emergencyBraking: true,
    distanceKmDelta: 0.1,
  });
  manager.recordStopArrival('stop-1', 0.35, 8);
  manager.recordStopArrival('stop-1', 5.0, 90); // deduplicated

  const stats = manager.getLiveStats();
  assert.equal(stats.overspeedCount, 1);
  assert.equal(stats.emergencyBrakeCount, 1);
  assert.equal(stats.stopErrorsM.length, 1);

  const res = manager.finalizeCourse();
  assert.equal(res.profile.completedCourses, 1);
  assert.ok(res.profile.totalXp > 0);
  assert.ok(res.profile.totalDistanceKm > 0.6);
  assert.equal(res.profile.bestScorePct, res.evaluation.overallPct);
  assert.ok(storage.getItem(CAREER_STORAGE_KEY) !== null);

  // Re-reading from storage restores identical career profile
  const reloaded = new CareerManager(storage);
  assert.deepEqual(reloaded.getProfile(), res.profile);

  // Reset clears storage and restores Praktykant defaults
  const reset = reloaded.resetCareer();
  assert.equal(reset.completedCourses, 0);
  assert.equal(reset.totalXp, 0);
  assert.equal(reset.totalDistanceKm, 0);
  assert.equal(reset.bestScorePct, 0);
  assert.equal(reset.rank, 'Praktykant');
  assert.equal(storage.getItem(CAREER_STORAGE_KEY), null);
});
