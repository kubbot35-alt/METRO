import test from 'node:test';
import assert from 'node:assert/strict';
import { WalkAroundSystem } from './walkAroundSystem';
import type { IWalkAroundContext } from './walkAroundTypes';
import { TunnelInterventionSystem } from './tunnelInterventionSystem';
import {
  clampMuseumOrbit,
  DEFAULT_MUSEUM_ORBIT,
  MUSEUM_XRAY_HOTSPOTS,
  WARSAW_METRO_TIMELINE,
} from './museumXrayCatalog';
import { StationDutySystem } from './stationDutySystem';
import {
  buildFreshDailyContractsForDate,
  DailyContractsService,
  getWarsawDateKey,
  pickDailyContractSpecsForDate,
} from './dailyContractsSystem';
import { DAILY_CONTRACTS_POOL } from './dailyContractsCatalog';
import { MetroSimulationEngine } from './metroSimulation';
import { MetroTrainPhysics } from './trainPhysics';
import { MetroScoringRules } from './scoringRules';
import type { IKeyValueStorage } from './persistence/jsonStorageRepository';
import type { TrainModelId } from './types';

function createMemoryStorage(): IKeyValueStorage {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => {
      map.set(k, v);
    },
  };
}

function makeTunnelWalkCtx(): IWalkAroundContext {
  return {
    phase: 'playing',
    gameMode: 'duty',
    trainModelId: 'varsovia',
    speedKmh: 0,
    positionM: 1400,
    hasSurfaceStart: true,
    inDepotArea: false,
    distanceToStationM: 420,
    platformSide: 'left',
    doorState: 'closed',
    turnaroundPhase: 'inactive',
    coldDarkEnabled: false,
  };
}

test('Tunnel Evacuation Walkway enforces 750V 3rd-rail collision barrier and turns flashlight off on cab exit', () => {
  const wa = new WalkAroundSystem();
  const ctx = makeTunnelWalkCtx();
  const entered = wa.enter(ctx);
  assert.equal(entered, true);
  let state = wa.getState(ctx);
  assert.equal(state.active, true);
  assert.equal(state.location, 'tunnel');
  assert.equal(state.flashlightOn, false);
  assert.ok(state.localX >= 1.86 && state.localX <= 2.78, `Expected walkway X in [1.86, 2.78], got ${state.localX}`);

  // Toggle FPP flashlight ON
  const toggled = wa.toggleFlashlight();
  assert.equal(toggled, true);
  assert.equal(wa.getState(ctx).flashlightOn, true);

  // Attempt to strafe hard left toward 750V third rail (X = -1.32)
  wa.setLookAngles(0, 0);
  for (let i = 0; i < 40; i += 1) {
    wa.step(
      { forward: false, backward: false, left: true, right: false, sprint: true },
      ctx,
      0.05,
    );
  }
  state = wa.getState(ctx);
  assert.ok(state.localX >= 1.86, `Hard barrier failed: localX=${state.localX}`);
  assert.equal(state.thirdRailBlocked, true);

  // Returning to cab immediately disables flashlight
  wa.exit();
  assert.equal(wa.getState(ctx).active, false);
  assert.equal(wa.getState(ctx).flashlightOn, false);
});

test('Tunnel Field Intervention blocks traction until repaired on walkway with OCC radio report', () => {
  const sys = new TunnelInterventionSystem();
  assert.equal(sys.blocksTraction(), false);
  const triggered = sys.forceTrigger('brake_valve_car3');
  assert.equal(triggered, true);
  assert.equal(sys.blocksTraction(), true);
  assert.equal(sys.getState().dispatchReported, false);

  const radioRes = sys.reportExitToDispatcher();
  assert.equal(radioRes.accepted, true);
  assert.equal(sys.getState().dispatchReported, true);
  assert.equal(sys.getState().vestEquipped, true);

  const repairRes = sys.performFieldRepair('brake_valve_car3');
  assert.equal(repairRes.accepted, true);
  assert.ok(repairRes.bonusPoints > 0);
  assert.equal(sys.blocksTraction(), false);
  assert.equal(sys.getState().resolvedCount, 1);
});

test('Museum X-Ray catalog covers all 4 trains across 6 hotspots and 8 Warsaw Metro timeline milestones', () => {
  assert.equal(MUSEUM_XRAY_HOTSPOTS.length, 6);
  const allTrains: readonly TrainModelId[] = ['seria81', 'alstom', 'inspiro', 'varsovia'];
  for (const hs of MUSEUM_XRAY_HOTSPOTS) {
    for (const trainId of allTrains) {
      assert.ok(hs.metricsByTrain[trainId].pl.length > 5);
      assert.ok(hs.metricsByTrain[trainId].en.length > 5);
    }
    assert.ok(hs.localZ >= -0.5 && hs.localZ <= 18, `Hotspot ${hs.id} localZ=${hs.localZ} outside Car 1`);
  }
  assert.equal(WARSAW_METRO_TIMELINE.length, 8);
  assert.equal(WARSAW_METRO_TIMELINE[0].year, '1995');
  assert.equal(WARSAW_METRO_TIMELINE[WARSAW_METRO_TIMELINE.length - 1].year, '2026+');

  const clamped = clampMuseumOrbit(1.2, 4.0, 99);
  assert.equal(clamped.pitchRad, DEFAULT_MUSEUM_ORBIT.maxPitchRad);
  assert.equal(clamped.distanceM, DEFAULT_MUSEUM_ORBIT.maxDistanceM);
});

test('Station Duty Officer (SOM) Patrol runs full sequential duties including multi-stage unattended luggage OCC bypass', () => {
  const som = new StationDutySystem();
  som.start('M1', 6, 'Centrum', 7800, 'left');
  assert.equal(som.getState().active, true);
  assert.equal(som.getState().activeTaskKind, 'escalator_reset');

  // Task 1: Escalator reset
  const r1 = som.interactWithTask('escalator_reset');
  assert.equal(r1.accepted, true);
  assert.equal(som.getState().tasksCompletedCount, 1);
  // Step past next-task cooldown (2.6 s)
  for (let i = 0; i < 60; i += 1) som.step(0.05);
  assert.equal(som.getState().activeTaskKind, 'sos_phone');

  // Task 2: SOS phone
  const r2 = som.interactWithTask('sos_phone');
  assert.equal(r2.accepted, true);
  assert.equal(som.getState().tasksCompletedCount, 2);
  for (let i = 0; i < 60; i += 1) som.step(0.05);
  assert.equal(som.getState().activeTaskKind, 'unattended_luggage');

  // Task 3: Unattended luggage -> stage 1 cones/tape -> stage 2 OCC radio -> stage 3 patrol clear countdown
  const r3 = som.interactWithTask('unattended_luggage');
  assert.equal(r3.accepted, true);
  assert.equal(som.getState().conesDeployed, true);
  assert.equal(som.getState().taskStage, 'perimeter_set');

  const occ = som.reportLuggageToOcc();
  assert.equal(occ.accepted, true);
  assert.equal(som.getState().nonStopPassActive, true);
  assert.equal(som.getState().taskStage, 'occ_notified');

  // Advance timer past patrol clear countdown (5.5s) + next-task cooldown (2.6s)
  for (let i = 0; i < 200; i += 1) som.step(0.05);
  assert.equal(som.getState().tasksCompletedCount, 3);
  assert.equal(som.getState().nonStopPassActive, false);
  assert.equal(som.getState().activeTaskKind, 'aed_psd_check');

  // Task 4: AED / PSD check
  const r4 = som.interactWithTask('aed_psd_check');
  assert.equal(r4.accepted, true);
  assert.equal(som.getState().tasksCompletedCount, 4);
  assert.ok(som.getState().earnedXp >= 180);
});

test('Daily Contracts deterministically seeds 3 unique contracts per Warsaw date and tracks Daily Streak cleanly', () => {
  assert.equal(DAILY_CONTRACTS_POOL.length, 10);
  const d1 = new Date('2026-05-10T10:00:00Z');
  const d2 = new Date('2026-05-11T10:00:00Z');
  const d4 = new Date('2026-05-14T10:00:00Z');
  const k1 = getWarsawDateKey(d1);
  const pickedA = pickDailyContractSpecsForDate(k1);
  const pickedB = pickDailyContractSpecsForDate(k1);
  assert.equal(pickedA.length, 3);
  assert.deepEqual(
    pickedA.map((s) => s.id),
    pickedB.map((s) => s.id),
  );
  assert.equal(new Set(pickedA.map((s) => s.id)).size, 3);

  const storage = createMemoryStorage();
  const svc = new DailyContractsService(storage);
  const firstId = pickedA[0].id;
  const targetVal = pickedA[0].targetValue;

  // Complete first contract on Day 1 -> grants XP once and starts streak = 1
  const res1 = svc.recordProgress({ [firstId]: targetVal }, 'add', d1);
  assert.equal(res1.newlyCompletedIds.length, 1);
  assert.equal(res1.xpAwardedNow, pickedA[0].rewardXp);
  assert.equal(res1.state.streakDays, 1);

  // Re-recording progress on completed contract awards 0 extra XP
  const res1Dup = svc.recordProgress({ [firstId]: 5 }, 'add', d1);
  assert.equal(res1Dup.xpAwardedNow, 0);

  // Day 2 consecutive completion increments streak to 2
  const day2Specs = pickDailyContractSpecsForDate(getWarsawDateKey(d2));
  const res2 = svc.recordProgress({ [day2Specs[0].id]: day2Specs[0].targetValue }, 'add', d2);
  assert.equal(res2.state.streakDays, 2);

  // Day 4 (gap > 1 day) resets streak to 0 on fresh load
  const freshAfterGap = buildFreshDailyContractsForDate(
    getWarsawDateKey(d4),
    res2.state.streakDays,
    res2.state.lastStreakDateWarsaw,
    res2.state.totalCompletedAllTime,
  );
  assert.equal(freshAfterGap.streakDays, 0);
});

test('MetroSimulationEngine integrates Station Duty (SOM) mode launch cleanly with Walk-Around FPP active', () => {
  const sim = new MetroSimulationEngine(new MetroTrainPhysics(), new MetroScoringRules());
  sim.setGameMode('station_duty');
  sim.setStationDutyStation(3);
  sim.start();
  const snap = sim.getSnapshot();
  assert.equal(snap.phase, 'playing');
  assert.equal(snap.gameMode, 'station_duty');
  assert.equal(snap.stationDuty?.active, true);
  assert.equal(snap.walkAround?.active, true);
  assert.equal(snap.walkAround?.location, 'som_station');
});
