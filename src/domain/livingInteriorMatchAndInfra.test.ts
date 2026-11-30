import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateUnlockedAchievementIds } from './achievementCatalog';
import { getChallengeSpec } from './challengeCatalog';
import { MetroSimulationEngine } from './metroSimulation';
import { EMPTY_TRAIN_MASS_TONNES, MAX_CRUSH_MASS_TONNES, computePassengerLoadState } from './passengerLoadPhysics';
import { computePlatformSipCountdown } from './platformSipCountdown';
import { LINE_M1_M2_CONNECTOR_STATIONS, LINE_M1_STATIONS, LINE_M2_STATIONS } from './routeData';
import { MetroScoringRules } from './scoringRules';
import { MetroTrainPhysics } from './trainPhysics';
import { computeUndergroundShellSpans, isInsideTurnoutChamber, resolveTurnoutChambers } from './turnoutChamberCatalog';
import type { IControlInput } from './types';

function makeInput(overrides: Partial<IControlInput> = {}): IControlInput {
  return {
    throttleUp: false, throttleDown: false, serviceBrake: false,
    emergencyBrakePressed: false, toggleDoorsPressed: false, hornActive: false, ...overrides,
  };
}

test('passengerLoadPhysics scales train mass from 190t empty to 280t crush and calculates sway', () => {
  const empty = computePassengerLoadState({
    passengersCarried: 0, stationIndex: 0, challengeId: null,
    netAccelerationMs2: 0, curvatureRadPerM: 0, speedMs: 0, skipStations: false,
  });
  assert.equal(empty.massTonnes, EMPTY_TRAIN_MASS_TONNES);
  assert.equal(empty.occupancyPercent, 0);
  assert.equal(empty.massMultiplier, 1);

  const crush = computePassengerLoadState({
    passengersCarried: 200, stationIndex: 8, challengeId: 'stadium_match',
    netAccelerationMs2: -1.4, curvatureRadPerM: 0.004, speedMs: 18, skipStations: false,
  });
  assert.equal(crush.massTonnes, MAX_CRUSH_MASS_TONNES);
  assert.equal(crush.occupancyPercent, 100);
  assert.equal(crush.heavyLoadActive, true);
  assert.ok(crush.massMultiplier > 1.45);
  assert.ok(crush.standingSwayRad > 0.08);
  assert.ok(crush.matchFanRatio >= 0.8);
});

test('stadium_match enforces Line M2, evening, leading train, and Stadion Narodowy fan surge', () => {
  const sim = new MetroSimulationEngine(new MetroTrainPhysics(), new MetroScoringRules());
  sim.setGameMode('challenge');
  sim.setChallenge('stadium_match');
  sim.start();
  const snap = sim.getSnapshot();
  assert.equal(snap.line.id, 'M2');
  assert.equal(snap.timeOfDay.id, 'evening');
  assert.equal(snap.leadingTrain.active, true);
  const stadion = snap.stations.find((st) => st.name === 'Stadion Narodowy');
  assert.ok(stadion);
  assert.ok(stadion.waitingPassengers >= 15);
  assert.equal(getChallengeSpec('stadium_match').stationSurge?.stationName, 'Stadion Narodowy');
});

test('master_match_driver unlocks only after passing stadium_match challenge', () => {
  const sim = new MetroSimulationEngine(new MetroTrainPhysics(), new MetroScoringRules());
  sim.setGameMode('challenge');
  sim.setChallenge('stadium_match');
  sim.start();
  const snap = {
    ...sim.getSnapshot(),
    phase: 'gameover' as const,
    challengeOutcome: { passed: true, reason: 'ok' },
  };
  const unlocked = evaluateUnlockedAchievementIds(snap, new Set());
  assert.ok(unlocked.includes('master_match_driver'));
});

test('turnoutChamberCatalog resolves underground chambers without surface overlap and includes connector', () => {
  const m1Chambers = resolveTurnoutChambers('M1', LINE_M1_STATIONS, true, 300);
  assert.ok(m1Chambers.some((c) => c.kind === 'terminal_throat'));
  assert.ok(m1Chambers.some((c) => c.kind === 'siding_throat'));
  assert.ok(m1Chambers.every((c) => c.startM > 300));

  const connChambers = resolveTurnoutChambers('M1_M2', LINE_M1_M2_CONNECTOR_STATIONS, true, 300);
  const entry = connChambers.find((c) => c.id === 'connector_entry');
  assert.ok(entry);
  assert.equal(isInsideTurnoutChamber(connChambers, entry.frogM), true);
  assert.equal(isInsideTurnoutChamber(connChambers, 100), false);
  const m2Chambers = resolveTurnoutChambers('M2', LINE_M2_STATIONS, false, null);
  const spans = computeUndergroundShellSpans(0, 12000, LINE_M2_STATIONS, m2Chambers);
  const targetChamber = m2Chambers[0];
  assert.equal(spans.some((sp) => targetChamber.frogM > sp.startM + 2 && targetChamber.frogM < sp.endM - 2), false);
});

test('platformSipCountdown produces localized PL/EN live arrival rows', () => {
  const arrPl = computePlatformSipCountdown({
    lang: 'pl', trackSide: 'player', lineBadge: 'M2',
    destinationLed: 'BEMOWO', oppositeDestinationLed: 'BRÓDNO',
    stationIndex: 7, stationDistanceM: 4800,
    playerPositionM: 4680, playerSpeedMs: 12,
    leadingTrainActive: false, leadingTrainPositionM: 0, leadingTrainSpeedMs: 0,
    oncomingTrainActive: true, oncomingTrainPositionM: 5400, oncomingTrainSpeedMs: 15,
    timeOfDayId: 'evening', clockSec: 23 * 3600 + 35 * 60,
  });
  assert.equal(arrPl.row1.etaText, 'WJAZD');
  assert.equal(arrPl.row2.etaText, '6 min');
  assert.equal(arrPl.clockText, '23:35');

  const nowEn = computePlatformSipCountdown({
    lang: 'en', trackSide: 'player', lineBadge: 'M2',
    destinationLed: 'BEMOWO', oppositeDestinationLed: 'BRÓDNO',
    stationIndex: 7, stationDistanceM: 4800,
    playerPositionM: 4802, playerSpeedMs: 0,
    leadingTrainActive: false, leadingTrainPositionM: 0, leadingTrainSpeedMs: 0,
    oncomingTrainActive: false, oncomingTrainPositionM: 0, oncomingTrainSpeedMs: 0,
    timeOfDayId: 'rush', clockSec: 8 * 3600 + 5 * 60,
  });
  assert.equal(nowEn.row1.etaText, 'NOW');
  assert.equal(nowEn.row2.etaText, '3 min');
  assert.equal(makeInput().hornActive, false);
});
