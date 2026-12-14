import assert from 'node:assert/strict';
import test from 'node:test';
import { StationAnnouncementTracker } from './announcementTracker';
import { computePlatformSipCountdown } from './platformSipCountdown';
import { TunnelSignalSystem } from './signalSystem';
import {
  computeAiTrainVisualTelemetry,
  computeSipDirectionHeader,
  evaluatePlatformPassengerBehavior,
  evaluateSblAiBlockOccupancy,
  resolveSblAspectLabel,
} from './stationLifeAiSync';

test('AI consists compute forward white headlights, vivid red Eo1 rear glow, and populated interiors', () => {
  const oncoming = computeAiTrainVisualTelemetry({
    role: 'oncoming',
    active: true,
    distanceToPlayerM: 45,
    speedMs: 18,
    doorsOpen: false,
    headlightsOn: true,
    outdoorBlend: 0,
    passengerMultiplier: 1.0,
    elapsedTimeSec: 12.4,
    stationIndex: 2,
  });
  assert.equal(oncoming.markerMode, 'forward');
  assert.equal(oncoming.headlightGlareActive, true);
  assert.equal(oncoming.interiorLightActive, true);
  assert.ok(oncoming.eo1TailGlowIntensity > 0.65, 'Eo1 tail glow should shine clearly in dark tunnel');
  assert.ok(oncoming.passengerOccupancyRatio >= 0.45, 'AI consist carries visible passengers inside windows');

  const leading = computeAiTrainVisualTelemetry({
    role: 'leading',
    active: true,
    distanceToPlayerM: 60,
    speedMs: 0,
    doorsOpen: true,
    headlightsOn: false,
    outdoorBlend: 0,
    passengerMultiplier: 0.9,
    elapsedTimeSec: 20,
    stationIndex: 4,
  });
  assert.equal(leading.markerMode, 'forward', 'dwelling AI train retains forward head/Eo1 tail markers');
  assert.ok(leading.eo1TailGlowIntensity > 0.7, 'leading AI train ahead emits strong red Eo1 beacon');

  const inactive = computeAiTrainVisualTelemetry({
    role: 'trailing',
    active: false,
    distanceToPlayerM: 50,
    speedMs: 0,
    doorsOpen: false,
    headlightsOn: false,
    outdoorBlend: 0,
    passengerMultiplier: 1,
    elapsedTimeSec: 1,
    stationIndex: null,
  });
  assert.equal(inactive.markerMode, 'off');
  assert.equal(inactive.eo1TailGlowIntensity, 0);
  assert.equal(inactive.passengerOccupancyRatio, 0);
});

test('platform passengers follow 4-stage Warsaw Metro choreography (queue -> approach -> board -> step back)', () => {
  const waiting = evaluatePlatformPassengerBehavior({
    trainDistanceToStopM: 210,
    trainSpeedMs: 19,
    doorsOpen: false,
    boardingCompleted: false,
    doorWarningActive: false,
  });
  assert.equal(waiting.phase, 'queue_behind_yellow');
  assert.equal(waiting.approachBlend, 0);

  const approaching = evaluatePlatformPassengerBehavior({
    trainDistanceToStopM: 32,
    trainSpeedMs: 8.5,
    doorsOpen: false,
    boardingCompleted: false,
    doorWarningActive: false,
  });
  assert.equal(approaching.phase, 'approach_doors');
  assert.ok(approaching.approachBlend > 0.5 && approaching.approachBlend < 1);
  assert.equal(approaching.trackIncomingTrain, true);

  const boarding = evaluatePlatformPassengerBehavior({
    trainDistanceToStopM: 0.4,
    trainSpeedMs: 0,
    doorsOpen: true,
    boardingCompleted: false,
    doorWarningActive: false,
  });
  assert.equal(boarding.phase, 'board_or_alight');
  assert.equal(boarding.approachBlend, 1);

  const warning = evaluatePlatformPassengerBehavior({
    trainDistanceToStopM: 0.4,
    trainSpeedMs: 0,
    doorsOpen: false,
    boardingCompleted: false,
    doorWarningActive: true,
  });
  assert.equal(warning.phase, 'step_back_warning');
  assert.equal(warning.stepBackBlend, 1);
});

test('SBL block occupancy synchronizes S1 red, S5 yellow, and S2 green across leading and trailing AI trains', () => {
  const dists = [250, 500, 750, 1000, 1250];
  const occ = evaluateSblAiBlockOccupancy({
    signalDistancesM: dists,
    leadingTrainPosM: 1150,
    trailingTrainPosM: 390,
    trainLengthM: 118,
  });
  assert.deepEqual(occ.occupiedRedIndices, [0, 3]);
  assert.deepEqual(occ.cautionYellowIndices, [2]);
  assert.equal(resolveSblAspectLabel('red'), 'S1');
  assert.equal(resolveSblAspectLabel('yellow'), 'S5');
  assert.equal(resolveSblAspectLabel('green'), 'S2');

  const signals = new TunnelSignalSystem(dists, () => 0.95);
  signals.syncLeadingTrainBlocks(1150, 118, 390);
  const snap = signals.getSignals();
  assert.equal(snap[0].aspect, 'red');
  assert.equal(snap[1].aspect, 'green');
  assert.equal(snap[2].aspect, 'yellow');
  assert.equal(snap[3].aspect, 'red');
  assert.equal(snap[4].aspect, 'green');

  signals.syncLeadingTrainBlocks(null, 118, null);
  assert.ok(signals.getSignals().every((s) => s.aspect === 'green'));
});

test('SIP countdown preserves ETA labels and adds directional headers & live arrival/boarding subtext', () => {
  const headerArr = computeSipDirectionHeader('player', 110, 11, false, 'pl');
  assert.equal(headerArr.directionArrow, '▶');
  assert.equal(headerArr.pulseHighlight, true);
  assert.ok(headerArr.countdownSubtext.includes('WJAZD ZA ~10 s'));

  const headerOppBoard = computeSipDirectionHeader('opposite', 4, 0, true, 'pl');
  assert.equal(headerOppBoard.directionArrow, '◀');
  assert.equal(headerOppBoard.pulseHighlight, true);
  assert.ok(headerOppBoard.countdownSubtext.includes('WSIADANIE'));

  const sip = computePlatformSipCountdown({
    lang: 'pl',
    trackSide: 'player',
    lineBadge: 'M1',
    destinationLed: 'MŁOCINY',
    oppositeDestinationLed: 'KABATY',
    stationIndex: 1,
    stationDistanceM: 1000,
    playerPositionM: 920,
    playerSpeedMs: 12,
    leadingTrainActive: false,
    leadingTrainPositionM: 0,
    leadingTrainSpeedMs: 0,
    oncomingTrainActive: false,
    oncomingTrainPositionM: 0,
    oncomingTrainSpeedMs: 0,
    timeOfDayId: 'rush',
    clockSec: 8 * 3600 + 15 * 60,
    doorsOpenAtStation: false,
  });
  assert.equal(sip.row1.etaText, 'WJAZD');
  assert.equal(sip.directionHeader?.directionArrow, '▶');
  assert.equal(sip.directionHeader?.pulseHighlight, true);
});

test('WTP announcer speaks platform-edge safety reminder and door-closing warning while preserving HUD labels', () => {
  const tracker = new StationAnnouncementTracker();
  tracker.update(2, 'Centrum', 90, 28, 0.1, 'right', 'M1');
  const arrival = tracker.getCurrent();
  assert.ok(arrival !== null);
  assert.equal(arrival.text, 'Stacja: Centrum · Peron po PRAWEJ [E]');
  assert.ok(arrival.spokenText?.includes('Proszę odsunąć się od krawędzi peronu'));

  tracker.triggerDoorClosingWarning('Centrum');
  const door = tracker.getCurrent();
  assert.ok(door !== null);
  assert.equal(door.kind, 'door_closing');
  assert.ok(door.spokenText?.includes('Uwaga, drzwi zamykają się'));
  assert.ok(door.spokenText?.includes('Proszę odsunąć się od drzwi'));
});
